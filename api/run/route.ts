import { NextResponse } from 'next/server';
import { executeCode } from '@/lib/piston';
import { CodeExecution, CodeExecutionResult } from '@/types/index';

// Direct API call to the Piston API since we're having issues with the executeCode function
async function directPistonCall(data: CodeExecution) {
  const PISTON_API_URL = process.env.PISTON_API_URL || 'https://emkc.org/api/v2/piston/execute';
  
  // Map internal language names to Piston API language names
  const languageMap: Record<string, string> = {
    javascript: 'nodejs',
    typescript: 'typescript',
    python: 'python3',
    java: 'java',
    cpp: 'cpp',
    go: 'go',
    rust: 'rust',
    csharp: 'csharp',
    php: 'php',
    ruby: 'ruby'
  };
  
  const mappedLanguage = languageMap[data.language] || data.language;
  
  console.log(`Directly executing ${data.language} code using ${mappedLanguage} runtime`);
  
  try {
    const response = await fetch(PISTON_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        language: mappedLanguage,
        version: '0',
        files: [{
          name: data.language === 'java' ? 'Main.java' : `code.${data.language}`,
          content: data.code
        }],
        stdin: data.stdin || '',
        args: [],
        compile_timeout: 10000,
        run_timeout: 3000,
      })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error executing code: ${response.status} ${response.statusText} (${errorText})`);
    }
    
    const result = await response.json();
    
    return {
      output: result.run.stdout || '',
      error: result.run.stderr || (result.compile && result.compile.stderr ? result.compile.stderr : ''),
      runtime: `${result.run.time || 0}ms`
    };
  } catch (error) {
    console.error('Direct Piston API call error:', error);
    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const data: CodeExecution = await request.json();
    
    if (!data.code || !data.language) {
      return NextResponse.json(
        { 
          stdout: '',
          stderr: 'Code and language are required',
          output: 'Code and language are required',
          code: 400,
          signal: null
        },
        { status: 400 }
      );
    }
    
    console.log(`API: Executing ${data.language} code, length: ${data.code.length} chars`);
    
    try {
      // Execute the code using our piston library
      const result = await executeCode(data);
      return NextResponse.json(result);
    } catch (error) {
      console.error('Code execution error:', error);
      
      // Format the error as a CodeExecutionResult
      const errorResult: CodeExecutionResult = {
        stdout: '',
        stderr: error instanceof Error ? error.message : String(error),
        output: error instanceof Error ? error.message : String(error),
        code: 1,
        signal: null
      };
      
      return NextResponse.json(errorResult, { status: 500 });
    }
  } catch (error) {
    console.error('API request error:', error);
    
    // Format the error as a CodeExecutionResult
    const errorResult: CodeExecutionResult = {
      stdout: '',
      stderr: error instanceof Error ? error.message : 'Unknown error processing request',
      output: error instanceof Error ? error.message : 'Unknown error processing request',
      code: 1, 
      signal: null
    };
    
    return NextResponse.json(errorResult, { status: 500 });
  }
} 