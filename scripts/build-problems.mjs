// Builds the problem set from data/problems/*.mjs:
//  - runs every reference solution to compute expected answers
//  - validates signatures, sizes and uniqueness
//  - writes public/problems/*.json (statements), data/generated/tests.json (server-only tests)
//    and supabase/seed/problems.sql (metadata rows)
// Usage: node scripts/build-problems.mjs [--check]
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECS } from '../data/problems/index.mjs';
import { SUPPORTED_TYPES, clone, hashString, makeRng, parseSig, runReference } from '../data/problems/_lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const DEFAULT_RANDOM = 12;
const MAX_TEST_BYTES = 120_000;
const MAX_PROBLEM_BYTES = 450_000;

const errors = [];
const seen = new Set();
const index = [];
const tests = {};
const publicFiles = {};
let totalTests = 0;

SPECS.forEach((spec, position) => {
  const where = spec.slug || `#${position}`;
  try {
    for (const f of ['slug', 'title', 'difficulty', 'topics', 'sig', 'description', 'examples', 'solve']) {
      if (spec[f] === undefined) throw new Error(`missing ${f}`);
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(spec.slug)) throw new Error('bad slug');
    if (seen.has(spec.slug)) throw new Error('duplicate slug');
    seen.add(spec.slug);
    if (!['easy', 'medium', 'hard'].includes(spec.difficulty)) throw new Error('bad difficulty');
    const sig = parseSig(spec.sig);
    for (const p of sig.params) if (!SUPPORTED_TYPES.has(p.type)) throw new Error(`unsupported param type ${p.type}`);
    if (sig.returns !== 'void' && !SUPPORTED_TYPES.has(sig.returns)) throw new Error(`unsupported return ${sig.returns}`);
    if (sig.returns === 'void' && !(sig.outputArg < sig.params.length)) throw new Error('bad outputArg');

    const examples = spec.examples.map((e) => (Array.isArray(e) ? { args: e } : e));
    const rng = makeRng(hashString(spec.slug));
    const inputs = [];
    const keys = new Set();
    const push = (args, from) => {
      if (!Array.isArray(args) || args.length !== sig.params.length) {
        throw new Error(`${from}: expected ${sig.params.length} args, got ${JSON.stringify(args)?.slice(0, 80)}`);
      }
      const k = JSON.stringify(args);
      if (keys.has(k)) return false;
      keys.add(k);
      inputs.push(args);
      return true;
    };
    examples.forEach((e, i) => push(e.args, `example ${i}`));
    const sampleCount = inputs.length;
    (spec.tests || []).forEach((t, i) => push(t, `test ${i}`));
    if (spec.gen) {
      const want = spec.count ?? DEFAULT_RANDOM;
      let made = 0;
      let tries = 0;
      while (made < want && tries++ < want * 6) if (push(spec.gen(rng, made), 'gen')) made++;
    }

    const expected = inputs.map((args, i) => {
      const out = runReference(spec, sig, clone(args));
      if (out === undefined) throw new Error(`reference returned undefined on input ${i}`);
      const s = JSON.stringify(out);
      if (s === undefined || /NaN|Infinity/.test(s)) throw new Error(`bad reference output on input ${i}`);
      return out;
    });

    // custom checker must accept the reference answers
    if (spec.check) {
      inputs.forEach((args, i) => {
        if (!spec.check(clone(args), clone(expected[i]), clone(expected[i]))) {
          throw new Error(`check() rejects reference answer on input ${i}`);
        }
      });
    }

    let bytes = 0;
    inputs.forEach((args, i) => {
      const b = JSON.stringify(args).length + JSON.stringify(expected[i]).length;
      if (b > MAX_TEST_BYTES) throw new Error(`test ${i} too large (${b} bytes)`);
      bytes += b;
    });
    if (bytes > MAX_PROBLEM_BYTES) throw new Error(`tests too large (${bytes} bytes)`);
    if (inputs.length < 3) throw new Error(`only ${inputs.length} tests`);

    const compare = spec.check ? 'check' : spec.compare || 'exact';
    const named = (args) => Object.fromEntries(sig.params.map((p, i) => [p.name, args[i]]));
    publicFiles[spec.slug] = {
      slug: spec.slug,
      title: spec.title,
      difficulty: spec.difficulty,
      topics: spec.topics,
      description: spec.description.trim(),
      constraints: spec.constraints || [],
      hints: spec.hints || [],
      signature: sig,
      compare,
      examples: examples.map((e, i) => ({ input: named(inputs[i]), output: expected[i], explanation: e.explanation })),
    };
    tests[spec.slug] = { samples: sampleCount, tests: inputs, expected };
    index.push({ slug: spec.slug, title: spec.title, difficulty: spec.difficulty, topics: spec.topics, position });
    totalTests += inputs.length;
  } catch (e) {
    errors.push(`${where}: ${e.message}`);
  }
});

if (errors.length) {
  console.error(`\n${errors.length} problem(s) failed:\n` + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}

const byDiff = index.reduce((m, p) => ((m[p.difficulty] = (m[p.difficulty] || 0) + 1), m), {});
console.log(`OK: ${index.length} problems (${JSON.stringify(byDiff)}), ${totalTests} tests`);
if (checkOnly) process.exit(0);

// public statements
const pubDir = join(root, 'public', 'problems');
if (existsSync(pubDir)) rmSync(pubDir, { recursive: true });
mkdirSync(pubDir, { recursive: true });
writeFileSync(join(pubDir, 'index.json'), JSON.stringify(index));
for (const [slug, data] of Object.entries(publicFiles)) writeFileSync(join(pubDir, `${slug}.json`), JSON.stringify(data));

// server-only tests
mkdirSync(join(root, 'data', 'generated'), { recursive: true });
writeFileSync(join(root, 'data', 'generated', 'tests.json'), JSON.stringify(tests));

// SQL seed
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const rows = index.map(
  (p) => `  (${q(p.slug)}, ${q(p.title)}, ${q(p.difficulty)}, array[${p.topics.map(q).join(', ')}]::text[], ${p.position})`,
);
const sql = `-- Generated by scripts/build-problems.mjs. Do not edit by hand.
insert into public.problems (slug, title, difficulty, topics, position) values
${rows.join(',\n')}
on conflict (slug) do update set
  title = excluded.title, difficulty = excluded.difficulty, topics = excluded.topics, position = excluded.position;
delete from public.problems where slug not in (${index.map((p) => q(p.slug)).join(', ')})
  and not exists (select 1 from public.rooms r where r.problem_slug = problems.slug);
`;
mkdirSync(join(root, 'supabase', 'seed'), { recursive: true });
writeFileSync(join(root, 'supabase', 'seed', 'problems.sql'), sql);
console.log('wrote public/problems, data/generated/tests.json, supabase/seed/problems.sql');
