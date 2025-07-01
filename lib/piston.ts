import { CodeExecution, CodeExecutionResult } from '@/types/index';

const PISTON_API_URL = process.env.PISTON_API_URL || 'https://emkc.org/api/v2/piston/execute';
const EXECUTION_TIMEOUT = 8000; // 8 seconds timeout

// Map internal language names to Piston API language names
const languageMap: Record<string, string> = {
  javascript: 'nodejs',
  typescript: 'typescript',
  python: 'python3',
  java: 'java',
  cpp: 'cpp',
  c: 'c',
  go: 'go',
  rust: 'rust',
  csharp: 'csharp',
  php: 'php',
  ruby: 'ruby',
  kotlin: 'kotlin',
  swift: 'swift'
};

// Map file extensions for different languages
const fileExtensionMap: Record<string, string> = {
  javascript: 'js',
  nodejs: 'js',
  typescript: 'ts',
  python: 'py',
  python3: 'py',
  java: 'java',
  cpp: 'cpp',
  c: 'c',
  go: 'go',
  rust: 'rs',
  csharp: 'cs',
  php: 'php',
  ruby: 'rb',
  kotlin: 'kt',
  swift: 'swift'
};

// Map main file names for specific languages
const mainFileMap: Record<string, string> = {
  java: 'Main.java',
  kotlin: 'Main.kt'
};

/**
 * Execute code using the Piston API
 */
export async function executeCode(
  execution: CodeExecution
): Promise<CodeExecutionResult> {
  try {
    const { language, code, stdin = '' } = execution;
    const mappedLanguage = languageMap[language] || language;

    console.log(`Executing ${language} code using ${mappedLanguage} runtime`);

    // Determine file name based on language
    const extension = fileExtensionMap[language] || fileExtensionMap[mappedLanguage] || language;
    const fileName = mainFileMap[language] || mainFileMap[mappedLanguage] || `code.${extension}`;

    // Create a timeout promise
    const timeoutPromise = new Promise<CodeExecutionResult>((_resolve, reject) => {
      setTimeout(() => reject(new Error('Execution timed out')), EXECUTION_TIMEOUT);
    });

    // Create the API call promise
    const fetchPromise = fetch(PISTON_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        language: mappedLanguage,
        version: '0', // Use version 0 instead of * to avoid version compatibility issues
        files: [{
          name: fileName,
          content: code
        }],
        stdin,
        args: [],
        compile_timeout: 10000, // 10s compile timeout
        run_timeout: 5000,      // 5s run timeout
      })
    });

    // Race between API call and timeout
    const response = await Promise.race([fetchPromise, timeoutPromise]);
    
    if (!(response instanceof Response)) {
      throw new Error('Invalid response type');
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error executing code: ${response.statusText} (${errorText})`);
    }

    const result = await response.json();
    console.log('Piston API response:', result);

    // Handle Piston API response format
    if (result.error) {
      return {
        stdout: '',
        stderr: result.error,
        output: result.error,
        code: 1,
        signal: null
      };
    }

    // Combine compile and run output
    const compileStderr = result.compile?.stderr || '';
    const runStdout = result.run?.stdout || '';
    const runStderr = result.run?.stderr || '';
    
    // For compiled languages, show compile errors first
    const output = compileStderr 
      ? compileStderr 
      : (runStdout || runStderr);

    // Format result to match our interface
    return {
      stdout: runStdout,
      stderr: compileStderr || runStderr,
      output: output,
      code: result.run?.code || 0,
      signal: result.run?.signal || null
    };
  } catch (error) {
    console.error('Code execution error:', error);
    return {
      stdout: '',
      stderr: error instanceof Error ? error.message : 'Unknown execution error',
      output: error instanceof Error ? error.message : 'Unknown execution error',
      code: 1,
      signal: null
    };
  }
} 