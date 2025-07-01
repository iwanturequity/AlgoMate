'use client';

import React, { useRef, useEffect, useState, useCallback, memo, useMemo } from 'react';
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
  const onChangeRef = useRef(onChange);

  // Update refs when props change
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Store event handlers as refs to avoid recreating them on each render
  const handleStatusChangeRef = useRef<() => void>(() => {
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
            await collaborationRef.current.reconnect();
          }
          setIsReconnecting(false);
        } catch (error) {
          console.error('Failed to reconnect:', error);
          // Keep trying to reconnect
          reconnectTimeoutRef.current = setTimeout(async () => {
            try {
              if (collaborationRef.current && mountedRef.current) {
                await collaborationRef.current.reconnect();
              }
              setIsReconnecting(false);
            } catch (error) {
              console.error('Failed to reconnect again:', error);
              setIsReconnecting(false);
            }
          }, 5000);
        }
      }, 2000);
    }
  });

  const handleVisibilityChangeRef = useRef<() => void>(() => {
    if (!collaborationRef.current || !mountedRef.current) return;
    
    if (document.visibilityState === 'visible' && collaborationRef.current.status === 'disconnected') {
      console.log('Tab became visible, reconnecting...');
      setIsReconnecting(true);
      collaborationRef.current.reconnect().then(() => {
        if (mountedRef.current) {
          setIsReconnecting(false);
        }
      }).catch((error: any) => {
        console.error('Failed to reconnect on visibility change:', error);
        if (mountedRef.current) {
          setIsReconnecting(false);
        }
      });
    }
  });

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
    console.log('Editor mounted, setting up with language:', language);
    
    // Clean up previous setup if it exists
    cleanup();
    
    editorRef.current = editor;
    monacoRef.current = monaco;
    
    // Store the model reference for cleanup
    modelRef.current = editor.getModel();
    
    // Set initial language
    if (modelRef.current) {
      monaco.editor.setModelLanguage(modelRef.current, mapLanguageToMonaco(language));
    }
    
    // Skip collaboration setup if in read-only mode
    if (readOnly) return;
    
    // Setup collaborative editing
    if (roomId && currentUser && setupMonacoCollaboration && !collaborationRef.current) {
      try {
        const collaboration = setupMonacoCollaboration(editor, roomId, {
          userId: currentUser.id,
          username: currentUser.email?.split('@')[0] || 'Anonymous',
          initialContent: initialCode,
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
      } catch (error) {
        console.error('Error setting up collaboration:', error);
        collaborationSetupDoneRef.current = false;
      }
    }
  }, [roomId, currentUser, readOnly, initialCode, language, cleanup]);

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
    mountedRef.current = true;
    
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, [cleanup]);

  // Update editor content when language or starter code changes
  useEffect(() => {
    if (!editorRef.current || !mountedRef.current) return;
    
    const languageChanged = language !== prevLanguageRef.current;
    const starterCodeChanged = starterCode !== prevStarterCodeRef.current;
    
    if (languageChanged) {
      console.log('Language changed, updating editor...');
      if (monacoRef.current && modelRef.current) {
        monacoRef.current.editor.setModelLanguage(modelRef.current, mapLanguageToMonaco(language));
      }
      prevLanguageRef.current = language;
    }
    
    if (starterCodeChanged && !collaborationRef.current) {
      console.log('Starter code changed, updating editor...');
      editorRef.current.setValue(starterCode);
      prevStarterCodeRef.current = starterCode;
    }
  }, [language, starterCode]);

  // Memoize the Editor component
  const editorComponent = useMemo(() => (
    <Editor
      height="100%"
      defaultLanguage={mapLanguageToMonaco(language)}
      defaultValue={initialCode}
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
      }}
    />
  ), [language, initialCode, handleEditorDidMount, handleChange, readOnly]);

  const enhancedUsers = useMemo(() => connectedUsers.map(user => ({
    ...user,
    active: true,
    lastActive: new Date().toISOString()
  })), [connectedUsers]);

  return (
    <div className="h-full w-full relative">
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