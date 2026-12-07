// Builds a complete program around the user's solution.
// Input on stdin: first line = number of tests, then one JSON value per line per parameter.
// For every test the program prints "\n@@CASE i@@\n", then the user's own prints,
// then "\n@@RESULT@@<json>\n" or "\n@@ERROR@@<message>\n".
import type { LangId, Signature } from '../languages';
import { cppType } from '../languages';

export function buildStdin(sig: Signature, tests: unknown[][]): string {
  const lines: string[] = [String(tests.length)];
  for (const args of tests) {
    for (let i = 0; i < sig.params.length; i++) lines.push(JSON.stringify(args[i]));
  }
  return lines.join('\n') + '\n';
}

export function buildProgram(lang: LangId, sig: Signature, userCode: string): string {
  switch (lang) {
    case 'python':
      return python(sig, userCode);
    case 'javascript':
      return javascript(sig, userCode, false);
    case 'typescript':
      return javascript(sig, userCode, true);
    case 'cpp':
      return cpp(sig, userCode);
    case 'java':
      return java(sig, userCode);
  }
}

// ---------------------------------------------------------------------------
// Python
// ---------------------------------------------------------------------------
function python(sig: Signature, user: string): string {
  const types = JSON.stringify(sig.params.map((p) => p.type));
  return `import sys, json, math
from typing import *
from collections import *
from heapq import *
from bisect import *
from functools import *
from itertools import *
import string as __al_string
sys.setrecursionlimit(200000)

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

${user}

def __al_list(a):
    d = ListNode()
    c = d
    for v in a:
        c.next = ListNode(v)
        c = c.next
    return d.next

def __al_tree(a):
    if not a or a[0] is None:
        return None
    root = TreeNode(a[0])
    q = deque([root])
    i = 1
    while q and i < len(a):
        n = q.popleft()
        if i < len(a) and a[i] is not None:
            n.left = TreeNode(a[i])
            q.append(n.left)
        i += 1
        if i < len(a) and a[i] is not None:
            n.right = TreeNode(a[i])
            q.append(n.right)
        i += 1
    return root

def __al_conv(v, t):
    if t == 'ListNode':
        return __al_list(v)
    if t == 'TreeNode':
        return __al_tree(v)
    if t == 'ListNode[]':
        return [__al_list(x) for x in v]
    if t == 'double':
        return float(v)
    return v

def __al_out(v):
    if isinstance(v, ListNode):
        r = []
        n = 0
        while v is not None and n < 200000:
            r.append(v.val)
            v = v.next
            n += 1
        return r
    if isinstance(v, TreeNode):
        r = []
        q = deque([v])
        while q:
            n = q.popleft()
            if n is None:
                r.append(None)
                continue
            r.append(n.val)
            q.append(n.left)
            q.append(n.right)
        while r and r[-1] is None:
            r.pop()
        return r
    if isinstance(v, (list, tuple, set, frozenset)):
        return [__al_out(x) for x in v]
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    return v

def __al_main():
    lines = sys.stdin.read().split('\\n')
    T = int(lines[0])
    p = 1
    types = ${types}
    for t in range(T):
        args = []
        for typ in types:
            args.append(__al_conv(json.loads(lines[p]), typ))
            p += 1
        sys.stdout.write('\\n@@CASE %d@@\\n' % t)
        sys.stdout.flush()
        try:
            r = Solution().${sig.fn}(*args)
            ${sig.returns === 'void' ? `r = args[${sig.outputArg ?? 0}]` : 'pass'}
            sys.stdout.write('\\n@@RESULT@@' + json.dumps(__al_out(r), separators=(',', ':')) + '\\n')
        except RecursionError:
            sys.stdout.write('\\n@@ERROR@@RecursionError: maximum recursion depth exceeded\\n')
        except Exception as e:
            sys.stdout.write('\\n@@ERROR@@' + type(e).__name__ + ': ' + str(e).replace('\\n', ' ') + '\\n')
        sys.stdout.flush()

__al_main()
`;
}

// ---------------------------------------------------------------------------
// JavaScript / TypeScript
// ---------------------------------------------------------------------------
// Some runners use older Node versions; add the newer built-ins people commonly use.
const JS_POLYFILLS = `;(function () {
  const def = (o, k, f) => { if (!o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); };
  const A = Array.prototype;
  def(A, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  def(String.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  def(A, 'findLast', function (f) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return this[i]; });
  def(A, 'findLastIndex', function (f) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return i; return -1; });
  def(A, 'toSorted', function (c) { return this.slice().sort(c); });
  def(A, 'toReversed', function () { return this.slice().reverse(); });
  def(A, 'toSpliced', function (...a) { const c = this.slice(); c.splice(...a); return c; });
  def(A, 'with', function (i, v) { const c = this.slice(); c[i < 0 ? i + c.length : i] = v; return c; });
  const groupBy = (items, f) => { const r = Object.create(null); let i = 0; for (const x of items) { const k = f(x, i++); (r[k] || (r[k] = [])).push(x); } return r; };
  def(Object, 'groupBy', groupBy);
  def(Map, 'groupBy', (items, f) => { const m = new Map(); let i = 0; for (const x of items) { const k = f(x, i++); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; });
  if (typeof globalThis.structuredClone !== 'function') globalThis.structuredClone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
})();`;

function javascript(sig: Signature, user: string, ts: boolean): string {
  const types = JSON.stringify(sig.params.map((p) => p.type));
  const out = sig.returns === 'void' ? `__r = __args[${sig.outputArg ?? 0}];` : '';
  return `${ts ? '// @ts-nocheck\n' : ''}${JS_POLYFILLS}
class ListNode {
  constructor(val, next) { this.val = val === undefined ? 0 : val; this.next = next === undefined ? null : next; }
}
class TreeNode {
  constructor(val, left, right) { this.val = val === undefined ? 0 : val; this.left = left === undefined ? null : left; this.right = right === undefined ? null : right; }
}

${user}

;(function () {
  const __lines = require('fs').readFileSync(0, 'utf8').split('\\n');
  const __types = ${types};
  function __list(a) { const d = new ListNode(); let c = d; for (const v of a) { c.next = new ListNode(v); c = c.next; } return d.next; }
  function __tree(a) {
    if (!a || a.length === 0 || a[0] === null) return null;
    const root = new TreeNode(a[0]); const q = [root]; let h = 0, i = 1;
    while (h < q.length && i < a.length) {
      const n = q[h++];
      if (i < a.length && a[i] !== null) { n.left = new TreeNode(a[i]); q.push(n.left); } i++;
      if (i < a.length && a[i] !== null) { n.right = new TreeNode(a[i]); q.push(n.right); } i++;
    }
    return root;
  }
  function __conv(v, t) {
    if (t === 'ListNode') return __list(v);
    if (t === 'TreeNode') return __tree(v);
    if (t === 'ListNode[]') return v.map(__list);
    return v;
  }
  function __out(v) {
    if (v instanceof ListNode) { const r = []; let n = 0; while (v && n < 200000) { r.push(v.val); v = v.next; n++; } return r; }
    if (v instanceof TreeNode) {
      const r = []; const q = [v]; let h = 0;
      while (h < q.length) { const n = q[h++]; if (n === null) { r.push(null); continue; } r.push(n.val); q.push(n.left); q.push(n.right); }
      while (r.length && r[r.length - 1] === null) r.pop();
      return r;
    }
    if (v instanceof Set) return Array.from(v, __out);
    if (Array.isArray(v)) return v.map(__out);
    if (typeof v === 'bigint') return Number(v);
    return v;
  }
  const __T = parseInt(__lines[0], 10); let __p = 1;
  for (let __t = 0; __t < __T; __t++) {
    const __args = __types.map((t) => __conv(JSON.parse(__lines[__p++]), t));
    process.stdout.write('\\n@@CASE ' + __t + '@@\\n');
    try {
      let __r = ${sig.fn}(...__args);
      ${out}
      const __s = JSON.stringify(__out(__r));
      process.stdout.write('\\n@@RESULT@@' + (__s === undefined ? 'null' : __s) + '\\n');
    } catch (e) {
      const m = e && e.message ? (e.name ? e.name + ': ' : '') + e.message : String(e);
      process.stdout.write('\\n@@ERROR@@' + m.replace(/\\n/g, ' ') + '\\n');
    }
  }
})();
`;
}

// ---------------------------------------------------------------------------
// C++
// ---------------------------------------------------------------------------
function cpp(sig: Signature, user: string): string {
  const reads = sig.params
    .map(
      (p, i) =>
        `    getline(cin, __line); ${cppType(p.type)} a${i}{}; __al::cv(__al::parse(__line), a${i});`,
    )
    .join('\n');
  const call = `__s.${sig.fn}(${sig.params.map((_, i) => `a${i}`).join(', ')})`;
  const body =
    sig.returns === 'void'
      ? `${call}; cout << "\\n@@RESULT@@" << __al::sj(a${sig.outputArg ?? 0}) << "\\n";`
      : `auto __r = ${call}; cout << "\\n@@RESULT@@" << __al::sj(__r) << "\\n";`;
  return `#include <bits/stdc++.h>
using namespace std;

struct ListNode {
    int val; ListNode *next;
    ListNode() : val(0), next(nullptr) {}
    ListNode(int x) : val(x), next(nullptr) {}
    ListNode(int x, ListNode *n) : val(x), next(n) {}
};
struct TreeNode {
    int val; TreeNode *left; TreeNode *right;
    TreeNode() : val(0), left(nullptr), right(nullptr) {}
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
    TreeNode(int x, TreeNode *l, TreeNode *r) : val(x), left(l), right(r) {}
};

${user}

namespace __al {
struct J { int k = 0; bool b = false; string s; vector<J> a; }; // k: 0 null, 1 bool, 2 number, 3 string, 4 array
struct Parser {
    const string &t; size_t i = 0;
    explicit Parser(const string &s) : t(s) {}
    void ws() { while (i < t.size() && isspace((unsigned char)t[i])) i++; }
    J val() {
        ws(); J j;
        if (i >= t.size()) return j;
        char c = t[i];
        if (c == '[') {
            i++; j.k = 4; ws();
            if (i < t.size() && t[i] == ']') { i++; return j; }
            while (i < t.size()) { j.a.push_back(val()); ws(); char d = t[i++]; if (d == ']') break; }
            return j;
        }
        if (c == '"') {
            i++; j.k = 3;
            while (i < t.size() && t[i] != '"') {
                char d = t[i++];
                if (d == '\\\\' && i < t.size()) {
                    char e = t[i++];
                    if (e == 'n') j.s += '\\n'; else if (e == 't') j.s += '\\t'; else if (e == 'r') j.s += '\\r';
                    else if (e == 'u') { int cp = stoi(t.substr(i, 4), nullptr, 16); i += 4; if (cp < 128) j.s += (char)cp; else j.s += '?'; }
                    else j.s += e;
                } else j.s += d;
            }
            i++; return j;
        }
        if (t.compare(i, 4, "null") == 0) { i += 4; return j; }
        if (t.compare(i, 4, "true") == 0) { i += 4; j.k = 1; j.b = true; return j; }
        if (t.compare(i, 5, "false") == 0) { i += 5; j.k = 1; return j; }
        size_t st = i;
        while (i < t.size() && (isdigit((unsigned char)t[i]) || t[i] == '-' || t[i] == '+' || t[i] == '.' || t[i] == 'e' || t[i] == 'E')) i++;
        j.k = 2; j.s = t.substr(st, i - st); return j;
    }
};
J parse(const string &s) { Parser p(s); return p.val(); }
inline long long toLL(const string &s) { if (s.find_first_of(".eE") != string::npos) return (long long)stod(s); return stoll(s); }
void cv(const J &j, int &x) { x = (int)toLL(j.s); }
void cv(const J &j, long long &x) { x = toLL(j.s); }
void cv(const J &j, double &x) { x = stod(j.s); }
void cv(const J &j, bool &x) { x = j.b; }
void cv(const J &j, string &x) { x = j.s; }
void cv(const J &j, ListNode *&x) {
    ListNode d; ListNode *c = &d;
    for (auto &e : j.a) { c->next = new ListNode((int)toLL(e.s)); c = c->next; }
    x = d.next;
}
void cv(const J &j, TreeNode *&x) {
    x = nullptr;
    if (j.a.empty() || j.a[0].k == 0) return;
    x = new TreeNode((int)toLL(j.a[0].s));
    deque<TreeNode *> q{x}; size_t i = 1;
    while (!q.empty() && i < j.a.size()) {
        TreeNode *n = q.front(); q.pop_front();
        if (i < j.a.size() && j.a[i].k != 0) { n->left = new TreeNode((int)toLL(j.a[i].s)); q.push_back(n->left); } i++;
        if (i < j.a.size() && j.a[i].k != 0) { n->right = new TreeNode((int)toLL(j.a[i].s)); q.push_back(n->right); } i++;
    }
}
template <class T> void cv(const J &j, vector<T> &v) { v.clear(); for (auto &e : j.a) { T t{}; cv(e, t); v.push_back(t); } }

string sj(int x) { return to_string(x); }
string sj(long x) { return to_string(x); }
string sj(long long x) { return to_string(x); }
string sj(unsigned x) { return to_string(x); }
string sj(unsigned long x) { return to_string(x); }
string sj(unsigned long long x) { return to_string(x); }
string sj(short x) { return to_string(x); }
string sj(double x) { if (std::isnan(x) || std::isinf(x)) return "null"; char b[64]; snprintf(b, sizeof b, "%.10g", x); return b; }
string sj(float x) { return sj((double)x); }
string sj(long double x) { return sj((double)x); }
string sj(bool x) { return x ? "true" : "false"; }
string sj(const string &x) {
    string r = "\\"";
    for (unsigned char c : x) {
        if (c == '"') r += "\\\\\\""; else if (c == '\\\\') r += "\\\\\\\\"; else if (c == '\\n') r += "\\\\n";
        else if (c == '\\t') r += "\\\\t"; else if (c < 32) { char b[8]; snprintf(b, sizeof b, "\\\\u%04x", c); r += b; }
        else r += (char)c;
    }
    return r + "\\"";
}
string sj(const char *x) { return sj(string(x)); }
string sj(char c) { return sj(string(1, c)); }
string sj(ListNode *h) {
    string r = "["; int n = 0;
    while (h && n < 200000) { if (n) r += ","; r += to_string(h->val); h = h->next; n++; }
    return r + "]";
}
string sj(TreeNode *root) {
    vector<string> out; deque<TreeNode *> q{root};
    if (!root) return "[]";
    while (!q.empty()) {
        TreeNode *n = q.front(); q.pop_front();
        if (!n) { out.push_back("null"); continue; }
        out.push_back(to_string(n->val)); q.push_back(n->left); q.push_back(n->right);
    }
    while (!out.empty() && out.back() == "null") out.pop_back();
    string r = "[";
    for (size_t i = 0; i < out.size(); i++) { if (i) r += ","; r += out[i]; }
    return r + "]";
}
template <class T> string sj(const vector<T> &v) {
    string r = "[";
    for (size_t i = 0; i < v.size(); i++) { if (i) r += ","; r += sj((T)v[i]); }
    return r + "]";
}
}  // namespace __al

int main() {
    string __line;
    if (!getline(cin, __line)) return 0;
    int __T = stoi(__line);
    for (int __t = 0; __t < __T; __t++) {
${reads}
        cout << "\\n@@CASE " << __t << "@@\\n";
        try {
            Solution __s;
            ${body}
        } catch (const exception &e) {
            cout << "\\n@@ERROR@@" << e.what() << "\\n";
        } catch (...) {
            cout << "\\n@@ERROR@@unknown exception\\n";
        }
        cout.flush();
    }
    return 0;
}
`;
}

// ---------------------------------------------------------------------------
// Java
// ---------------------------------------------------------------------------
const JAVA_CONV: Record<string, string> = {
  int: '(int) L(%)',
  long: 'L(%)',
  double: '((Number) %).doubleValue()',
  bool: '(Boolean) %',
  string: '(String) %',
  'int[]': 'intArr(%)',
  'long[]': 'longArr(%)',
  'double[]': 'dblArr(%)',
  'bool[]': 'boolArr(%)',
  'string[]': 'strArr(%)',
  'int[][]': 'intArr2(%)',
  'string[][]': 'strArr2(%)',
  ListNode: 'list(%)',
  TreeNode: 'tree(%)',
  'ListNode[]': 'lists(%)',
};

function javaTypeName(t: string): string {
  return t
    .replace(/^int/, 'int')
    .replace(/^long/, 'long')
    .replace(/^double/, 'double')
    .replace(/^bool/, 'boolean')
    .replace(/^string/, 'String');
}

function java(sig: Signature, user: string): string {
  // imports must come first in a Java file: lift them out of the user's code
  const imports = new Set<string>(['import java.util.*;', 'import java.io.*;', 'import java.util.stream.*;']);
  const body = user.replace(/^\s*import\s+[\w.*\s]+;\s*$/gm, (m) => {
    imports.add(m.trim());
    return '';
  });
  const reads = sig.params
    .map((p, i) => {
      const conv = JAVA_CONV[p.type];
      if (!conv) throw new Error(`Unsupported Java type ${p.type}`);
      return `            ${javaTypeName(p.type)} a${i} = ${conv.replace('%', 'parse(br.readLine())')};`;
    })
    .join('\n');
  const call = `new Solution().${sig.fn}(${sig.params.map((_, i) => `a${i}`).join(', ')})`;
  const run = sig.returns === 'void' ? `${call}; Object r = a${sig.outputArg ?? 0};` : `Object r = ${call};`;
  return `${Array.from(imports).join('\n')}

class Main {
    static String src; static int pos;
    static Object parse(String s) { src = s == null ? "null" : s; pos = 0; return val(); }
    static void ws() { while (pos < src.length() && Character.isWhitespace(src.charAt(pos))) pos++; }
    static Object val() {
        ws();
        char c = src.charAt(pos);
        if (c == '[') {
            pos++; List<Object> a = new ArrayList<>(); ws();
            if (src.charAt(pos) == ']') { pos++; return a; }
            while (true) { a.add(val()); ws(); char d = src.charAt(pos++); if (d == ']') break; }
            return a;
        }
        if (c == '"') {
            pos++; StringBuilder sb = new StringBuilder();
            while (true) {
                char d = src.charAt(pos++);
                if (d == '"') break;
                if (d == '\\\\') {
                    char e = src.charAt(pos++);
                    switch (e) {
                        case 'n': sb.append('\\n'); break; case 't': sb.append('\\t'); break; case 'r': sb.append('\\r'); break;
                        case 'u': sb.append((char) Integer.parseInt(src.substring(pos, pos + 4), 16)); pos += 4; break;
                        default: sb.append(e);
                    }
                } else sb.append(d);
            }
            return sb.toString();
        }
        if (src.startsWith("null", pos)) { pos += 4; return null; }
        if (src.startsWith("true", pos)) { pos += 4; return Boolean.TRUE; }
        if (src.startsWith("false", pos)) { pos += 5; return Boolean.FALSE; }
        int st = pos;
        while (pos < src.length() && "+-0123456789.eE".indexOf(src.charAt(pos)) >= 0) pos++;
        String n = src.substring(st, pos);
        if (n.indexOf('.') >= 0 || n.indexOf('e') >= 0 || n.indexOf('E') >= 0) return Double.parseDouble(n);
        return Long.parseLong(n);
    }
    static long L(Object o) { return ((Number) o).longValue(); }
    @SuppressWarnings("unchecked") static List<Object> A(Object o) { return (List<Object>) o; }
    static int[] intArr(Object o) { List<Object> a = A(o); int[] r = new int[a.size()]; for (int i = 0; i < r.length; i++) r[i] = (int) L(a.get(i)); return r; }
    static long[] longArr(Object o) { List<Object> a = A(o); long[] r = new long[a.size()]; for (int i = 0; i < r.length; i++) r[i] = L(a.get(i)); return r; }
    static double[] dblArr(Object o) { List<Object> a = A(o); double[] r = new double[a.size()]; for (int i = 0; i < r.length; i++) r[i] = ((Number) a.get(i)).doubleValue(); return r; }
    static boolean[] boolArr(Object o) { List<Object> a = A(o); boolean[] r = new boolean[a.size()]; for (int i = 0; i < r.length; i++) r[i] = (Boolean) a.get(i); return r; }
    static String[] strArr(Object o) { List<Object> a = A(o); String[] r = new String[a.size()]; for (int i = 0; i < r.length; i++) r[i] = (String) a.get(i); return r; }
    static int[][] intArr2(Object o) { List<Object> a = A(o); int[][] r = new int[a.size()][]; for (int i = 0; i < r.length; i++) r[i] = intArr(a.get(i)); return r; }
    static String[][] strArr2(Object o) { List<Object> a = A(o); String[][] r = new String[a.size()][]; for (int i = 0; i < r.length; i++) r[i] = strArr(a.get(i)); return r; }
    static ListNode list(Object o) { ListNode d = new ListNode(0), c = d; for (Object v : A(o)) { c.next = new ListNode((int) L(v)); c = c.next; } return d.next; }
    static ListNode[] lists(Object o) { List<Object> a = A(o); ListNode[] r = new ListNode[a.size()]; for (int i = 0; i < r.length; i++) r[i] = list(a.get(i)); return r; }
    static TreeNode tree(Object o) {
        List<Object> a = A(o);
        if (a.isEmpty() || a.get(0) == null) return null;
        TreeNode root = new TreeNode((int) L(a.get(0)));
        ArrayDeque<TreeNode> q = new ArrayDeque<>(); q.add(root); int i = 1;
        while (!q.isEmpty() && i < a.size()) {
            TreeNode n = q.poll();
            if (i < a.size() && a.get(i) != null) { n.left = new TreeNode((int) L(a.get(i))); q.add(n.left); } i++;
            if (i < a.size() && a.get(i) != null) { n.right = new TreeNode((int) L(a.get(i))); q.add(n.right); } i++;
        }
        return root;
    }
    static String quote(String s) {
        StringBuilder b = new StringBuilder("\\"");
        for (char c : s.toCharArray()) {
            if (c == '"') b.append("\\\\\\""); else if (c == '\\\\') b.append("\\\\\\\\"); else if (c == '\\n') b.append("\\\\n");
            else if (c == '\\t') b.append("\\\\t"); else if (c < 32) b.append(String.format("\\\\u%04x", (int) c)); else b.append(c);
        }
        return b.append('"').toString();
    }
    static String num(double d) {
        if (Double.isNaN(d) || Double.isInfinite(d)) return "null";
        if (d == Math.rint(d) && Math.abs(d) < 1e15) return String.valueOf((long) d);
        return String.valueOf(d);
    }
    static String ser(Object o) {
        if (o == null) return "null";
        if (o instanceof String) return quote((String) o);
        if (o instanceof Character) return quote(String.valueOf(o));
        if (o instanceof Boolean) return o.toString();
        if (o instanceof Double || o instanceof Float) return num(((Number) o).doubleValue());
        if (o instanceof Number) return o.toString();
        StringBuilder b = new StringBuilder("[");
        if (o instanceof int[]) { int[] a = (int[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(','); b.append(a[i]); } }
        else if (o instanceof long[]) { long[] a = (long[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(','); b.append(a[i]); } }
        else if (o instanceof double[]) { double[] a = (double[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(','); b.append(num(a[i])); } }
        else if (o instanceof boolean[]) { boolean[] a = (boolean[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(','); b.append(a[i]); } }
        else if (o instanceof char[]) { char[] a = (char[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(','); b.append(quote(String.valueOf(a[i]))); } }
        else if (o instanceof Object[]) { Object[] a = (Object[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(','); b.append(ser(a[i])); } }
        else if (o instanceof Collection) { int i = 0; for (Object x : (Collection<?>) o) { if (i++ > 0) b.append(','); b.append(ser(x)); } }
        else if (o instanceof ListNode) { ListNode n = (ListNode) o; int i = 0; while (n != null && i < 200000) { if (i++ > 0) b.append(','); b.append(n.val); n = n.next; } }
        else if (o instanceof TreeNode) {
            List<String> out = new ArrayList<>();
            LinkedList<TreeNode> qq = new LinkedList<>(); qq.add((TreeNode) o);
            while (!qq.isEmpty()) { TreeNode n = qq.poll(); if (n == null) { out.add("null"); continue; } out.add(String.valueOf(n.val)); qq.add(n.left); qq.add(n.right); }
            while (!out.isEmpty() && out.get(out.size() - 1).equals("null")) out.remove(out.size() - 1);
            b.append(String.join(",", out));
        }
        else return quote(o.toString());
        return b.append(']').toString();
    }
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        int T = Integer.parseInt(br.readLine().trim());
        for (int t = 0; t < T; t++) {
${reads}
            System.out.print("\\n@@CASE " + t + "@@\\n");
            try {
                ${run}
                System.out.print("\\n@@RESULT@@" + ser(r) + "\\n");
            } catch (Throwable e) {
                System.out.print("\\n@@ERROR@@" + e.getClass().getSimpleName() + ": " + String.valueOf(e.getMessage()).replace('\\n', ' ') + "\\n");
            }
            System.out.flush();
        }
    }
}

class ListNode {
    int val; ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

class TreeNode {
    int val; TreeNode left; TreeNode right;
    TreeNode() {}
    TreeNode(int val) { this.val = val; }
    TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; }
}

${body}
`;
}
