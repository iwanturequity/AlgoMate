// Helpers for writing problem specs: seeded random generators and node types.

export class ListNode {
  constructor(val = 0, next = null) {
    this.val = val;
    this.next = next;
  }
}

export class TreeNode {
  constructor(val = 0, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic random helpers (mulberry32). */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    bool: (p = 0.5) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    arr: (n, lo, hi) => Array.from({ length: n }, () => r.int(lo, hi)),
    distinct: (n, lo, hi) => {
      const s = new Set();
      while (s.size < n) s.add(r.int(lo, hi));
      return r.shuffle([...s]);
    },
    sorted: (n, lo, hi) => r.arr(n, lo, hi).sort((x, y) => x - y),
    str: (n, alphabet = 'abcdefghijklmnopqrstuvwxyz') =>
      Array.from({ length: n }, () => alphabet[Math.floor(next() * alphabet.length)]).join(''),
    matrix: (rows, cols, lo, hi) => Array.from({ length: rows }, () => r.arr(cols, lo, hi)),
    grid: (rows, cols, chars, weights) =>
      Array.from({ length: rows }, () =>
        Array.from({ length: cols }, () => {
          if (!weights) return chars[Math.floor(next() * chars.length)];
          let x = next() * weights.reduce((s, w) => s + w, 0);
          for (let i = 0; i < chars.length; i++) {
            x -= weights[i];
            if (x <= 0) return chars[i];
          }
          return chars[chars.length - 1];
        }).join(''),
      ),
    /** random tree as level-order array with nulls */
    tree: (n, lo = -100, hi = 100) => {
      if (n === 0) return [];
      const vals = r.arr(n, lo, hi);
      const root = new TreeNode(vals[0]);
      const nodes = [root];
      for (let i = 1; i < n; i++) {
        while (true) {
          const p = r.pick(nodes);
          const left = r.bool();
          if (left && !p.left) { p.left = new TreeNode(vals[i]); nodes.push(p.left); break; }
          if (!left && !p.right) { p.right = new TreeNode(vals[i]); nodes.push(p.right); break; }
        }
      }
      return treeToArray(root);
    },
    /** random binary search tree (distinct values) as level-order array */
    bst: (n, lo = -1000, hi = 1000) => {
      const vals = r.distinct(n, lo, hi);
      let root = null;
      const ins = (node, v) => {
        if (!node) return new TreeNode(v);
        if (v < node.val) node.left = ins(node.left, v);
        else node.right = ins(node.right, v);
        return node;
      };
      for (const v of vals) root = ins(root, v);
      return treeToArray(root);
    },
    /** random connected undirected graph edges on n nodes */
    edges: (n, extra, directed = false) => {
      const e = [];
      const seen = new Set();
      const add = (u, v) => {
        const k = directed ? `${u},${v}` : `${Math.min(u, v)},${Math.max(u, v)}`;
        if (u === v || seen.has(k)) return false;
        seen.add(k);
        e.push([u, v]);
        return true;
      };
      for (let i = 1; i < n; i++) add(r.int(0, i - 1), i);
      let tries = 0;
      while (extra > 0 && tries++ < extra * 20) if (add(r.int(0, n - 1), r.int(0, n - 1))) extra--;
      return r.shuffle(e);
    },
  };
  return r;
}

export function arrayToList(a) {
  const d = new ListNode();
  let c = d;
  for (const v of a) {
    c.next = new ListNode(v);
    c = c.next;
  }
  return d.next;
}

export function listToArray(h) {
  const r = [];
  let n = 0;
  while (h && n < 200000) {
    r.push(h.val);
    h = h.next;
    n++;
  }
  return r;
}

export function arrayToTree(a) {
  if (!a || a.length === 0 || a[0] === null) return null;
  const root = new TreeNode(a[0]);
  const q = [root];
  let h = 0;
  let i = 1;
  while (h < q.length && i < a.length) {
    const n = q[h++];
    if (i < a.length && a[i] !== null) { n.left = new TreeNode(a[i]); q.push(n.left); }
    i++;
    if (i < a.length && a[i] !== null) { n.right = new TreeNode(a[i]); q.push(n.right); }
    i++;
  }
  return root;
}

export function treeToArray(root) {
  if (!root) return [];
  const r = [];
  const q = [root];
  let h = 0;
  while (h < q.length) {
    const n = q[h++];
    if (n === null) { r.push(null); continue; }
    r.push(n.val);
    q.push(n.left);
    q.push(n.right);
  }
  while (r.length && r[r.length - 1] === null) r.pop();
  return r;
}

export const SUPPORTED_TYPES = new Set([
  'int', 'long', 'double', 'bool', 'string',
  'int[]', 'long[]', 'double[]', 'bool[]', 'string[]',
  'int[][]', 'string[][]',
  'ListNode', 'TreeNode', 'ListNode[]',
]);

/** Parse "fn(a: int[], b: int): int[]" or "...: void@0" */
export function parseSig(sig) {
  const m = sig.match(/^\s*(\w+)\s*\((.*)\)\s*:\s*([\w[\]]+)(?:@(\d+))?\s*$/);
  if (!m) throw new Error(`Bad signature: ${sig}`);
  const params = m[2].trim()
    ? m[2].split(',').map((p) => {
        const [name, type] = p.split(':').map((s) => s.trim());
        return { name, type };
      })
    : [];
  const out = { fn: m[1], params, returns: m[3] };
  if (m[3] === 'void') out.outputArg = m[4] ? Number(m[4]) : 0;
  return out;
}

export const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** Convert JSON args into the objects a reference solution expects. */
export function toNative(value, type) {
  if (type === 'ListNode') return arrayToList(value);
  if (type === 'TreeNode') return arrayToTree(value);
  if (type === 'ListNode[]') return value.map(arrayToList);
  return clone(value);
}

export function fromNative(value, type) {
  if (type === 'ListNode') return listToArray(value);
  if (type === 'TreeNode') return treeToArray(value);
  if (value instanceof ListNode) return listToArray(value);
  if (value instanceof TreeNode) return treeToArray(value);
  return value;
}

/** Run a spec's reference solution on JSON args and return the JSON answer. */
export function runReference(spec, sig, args) {
  const native = args.map((a, i) => toNative(a, sig.params[i].type));
  const ret = spec.solve(...native);
  if (sig.returns === 'void') {
    const k = sig.outputArg ?? 0;
    return fromNative(native[k], sig.params[k].type);
  }
  return fromNative(ret, sig.returns);
}
