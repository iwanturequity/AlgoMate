import { CodeExecution, CodeExecutionResult } from '@/types/index';

const PISTON_API_URL = process.env.PISTON_API_URL || 'https://emkc.org/api/v2/piston/execute';
const EXECUTION_TIMEOUT = 5000; // 5 seconds timeout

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

    // Create a timeout promise
    const timeoutPromise = new Promise<CodeExecutionResult>((_resolve, reject) => {
      setTimeout(() => reject(new Error('Execution timed out')), EXECUTION_TIMEOUT);
    });

    // Get runtime version information
    const runtimesPromise = fetch(`${PISTON_API_URL.replace('/execute', '/runtimes')}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      },
    });

    try {
      const runtimesResponse = await runtimesPromise;
      const runtimes = await runtimesResponse.json();
      console.log('Available runtimes:', runtimes);
    } catch (error) {
      console.warn('Could not fetch available runtimes:', error);
    }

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
          name: language === 'java' ? 'Main.java' : `code.${language}`,
          content: code
        }],
        stdin,
        args: [],
        compile_timeout: 10000, // 10s compile timeout
        run_timeout: 3000,      // 3s run timeout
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

    // Format result to match our interface
    return {
      stdout: result.run.stdout || '',
      stderr: result.run.stderr || (result.compile && result.compile.stderr ? result.compile.stderr : ''),
      output: result.run.stdout || result.run.stderr || '',
      code: result.run.code || 0,
      signal: result.run.signal || null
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