// Extra smoke-test solutions that cover the remaining parameter/return types:
// string[][] in and in-place, double / double[] in, double[] out, string / bool / string[] out, in-place string[].
import type { LangId } from '../lib/languages';

export const TYPE_SOLUTIONS: Record<string, Partial<Record<LangId, string>>> = {
  'evaluate-division': {
    python: `class Solution:
    def calcEquation(self, equations: List[List[str]], values: List[float], queries: List[List[str]]) -> List[float]:
        g = defaultdict(dict)
        for (a, b), v in zip(equations, values):
            g[a][b] = v; g[b][a] = 1 / v
        def find(c, d):
            if c not in g or d not in g: return -1.0
            seen, st = {c: 1.0}, [c]
            while st:
                u = st.pop()
                if u == d: return seen[u]
                for w, x in g[u].items():
                    if w not in seen: seen[w] = seen[u] * x; st.append(w)
            return -1.0
        return [find(c, d) for c, d in queries]`,
    cpp: `class Solution {
public:
    vector<double> calcEquation(vector<vector<string>>& equations, vector<double>& values, vector<vector<string>>& queries) {
        unordered_map<string, vector<pair<string, double>>> g;
        for (size_t i = 0; i < equations.size(); i++) { g[equations[i][0]].push_back({equations[i][1], values[i]}); g[equations[i][1]].push_back({equations[i][0], 1 / values[i]}); }
        vector<double> res;
        for (auto& q : queries) {
            if (!g.count(q[0]) || !g.count(q[1])) { res.push_back(-1); continue; }
            unordered_map<string, double> seen{{q[0], 1}}; vector<string> st{q[0]}; double ans = -1;
            while (!st.empty()) { string u = st.back(); st.pop_back(); if (u == q[1]) { ans = seen[u]; break; } for (auto& [w, x] : g[u]) if (!seen.count(w)) { seen[w] = seen[u] * x; st.push_back(w); } }
            res.push_back(ans);
        }
        return res;
    }
};`,
    java: `import java.util.*;
class Solution {
    public double[] calcEquation(String[][] equations, double[] values, String[][] queries) {
        Map<String, Map<String, Double>> g = new HashMap<>();
        for (int i = 0; i < equations.length; i++) {
            g.computeIfAbsent(equations[i][0], k -> new HashMap<>()).put(equations[i][1], values[i]);
            g.computeIfAbsent(equations[i][1], k -> new HashMap<>()).put(equations[i][0], 1 / values[i]);
        }
        double[] res = new double[queries.length];
        for (int i = 0; i < queries.length; i++) {
            String c = queries[i][0], d = queries[i][1]; res[i] = -1;
            if (!g.containsKey(c) || !g.containsKey(d)) continue;
            Map<String, Double> seen = new HashMap<>(); seen.put(c, 1.0); Deque<String> st = new ArrayDeque<>(); st.push(c);
            while (!st.isEmpty()) { String u = st.pop(); if (u.equals(d)) { res[i] = seen.get(u); break; } for (var e : g.get(u).entrySet()) if (!seen.containsKey(e.getKey())) { seen.put(e.getKey(), seen.get(u) * e.getValue()); st.push(e.getKey()); } }
        }
        return res;
    }
}`,
    javascript: `var calcEquation = function(equations, values, queries) {
  const g = new Map(); const add = (a, b, v) => { if (!g.has(a)) g.set(a, []); g.get(a).push([b, v]); };
  equations.forEach(([a, b], i) => { add(a, b, values[i]); add(b, a, 1 / values[i]); });
  return queries.map(([c, d]) => { if (!g.has(c) || !g.has(d)) return -1; const seen = new Map([[c, 1]]), st = [c]; while (st.length) { const u = st.pop(); if (u === d) return seen.get(u); for (const [w, x] of g.get(u)) if (!seen.has(w)) { seen.set(w, seen.get(u) * x); st.push(w); } } return -1; });
};`,
    typescript: `function calcEquation(equations: string[][], values: number[], queries: string[][]): number[] {
  const g = new Map<string, [string, number][]>(); const add = (a: string, b: string, v: number) => { if (!g.has(a)) g.set(a, []); g.get(a)!.push([b, v]); };
  equations.forEach(([a, b], i) => { add(a, b, values[i]); add(b, a, 1 / values[i]); });
  return queries.map(([c, d]) => { if (!g.has(c) || !g.has(d)) return -1; const seen = new Map<string, number>([[c, 1]]), st = [c]; while (st.length) { const u = st.pop()!; if (u === d) return seen.get(u)!; for (const [w, x] of g.get(u)!) if (!seen.has(w)) { seen.set(w, seen.get(u)! * x); st.push(w); } } return -1; });
}`,
  },
  'surrounded-regions': {
    python: `class Solution:
    def solve(self, board: List[List[str]]) -> None:
        m, n = len(board), len(board[0])
        st = [(i, j) for i in range(m) for j in range(n) if (i in (0, m - 1) or j in (0, n - 1)) and board[i][j] == 'O']
        while st:
            i, j = st.pop()
            if 0 <= i < m and 0 <= j < n and board[i][j] == 'O':
                board[i][j] = 'S'
                st += [(i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)]
        for i in range(m):
            for j in range(n):
                board[i][j] = 'O' if board[i][j] == 'S' else 'X'`,
    cpp: `class Solution {
public:
    void solve(vector<vector<string>>& board) {
        int m = board.size(), n = board[0].size();
        function<void(int, int)> go = [&](int i, int j) { if (i < 0 || j < 0 || i >= m || j >= n || board[i][j] != "O") return; board[i][j] = "S"; go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); };
        for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) if (i == 0 || j == 0 || i == m - 1 || j == n - 1) go(i, j);
        for (auto& row : board) for (auto& c : row) c = c == "S" ? "O" : "X";
    }
};`,
    java: `class Solution {
    int m, n; String[][] b;
    void go(int i, int j) { if (i < 0 || j < 0 || i >= m || j >= n || !b[i][j].equals("O")) return; b[i][j] = "S"; go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); }
    public void solve(String[][] board) {
        b = board; m = board.length; n = board[0].length;
        for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) if (i == 0 || j == 0 || i == m - 1 || j == n - 1) go(i, j);
        for (String[] row : board) for (int j = 0; j < n; j++) row[j] = row[j].equals("S") ? "O" : "X";
    }
}`,
    javascript: `var solve = function(board) {
  const m = board.length, n = board[0].length;
  const go = (i, j) => { if (i < 0 || j < 0 || i >= m || j >= n || board[i][j] !== 'O') return; board[i][j] = 'S'; go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (i === 0 || j === 0 || i === m - 1 || j === n - 1) go(i, j);
  for (const row of board) for (let j = 0; j < n; j++) row[j] = row[j] === 'S' ? 'O' : 'X';
};`,
    typescript: `function solve(board: string[][]): void {
  const m = board.length, n = board[0].length;
  const go = (i: number, j: number): void => { if (i < 0 || j < 0 || i >= m || j >= n || board[i][j] !== 'O') return; board[i][j] = 'S'; go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (i === 0 || j === 0 || i === m - 1 || j === n - 1) go(i, j);
  for (const row of board) for (let j = 0; j < n; j++) row[j] = row[j] === 'S' ? 'O' : 'X';
}`,
  },
  'powx-n': {
    python: `class Solution:
    def myPow(self, x: float, n: int) -> float:
        if n < 0: x, n = 1 / x, -n
        r = 1.0
        while n:
            if n & 1: r *= x
            x *= x; n >>= 1
        return r`,
    cpp: `class Solution {
public:
    double myPow(double x, int n) {
        long long e = n; if (e < 0) { x = 1 / x; e = -e; }
        double r = 1; while (e) { if (e & 1) r *= x; x *= x; e >>= 1; } return r;
    }
};`,
    java: `class Solution {
    public double myPow(double x, int n) {
        long e = n; if (e < 0) { x = 1 / x; e = -e; }
        double r = 1; while (e > 0) { if ((e & 1) == 1) r *= x; x *= x; e >>= 1; } return r;
    }
}`,
    javascript: `var myPow = function(x, n) {
  let e = Math.abs(n), r = 1; if (n < 0) x = 1 / x;
  while (e > 0) { if (e % 2 === 1) r *= x; x *= x; e = Math.floor(e / 2); }
  return r;
};`,
    typescript: `function myPow(x: number, n: number): number {
  let e = Math.abs(n), r = 1; if (n < 0) x = 1 / x;
  while (e > 0) { if (e % 2 === 1) r *= x; x *= x; e = Math.floor(e / 2); }
  return r;
}`,
  },
  'reverse-string': {
    python: `class Solution:
    def reverseString(self, s: List[str]) -> None:
        s.reverse()`,
    cpp: `class Solution {
public:
    void reverseString(vector<string>& s) { reverse(s.begin(), s.end()); }
};`,
    java: `class Solution {
    public void reverseString(String[] s) {
        for (int i = 0, j = s.length - 1; i < j; i++, j--) { String t = s[i]; s[i] = s[j]; s[j] = t; }
    }
}`,
    javascript: `var reverseString = function(s) { s.reverse(); };`,
    typescript: `function reverseString(s: string[]): void { s.reverse(); }`,
  },
  'valid-palindrome': {
    python: `class Solution:
    def isPalindrome(self, s: str) -> bool:
        t = [c.lower() for c in s if c.isalnum()]
        return t == t[::-1]`,
    cpp: `class Solution {
public:
    bool isPalindrome(string s) {
        string t; for (char c : s) if (isalnum((unsigned char)c)) t += tolower(c);
        return equal(t.begin(), t.end(), t.rbegin());
    }
};`,
    java: `class Solution {
    public boolean isPalindrome(String s) {
        String t = s.toLowerCase().replaceAll("[^a-z0-9]", "");
        return new StringBuilder(t).reverse().toString().equals(t);
    }
}`,
    javascript: `var isPalindrome = function(s) { const t = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return t === [...t].reverse().join(''); };`,
    typescript: `function isPalindrome(s: string): boolean { const t = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return t === [...t].reverse().join(''); }`,
  },
  'generate-parentheses': {
    python: `class Solution:
    def generateParenthesis(self, n: int) -> List[str]:
        res = []
        def go(s, o, c):
            if len(s) == 2 * n: res.append(s); return
            if o < n: go(s + '(', o + 1, c)
            if c < o: go(s + ')', o, c + 1)
        go('', 0, 0)
        return res`,
    cpp: `class Solution {
public:
    vector<string> res;
    void go(string s, int o, int c, int n) { if ((int)s.size() == 2 * n) { res.push_back(s); return; } if (o < n) go(s + "(", o + 1, c, n); if (c < o) go(s + ")", o, c + 1, n); }
    vector<string> generateParenthesis(int n) { res.clear(); go("", 0, 0, n); return res; }
};`,
    java: `import java.util.*;
class Solution {
    List<String> res = new ArrayList<>();
    void go(String s, int o, int c, int n) { if (s.length() == 2 * n) { res.add(s); return; } if (o < n) go(s + "(", o + 1, c, n); if (c < o) go(s + ")", o, c + 1, n); }
    public String[] generateParenthesis(int n) { res.clear(); go("", 0, 0, n); return res.toArray(new String[0]); }
}`,
    javascript: `var generateParenthesis = function(n) {
  const res = []; const go = (s, o, c) => { if (s.length === 2 * n) return res.push(s); if (o < n) go(s + '(', o + 1, c); if (c < o) go(s + ')', o, c + 1); };
  go('', 0, 0); return res;
};`,
    typescript: `function generateParenthesis(n: number): string[] {
  const res: string[] = []; const go = (s: string, o: number, c: number): void => { if (s.length === 2 * n) { res.push(s); return; } if (o < n) go(s + '(', o + 1, c); if (c < o) go(s + ')', o, c + 1); };
  go('', 0, 0); return res;
}`,
  },
  'decode-string': {
    python: `class Solution:
    def decodeString(self, s: str) -> str:
        st, cur, k = [], '', 0
        for c in s:
            if c.isdigit(): k = k * 10 + int(c)
            elif c == '[': st.append((cur, k)); cur, k = '', 0
            elif c == ']': prev, m = st.pop(); cur = prev + cur * m
            else: cur += c
        return cur`,
    cpp: `class Solution {
public:
    string decodeString(string s) {
        vector<pair<string, int>> st; string cur; int k = 0;
        for (char c : s) {
            if (isdigit(c)) k = k * 10 + (c - '0');
            else if (c == '[') { st.push_back({cur, k}); cur = ""; k = 0; }
            else if (c == ']') { auto [prev, m] = st.back(); st.pop_back(); string t; while (m--) t += cur; cur = prev + t; }
            else cur += c;
        }
        return cur;
    }
};`,
    java: `import java.util.*;
class Solution {
    public String decodeString(String s) {
        Deque<String> ss = new ArrayDeque<>(); Deque<Integer> ks = new ArrayDeque<>(); String cur = ""; int k = 0;
        for (char c : s.toCharArray()) {
            if (Character.isDigit(c)) k = k * 10 + (c - '0');
            else if (c == '[') { ss.push(cur); ks.push(k); cur = ""; k = 0; }
            else if (c == ']') { cur = ss.pop() + cur.repeat(ks.pop()); }
            else cur += c;
        }
        return cur;
    }
}`,
    javascript: `var decodeString = function(s) {
  const st = []; let cur = '', k = 0;
  for (const c of s) { if (c >= '0' && c <= '9') k = k * 10 + +c; else if (c === '[') { st.push([cur, k]); cur = ''; k = 0; } else if (c === ']') { const [p, m] = st.pop(); cur = p + cur.repeat(m); } else cur += c; }
  return cur;
};`,
    typescript: `function decodeString(s: string): string {
  const st: [string, number][] = []; let cur = '', k = 0;
  for (const c of s) { if (c >= '0' && c <= '9') k = k * 10 + Number(c); else if (c === '[') { st.push([cur, k]); cur = ''; k = 0; } else if (c === ']') { const [p, m] = st.pop()!; cur = p + cur.repeat(m); } else cur += c; }
  return cur;
}`,
  },
};
