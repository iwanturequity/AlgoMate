// Stack, monotonic stack & binary search
const balanced = (r, pairs) => {
  let s = '', open = 0, left = pairs;
  while (left > 0 || open > 0) {
    if (left > 0 && (open === 0 || r.bool())) { s += '('; open++; left--; } else { s += ')'; open--; }
  }
  return s;
};
const rotate = (a, k) => (a.length ? [...a.slice(k % a.length), ...a.slice(0, k % a.length)] : a);
const noEqualNeighbours = (r, n, lo, hi) => {
  const a = [r.int(lo, hi)];
  while (a.length < n) { const v = r.int(lo, hi); if (v !== a[a.length - 1]) a.push(v); }
  return a;
};
const sortedMatrix = (r, m, n) => {
  const mat = [];
  for (let i = 0; i < m; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      const up = i ? mat[i - 1][j] : -50, left = j ? row[j - 1] : -50;
      row.push(Math.max(up, left) + r.int(0, 4));
    }
    mat.push(row);
  }
  return mat;
};

export default [
  // ----------------------------------------------------------------- stack
  {
    slug: 'valid-parentheses', title: 'Valid Parentheses', difficulty: 'easy', topics: ['Stack', 'String'],
    sig: 'isValid(s: string): bool',
    description: '`s` contains only the characters `()[]{}`. It is valid when every opening bracket is closed by the same type of bracket in the correct order. Return whether `s` is valid.',
    constraints: ['1 ≤ s.length ≤ 10⁴'],
    examples: [['()'], ['()[]{}'], ['(]'], ['([)]']],
    gen: (r) => {
      if (r.bool(0.4)) return [r.str(r.int(1, 20), '()[]{}')];
      const st = []; let s = '', left = r.int(1, 30);
      while (left || st.length) {
        if (left && (!st.length || r.bool())) { const k = r.int(0, 2); s += '([{'[k]; st.push(k); left--; } else s += ')]}'[st.pop()];
      }
      if (r.bool(0.3)) { const i = r.int(0, s.length - 1); s = s.slice(0, i) + r.pick(['(', ')', '[', ']', '{', '}']) + s.slice(i + 1); }
      return [s];
    },
    solve(s) { const st = [], pair = { ')': '(', ']': '[', '}': '{' }; for (const c of s) { if ('([{'.includes(c)) st.push(c); else if (st.pop() !== pair[c]) return false; } return st.length === 0; },
  },
  {
    slug: 'evaluate-reverse-polish-notation', title: 'Evaluate Reverse Polish Notation', difficulty: 'medium', topics: ['Stack', 'Math'],
    sig: 'evalRPN(tokens: string[]): int',
    description: 'Evaluate an arithmetic expression written in Reverse Polish Notation. Operators are `+`, `-`, `*`, `/`; division truncates toward zero. The expression is always valid, never divides by zero, and every intermediate value fits in a 32-bit integer.',
    constraints: ['1 ≤ tokens.length ≤ 10⁴'],
    examples: [[['2', '1', '+', '3', '*']], [['4', '13', '5', '/', '+']], [['10', '6', '9', '3', '+', '-11', '*', '/', '*', '17', '+', '5', '+']]],
    gen: (r) => {
      const build = (d) => {
        if (d === 0 || r.bool(0.3)) { const v = r.int(-20, 20); return { t: [String(v)], v }; }
        const a = build(d - 1), b = build(d - 1);
        let op = r.pick(['+', '-', '*', '/']);
        if (op === '/' && b.v === 0) op = '+';
        if (op === '*' && Math.abs(a.v * b.v) > 1e6) op = '-';
        const v = op === '+' ? a.v + b.v : op === '-' ? a.v - b.v : op === '*' ? a.v * b.v : Math.trunc(a.v / b.v);
        return { t: [...a.t, ...b.t, op], v };
      };
      return [build(r.int(1, 6)).t];
    },
    solve(tokens) { const st = []; for (const t of tokens) { if ('+-*/'.includes(t) && t.length === 1) { const b = st.pop(), a = st.pop(); st.push(t === '+' ? a + b : t === '-' ? a - b : t === '*' ? a * b : Math.trunc(a / b)); } else st.push(Number(t)); } return st[0] + 0; },
  },
  {
    slug: 'daily-temperatures', title: 'Daily Temperatures', difficulty: 'medium', topics: ['Stack', 'Monotonic Stack'],
    sig: 'dailyTemperatures(temperatures: int[]): int[]',
    description: 'For each day, return how many days you must wait for a warmer temperature. Use `0` when no warmer day comes.',
    constraints: ['1 ≤ n ≤ 10⁵', '30 ≤ temperatures[i] ≤ 100'],
    examples: [[[73, 74, 75, 71, 69, 72, 76, 73]], [[30, 40, 50, 60]], [[30, 60, 90]]],
    gen: (r) => [r.arr(r.int(1, 2000), 30, 100)],
    solve(t) { const res = new Array(t.length).fill(0), st = []; for (let i = 0; i < t.length; i++) { while (st.length && t[st[st.length - 1]] < t[i]) { const j = st.pop(); res[j] = i - j; } st.push(i); } return res; },
  },
  {
    slug: 'car-fleet', title: 'Car Fleet', difficulty: 'medium', topics: ['Stack', 'Sorting', 'Monotonic Stack'],
    sig: 'carFleet(target: int, position: int[], speed: int[]): int',
    description: 'Cars drive toward `target` on a one-lane road. Car `i` starts at `position[i]` (all different) with speed `speed[i]`. A faster car that catches a slower one slows down and drives with it as one *fleet*. A car that catches a fleet exactly at the target joins it. How many fleets arrive?',
    constraints: ['1 ≤ n ≤ 10⁵', '0 ≤ position[i] < target ≤ 10⁶', '1 ≤ speed[i] ≤ 10⁶'],
    examples: [[12, [10, 8, 0, 5, 3], [2, 4, 1, 1, 3]], [10, [3], [3]], [100, [0, 2, 4], [4, 2, 1]]],
    gen: (r) => { const target = r.int(2, 1000); const n = r.int(1, Math.min(300, target)); return [target, r.distinct(n, 0, target - 1), r.arr(n, 1, 20)]; },
    solve(target, pos, sp) { const cars = pos.map((p, i) => [p, (target - p) / sp[i]]).sort((a, b) => b[0] - a[0]); let fleets = 0, cur = 0; for (const [, t] of cars) if (t > cur) { fleets++; cur = t; } return fleets; },
  },
  {
    slug: 'largest-rectangle-in-histogram', title: 'Largest Rectangle in Histogram', difficulty: 'hard', topics: ['Stack', 'Monotonic Stack'],
    sig: 'largestRectangleArea(heights: int[]): int',
    description: 'Bars of width 1 have the given heights. Return the area of the largest rectangle that fits inside the histogram.',
    constraints: ['1 ≤ n ≤ 10⁵', '0 ≤ heights[i] ≤ 10⁴'],
    examples: [[[2, 1, 5, 6, 2, 3]], [[2, 4]], [[1, 1, 1, 1]]],
    gen: (r) => [r.arr(r.int(1, 2000), 0, r.pick([5, 100, 10000]))],
    solve(h) { const st = []; let best = 0; for (let i = 0; i <= h.length; i++) { const cur = i === h.length ? 0 : h[i]; while (st.length && h[st[st.length - 1]] >= cur) { const top = h[st.pop()]; const left = st.length ? st[st.length - 1] + 1 : 0; best = Math.max(best, top * (i - left)); } st.push(i); } return best; },
  },
  {
    slug: 'next-greater-element-i', title: 'Next Greater Element I', difficulty: 'easy', topics: ['Stack', 'Hash Table', 'Monotonic Stack'],
    sig: 'nextGreaterElement(nums1: int[], nums2: int[]): int[]',
    description: '`nums2` has distinct values and `nums1` is a subset of it. For each `x` in `nums1`, find `x` in `nums2` and return the first greater value to its right, or `-1` if none.',
    constraints: ['1 ≤ nums1.length ≤ nums2.length ≤ 1000', '0 ≤ values ≤ 10⁴'],
    examples: [[[4, 1, 2], [1, 3, 4, 2]], [[2, 4], [1, 2, 3, 4]], [[1], [1]]],
    gen: (r) => { const b = r.distinct(r.int(1, 400), 0, 10000); return [r.shuffle(b).slice(0, r.int(1, b.length)), b]; },
    solve(a, b) { return a.map((x) => { const i = b.indexOf(x); for (let j = i + 1; j < b.length; j++) if (b[j] > x) return b[j]; return -1; }); },
  },
  {
    slug: 'next-greater-element-ii', title: 'Next Greater Element II', difficulty: 'medium', topics: ['Stack', 'Monotonic Stack'],
    sig: 'nextGreaterElements(nums: int[]): int[]',
    description: 'The array is circular (after the last element comes the first). For every element return the first greater value found by walking forward, or `-1`.',
    constraints: ['1 ≤ n ≤ 10⁴', '-10⁹ ≤ nums[i] ≤ 10⁹'],
    examples: [[[1, 2, 1]], [[1, 2, 3, 4, 3]], [[5, 5, 5]]],
    gen: (r) => [r.arr(r.int(1, 600), -50, 50)],
    solve(a) { const n = a.length; return a.map((x, i) => { for (let k = 1; k < n; k++) if (a[(i + k) % n] > x) return a[(i + k) % n]; return -1; }); },
  },
  {
    slug: 'remove-all-adjacent-duplicates-in-string', title: 'Remove All Adjacent Duplicates in String', difficulty: 'easy', topics: ['Stack', 'String'],
    sig: 'removeDuplicates(s: string): string',
    description: 'Repeatedly remove two adjacent equal letters until no such pair is left. Return the final string (it is unique).',
    constraints: ['1 ≤ s.length ≤ 10⁵', 'lowercase English letters'],
    examples: [['abbaca'], ['azxxzy'], ['aa']],
    gen: (r) => [r.str(r.int(1, 1000), r.pick(['ab', 'abc', 'abcd']))],
    solve(s) { const st = []; for (const c of s) st.length && st[st.length - 1] === c ? st.pop() : st.push(c); return st.join(''); },
  },
  {
    slug: 'asteroid-collision', title: 'Asteroid Collision', difficulty: 'medium', topics: ['Stack', 'Array', 'Simulation'],
    sig: 'asteroidCollision(asteroids: int[]): int[]',
    description: 'Each asteroid moves right (positive) or left (negative) at the same speed; the absolute value is its size. When two meet, the smaller explodes; equal sizes both explode. Asteroids moving the same way never meet. Return the asteroids left after all collisions.',
    constraints: ['2 ≤ n ≤ 10⁴', '-1000 ≤ asteroids[i] ≤ 1000', 'asteroids[i] ≠ 0'],
    examples: [[[5, 10, -5]], [[8, -8]], [[10, 2, -5]], [[-2, -1, 1, 2]]],
    gen: (r) => [Array.from({ length: r.int(2, 600) }, () => r.int(1, 30) * (r.bool() ? 1 : -1))],
    solve(a) { const st = []; for (const x of a) { let alive = true; while (alive && x < 0 && st.length && st[st.length - 1] > 0) { const top = st[st.length - 1]; if (top < -x) st.pop(); else { if (top === -x) st.pop(); alive = false; } } if (alive) st.push(x); } return st; },
  },
  {
    slug: 'decode-string', title: 'Decode String', difficulty: 'medium', topics: ['Stack', 'String', 'Recursion'],
    sig: 'decodeString(s: string): string',
    description: 'An encoded string uses the rule `k[text]`, meaning `text` repeated `k` times (rules can be nested). Digits only appear as repeat counts. Return the decoded string.',
    constraints: ['1 ≤ s.length ≤ 30', '1 ≤ k ≤ 300', 'the decoded length is at most 10⁵'],
    examples: [['3[a]2[bc]'], ['3[a2[c]]'], ['2[abc]3[cd]ef']],
    gen: (r) => {
      const build = (depth) => {
        let s = '';
        for (let i = r.int(1, 3); i > 0; i--) {
          if (depth > 0 && r.bool()) s += r.int(1, depth > 1 ? 4 : 9) + '[' + build(depth - 1) + ']';
          else s += r.str(r.int(1, 3), 'abc');
        }
        return s;
      };
      return [build(r.int(1, 3))];
    },
    solve(s) { let i = 0; const parse = () => { let res = ''; while (i < s.length && s[i] !== ']') { if (s[i] >= '0' && s[i] <= '9') { let k = 0; while (s[i] >= '0' && s[i] <= '9') k = k * 10 + Number(s[i++]); i++; const inner = parse(); i++; res += inner.repeat(k); } else res += s[i++]; } return res; }; return parse(); },
  },
  {
    slug: 'simplify-path', title: 'Simplify Path', difficulty: 'medium', topics: ['Stack', 'String'],
    sig: 'simplifyPath(path: string): string',
    description: 'Convert an absolute Unix-style path to its canonical form: it starts with one `/`, folders are separated by single slashes, there is no trailing slash, `.` means the current folder and `..` the parent (staying at root when already there). Any other name, such as `...`, is a normal folder name.',
    constraints: ['1 ≤ path.length ≤ 3000', 'path starts with /'],
    examples: [['/home/'], ['/home//foo/'], ['/a/./b/../../c/'], ['/../']],
    gen: (r) => { const parts = Array.from({ length: r.int(0, 10) }, () => r.pick(['a', 'b', 'home', '..', '.', '', '...', 'x_y', '..a'])); return ['/' + parts.join(r.pick(['/', '//'])) + (r.bool() ? '/' : '')]; },
    solve(p) { const st = []; for (const seg of p.split('/')) { if (seg === '' || seg === '.') continue; if (seg === '..') st.pop(); else st.push(seg); } return '/' + st.join('/'); },
  },
  {
    slug: 'stock-span', title: 'Stock Span', difficulty: 'medium', topics: ['Stack', 'Monotonic Stack'],
    sig: 'stockSpan(prices: int[]): int[]',
    description: 'The span of day `i` is the number of consecutive days ending at day `i` (including it) whose price is less than or equal to `prices[i]`. Return the span for every day.',
    constraints: ['1 ≤ n ≤ 10⁵', '1 ≤ prices[i] ≤ 10⁵'],
    examples: [[[100, 80, 60, 70, 60, 75, 85]], [[1, 2, 3]], [[5, 5, 5]]],
    gen: (r) => [r.arr(r.int(1, 1500), 1, r.pick([10, 1000, 100000]))],
    solve(p) { return p.map((x, i) => { let j = i; while (j >= 0 && p[j] <= x) j--; return i - j; }); },
  },
  {
    slug: 'basic-calculator-ii', title: 'Basic Calculator II', difficulty: 'medium', topics: ['Stack', 'Math', 'String'],
    sig: 'calculate(s: string): int',
    description: 'Evaluate an expression of non-negative integers, `+ - * /` and spaces, with the usual precedence (`*` and `/` before `+` and `-`). Integer division truncates toward zero. Do not use a built-in `eval`. The expression is valid and every intermediate value fits in 32 bits.',
    constraints: ['1 ≤ s.length ≤ 3·10⁵'],
    examples: [['3+2*2'], [' 3/2 '], [' 3+5 / 2 '], ['14-3/2']],
    gen: (r) => {
      const n = r.int(1, 12); let term = r.int(0, 100); let s = String(term);
      for (let i = 1; i < n; i++) {
        let op = r.pick(['+', '-', '*', '/']); const v = op === '/' ? r.int(1, 20) : r.int(0, 100);
        if (op === '*' && term * v > 1e6) op = '+';
        term = op === '*' ? term * v : op === '/' ? Math.floor(term / v) : v;
        s += (r.bool() ? ' ' : '') + op + (r.bool() ? ' ' : '') + v;
      }
      return [r.bool(0.3) ? ` ${s} ` : s];
    },
    solve(s) { const st = []; let num = 0, op = '+'; for (let i = 0; i <= s.length; i++) { const c = s[i]; if (c >= '0' && c <= '9') { num = num * 10 + (c.charCodeAt(0) - 48); continue; } if (c === ' ') continue; if (op === '+') st.push(num); else if (op === '-') st.push(-num); else if (op === '*') st.push(st.pop() * num); else st.push(Math.trunc(st.pop() / num)); op = c; num = 0; } return st.reduce((a, b) => a + b, 0) + 0; },
  },
  {
    slug: 'remove-k-digits', title: 'Remove K Digits', difficulty: 'medium', topics: ['Stack', 'Greedy', 'Monotonic Stack'],
    sig: 'removeKdigits(num: string, k: int): string',
    description: 'Remove exactly `k` digits from the number `num` so that the result is as small as possible. Return it without leading zeros (`"0"` if nothing is left).',
    constraints: ['1 ≤ k ≤ num.length ≤ 10⁵', 'num has no leading zeros except "0" itself'],
    examples: [['1432219', 3], ['10200', 1], ['10', 2]],
    gen: (r) => { const len = r.int(1, 200); const num = len === 1 ? r.str(1, '0123456789') : r.str(1, '123456789') + r.str(len - 1, r.pick(['0123456789', '019', '10'])); return [num, r.int(1, num.length)]; },
    solve(num, k) { const st = []; for (const c of num) { while (k > 0 && st.length && st[st.length - 1] > c) { st.pop(); k--; } st.push(c); } while (k-- > 0) st.pop(); return st.join('').replace(/^0+/, '') || '0'; },
  },
  {
    slug: 'sum-of-subarray-minimums', title: 'Sum of Subarray Minimums', difficulty: 'medium', topics: ['Stack', 'Monotonic Stack', 'Dynamic Programming'],
    sig: 'sumSubarrayMins(arr: int[]): int',
    description: 'Return the sum of `min(b)` over every contiguous subarray `b` of `arr`, modulo `10⁹ + 7`.',
    constraints: ['1 ≤ n ≤ 3·10⁴', '1 ≤ arr[i] ≤ 3·10⁴'],
    examples: [[[3, 1, 2, 4]], [[11, 81, 94, 43, 3]], [[1]]],
    gen: (r) => [r.arr(r.int(1, 2000), 1, 30000)],
    solve(a) { const M = 1e9 + 7, n = a.length, left = [], right = [], st = []; for (let i = 0; i < n; i++) { while (st.length && a[st[st.length - 1]] > a[i]) st.pop(); left[i] = st.length ? i - st[st.length - 1] : i + 1; st.push(i); } st.length = 0; for (let i = n - 1; i >= 0; i--) { while (st.length && a[st[st.length - 1]] >= a[i]) st.pop(); right[i] = st.length ? st[st.length - 1] - i : n - i; st.push(i); } let s = 0; for (let i = 0; i < n; i++) s = (s + ((a[i] * left[i]) % M) * right[i]) % M; return s; },
  },
  {
    slug: 'maximal-rectangle', title: 'Maximal Rectangle', difficulty: 'hard', topics: ['Stack', 'Matrix', 'Dynamic Programming'],
    sig: 'maximalRectangle(matrix: string[][]): int',
    description: 'The grid holds `"0"` and `"1"` characters. Return the area of the largest rectangle containing only `"1"`s.',
    constraints: ['1 ≤ rows, cols ≤ 200'],
    examples: [[[['1', '0', '1', '0', '0'], ['1', '0', '1', '1', '1'], ['1', '1', '1', '1', '1'], ['1', '0', '0', '1', '0']]], [[['0']]], [[['1']]]],
    gen: (r) => [r.grid(r.int(1, 40), r.int(1, 40), '01', [1, r.pick([1, 3, 8])]).map((row) => row.split(''))],
    solve(m) { const cols = m[0].length, h = new Array(cols).fill(0); let best = 0; for (const row of m) { for (let j = 0; j < cols; j++) h[j] = row[j] === '1' ? h[j] + 1 : 0; const st = []; for (let i = 0; i <= cols; i++) { const cur = i === cols ? 0 : h[i]; while (st.length && h[st[st.length - 1]] >= cur) { const top = h[st.pop()]; const left = st.length ? st[st.length - 1] + 1 : 0; best = Math.max(best, top * (i - left)); } st.push(i); } } return best; },
  },
  {
    slug: 'longest-valid-parentheses', title: 'Longest Valid Parentheses', difficulty: 'hard', topics: ['Stack', 'String', 'Dynamic Programming'],
    sig: 'longestValidParentheses(s: string): int',
    description: 'Return the length of the longest contiguous substring of `s` that is a well-formed parentheses string.',
    constraints: ['0 ≤ s.length ≤ 3·10⁴', 's[i] is ( or )'],
    examples: [['(()'], [')()())'], ['']],
    gen: (r) => [r.bool(0.3) ? balanced(r, r.int(1, 30)) + r.str(r.int(0, 3), '()') : r.str(r.int(0, 600), '()')],
    solve(s) { const st = [-1]; let best = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') st.push(i); else { st.pop(); if (!st.length) st.push(i); else best = Math.max(best, i - st[st.length - 1]); } } return best; },
  },
  {
    slug: 'minimum-remove-to-make-valid-parentheses', title: 'Minimum Remove to Make Valid Parentheses', difficulty: 'medium', topics: ['Stack', 'String'],
    sig: 'minRemoveToMakeValid(s: string): string',
    description: '`s` contains lowercase letters and parentheses. Remove the minimum number of parentheses so the result is valid (every `(` has a matching `)` after it) and return it. Any correct answer is accepted.',
    constraints: ['1 ≤ s.length ≤ 10⁵'],
    examples: [['lee(t(c)o)de)'], ['a)b(c)d'], ['))((']],
    gen: (r) => [r.str(r.int(1, 300), r.pick(['ab()', '()', 'abc(()))']))],
    check: ([s], got, exp) => {
      if (typeof got !== 'string' || got.length !== exp.length) return false;
      let bal = 0; for (const c of got) { if (c === '(') bal++; else if (c === ')' && --bal < 0) return false; }
      if (bal) return false;
      let i = 0; for (const c of s) if (i < got.length && got[i] === c) i++;
      return i === got.length;
    },
    solve(s) { const a = s.split(''), st = []; a.forEach((c, i) => { if (c === '(') st.push(i); else if (c === ')') { if (st.length) st.pop(); else a[i] = ''; } }); for (const i of st) a[i] = ''; return a.join(''); },
  },
  {
    slug: 'score-of-parentheses', title: 'Score of Parentheses', difficulty: 'medium', topics: ['Stack', 'String'],
    sig: 'scoreOfParentheses(s: string): int',
    description: 'For a balanced parentheses string: `()` scores 1, `AB` scores `A + B`, and `(A)` scores `2 × A`. Return the score of `s`.',
    constraints: ['2 ≤ s.length ≤ 50', 's is balanced'],
    examples: [['()'], ['(())'], ['()()'], ['(()(()))']],
    gen: (r) => [balanced(r, r.int(1, 25))],
    solve(s) { const st = [0]; for (const c of s) { if (c === '(') st.push(0); else { const v = st.pop(); st[st.length - 1] += Math.max(2 * v, 1); } } return st[0]; },
  },
  {
    slug: 'baseball-game', title: 'Baseball Game', difficulty: 'easy', topics: ['Stack', 'Simulation'],
    sig: 'calPoints(operations: string[]): int',
    description: 'Keep a record of scores. Each operation is an integer (record it), `"+"` (record the sum of the previous two scores), `"D"` (record double the previous score) or `"C"` (remove the previous score). All operations are valid. Return the sum of the final record.',
    constraints: ['1 ≤ operations.length ≤ 1000', 'all values fit in 32 bits'],
    examples: [[['5', '2', 'C', 'D', '+']], [['5', '-2', '4', 'C', 'D', '9', '+', '+']], [['1', 'C']]],
    gen: (r) => {
      const ops = [], st = [];
      for (let i = r.int(1, 60); i > 0; i--) {
        const c = r.int(0, 9);
        const plus = st.length >= 2 ? st[st.length - 1] + st[st.length - 2] : null;
        const dbl = st.length ? 2 * st[st.length - 1] : null;
        if (c >= 5 && c < 7 && plus !== null && Math.abs(plus) < 1e8) { ops.push('+'); st.push(plus); }
        else if (c >= 7 && c < 9 && dbl !== null && Math.abs(dbl) < 1e8) { ops.push('D'); st.push(dbl); }
        else if (c === 9 && st.length) { ops.push('C'); st.pop(); }
        else { const v = r.int(-300, 300); ops.push(String(v)); st.push(v); }
      }
      return [ops];
    },
    solve(ops) { const st = []; for (const o of ops) { if (o === '+') st.push(st[st.length - 1] + st[st.length - 2]); else if (o === 'D') st.push(2 * st[st.length - 1]); else if (o === 'C') st.pop(); else st.push(Number(o)); } return st.reduce((a, b) => a + b, 0); },
  },
  {
    slug: 'make-the-string-great', title: 'Make The String Great', difficulty: 'easy', topics: ['Stack', 'String'],
    sig: 'makeGood(s: string): string',
    description: 'Repeatedly remove two adjacent characters that are the same letter in different cases (like `"aA"` or `"Aa"`). Return the final string.',
    constraints: ['1 ≤ s.length ≤ 100', 'upper and lowercase English letters'],
    examples: [['leEeetcode'], ['abBAcC'], ['s']],
    gen: (r) => [r.str(r.int(1, 100), r.pick(['aA', 'aAbB', 'abcABC']))],
    solve(s) { const st = []; for (const c of s) { const t = st[st.length - 1]; if (t && t !== c && t.toLowerCase() === c.toLowerCase()) st.pop(); else st.push(c); } return st.join(''); },
  },
  {
    slug: '132-pattern', title: '132 Pattern', difficulty: 'medium', topics: ['Stack', 'Monotonic Stack'],
    sig: 'find132pattern(nums: int[]): bool',
    description: 'Return `true` if there are indices `i < j < k` with `nums[i] < nums[k] < nums[j]`.',
    constraints: ['1 ≤ n ≤ 2·10⁵', '-10⁹ ≤ nums[i] ≤ 10⁹'],
    examples: [[[1, 2, 3, 4]], [[3, 1, 4, 2]], [[-1, 3, 2, 0]]],
    gen: (r) => [r.bool(0.4) ? r.sorted(r.int(1, 300), -1000, 1000).reverse().concat(r.arr(r.int(0, 2), -1000, 1000)) : r.arr(r.int(1, 300), -20, 20)],
    solve(a) { let third = -Infinity; const st = []; for (let i = a.length - 1; i >= 0; i--) { if (a[i] < third) return true; while (st.length && st[st.length - 1] < a[i]) third = st.pop(); st.push(a[i]); } return false; },
  },

  // --------------------------------------------------------- binary search
  {
    slug: 'binary-search', title: 'Binary Search', difficulty: 'easy', topics: ['Binary Search', 'Array'],
    sig: 'search(nums: int[], target: int): int',
    description: '`nums` is sorted in increasing order with distinct values. Return the index of `target`, or `-1` if it is not there. Aim for O(log n).',
    constraints: ['1 ≤ n ≤ 10⁴', '-10⁴ ≤ nums[i], target ≤ 10⁴'],
    examples: [[[-1, 0, 3, 5, 9, 12], 9], [[-1, 0, 3, 5, 9, 12], 2], [[5], 5]],
    gen: (r) => { const a = r.distinct(r.int(1, 2000), -10000, 10000).sort((x, y) => x - y); return [a, r.bool() ? r.pick(a) : r.int(-10000, 10000)]; },
    solve: (a, t) => a.indexOf(t),
  },
  {
    slug: 'search-insert-position', title: 'Search Insert Position', difficulty: 'easy', topics: ['Binary Search', 'Array'],
    sig: 'searchInsert(nums: int[], target: int): int',
    description: '`nums` is sorted with distinct values. Return the index of `target` if found, otherwise the index where it would be inserted to keep the order.',
    constraints: ['1 ≤ n ≤ 10⁴', '-10⁴ ≤ nums[i], target ≤ 10⁴'],
    examples: [[[1, 3, 5, 6], 5], [[1, 3, 5, 6], 2], [[1, 3, 5, 6], 7]],
    gen: (r) => { const a = r.distinct(r.int(1, 2000), -10000, 10000).sort((x, y) => x - y); return [a, r.bool() ? r.pick(a) : r.int(-10001, 10001)]; },
    solve(a, t) { let i = 0; while (i < a.length && a[i] < t) i++; return i; },
  },
  {
    slug: 'search-a-2d-matrix', title: 'Search a 2D Matrix', difficulty: 'medium', topics: ['Binary Search', 'Matrix'],
    sig: 'searchMatrix(matrix: int[][], target: int): bool',
    description: 'Each row of the matrix is sorted and the first value of each row is greater than the last value of the previous row. Return whether `target` is in the matrix, in O(log(m·n)).',
    constraints: ['1 ≤ m, n ≤ 100', '-10⁴ ≤ values ≤ 10⁴'],
    examples: [[[[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], 3], [[[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], 13], [[[1]], 1]],
    gen: (r) => { const m = r.int(1, 30), n = r.int(1, 30); const v = r.distinct(m * n, -10000, 10000).sort((a, b) => a - b); return [Array.from({ length: m }, (_, i) => v.slice(i * n, (i + 1) * n)), r.bool() ? r.pick(v) : r.int(-10001, 10001)]; },
    solve: (m, t) => m.some((row) => row.includes(t)),
  },
  {
    slug: 'koko-eating-bananas', title: 'Koko Eating Bananas', difficulty: 'medium', topics: ['Binary Search'],
    sig: 'minEatingSpeed(piles: int[], h: int): int',
    description: 'Koko eats bananas at speed `k` per hour: each hour she picks one pile and eats `k` bananas from it (or the whole pile if it has fewer). Return the minimum integer `k` that lets her finish all piles within `h` hours.',
    constraints: ['1 ≤ piles.length ≤ h ≤ 10⁹', '1 ≤ piles[i] ≤ 10⁶'],
    examples: [[[3, 6, 7, 11], 8], [[30, 11, 23, 4, 20], 5], [[30, 11, 23, 4, 20], 6]],
    gen: (r) => { const p = r.arr(r.int(1, 1000), 1, r.pick([100, 1000000])); return [p, p.length + r.int(0, r.pick([0, 10, 1000, 100000]))]; },
    solve(p, h) { let lo = 1, hi = Math.max(...p); while (lo < hi) { const k = Math.floor((lo + hi) / 2); let t = 0; for (const x of p) t += Math.ceil(x / k); if (t <= h) hi = k; else lo = k + 1; } return lo; },
  },
  {
    slug: 'find-minimum-in-rotated-sorted-array', title: 'Find Minimum in Rotated Sorted Array', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'findMin(nums: int[]): int',
    description: 'A sorted array of distinct values was rotated some number of times (e.g. `[0,1,2,4,5,6,7]` → `[4,5,6,7,0,1,2]`). Return its minimum in O(log n).',
    constraints: ['1 ≤ n ≤ 5000', '-5000 ≤ nums[i] ≤ 5000'],
    examples: [[[3, 4, 5, 1, 2]], [[4, 5, 6, 7, 0, 1, 2]], [[11, 13, 15, 17]]],
    gen: (r) => { const a = r.distinct(r.int(1, 2000), -5000, 5000).sort((x, y) => x - y); return [rotate(a, r.int(0, a.length - 1))]; },
    solve: (a) => Math.min(...a),
  },
  {
    slug: 'search-in-rotated-sorted-array', title: 'Search in Rotated Sorted Array', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'search(nums: int[], target: int): int',
    description: 'A sorted array of distinct values was rotated at an unknown pivot. Return the index of `target`, or `-1`, in O(log n).',
    constraints: ['1 ≤ n ≤ 5000', '-10⁴ ≤ nums[i], target ≤ 10⁴'],
    examples: [[[4, 5, 6, 7, 0, 1, 2], 0], [[4, 5, 6, 7, 0, 1, 2], 3], [[1], 0]],
    gen: (r) => { const a = r.distinct(r.int(1, 2000), -10000, 10000).sort((x, y) => x - y); const b = rotate(a, r.int(0, a.length - 1)); return [b, r.bool() ? r.pick(b) : r.int(-10000, 10000)]; },
    solve: (a, t) => a.indexOf(t),
  },
  {
    slug: 'find-first-and-last-position-of-element-in-sorted-array', title: 'Find First and Last Position of Element', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'searchRange(nums: int[], target: int): int[]',
    description: 'In the non-decreasing array `nums`, return `[first, last]` — the first and last index of `target` — or `[-1, -1]` if it does not occur. Aim for O(log n).',
    constraints: ['0 ≤ n ≤ 10⁵', '-10⁹ ≤ nums[i], target ≤ 10⁹'],
    examples: [[[5, 7, 7, 8, 8, 10], 8], [[5, 7, 7, 8, 8, 10], 6], [[], 0]],
    gen: (r) => { const a = r.sorted(r.int(0, 2000), -50, 50); return [a, a.length && r.bool(0.7) ? r.pick(a) : r.int(-55, 55)]; },
    solve: (a, t) => [a.indexOf(t), a.lastIndexOf(t)],
  },
  {
    slug: 'median-of-two-sorted-arrays', title: 'Median of Two Sorted Arrays', difficulty: 'hard', topics: ['Binary Search', 'Array', 'Divide and Conquer'],
    sig: 'findMedianSortedArrays(nums1: int[], nums2: int[]): double',
    description: 'Return the median of the two sorted arrays combined. The target complexity is O(log(m + n)). Answers within 10⁻⁵ are accepted.',
    constraints: ['0 ≤ m, n ≤ 1000', '1 ≤ m + n ≤ 2000', '-10⁶ ≤ values ≤ 10⁶'],
    examples: [[[1, 3], [2]], [[1, 2], [3, 4]], [[], [1]]],
    gen: (r) => { const m = r.int(0, 800); const n = r.int(m === 0 ? 1 : 0, 800); return [r.sorted(m, -1000000, 1000000), r.sorted(n, -1000000, 1000000)]; },
    solve(a, b) { const c = [...a, ...b].sort((x, y) => x - y), n = c.length; return n % 2 ? c[(n - 1) / 2] : (c[n / 2 - 1] + c[n / 2]) / 2; },
  },
  {
    slug: 'sqrtx', title: 'Sqrt(x)', difficulty: 'easy', topics: ['Binary Search', 'Math'],
    sig: 'mySqrt(x: int): int',
    description: 'Return the square root of the non-negative integer `x`, rounded down. Do not use a built-in power or square-root function.',
    constraints: ['0 ≤ x ≤ 2³¹ − 1'],
    examples: [[4], [8], [0], [2147483647]],
    gen: (r) => [r.pick([() => r.int(0, 100), () => r.int(0, 2147483647), () => { const k = r.int(1, 46340); return k * k + r.int(-1, 1); }])()],
    solve(x) { let k = Math.floor(Math.sqrt(x)); while (k * k > x) k--; while ((k + 1) * (k + 1) <= x) k++; return k; },
  },
  {
    slug: 'valid-perfect-square', title: 'Valid Perfect Square', difficulty: 'easy', topics: ['Binary Search', 'Math'],
    sig: 'isPerfectSquare(num: int): bool',
    description: 'Return `true` if `num` is the square of an integer. Do not use a built-in square-root function.',
    constraints: ['1 ≤ num ≤ 2³¹ − 1'],
    examples: [[16], [14], [1]],
    gen: (r) => { const k = r.int(1, 46340); return [Math.max(1, r.bool() ? k * k : k * k + r.int(-2, 2))]; },
    solve: (n) => Number.isInteger(Math.sqrt(n)),
  },
  {
    slug: 'find-peak-element', title: 'Find Peak Element', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'findPeakElement(nums: int[]): int',
    description: 'A peak is an element strictly greater than its neighbours; positions outside the array count as −∞. Neighbouring values are never equal. Return the index of any peak, in O(log n).',
    constraints: ['1 ≤ n ≤ 1000', '-2³¹ ≤ nums[i] ≤ 2³¹ − 1', 'nums[i] ≠ nums[i + 1]'],
    examples: [[[1, 2, 3, 1]], [[1, 2, 1, 3, 5, 6, 4]], [[7]]],
    gen: (r) => [noEqualNeighbours(r, r.int(1, 1000), -100, 100)],
    check: ([a], i) => Number.isInteger(i) && i >= 0 && i < a.length && (i === 0 || a[i] > a[i - 1]) && (i === a.length - 1 || a[i] > a[i + 1]),
    solve(a) { let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < a[m + 1]) lo = m + 1; else hi = m; } return lo; },
  },
  {
    slug: 'capacity-to-ship-packages-within-d-days', title: 'Capacity To Ship Packages Within D Days', difficulty: 'medium', topics: ['Binary Search', 'Greedy'],
    sig: 'shipWithinDays(weights: int[], days: int): int',
    description: 'Packages must be shipped in the given order. Each day the ship is loaded with consecutive packages up to its capacity. Return the smallest capacity that ships everything within `days` days.',
    constraints: ['1 ≤ days ≤ weights.length ≤ 5·10⁴', '1 ≤ weights[i] ≤ 500'],
    examples: [[[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5], [[3, 2, 2, 4, 1, 4], 3], [[1, 2, 3, 1, 1], 4]],
    gen: (r) => { const w = r.arr(r.int(1, 1000), 1, 500); return [w, r.int(1, w.length)]; },
    solve(w, d) { let lo = Math.max(...w), hi = w.reduce((a, b) => a + b, 0); while (lo < hi) { const c = Math.floor((lo + hi) / 2); let need = 1, cur = 0; for (const x of w) { if (cur + x > c) { need++; cur = 0; } cur += x; } if (need <= d) hi = c; else lo = c + 1; } return lo; },
  },
  {
    slug: 'split-array-largest-sum', title: 'Split Array Largest Sum', difficulty: 'hard', topics: ['Binary Search', 'Dynamic Programming', 'Greedy'],
    sig: 'splitArray(nums: int[], k: int): int',
    description: 'Split `nums` into `k` non-empty contiguous parts so that the largest part sum is as small as possible. Return that smallest possible largest sum.',
    constraints: ['1 ≤ n ≤ 1000', '0 ≤ nums[i] ≤ 10⁶', '1 ≤ k ≤ min(50, n)'],
    examples: [[[7, 2, 5, 10, 8], 2], [[1, 2, 3, 4, 5], 2], [[1, 4, 4], 3]],
    gen: (r) => { const a = r.arr(r.int(1, 1000), 0, r.pick([10, 1000, 1000000])); return [a, r.int(1, Math.min(50, a.length))]; },
    solve(a, k) { let lo = Math.max(...a), hi = a.reduce((x, y) => x + y, 0); while (lo < hi) { const c = Math.floor((lo + hi) / 2); let parts = 1, cur = 0; for (const x of a) { if (cur + x > c) { parts++; cur = 0; } cur += x; } if (parts <= k) hi = c; else lo = c + 1; } return lo; },
  },
  {
    slug: 'single-element-in-a-sorted-array', title: 'Single Element in a Sorted Array', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'singleNonDuplicate(nums: int[]): int',
    description: 'In the sorted array every value appears exactly twice except one value that appears once. Return it in O(log n) time and O(1) space.',
    constraints: ['1 ≤ n ≤ 10⁵ (n is odd)', '0 ≤ nums[i] ≤ 10⁵'],
    examples: [[[1, 1, 2, 3, 3, 4, 4, 8, 8]], [[3, 3, 7, 7, 10, 11, 11]], [[5]]],
    gen: (r) => { const v = r.distinct(r.int(1, 800), 0, 100000).sort((a, b) => a - b); const s = r.int(0, v.length - 1); return [v.flatMap((x, i) => (i === s ? [x] : [x, x]))]; },
    solve: (a) => a.reduce((x, y) => x ^ y, 0),
  },
  {
    slug: 'search-a-2d-matrix-ii', title: 'Search a 2D Matrix II', difficulty: 'medium', topics: ['Binary Search', 'Matrix', 'Divide and Conquer'],
    sig: 'searchMatrix(matrix: int[][], target: int): bool',
    description: 'Every row is sorted left to right and every column is sorted top to bottom. Return whether `target` is in the matrix.',
    constraints: ['1 ≤ m, n ≤ 300', '-10⁹ ≤ values ≤ 10⁹'],
    examples: [[[[1, 4, 7, 11, 15], [2, 5, 8, 12, 19], [3, 6, 9, 16, 22], [10, 13, 14, 17, 24], [18, 21, 23, 26, 30]], 5], [[[1, 4, 7, 11, 15], [2, 5, 8, 12, 19], [3, 6, 9, 16, 22], [10, 13, 14, 17, 24], [18, 21, 23, 26, 30]], 20], [[[-5]], -5]],
    gen: (r) => { const m = sortedMatrix(r, r.int(1, 30), r.int(1, 30)); return [m, r.bool() ? r.pick(r.pick(m)) : r.int(-60, 250)]; },
    solve: (m, t) => m.some((row) => row.includes(t)),
  },
  {
    slug: 'find-k-closest-elements', title: 'Find K Closest Elements', difficulty: 'medium', topics: ['Binary Search', 'Two Pointers', 'Sorting'],
    sig: 'findClosestElements(arr: int[], k: int, x: int): int[]',
    description: 'From the sorted array `arr`, return the `k` values closest to `x`, sorted in increasing order. `a` is closer than `b` if `|a − x| < |b − x|`, or the distances are equal and `a < b`.',
    constraints: ['1 ≤ k ≤ arr.length ≤ 10⁴', '-10⁴ ≤ arr[i], x ≤ 10⁴'],
    examples: [[[1, 2, 3, 4, 5], 4, 3], [[1, 1, 2, 3, 4, 5], 4, -1], [[1, 3], 1, 2]],
    gen: (r) => { const a = r.sorted(r.int(1, 1500), -1000, 1000); return [a, r.int(1, a.length), r.int(-1100, 1100)]; },
    solve: (a, k, x) => a.slice().sort((p, q) => Math.abs(p - x) - Math.abs(q - x) || p - q).slice(0, k).sort((p, q) => p - q),
  },
  {
    slug: 'minimum-number-of-days-to-make-m-bouquets', title: 'Minimum Number of Days to Make m Bouquets', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'minDays(bloomDay: int[], m: int, k: int): int',
    description: 'Flower `i` blooms on day `bloomDay[i]`. A bouquet needs `k` **adjacent** bloomed flowers, and each flower can be used once. Return the minimum day on which you can make `m` bouquets, or `-1` if it is impossible.',
    constraints: ['1 ≤ n ≤ 10⁵', '1 ≤ bloomDay[i] ≤ 10⁹', '1 ≤ m ≤ 10⁶', '1 ≤ k ≤ n'],
    examples: [[[1, 10, 3, 10, 2], 3, 1], [[1, 10, 3, 10, 2], 3, 2], [[7, 7, 7, 7, 12, 7, 7], 2, 3]],
    gen: (r) => { const b = r.arr(r.int(1, 500), 1, r.pick([20, 1000000000])); const k = r.int(1, Math.min(5, b.length)); return [b, r.int(1, Math.max(1, Math.floor(b.length / k) + r.int(-1, 1))), k]; },
    solve(b, m, k) { if (m * k > b.length) return -1; const can = (d) => { let made = 0, run = 0; for (const x of b) { if (x <= d) { if (++run === k) { made++; run = 0; } } else run = 0; } return made >= m; }; const days = [...new Set(b)].sort((x, y) => x - y); let lo = 0, hi = days.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (can(days[mid])) hi = mid; else lo = mid + 1; } return can(days[lo]) ? days[lo] : -1; },
  },
  {
    slug: 'find-smallest-letter-greater-than-target', title: 'Find Smallest Letter Greater Than Target', difficulty: 'easy', topics: ['Binary Search', 'Array'],
    sig: 'nextGreatestLetter(letters: string[], target: string): string',
    description: '`letters` is a sorted array of lowercase letters with at least two different letters. Return the smallest letter strictly greater than `target`; if there is none, return `letters[0]`.',
    constraints: ['2 ≤ letters.length ≤ 10⁴', 'target is a lowercase letter'],
    examples: [[['c', 'f', 'j'], 'a'], [['c', 'f', 'j'], 'c'], [['x', 'x', 'y', 'y'], 'z']],
    gen: (r) => { let l; do { l = r.str(r.int(2, 200), r.pick(['abcxyz', 'abcdefghijklmnopqrstuvwxyz'])).split('').sort(); } while (new Set(l).size < 2); return [l, r.str(1)]; },
    solve: (l, t) => l.find((c) => c > t) ?? l[0],
  },
  {
    slug: 'kth-smallest-element-in-a-sorted-matrix', title: 'Kth Smallest Element in a Sorted Matrix', difficulty: 'medium', topics: ['Binary Search', 'Heap', 'Matrix'],
    sig: 'kthSmallest(matrix: int[][], k: int): int',
    description: 'In the `n × n` matrix every row and column is sorted in increasing order. Return the `k`-th smallest value overall (counting duplicates).',
    constraints: ['1 ≤ n ≤ 300', '1 ≤ k ≤ n²'],
    examples: [[[[1, 5, 9], [10, 11, 13], [12, 13, 15]], 8], [[[-5]], 1], [[[1, 2], [1, 3]], 2]],
    gen: (r) => { const n = r.int(1, 30); return [sortedMatrix(r, n, n), r.int(1, n * n)]; },
    solve: (m, k) => m.flat().sort((a, b) => a - b)[k - 1],
  },
  {
    slug: 'search-in-rotated-sorted-array-ii', title: 'Search in Rotated Sorted Array II', difficulty: 'medium', topics: ['Binary Search', 'Array'],
    sig: 'search(nums: int[], target: int): bool',
    description: 'A non-decreasing array (duplicates allowed) was rotated at an unknown pivot. Return whether `target` is in it.',
    constraints: ['1 ≤ n ≤ 5000', '-10⁴ ≤ nums[i], target ≤ 10⁴'],
    examples: [[[2, 5, 6, 0, 0, 1, 2], 0], [[2, 5, 6, 0, 0, 1, 2], 3], [[1, 0, 1, 1, 1], 0]],
    gen: (r) => { const a = r.sorted(r.int(1, 1500), -30, 30); const b = rotate(a, r.int(0, a.length - 1)); return [b, r.int(-32, 32)]; },
    solve: (a, t) => a.includes(t),
  },
  {
    slug: 'find-minimum-in-rotated-sorted-array-ii', title: 'Find Minimum in Rotated Sorted Array II', difficulty: 'hard', topics: ['Binary Search', 'Array'],
    sig: 'findMin(nums: int[]): int',
    description: 'A non-decreasing array that may contain duplicates was rotated. Return its minimum, doing as few steps as possible.',
    constraints: ['1 ≤ n ≤ 5000', '-5000 ≤ nums[i] ≤ 5000'],
    examples: [[[1, 3, 5]], [[2, 2, 2, 0, 1]], [[3, 3, 1, 3]]],
    gen: (r) => { const a = r.sorted(r.int(1, 1500), -20, 20); return [rotate(a, r.int(0, a.length - 1))]; },
    solve: (a) => Math.min(...a),
  },
  {
    slug: 'arranging-coins', title: 'Arranging Coins', difficulty: 'easy', topics: ['Binary Search', 'Math'],
    sig: 'arrangeCoins(n: int): int',
    description: 'You build a staircase from `n` coins: row `i` needs exactly `i` coins. Return the number of complete rows.',
    constraints: ['1 ≤ n ≤ 2³¹ − 1'],
    examples: [[5], [8], [1], [2147483647]],
    gen: (r) => [r.pick([() => r.int(1, 100), () => r.int(1, 2147483647)])()],
    solve(n) { let k = Math.floor((Math.sqrt(8 * n + 1) - 1) / 2); while ((k * (k + 1)) / 2 > n) k--; while (((k + 1) * (k + 2)) / 2 <= n) k++; return k; },
  },
];
