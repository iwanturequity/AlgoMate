// Backtracking
const PHONE = { 2: 'abc', 3: 'def', 4: 'ghi', 5: 'jkl', 6: 'mno', 7: 'pqrs', 8: 'tuv', 9: 'wxyz' };
const isPal = (s) => s === [...s].reverse().join('');
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const exist = (board, word) => {
  const m = board.length, n = board[0].length;
  const go = (i, j, k) => {
    if (k === word.length) return true;
    if (i < 0 || j < 0 || i >= m || j >= n || board[i][j] !== word[k]) return false;
    const c = board[i][j]; board[i][j] = '#';
    const ok = DIRS.some(([dx, dy]) => go(i + dx, j + dy, k + 1));
    board[i][j] = c;
    return ok;
  };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (go(i, j, 0)) return true;
  return false;
};
const randomPathWord = (r, board, len) => {
  const m = board.length, n = board[0].length;
  let i = r.int(0, m - 1), j = r.int(0, n - 1), w = board[i][j];
  const used = new Set([`${i},${j}`]);
  while (w.length < len) {
    const opts = DIRS.map(([dx, dy]) => [i + dx, j + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < m && b < n && !used.has(`${a},${b}`));
    if (!opts.length) break;
    [i, j] = r.pick(opts); used.add(`${i},${j}`); w += board[i][j];
  }
  return w;
};
const combos = (cands, target, reuse) => {
  const a = cands.slice().sort((x, y) => x - y), res = [], cur = [];
  const go = (start, rem) => {
    if (rem === 0) { res.push(cur.slice()); return; }
    for (let i = start; i < a.length && a[i] <= rem; i++) {
      if (!reuse && i > start && a[i] === a[i - 1]) continue;
      cur.push(a[i]); go(reuse ? i : i + 1, rem - a[i]); cur.pop();
    }
  };
  go(0, target);
  return res;
};
const queens = (n) => {
  const res = [], cols = [];
  const go = (row) => {
    if (row === n) { res.push(cols.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(n - c - 1))); return; }
    for (let c = 0; c < n; c++) if (cols.every((cc, rr) => cc !== c && Math.abs(cc - c) !== row - rr)) { cols.push(c); go(row + 1); cols.pop(); }
  };
  go(0);
  return res;
};

export default [
  {
    slug: 'subsets', title: 'Subsets', difficulty: 'medium', topics: ['Backtracking', 'Bit Manipulation', 'Array'],
    sig: 'subsets(nums: int[]): int[][]',
    description: 'The values in `nums` are distinct. Return every possible subset (the power set), without duplicate subsets, in any order.',
    constraints: ['1 ≤ nums.length ≤ 10', '-10 ≤ nums[i] ≤ 10', 'all values are distinct'],
    examples: [[[1, 2, 3]], [[0]], [[5, -1]]],
    compare: 'unordered-deep',
    gen: (r) => [r.distinct(r.int(1, 10), -10, 10)],
    solve(nums) { const res = []; for (let mask = 0; mask < 1 << nums.length; mask++) res.push(nums.filter((_, i) => mask >> i & 1)); return res; },
  },
  {
    slug: 'subsets-ii', title: 'Subsets II', difficulty: 'medium', topics: ['Backtracking', 'Bit Manipulation', 'Array'],
    sig: 'subsetsWithDup(nums: int[]): int[][]',
    description: '`nums` may contain duplicates. Return every possible subset without duplicate subsets (two subsets are the same if they contain the same values with the same counts), in any order.',
    constraints: ['1 ≤ nums.length ≤ 10', '-10 ≤ nums[i] ≤ 10'],
    examples: [[[1, 2, 2]], [[0]], [[4, 4, 4, 1, 4]]],
    compare: 'unordered-deep',
    gen: (r) => [r.arr(r.int(1, 10), -2, r.pick([0, 2, 5]))],
    solve(nums) { const a = nums.slice().sort((x, y) => x - y), res = [], cur = []; const go = (s) => { res.push(cur.slice()); for (let i = s; i < a.length; i++) { if (i > s && a[i] === a[i - 1]) continue; cur.push(a[i]); go(i + 1); cur.pop(); } }; go(0); return res; },
  },
  {
    slug: 'permutations', title: 'Permutations', difficulty: 'medium', topics: ['Backtracking', 'Array'],
    sig: 'permute(nums: int[]): int[][]',
    description: 'Given an array of distinct integers, return all possible orderings (permutations), in any order.',
    constraints: ['1 ≤ nums.length ≤ 6', '-10 ≤ nums[i] ≤ 10', 'all values are distinct'],
    examples: [[[1, 2, 3]], [[0, 1]], [[1]]],
    compare: 'unordered',
    gen: (r) => [r.distinct(r.int(1, 6), -10, 10)],
    solve(nums) { const res = []; const go = (cur, rest) => { if (!rest.length) { res.push(cur); return; } rest.forEach((x, i) => go([...cur, x], [...rest.slice(0, i), ...rest.slice(i + 1)])); }; go([], nums); return res; },
  },
  {
    slug: 'permutations-ii', title: 'Permutations II', difficulty: 'medium', topics: ['Backtracking', 'Array', 'Sorting'],
    sig: 'permuteUnique(nums: int[]): int[][]',
    description: '`nums` may contain duplicates. Return all **distinct** permutations, in any order.',
    constraints: ['1 ≤ nums.length ≤ 8', '-10 ≤ nums[i] ≤ 10'],
    examples: [[[1, 1, 2]], [[1, 2, 3]], [[2, 2]]],
    compare: 'unordered',
    gen: (r) => [r.arr(r.int(1, 7), 0, r.pick([1, 2, 3]))],
    solve(nums) { const a = nums.slice().sort((x, y) => x - y), used = new Array(a.length).fill(false), res = [], cur = []; const go = () => { if (cur.length === a.length) { res.push(cur.slice()); return; } for (let i = 0; i < a.length; i++) { if (used[i] || (i > 0 && a[i] === a[i - 1] && !used[i - 1])) continue; used[i] = true; cur.push(a[i]); go(); cur.pop(); used[i] = false; } }; go(); return res; },
  },
  {
    slug: 'combination-sum', title: 'Combination Sum', difficulty: 'medium', topics: ['Backtracking', 'Array'],
    sig: 'combinationSum(candidates: int[], target: int): int[][]',
    description: 'Return all unique combinations of `candidates` (distinct values) that add up to `target`. The same number may be used any number of times. Two combinations are different if the count of some number differs. Return them in any order.',
    constraints: ['1 ≤ candidates.length ≤ 30', '2 ≤ candidates[i] ≤ 40', '1 ≤ target ≤ 40', 'fewer than 150 combinations'],
    examples: [[[2, 3, 6, 7], 7], [[2, 3, 5], 8], [[2], 1]],
    compare: 'unordered-deep',
    gen: (r) => { for (;;) { const c = r.distinct(r.int(1, 10), 2, 40); const t = r.int(1, 40); if (combos(c, t, true).length < 150) return [c, t]; } },
    solve: (c, t) => combos(c, t, true),
  },
  {
    slug: 'combination-sum-ii', title: 'Combination Sum II', difficulty: 'medium', topics: ['Backtracking', 'Array'],
    sig: 'combinationSum2(candidates: int[], target: int): int[][]',
    description: 'Return all unique combinations of `candidates` that sum to `target`, where each candidate may be used **at most once** (the array may contain duplicate values). Do not return duplicate combinations. Any order is accepted.',
    constraints: ['1 ≤ candidates.length ≤ 100', '1 ≤ candidates[i] ≤ 50', '1 ≤ target ≤ 30'],
    examples: [[[10, 1, 2, 7, 6, 1, 5], 8], [[2, 5, 2, 1, 2], 5], [[3], 1]],
    compare: 'unordered-deep',
    gen: (r) => { for (;;) { const c = r.arr(r.int(1, 25), 1, r.pick([10, 30, 50])); const t = r.int(1, 30); if (combos(c, t, false).length < 300) return [c, t]; } },
    solve: (c, t) => combos(c, t, false),
  },
  {
    slug: 'combination-sum-iii', title: 'Combination Sum III', difficulty: 'medium', topics: ['Backtracking', 'Array'],
    sig: 'combinationSum3(k: int, n: int): int[][]',
    description: 'Find all combinations of `k` distinct numbers from `1` to `9` that add up to `n`. Return them in any order.',
    constraints: ['2 ≤ k ≤ 9', '1 ≤ n ≤ 60'],
    examples: [[3, 7], [3, 9], [4, 1]],
    compare: 'unordered-deep',
    gen: (r) => [r.int(2, 9), r.int(1, 45)],
    solve(k, n) { const res = []; for (let mask = 0; mask < 512; mask++) { const pick = []; for (let d = 0; d < 9; d++) if (mask >> d & 1) pick.push(d + 1); if (pick.length === k && pick.reduce((a, b) => a + b, 0) === n) res.push(pick); } return res; },
  },
  {
    slug: 'combinations', title: 'Combinations', difficulty: 'medium', topics: ['Backtracking'],
    sig: 'combine(n: int, k: int): int[][]',
    description: 'Return all combinations of `k` numbers chosen from `1..n`, in any order.',
    constraints: ['1 ≤ n ≤ 20', '1 ≤ k ≤ n'],
    examples: [[4, 2], [1, 1], [3, 3]],
    compare: 'unordered-deep',
    gen: (r) => { const n = r.int(1, 10); return [n, r.int(1, n)]; },
    solve(n, k) { const res = [], cur = []; const go = (s) => { if (cur.length === k) { res.push(cur.slice()); return; } for (let i = s; i <= n; i++) { cur.push(i); go(i + 1); cur.pop(); } }; go(1); return res; },
  },
  {
    slug: 'letter-combinations-of-a-phone-number', title: 'Letter Combinations of a Phone Number', difficulty: 'medium', topics: ['Backtracking', 'String', 'Hash Table'],
    sig: 'letterCombinations(digits: string): string[]',
    description: 'Each digit 2–9 maps to letters as on a phone keypad (2 → "abc", 3 → "def", …, 7 → "pqrs", 9 → "wxyz"). Return every letter string the digits could represent, in any order. Return an empty list for an empty input.',
    constraints: ['0 ≤ digits.length ≤ 4', 'digits[i] ∈ 2–9'],
    examples: [['23'], [''], ['2']],
    compare: 'unordered',
    gen: (r) => [r.str(r.int(0, 4), '23456789')],
    solve(d) { if (!d) return []; let res = ['']; for (const c of d) res = res.flatMap((p) => [...PHONE[c]].map((ch) => p + ch)); return res; },
  },
  {
    slug: 'generate-parentheses', title: 'Generate Parentheses', difficulty: 'medium', topics: ['Backtracking', 'String', 'Dynamic Programming'],
    sig: 'generateParenthesis(n: int): string[]',
    description: 'Return every well-formed string of `n` pairs of parentheses, in any order.',
    constraints: ['1 ≤ n ≤ 8'],
    examples: [[3], [1], [2]],
    compare: 'unordered',
    tests: [[4], [5], [6], [7], [8]],
    solve(n) { const res = []; const go = (s, open, close) => { if (s.length === 2 * n) { res.push(s); return; } if (open < n) go(s + '(', open + 1, close); if (close < open) go(s + ')', open, close + 1); }; go('', 0, 0); return res; },
  },
  {
    slug: 'palindrome-partitioning', title: 'Palindrome Partitioning', difficulty: 'medium', topics: ['Backtracking', 'String', 'Dynamic Programming'],
    sig: 'partition(s: string): string[][]',
    description: 'Split `s` into pieces so that every piece is a palindrome. Return every possible way to do it, in any order (each way lists the pieces from left to right).',
    constraints: ['1 ≤ s.length ≤ 16', 'lowercase English letters'],
    examples: [['aab'], ['a'], ['abba']],
    compare: 'unordered',
    gen: (r) => [r.str(r.int(1, 11), r.pick(['ab', 'abc', 'a']))],
    solve(s) { const res = [], cur = []; const go = (i) => { if (i === s.length) { res.push(cur.slice()); return; } for (let j = i + 1; j <= s.length; j++) { const p = s.slice(i, j); if (isPal(p)) { cur.push(p); go(j); cur.pop(); } } }; go(0); return res; },
  },
  {
    slug: 'word-search', title: 'Word Search', difficulty: 'medium', topics: ['Backtracking', 'Matrix', 'DFS'],
    sig: 'exist(board: string[][], word: string): bool',
    description: 'Return whether `word` can be spelled by a path of horizontally or vertically adjacent cells in the board, using each cell at most once.',
    constraints: ['1 ≤ m, n ≤ 6', '1 ≤ word.length ≤ 15', 'English letters'],
    examples: [[[['A', 'B', 'C', 'E'], ['S', 'F', 'C', 'S'], ['A', 'D', 'E', 'E']], 'ABCCED'], [[['A', 'B', 'C', 'E'], ['S', 'F', 'C', 'S'], ['A', 'D', 'E', 'E']], 'SEE'], [[['A', 'B', 'C', 'E'], ['S', 'F', 'C', 'S'], ['A', 'D', 'E', 'E']], 'ABCB']],
    gen: (r) => { const m = r.int(1, 6), n = r.int(1, 6); const b = r.grid(m, n, r.pick(['AB', 'ABC', 'ABCDEF'])).map((row) => row.split('')); return [b, r.bool(0.5) ? randomPathWord(r, b, r.int(1, 10)) : r.str(r.int(1, 8), 'ABC')]; },
    solve: (b, w) => exist(b, w),
  },
  {
    slug: 'word-search-ii', title: 'Word Search II', difficulty: 'hard', topics: ['Backtracking', 'Trie', 'Matrix'],
    sig: 'findWords(board: string[][], words: string[]): string[]',
    description: 'Return every word from `words` that can be spelled by a path of horizontally or vertically adjacent cells (each cell used at most once per word). Return the found words in any order, each once.',
    constraints: ['1 ≤ m, n ≤ 12', '1 ≤ words.length ≤ 3·10⁴', '1 ≤ words[i].length ≤ 10', 'words are distinct'],
    examples: [[[['o', 'a', 'a', 'n'], ['e', 't', 'a', 'e'], ['i', 'h', 'k', 'r'], ['i', 'f', 'l', 'v']], ['oath', 'pea', 'eat', 'rain']], [[['a', 'b'], ['c', 'd']], ['abcb']], [[['a']], ['a', 'b']]],
    compare: 'unordered',
    gen: (r) => { const m = r.int(1, 6), n = r.int(1, 6); const b = r.grid(m, n, r.pick(['abc', 'abcdef'])).map((row) => row.split('')); const words = new Set(); const want = r.int(1, 25); for (let t = 0; t < want * 3 && words.size < want; t++) words.add(r.bool(0.5) ? randomPathWord(r, b, r.int(1, 7)) : r.str(r.int(1, 5), 'abcd')); return [b, r.shuffle([...words])]; },
    solve: (b, words) => words.filter((w) => exist(b, w)),
  },
  {
    slug: 'n-queens', title: 'N-Queens', difficulty: 'hard', topics: ['Backtracking'],
    sig: 'solveNQueens(n: int): string[][]',
    description: 'Place `n` queens on an `n × n` chessboard so that no two attack each other. Return every distinct solution, in any order. Each solution is a list of rows, where `"Q"` is a queen and `"."` an empty square.',
    constraints: ['1 ≤ n ≤ 9'],
    examples: [[4], [1], [2]],
    compare: 'unordered',
    tests: [[3], [5], [6], [7], [8], [9]],
    solve: (n) => queens(n),
  },
  {
    slug: 'n-queens-ii', title: 'N-Queens II', difficulty: 'hard', topics: ['Backtracking'],
    sig: 'totalNQueens(n: int): int',
    description: 'Return the number of distinct ways to place `n` non-attacking queens on an `n × n` chessboard.',
    constraints: ['1 ≤ n ≤ 10'],
    examples: [[4], [1], [8]],
    tests: [[2], [3], [5], [6], [7], [9], [10]],
    solve: (n) => queens(n).length,
  },
  {
    slug: 'restore-ip-addresses', title: 'Restore IP Addresses', difficulty: 'medium', topics: ['Backtracking', 'String'],
    sig: 'restoreIpAddresses(s: string): string[]',
    description: 'Insert three dots into the digit string `s` to form valid IPv4 addresses: four numbers from 0 to 255 without leading zeros (except `0` itself). Return all possible addresses, in any order, without reordering or removing digits.',
    constraints: ['1 ≤ s.length ≤ 20', 's contains only digits'],
    examples: [['25525511135'], ['0000'], ['101023']],
    compare: 'unordered',
    gen: (r) => [r.bool(0.6) ? Array.from({ length: 4 }, () => String(r.pick([r.int(0, 9), r.int(10, 99), r.int(100, 255)]))).join('') : r.str(r.int(1, 14), r.pick(['0123456789', '0', '1'])) || '1'],
    solve(s) { const res = []; const ok = (p) => p.length > 0 && p.length <= 3 && (p === '0' || p[0] !== '0') && Number(p) <= 255; const go = (i, parts) => { if (parts.length === 4) { if (i === s.length) res.push(parts.join('.')); return; } for (let l = 1; l <= 3 && i + l <= s.length; l++) { const p = s.slice(i, i + l); if (ok(p)) go(i + l, [...parts, p]); } }; go(0, []); return res; },
  },
  {
    slug: 'letter-case-permutation', title: 'Letter Case Permutation', difficulty: 'medium', topics: ['Backtracking', 'String', 'Bit Manipulation'],
    sig: 'letterCasePermutation(s: string): string[]',
    description: 'You may change any letter in `s` to lowercase or uppercase. Return every string you can create, in any order.',
    constraints: ['1 ≤ s.length ≤ 12', 's contains letters and digits'],
    examples: [['a1b2'], ['3z4'], ['12']],
    compare: 'unordered',
    gen: (r) => [r.str(r.int(1, 10), r.pick(['ab12', 'aZ3', '0123456789xY']))],
    solve(s) { let res = ['']; for (const c of s) res = /[a-z]/i.test(c) ? res.flatMap((p) => [p + c.toLowerCase(), p + c.toUpperCase()]) : res.map((p) => p + c); return res; },
  },
  {
    slug: 'beautiful-arrangement', title: 'Beautiful Arrangement', difficulty: 'medium', topics: ['Backtracking', 'Bitmask', 'Dynamic Programming'],
    sig: 'countArrangement(n: int): int',
    description: 'A permutation `perm` of `1..n` (1-indexed) is beautiful if for every position `i`, `perm[i]` is divisible by `i` or `i` is divisible by `perm[i]`. Return the number of beautiful arrangements.',
    constraints: ['1 ≤ n ≤ 15'],
    examples: [[2], [1], [3]],
    tests: [[4], [5], [6], [7], [8], [9], [10], [11], [12]],
    solve(n) { const used = new Array(n + 1).fill(false); const go = (pos) => { if (pos > n) return 1; let c = 0; for (let v = 1; v <= n; v++) if (!used[v] && (v % pos === 0 || pos % v === 0)) { used[v] = true; c += go(pos + 1); used[v] = false; } return c; }; return go(1); },
  },
];
