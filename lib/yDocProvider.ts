// Guard against server-side execution
const isBrowser = typeof window !== 'undefined';

// Conditionally import browser-only dependencies
import * as Y from 'yjs';
import { Awareness } from 'y-protocols/awareness';
import { supabase } from './supabaseClient';

// Dynamic imports for browser-only modules - using async imports
let MonacoBinding: any = null;
let monaco: any = null;
let monacoModulesLoaded = false;

// Async function to load Monaco modules
const loadMonacoModules = async () => {
  if (!isBrowser || monacoModulesLoaded) return;
  
  try {
    // Use dynamic imports instead of require
    const [monacoModule, yMonacoModule] = await Promise.all([
      import('monaco-editor'),
      import('y-monaco')
    ]);
    
    MonacoBinding = yMonacoModule.MonacoBinding;
    monaco = monacoModule;
    monacoModulesLoaded = true;
    console.log('Monaco modules loaded successfully');
  } catch (error) {
    console.error('Failed to load Monaco modules:', error);
  }
};

// User colors for cursor highlighting
const COLORS = [
  '#30bced',
  '#6eeb83',
  '#ffbc42',
  '#ecd444',
  '#ee6352',
  '#9ac2c9',
  '#8acb88',
  '#1be7ff'
];

export interface CollaborationBinding {
  ydoc: Y.Doc;
  binding?: any; // Changed from MonacoBinding type to any
  awareness: Awareness;
  disconnect: () => void;
  cleanup: () => void; // Add cleanup function
  channel?: any;
  status: 'connecting' | 'connected' | 'disconnected';
  reconnect: () => Promise<void>;
}

interface MonacoCollabOptions {
  userId: string;
  username: string;
  initialContent?: string;
  avatarUrl?: string;
}

// Define custom event types for awareness updates
interface AwarenessUpdatedEvent extends CustomEvent {
  detail: {
    clientId: number;
    state: any;
  };
}

interface AwarenessRemovedEvent extends CustomEvent {
  detail: {
    removed: number[];
  };
}

// Define editor interface to avoid monaco namespace dependency
interface IEditor {
  getModel: () => any;
  getValue: () => string;
  onDidChangeModelContent: (listener: any) => any;
  [key: string]: any;
}

// Define monaco interface to avoid namespace dependency
interface IMonaco {
  editor: {
    setModelLanguage: (model: any, language: string) => void;
    [key: string]: any;
  };
  [key: string]: any;
}

// Timeout manager for proper cleanup
class TimeoutManager {
  private timeouts = new Set<NodeJS.Timeout>();
  
  addTimeout(timeout: NodeJS.Timeout) {
    this.timeouts.add(timeout);
    return timeout;
  }
  
  clearTimeout(timeout: NodeJS.Timeout) {
    clearTimeout(timeout);
    this.timeouts.delete(timeout);
  }
  
  clearAll() {
    this.timeouts.forEach(timeout => clearTimeout(timeout));
    this.timeouts.clear();
  }
}

declare global {
  interface DocumentEventMap {
    'awareness-updated': AwarenessUpdatedEvent;
    'awareness-removed': AwarenessRemovedEvent;
  }
}

/**
 * Creates a shared document connected to Supabase Realtime directly
 * This enables real-time collaboration between users
 */
export function createSharedDocument(
  roomId: string,
  documentName: string = 'code'
): CollaborationBinding {
  // Create a new Yjs document
  const ydoc = new Y.Doc();
  
  // Create awareness protocol for user presence
  const awareness = new Awareness(ydoc);
  
  // Track connection status
  let connectionStatus: 'connecting' | 'connected' | 'disconnected' = 'connecting';
  
  // Create timeout manager for proper cleanup
  const timeoutManager = new TimeoutManager();
  
  // Use memoization to prevent recreating channel unnecessarily
  const channelId = `room-${roomId}-stable`;
  
  // Set up connection retry mechanism
  let reconnectAttempt = 0;
  const MAX_RECONNECT_ATTEMPTS = 5;
  
  // Create a Supabase Realtime channel for document updates
  const channel = supabase.channel(channelId, {
    config: {
      broadcast: { self: false },
      presence: { key: 'user-presence' },
    },
  });

  // Subscribe to document updates
  channel.on('broadcast', { event: 'doc-update' }, (payload) => {
    try {
      if (payload.payload && payload.payload.update) {
        // Apply update from other clients
        Y.applyUpdate(ydoc, new Uint8Array(payload.payload.update));
      }
    } catch (error) {
      console.error('Error applying document update:', error);
    }
  });

  // Handle updates more efficiently by debouncing the broadcast
  let pendingUpdates: Uint8Array[] = [];
  let broadcastTimeout: NodeJS.Timeout | null = null;

  const broadcastUpdates = () => {
    if (pendingUpdates.length === 0 || connectionStatus !== 'connected') return;
    
    // Merge all pending updates into one
    const mergedUpdate = Y.mergeUpdates(pendingUpdates);
    pendingUpdates = [];
    
    // Send the merged update to other clients
    channel.send({
      type: 'broadcast',
      event: 'doc-update',
      payload: {
        update: Array.from(mergedUpdate),
      },
    });
  };

  // Subscribe to document state changes with debouncing
  ydoc.on('update', (update: Uint8Array) => {
    // Only queue if connected
    if (connectionStatus === 'connected') {
      pendingUpdates.push(update);
      
      // Clear existing timeout
      if (broadcastTimeout) {
        timeoutManager.clearTimeout(broadcastTimeout);
        broadcastTimeout = null;
      }
      
      // Schedule broadcast in 50ms (debounce)
      broadcastTimeout = timeoutManager.addTimeout(setTimeout(broadcastUpdates, 50));
    }
  });

  // Subscribe to awareness updates
  awareness.on('update', (changes: { added: Array<number>; updated: Array<number>; removed: Array<number> }) => {
    // Get all states that were updated
    const states = new Map();
    
    // Add states for clients that were added or updated
    [...changes.added, ...changes.updated].forEach(clientId => {
      const state = awareness.getStates().get(clientId);
      if (state) states.set(clientId, state);
    });
    
    // Only broadcast if we have states to send and we're connected
    if (states.size > 0 && connectionStatus === 'connected') {
      const statesArray = Array.from(states.entries());
      channel.send({
        type: 'broadcast',
        event: 'awareness-update',
        payload: { states: statesArray },
      });
    }
    
    // If clients were removed, broadcast that information too
    if (changes.removed.length > 0 && connectionStatus === 'connected') {
      channel.send({
        type: 'broadcast',
        event: 'awareness-remove',
        payload: { removed: changes.removed },
      });
    }
  });

  // Handle awareness updates from other clients
  channel.on('broadcast', { event: 'awareness-update' }, (payload) => {
    try {
      if (payload.payload && payload.payload.states) {
        // Process awareness states from other clients
        payload.payload.states.forEach(([clientId, state]: [number, any]) => {
          if (state) {
            // Update the awareness state for this client
            awareness.getStates().set(clientId, state);
            
            // Manually notify listeners about the update
            // We use a custom event to avoid triggering the broadcast again
            if (typeof document !== 'undefined') {
              const event = new CustomEvent('awareness-updated', {
                detail: { clientId, state }
              });
              document.dispatchEvent(event);
            }
          }
        });
      }
    } catch (error) {
      console.error('Error applying awareness update:', error);
    }
  });
  
  // Handle awareness removal (when users disconnect)
  channel.on('broadcast', { event: 'awareness-remove' }, (payload) => {
    try {
      if (payload.payload && payload.payload.removed) {
        // Remove clients from awareness
        const removed = payload.payload.removed as number[];
        removed.forEach(clientId => {
          // Remove the client from the awareness states
          awareness.getStates().delete(clientId);
        });
        
        // Manually notify listeners about the removal
        // We use a custom event to avoid triggering the broadcast again
        if (removed.length > 0 && typeof document !== 'undefined') {
          const event = new CustomEvent('awareness-removed', {
            detail: { removed }
          });
          document.dispatchEvent(event);
        }
      }
    } catch (error) {
      console.error('Error removing awareness states:', error);
    }
  });

  // Handle channel status changes
  channel.on('presence', { event: 'sync' }, () => {
    console.log('Presence sync in room', roomId);
  });
  
  channel.on('presence', { event: 'join' }, ({ newPresences }) => {
    console.log('Users joined:', newPresences);
  });
  
  channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
    console.log('Users left:', leftPresences);
  });
  
  // Handle channel status changes
  channel.on('system', { event: 'disconnect' }, () => {
    console.log('Disconnected from Supabase Realtime');
    connectionStatus = 'disconnected';
    
    // Dispatch event to notify about the disconnection
    if (typeof document !== 'undefined') {
      const event = new CustomEvent('connection-status-change');
      document.dispatchEvent(event);
    }
  });
  
  channel.on('system', { event: 'connected' }, () => {
    console.log('Connected to Supabase Realtime');
    connectionStatus = 'connected';
    reconnectAttempt = 0;
    
    // Dispatch event to notify about the connection
    if (typeof document !== 'undefined') {
      const event = new CustomEvent('connection-status-change');
      document.dispatchEvent(event);
    }
  });

  // Subscribe to the channel
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      console.log(`Subscribed to room-${roomId}`);
      connectionStatus = 'connected';
      reconnectAttempt = 0;
      
      // Dispatch event to notify about the connection
      if (typeof document !== 'undefined') {
        const event = new CustomEvent('connection-status-change');
        document.dispatchEvent(event);
      }
    } else if (status === 'CHANNEL_ERROR') {
      console.error(`Error subscribing to room-${roomId}`);
      connectionStatus = 'disconnected';
      
      // Dispatch event to notify about the disconnection
      if (typeof document !== 'undefined') {
        const event = new CustomEvent('connection-status-change');
        document.dispatchEvent(event);
      }
    } else if (status === 'TIMED_OUT') {
      console.error(`Subscription to room-${roomId} timed out`);
      connectionStatus = 'disconnected';
      
      // Dispatch event to notify about the disconnection
      if (typeof document !== 'undefined') {
        const event = new CustomEvent('connection-status-change');
        document.dispatchEvent(event);
      }
    }
  });

  // Get or create text instance that will be used for the code editor
  const yText = ydoc.getText(documentName);
  
  // Function to reconnect with exponential backoff
  const reconnect = async () => {
    try {
      console.log(`Attempting to reconnect (attempt ${reconnectAttempt + 1}/${MAX_RECONNECT_ATTEMPTS})...`);
      
      // Unsubscribe from the current channel
      await channel.unsubscribe();
      
      // Before resubscribing, check the auth status
      try {
        // Try to refresh the session if needed
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          const { error } = await supabase.auth.refreshSession();
          if (error) {
            console.error('Failed to refresh session before reconnecting:', error);
            throw new Error('Authentication error');
          }
        }
      } catch (authError) {
        console.error('Auth error during reconnection:', authError);
        throw new Error('Authentication error');
      }
      
      // Subscribe again
      await channel.subscribe();
      
      console.log('Reconnected successfully');
      connectionStatus = 'connected';
      reconnectAttempt = 0;
    } catch (error) {
      console.error('Failed to reconnect:', error);
      connectionStatus = 'disconnected';
      
      // Increment reconnect attempt counter
      reconnectAttempt++;
      
      if (reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
        console.error('Max reconnect attempts reached');
        throw new Error('Max reconnect attempts reached');
      }
      
      throw error;
    }
  };
  
  // Function to disconnect
  const disconnect = () => {
    try {
      console.log('Disconnecting from room', roomId);
      
      // Clear any pending broadcasts
      if (broadcastTimeout) {
        clearTimeout(broadcastTimeout);
        broadcastTimeout = null;
      }
      
      // Unsubscribe from the channel
      channel.unsubscribe();
      
      // Clean up
      pendingUpdates = [];
      connectionStatus = 'disconnected';
    } catch (error) {
      console.error('Error disconnecting:', error);
    }
  };
  
  // Cleanup function for proper resource management
  const cleanup = () => {
    try {
      // Clear all timeouts
      timeoutManager.clearAll();
      
      // Clear pending updates
      pendingUpdates = [];
      
      // Disconnect from channel
      disconnect();
      
      // Clear awareness states
      awareness.getStates().clear();
      
      console.log('Cleanup completed for room', roomId);
    } catch (error) {
      console.error('Error during cleanup:', error);
    }
  };
  
  // Return the document and functions to interact with it
  return {
    ydoc,
    awareness,
    disconnect,
    cleanup,
    channel,
    status: connectionStatus,
    reconnect,
  };
}

/**
 * Sets up Monaco editor collaboration using Y.js
 */
export async function setupMonacoCollaboration(
  editor: IEditor,
  roomId: string,
  options: MonacoCollabOptions
): Promise<CollaborationBinding> {
  // Load Monaco modules if not already loaded
  await loadMonacoModules();
  
  // Create a shared document
  const collaboration = createSharedDocument(roomId);
  const { ydoc, awareness } = collaboration;
  
  // Get the text from the document
  const yText = ydoc.getText('code');
  
  // Set initial content if provided and the document is empty
  if (options.initialContent && yText.toString() === '') {
    yText.insert(0, options.initialContent);
  }
  
  // Create the Monaco binding
  if (MonacoBinding && monacoModulesLoaded) {
    // Create the binding between Monaco and Y.js
    try {
      // Ensure the editor has a valid model before creating the binding
      const editorModel = editor.getModel();
      if (!editorModel) {
        console.error('Editor has no model, cannot create binding');
        return collaboration;
      }
      
      const binding = new MonacoBinding(
        yText,
        editorModel,
        new Set([editor]),
        awareness
      );
      
      // Store the binding in the collaboration object
      collaboration.binding = binding;
    } catch (error) {
      console.error('Error creating Monaco binding:', error);
    }
  } else {
    console.warn('Monaco modules not loaded, collaboration may not work properly');
  }
  
  // Set up awareness (cursor presence)
  const clientId = ydoc.clientID;
  const colorIndex = clientId % COLORS.length;
  const userColor = COLORS[colorIndex];
  
  // Set the user's information in the awareness protocol
  awareness.setLocalStateField('user', {
    name: options.username,
    id: options.userId,
    color: userColor,
    avatar: options.avatarUrl,
    active: true,
    lastActive: new Date().toISOString(),
  });
  
  // Enhanced cleanup function that cleans up everything
  const enhancedCleanup = () => {
    // Clean up the binding
    if (collaboration.binding) {
      try {
        collaboration.binding.destroy();
      } catch (error) {
        console.error('Error destroying Monaco binding:', error);
      }
    }
    
    // Clean up awareness
    try {
      awareness.destroy();
    } catch (error) {
      console.error('Error destroying awareness:', error);
    }
    
    // Call original cleanup
    collaboration.cleanup();
  };
  
  // Enhanced disconnect function that cleans up everything
  const enhancedDisconnect = () => {
    // Clean up the binding
    if (collaboration.binding) {
      try {
        collaboration.binding.destroy();
      } catch (error) {
        console.error('Error destroying Monaco binding:', error);
      }
    }
    
    // Clean up awareness
    try {
      awareness.destroy();
    } catch (error) {
      console.error('Error destroying awareness:', error);
    }
    
    // Disconnect from the channel
    collaboration.disconnect();
  };
  
  // Return the enhanced collaboration object
  return {
    ...collaboration,
    disconnect: enhancedDisconnect,
    cleanup: enhancedCleanup,
  };
}

/**
 * Get all users from the awareness protocol
 */
export function getAwarenessUsers(awareness: Awareness) {
  const users = Array.from(awareness.getStates().entries()).map(([clientId, state]: [number, any]) => ({
    clientId,
    name: state.user?.name || 'Anonymous',
    id: state.user?.id || clientId.toString(),
    color: COLORS[clientId % COLORS.length],
    avatar: state.user?.avatar,
    active: true,
    lastActive: new Date().toISOString()
  }));
  return users;
} 