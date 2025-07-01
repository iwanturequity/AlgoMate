'use client';

import React from 'react';
import { CodeExecutionResult } from '@/types/index';
import { Loader2, XCircle, CheckCircle, RefreshCw } from 'lucide-react';

interface CodeTerminalProps {
  result?: CodeExecutionResult;
  isRunning: boolean;
  height?: number;
  onClear?: () => void;
}

const CodeTerminal: React.FC<CodeTerminalProps> = ({ 
  result, 
  isRunning, 
  height = 200,
  onClear
}) => {
  // Handle terminal styling
  const getStatusIcon = () => {
    if (isRunning) {
      return <Loader2 className="h-4 w-4 animate-spin text-yellow-500" />;
    } else if (!result) {
      return null;
    } else if (result.code === 0) {
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    } else {
      return <XCircle className="h-4 w-4 text-red-500" />;
    }
  };

  const getStatusText = () => {
    if (isRunning) {
      return "Running code...";
    } else if (!result) {
      return "Terminal ready";
    } else if (result.code === 0) {
      return "Execution successful";
    } else {
      return "Execution failed";
    }
  };

  return (
    <div className="flex flex-col bg-gray-900 border border-gray-700 rounded-md overflow-hidden" style={{ height }}>
      {/* Terminal header */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-300 font-mono">
            {getStatusIcon()} {getStatusText()}
          </span>
        </div>
        <div className="flex items-center space-x-2">
          <button 
            onClick={onClear}
            className="text-gray-400 hover:text-gray-200 transition-colors"
            title="Clear terminal output"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      
      {/* Terminal content */}
      <div className="flex-1 p-3 font-mono text-sm overflow-auto">
        {isRunning ? (
          <div className="flex items-center justify-center h-full text-yellow-400">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <span>Executing code...</span>
          </div>
        ) : !result ? (
          <div className="text-gray-500">
            Click "Run Code" to see execution results
          </div>
        ) : (
          <div>
            {result.stdout && (
              <div className="text-green-400 whitespace-pre-wrap">
                {result.stdout}
              </div>
            )}
            {result.stderr && (
              <div className="text-red-400 whitespace-pre-wrap mt-2">
                {result.stderr}
              </div>
            )}
            <div className="text-gray-400 text-xs mt-4">
              Exit code: {result.code} {result.signal ? `(Signal: ${result.signal})` : ''}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CodeTerminal; 