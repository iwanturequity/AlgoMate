import { NextResponse } from 'next/server';
import { executeCode } from '@/lib/piston';
import { CodeExecution } from '@/types/index';

const MAX_CODE_SIZE = 50000; // 50KB max code size for security

// List of allowed languages
const ALLOWED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'cpp',
  'go',
  'rust',
];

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
        { error: 'Code and language are required' },
        { status: 400 }
      );
    }
    
    try {
      // First try with our executeCode function
      const result = await executeCode(data);
      return NextResponse.json(result);
    } catch (error) {
      console.log('executeCode failed, trying direct API call:', error);
      
      // If that fails, try a direct API call
      try {
        const directResult = await directPistonCall(data);
        return NextResponse.json(directResult);
      } catch (directError) {
        console.error('Both execution methods failed:', directError);
        return NextResponse.json(
          { 
            output: '',
            error: `Code execution failed: ${directError instanceof Error ? directError.message : String(directError)}` 
          },
          { status: 500 }
        );
      }
    }
  } catch (error) {
    console.error('Error executing code:', error);
    
    return NextResponse.json(
      { 
        output: '',
        error: error instanceof Error ? error.message : 'Unknown execution error' 
      },
      { status: 500 }
    );
  }
} 