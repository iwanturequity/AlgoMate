'use client';

import React, { useRef, useEffect, useState, useCallback, memo, useMemo, useLayoutEffect } from 'react';
import dynamic from 'next/dynamic';
import Split from 'react-split';
import { Language, CodeExecutionResult, User } from '@/types/index';
import UserPresence from './UserPresence';

// Dynamically import monaco editor to prevent SSR issues
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
});

// Skip declaring these until runtime
let setupMonacoCollaboration: any;
let getAwarenessUsers: any;

// Load collaboration modules only on client side
if (typeof window !== 'undefined') {
  const yDocProvider = require('@/lib/yDocProvider');
  setupMonacoCollaboration = yDocProvider.setupMonacoCollaboration;
  getAwarenessUsers = yDocProvider.getAwarenessUsers;
}

interface CodeEditorProps {
  roomId: string;
  language: string;
  code: string;
  starterCode?: string;
  currentUser: User;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  executionResult?: CodeExecutionResult;
}

// Wrap the component in React.memo to prevent unnecessary re-renders
const CodeEditor = memo(function CodeEditor({
  roomId,
  language,
  code: initialCode,
  starterCode = '',
  currentUser,
  onChange,
  readOnly = false,
  executionResult
}: CodeEditorProps) {
  const [code, setCode] = useState(initialCode || '');
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const modelRef = useRef<any>(null);
  const collaborationRef = useRef<any>(null);
  const collaborationSetupDoneRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(false);
  const [connectedUsers, setConnectedUsers] = useState<{
    clientId: number;
    name: string;
    id: string;
    color: string;
  }[]>([]);
  
  // Previous values for comparison
  const prevLanguageRef = useRef<string>(language);
  const prevCodeRef = useRef<string>(initialCode || '');
  const prevStarterCodeRef = useRef<string>(starterCode || '');
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [isReconnecting, setIsReconnecting] = useState(false);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const MAX_RECONNECT_ATTEMPTS = 5;
  const RECONNECT_DELAY = 3000;
  const onChangeRef = useRef(onChange);
  const roomIdRef = useRef(roomId);
  // Add refs to store the callback functions
  const handleStatusChangeRef = useRef<() => void>(() => {});
  const handleVisibilityChangeRef = useRef<() => void>(() => {});

  // Use a ref for the container element
  const containerRef = useRef<HTMLDivElement>(null);

  // Ensure the container has proper dimensions before mounting the editor
  useLayoutEffect(() => {
    if (!containerRef.current) return;
    
    // Force the container to have explicit dimensions
    const ensureContainerDimensions = () => {
      if (!containerRef.current || !mountedRef.current) return;
      
      const container = containerRef.current;
      const parentHeight = container.parentElement?.clientHeight || 400;
      
      // Ensure the container has non-zero dimensions
      if (container.clientHeight < 10 || container.clientWidth < 10) {
        console.log('Container has insufficient dimensions, forcing layout');
        
        // Set explicit dimensions if needed
        if (container.clientHeight < 10) {
          container.style.height = `${parentHeight}px`;
        }
        
        if (container.clientWidth < 10) {
          container.style.width = '100%';
        }
        
        // Force editor layout update if editor exists
        if (editorRef.current) {
          editorRef.current.layout();
        }
      }
    };
    
    // Run immediately and on window resize
    ensureContainerDimensions();
    
    // Add resize listener for when window size changes
    const handleResize = () => {
      ensureContainerDimensions();
      
      // Update editor layout on resize
      if (editorRef.current && mountedRef.current) {
        editorRef.current.layout();
      }
    };
    
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Update refs when props change
  useEffect(() => {
    onChangeRef.current = onChange;
    roomIdRef.current = roomId;
  }, [onChange, roomId]);

  // Update refs when props change without triggering re-renders or re-initialization
  useEffect(() => {
    if (initialCode !== prevCodeRef.current) {
      prevCodeRef.current = initialCode || '';
    }
    
    if (starterCode !== prevStarterCodeRef.current) {
      prevStarterCodeRef.current = starterCode || '';
    }
  }, [initialCode, starterCode]);

  // Memoize the status change handler to prevent frequent recreation
  const handleStatusChange = useCallback(() => {
    if (!collaborationRef.current || !mountedRef.current) return;
    
    setConnectionStatus(collaborationRef.current.status);
    
    if (collaborationRef.current.status === 'disconnected') {
      console.log('Connection lost, will attempt to reconnect...');
      setIsReconnecting(true);
      
      // Try to reconnect after a short delay
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      
      reconnectTimeoutRef.current = setTimeout(async () => {
        try {
          if (collaborationRef.current && mountedRef.current) {
            if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
              reconnectAttemptsRef.current++;
              console.log(`Reconnect attempt ${reconnectAttemptsRef.current}/${MAX_RECONNECT_ATTEMPTS}`);
              await collaborationRef.current.reconnect();
              reconnectAttemptsRef.current = 0;
              setIsReconnecting(false);
            } else {
              console.log('Max reconnect attempts reached, recreating collaboration');
              // Clean up the current collaboration
              cleanup();
              // Recreate the collaboration from scratch if we've tried too many times
              if (editorRef.current && mountedRef.current) {
                setupCollaboration();
              }
              reconnectAttemptsRef.current = 0;
              setIsReconnecting(false);
            }
          }
        } catch (error) {
          console.error('Failed to reconnect:', error);
          reconnectAttemptsRef.current++;
          
          // If we've reached the maximum number of attempts, reset the connection
          if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
            console.log('Max reconnect attempts reached, recreating collaboration');
            // Clean up the current collaboration
            cleanup();
            // Recreate the collaboration from scratch if we've tried too many times
            if (editorRef.current && mountedRef.current) {
              setupCollaboration();
            }
            reconnectAttemptsRef.current = 0;
            setIsReconnecting(false);
          } else {
            // Otherwise, try again with exponential backoff
            reconnectTimeoutRef.current = setTimeout(async () => {
              try {
                if (collaborationRef.current && mountedRef.current) {
                  await collaborationRef.current.reconnect();
                  reconnectAttemptsRef.current = 0;
                  setIsReconnecting(false);
                }
              } catch (error) {
                console.error('Failed to reconnect again:', error);
                setIsReconnecting(false);
                // Finally, if we can't reconnect, recreate the collaboration
                cleanup();
                if (editorRef.current && mountedRef.current) {
                  setupCollaboration();
                }
              }
            }, RECONNECT_DELAY * Math.pow(2, reconnectAttemptsRef.current));
          }
        }
      }, RECONNECT_DELAY);
    }
  }, []);

  // Memoize the visibility change handler
  const handleVisibilityChange = useCallback(() => {
    if (!collaborationRef.current || !mountedRef.current) return;
    
    if (document.visibilityState === 'visible' && collaborationRef.current.status === 'disconnected') {
      console.log('Tab became visible, reconnecting...');
      setIsReconnecting(true);
      collaborationRef.current.reconnect().then(() => {
        if (mountedRef.current) {
          setIsReconnecting(false);
          reconnectAttemptsRef.current = 0;
        }
      }).catch((error: any) => {
        console.error('Failed to reconnect on visibility change:', error);
        if (mountedRef.current) {
          setIsReconnecting(false);
          // Reset the connection if we can't reconnect
          cleanup();
          if (editorRef.current) {
            setupCollaboration();
          }
        }
      });
    }
  }, []);

  // Update handleStatusChangeRef and handleVisibilityChangeRef
  useEffect(() => {
    handleStatusChangeRef.current = handleStatusChange;
    handleVisibilityChangeRef.current = handleVisibilityChange;
  }, [handleStatusChange, handleVisibilityChange]);

  // Setup collaboration function
  const setupCollaboration = useCallback(() => {
    if (!editorRef.current || !monacoRef.current || !currentUser || !roomIdRef.current || readOnly) {
      return;
    }
    
    // Prevent duplicate setup
    if (collaborationRef.current && collaborationSetupDoneRef.current) {
      console.log('Collaboration already set up, skipping');
      return;
    }
    
    try {
      console.log('Setting up collaboration for room:', roomIdRef.current);
      const collaboration = setupMonacoCollaboration(editorRef.current, roomIdRef.current, {
        userId: currentUser.id,
        username: currentUser.email?.split('@')[0] || 'Anonymous',
        initialContent: prevCodeRef.current, // Use the ref value instead of initialCode prop
        avatarUrl: currentUser.user_metadata?.avatar_url
      });
      
      collaborationRef.current = collaboration;
      collaborationSetupDoneRef.current = true;
      
      // Set up awareness (who's editing) updates
      const { awareness } = collaboration;
      const updateConnectedUsers = () => {
        if (!mountedRef.current) return;
        const users = getAwarenessUsers(awareness);
        setConnectedUsers(users);
      };
      
      awareness.on('change', updateConnectedUsers);
      updateConnectedUsers();

      // Set up status change listeners
      if (typeof document !== 'undefined') {
        document.addEventListener('connection-status-change', handleStatusChangeRef.current);
        document.addEventListener('visibilitychange', handleVisibilityChangeRef.current);
      }
      
      return collaboration;
    } catch (error) {
      console.error('Error setting up collaboration:', error);
      collaborationSetupDoneRef.current = false;
      return null;
    }
  }, [currentUser, readOnly]); // Remove initialCode dependency

  // Cleanup function
  const cleanup = useCallback(() => {
    if (collaborationRef.current) {
      console.log('Cleaning up collaboration...');
      collaborationRef.current.disconnect();
      collaborationRef.current = null;
    }
    
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    if (typeof document !== 'undefined') {
      document.removeEventListener('connection-status-change', handleStatusChangeRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChangeRef.current);
    }
    
    collaborationSetupDoneRef.current = false;
  }, []);

  // Initialize the collaborative editor when the component mounts
  const handleEditorDidMount = useCallback((editor: any, monaco: any) => {
    if (!mountedRef.current) return;
    if (!editor || !monaco) {
      console.error('Editor or Monaco not available during mount');
      return;
    }
    
    console.log('Editor mounted, setting up with language:', language);
    
    // Store references
    editorRef.current = editor;
    monacoRef.current = monaco;
    
    // Ensure the editor layout is properly calculated
    // This fixes issues with blank editor when container dimensions are not ready
    setTimeout(() => {
      if (editorRef.current && mountedRef.current) {
        editorRef.current.layout();
        console.log('Editor layout recalculated');
      }
    }, 100);
    
    // Store the model reference for cleanup
    try {
      modelRef.current = editor.getModel();
      
      // Set initial language
      if (modelRef.current) {
        monaco.editor.setModelLanguage(modelRef.current, mapLanguageToMonaco(language));
      } else {
        console.error('Editor model not available');
        // Create a new model if one doesn't exist
        const defaultValue = initialCode || '// Enter your code here';
        modelRef.current = monaco.editor.createModel(defaultValue, mapLanguageToMonaco(language));
        editor.setModel(modelRef.current);
      }
    } catch (error) {
      console.error('Error setting up editor model:', error);
    }
    
    // Skip collaboration setup if in read-only mode
    if (readOnly) return;
    
    // Only clean up previous setup if it exists and is for a different room
    if (collaborationRef.current && collaborationSetupDoneRef.current && roomIdRef.current !== roomId) {
      console.log('Room changed, cleaning up previous collaboration');
      cleanup();
    } else if (collaborationRef.current && collaborationSetupDoneRef.current) {
      console.log('Editor remounted but room unchanged, keeping existing collaboration');
      return;
    }
    
    // Setup collaborative editing
    setupCollaboration();
    
  }, [language, cleanup, readOnly, setupCollaboration, roomId, initialCode]);

  // Handle manual changes (when not using collaboration)
  const handleChange = useCallback((value: string | undefined) => {
    if (!mountedRef.current) return;
    if (value !== undefined) {
      setCode(value);
      prevCodeRef.current = value;
      onChangeRef.current?.(value);
    }
  }, []);

  // Component mount/unmount lifecycle
  useEffect(() => {
    console.log('CodeEditor component mounted');
    mountedRef.current = true;
    
    // Store initial values in refs
    prevLanguageRef.current = language;
    prevCodeRef.current = initialCode || '';
    prevStarterCodeRef.current = starterCode || '';
    
    return () => {
      console.log('CodeEditor component unmounted');
      mountedRef.current = false;
      
      // Only clean up if we're actually unmounting, not just re-rendering
      // This is important to avoid unnecessary disconnections
      if (collaborationRef.current && collaborationSetupDoneRef.current) {
        cleanup();
      }
    };
  }, []); // Empty dependency array - only run on mount/unmount

  // Update editor content when language or starter code changes
  useEffect(() => {
    if (!mountedRef.current) return;
    
    const languageChanged = language !== prevLanguageRef.current;
    const starterCodeChanged = starterCode !== prevStarterCodeRef.current;
    
    if (languageChanged) {
      console.log('Language changed, updating editor...');
      // Safe access to monaco and model references
      if (monacoRef.current && editorRef.current) {
        try {
          const model = editorRef.current.getModel();
          if (model) {
            // Update the language of the existing model
            monacoRef.current.editor.setModelLanguage(model, mapLanguageToMonaco(language));
            modelRef.current = model;
          } else {
            // Create a new model if none exists
            console.log('Creating new model for language change');
            const currentValue = editorRef.current.getValue() || initialCode || '// Enter your code here';
            const newModel = monacoRef.current.editor.createModel(
              currentValue,
              mapLanguageToMonaco(language)
            );
            editorRef.current.setModel(newModel);
            modelRef.current = newModel;
          }
          
          // Force layout recalculation to prevent blank editor
          setTimeout(() => {
            if (editorRef.current && mountedRef.current) {
              editorRef.current.layout();
              console.log('Editor layout recalculated after language change');
            }
          }, 50);
        } catch (error) {
          console.error('Error updating language:', error);
        }
      }
      prevLanguageRef.current = language;
    }
    
    // Only update starter code if collaboration isn't established yet and code has changed
    if (starterCodeChanged && !collaborationRef.current && editorRef.current) {
      console.log('Starter code changed, updating editor...');
      // Use a setTimeout to ensure this doesn't interfere with collaboration setup
      setTimeout(() => {
        if (editorRef.current && mountedRef.current && !collaborationRef.current) {
          try {
            const valueToSet = starterCode || '// Enter your code here';
            editorRef.current.setValue(valueToSet);
            // Force layout recalculation after content change
            editorRef.current.layout();
            prevStarterCodeRef.current = starterCode;
          } catch (error) {
            console.error('Error updating starter code:', error);
          }
        }
      }, 0);
    }
  }, [language, starterCode, initialCode]);

  // Memoize the Editor component
  const editorComponent = useMemo(() => (
    <div className="h-full w-full" style={{ minHeight: "200px", display: "flex", flexDirection: "column" }}>
      <Editor
        height="100%"
        width="100%"
        defaultLanguage={mapLanguageToMonaco(language)}
        value={initialCode || '// Enter your code here'}
        onMount={handleEditorDidMount}
        onChange={handleChange}
        options={{
          readOnly,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 14,
          tabSize: 2,
          wordWrap: 'on',
          automaticLayout: true,
          theme: 'vs-dark',
        }}
        loading={<div className="flex items-center justify-center h-full w-full">Loading editor...</div>}
      />
    </div>
  ), [language, handleEditorDidMount, handleChange, readOnly, initialCode]);

  const enhancedUsers = useMemo(() => connectedUsers.map(user => ({
    ...user,
    active: true,
    lastActive: new Date().toISOString()
  })), [connectedUsers]);

  return (
    <div className="h-full w-full relative" ref={containerRef}>
      <div className="absolute top-0 right-0 z-10">
        <UserPresence users={enhancedUsers} />
      </div>
      {editorComponent}
    </div>
  );
});

// Helper function to map language to Monaco editor language
function mapLanguageToMonaco(language: string): string {
  const languageMap: { [key: string]: string } = {
    'python': 'python',
    'javascript': 'javascript',
    'typescript': 'typescript',
    'cpp': 'cpp',
    'java': 'java',
    // Add more mappings as needed
  };
  return languageMap[language.toLowerCase()] || language.toLowerCase();
}

export default CodeEditor; 