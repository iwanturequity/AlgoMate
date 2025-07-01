'use client';

import { useState } from 'react';
import { Play, Loader2 } from 'lucide-react';
import { CodeExecutionResult, Language, LanguageString } from '@/types/index';

interface RunCodeButtonProps {
  code?: string;
  language: Language | LanguageString;
  onResult?: (result: CodeExecutionResult) => void;
  id?: string;
  isRunning?: boolean;
  onClick?: () => void;
  showLabel?: boolean;
}

export default function RunCodeButton({ 
  code, 
  language,
  onResult,
  id,
  isRunning: externalIsRunning,
  onClick,
  showLabel = true
}: RunCodeButtonProps) {
  const [internalIsRunning, setInternalIsRunning] = useState(false);
  
  // Use external isRunning state if provided, otherwise use internal state
  const isRunning = externalIsRunning !== undefined ? externalIsRunning : internalIsRunning;
  
  // Process language to ensure it's in the right format for the API
  const getLanguageId = () => {
    if (typeof language === 'string') {
      return language;
    }
    return language.id;
  };
  
  const runCode = async () => {
    // If onClick is provided, use that instead of the default implementation
    if (onClick) {
      onClick();
      return;
    }
    
    if (!code?.trim() || isRunning) return;
    
    setInternalIsRunning(true);
    
    try {
      // Create a timeout to handle API taking too long
      const timeoutPromise = new Promise<CodeExecutionResult>((_, reject) => {
        setTimeout(() => reject(new Error('Code execution timed out after 10 seconds')), 10000);
      });
      
      // Create the API request
      const apiPromise = fetch('/api/run/route', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
          language: getLanguageId(),
        }),
      }).then(res => {
        // Handle non-200 responses
        if (!res.ok) {
          throw new Error(`Error ${res.status}: ${res.statusText}`);
        }
        return res.json();
      });
      
      // Race between the API call and the timeout
      const result = await Promise.race([apiPromise, timeoutPromise]) as CodeExecutionResult;
      
      if (onResult) {
        onResult(result);
      }
    } catch (error) {
      console.error('Code execution error:', error);
      
      const errorResult: CodeExecutionResult = {
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Unknown execution error',
        output: error instanceof Error ? error.message : 'Unknown execution error',
        code: 1,
        signal: null
      };
      
      if (onResult) {
        onResult(errorResult);
      }
    } finally {
      setInternalIsRunning(false);
    }
  };
  
  return (
    <button 
      id={id}
      onClick={runCode}
      disabled={isRunning || (!onClick && !code?.trim())}
      className={`btn ${
        isRunning ? 'bg-gray-700 text-gray-300' : 'bg-green-600 hover:bg-green-700 text-white'
      } flex items-center gap-2`}
    >
      {isRunning ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {showLabel && "Running..."}
        </>
      ) : (
        <>
          <Play className="h-4 w-4" />
          {showLabel && "Run Code"}
        </>
      )}
    </button>
  );
} 