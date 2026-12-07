// Server-side judge entry point (used by /api/run). Never import this from client code:
// it bundles the hidden tests.
import { Script } from 'node:vm';
import { transform } from 'sucrase';
import testsData from '@/data/generated/tests.json';
import { SPECS } from '@/data/problems/index.mjs';
import { clone, parseSig, runReference } from '@/data/problems/_lib.mjs';
import type { LangId, Signature } from '../languages';
import { resultType } from '../languages';
import { execute } from './exec';
import { buildProgram, buildStdin } from './harness';
import { judge, type CompareMode, type JudgeResult } from './judge';

interface Spec {
  slug: string;
  sig: string;
  compare?: CompareMode;
  check?: (args: unknown[], got: unknown, expected: unknown) => boolean;
  solve: (...args: unknown[]) => unknown;
}

interface TestData {
  samples: number;
  tests: unknown[][];
  expected: unknown[];
}

const SPEC_MAP = new Map<string, Spec>((SPECS as Spec[]).map((s) => [s.slug, s]));
const TESTS = testsData as unknown as Record<string, TestData>;

export const MAX_CUSTOM_TESTS = 5;
const MAX_CUSTOM_BYTES = 20_000;

export class JudgeInputError extends Error {}

function syntaxMessage(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  // V8 puts "solution:LINE\n<code>\n   ^^^\n\nSyntaxError: ..." at the top of the stack
  const stack = e.stack ?? '';
  const head = stack.split('\n    at ')[0].trim();
  if (head.startsWith('solution:')) return head.replace(/^solution:(\d+)/, 'Line $1:');
  return `${e.name}: ${e.message}`;
}

export function problemExists(slug: string): boolean {
  return SPEC_MAP.has(slug) && !!TESTS[slug];
}

export interface RunOutput extends JudgeResult {
  mode: 'run' | 'submit';
  sampleCount: number;
}

export async function runJudge(input: {
  slug: string;
  language: LangId;
  code: string;
  mode: 'run' | 'submit';
  customTests?: unknown[][];
}): Promise<RunOutput> {
  const spec = SPEC_MAP.get(input.slug);
  const data = TESTS[input.slug];
  if (!spec || !data) throw new JudgeInputError('Unknown problem');
  const sig = parseSig(spec.sig) as Signature;

  let tests: unknown[][];
  let expected: unknown[];
  if (input.mode === 'submit') {
    tests = data.tests;
    expected = data.expected;
  } else {
    tests = data.tests.slice(0, data.samples);
    expected = data.expected.slice(0, data.samples);
    for (const custom of (input.customTests ?? []).slice(0, MAX_CUSTOM_TESTS)) {
      if (!Array.isArray(custom) || custom.length !== sig.params.length) {
        throw new JudgeInputError(`Each custom test needs ${sig.params.length} value(s): ${sig.params.map((p) => p.name).join(', ')}`);
      }
      if (JSON.stringify(custom).length > MAX_CUSTOM_BYTES) throw new JudgeInputError('Custom test is too large');
      let answer: unknown;
      try {
        answer = runReference(spec, sig, clone(custom));
      } catch {
        throw new JudgeInputError('Custom test has values of the wrong type or outside the constraints');
      }
      tests = [...tests, custom];
      expected = [...expected, answer];
    }
  }

  // TypeScript is turned into modern JavaScript here (types removed, line numbers kept), so every
  // runner executes it the same way. Type errors are shown by the editor itself.
  let runLang = input.language;
  let userCode = input.code;
  if (input.language === 'typescript' || input.language === 'javascript') {
    try {
      if (input.language === 'typescript') {
        userCode = transform(input.code, { transforms: ['typescript'], disableESTransforms: true }).code;
        runLang = 'javascript';
      }
      // Parse only (nothing runs) so syntax errors come back as compile errors with the right line
      new Script(userCode, { filename: 'solution' });
    } catch (e) {
      return {
        verdict: 'compile_error',
        passed: 0,
        total: tests.length,
        cases: [],
        compileError: syntaxMessage(e),
        durationMs: 0,
        mode: input.mode,
        sampleCount: data.samples,
      };
    }
  }

  const source = buildProgram(runLang, sig, userCode);
  const stdin = buildStdin(sig, tests);
  const exec = await execute(runLang, source, stdin);
  const result = judge({
    exec,
    tests,
    expected,
    mode: spec.check ? 'check' : spec.compare ?? 'exact',
    resultType: resultType(sig),
    check: spec.check,
    stopAtFirstFailure: input.mode === 'submit',
  });

  if (input.mode === 'submit') {
    // Do not reveal hidden tests that passed; show only the first failing one
    result.cases = result.cases.filter((c) => c.status !== 'passed');
  }
  return { ...result, mode: input.mode, sampleCount: data.samples };
}
