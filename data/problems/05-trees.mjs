// Binary trees & binary search trees. Trees are written in level order with nulls for missing
// children, e.g. [3,9,20,null,null,15,7].
import { TreeNode, arrayToTree as toTree, treeToArray as toArr } from './_lib.mjs';

const chain = (r, n, lo, hi) => {
  if (!n) return [];
  const root = new TreeNode(r.int(lo, hi));
  let c = root;
  for (let i = 1; i < n; i++) { const nn = new TreeNode(r.int(lo, hi)); if (r.bool()) c.left = nn; else c.right = nn; c = nn; }
  return toArr(root);
};
/** random tree, occasionally a long chain; min = minimum node count */
const anyTree = (r, max = 200, lo = -100, hi = 100, min = 0) =>
  r.bool(0.15) ? chain(r, r.int(Math.max(min, 1), Math.min(max, 60)), lo, hi) : r.tree(r.int(min, max), lo, hi);
const distinctTree = (r, n, lo = -1000, hi = 1000) => {
  const shape = r.tree(n);
  const vals = r.distinct(shape.filter((v) => v !== null).length, lo, hi);
  let k = 0;
  return shape.map((v) => (v === null ? null : vals[k++]));
};
const values = (arr) => arr.filter((v) => v !== null);
const nodeIndexes = (arr) => arr.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0);
const inorder = (t, out = []) => { if (t) { inorder(t.left, out); out.push(t.val); inorder(t.right, out); } return out; };
const preorder = (t, out = []) => { if (t) { out.push(t.val); preorder(t.left, out); preorder(t.right, out); } return out; };
const postorder = (t, out = []) => { if (t) { postorder(t.left, out); postorder(t.right, out); out.push(t.val); } return out; };
const allNodes = (t, out = []) => { if (t) { out.push(t); allNodes(t.left, out); allNodes(t.right, out); } return out; };
const height = (t) => (t ? 1 + Math.max(height(t.left), height(t.right)) : 0);
const isBST = (t, lo = -Infinity, hi = Infinity) => !t || (t.val > lo && t.val < hi && isBST(t.left, lo, t.val) && isBST(t.right, t.val, hi));
const balanced = (t) => { const h = (n) => { if (!n) return 0; const a = h(n.left), b = h(n.right); return a < 0 || b < 0 || Math.abs(a - b) > 1 ? -1 : 1 + Math.max(a, b); }; return h(t) >= 0; };
const levels = (t) => { const res = []; let q = t ? [t] : []; while (q.length) { res.push(q.map((n) => n.val)); q = q.flatMap((n) => [n.left, n.right].filter(Boolean)); } return res; };
const same = (a, b) => (!a && !b) || (!!a && !!b && a.val === b.val && same(a.left, b.left) && same(a.right, b.right));
const randomLeafSum = (r, arr) => { let t = toTree(arr), s = 0; while (t) { s += t.val; const kids = [t.left, t.right].filter(Boolean); if (!kids.length) break; t = r.pick(kids); } return s; };
const width = (root) => { if (!root) return 0; let best = 0n, q = [[root, 0n]]; while (q.length) { const first = q[0][1], last = q[q.length - 1][1]; if (last - first + 1n > best) best = last - first + 1n; const nq = []; for (const [n, i] of q) { const j = i - first; if (n.left) nq.push([n.left, 2n * j]); if (n.right) nq.push([n.right, 2n * j + 1n]); } q = nq; } return best; };
const lca = (t, p, q) => { if (!t || t.val === p || t.val === q) return t; const l = lca(t.left, p, q), rr = lca(t.right, p, q); return l && rr ? t : l || rr; };
const balancedMix = (r) => r.pick([() => r.tree(r.int(0, 12), -50, 50), () => r.arr(r.int(1, 100), -50, 50), () => chain(r, r.int(1, 6), -5, 5), () => r.tree(r.int(1, 120), -50, 50)])();

export default [
  {
    slug: 'invert-binary-tree', title: 'Invert Binary Tree', difficulty: 'easy', topics: ['Tree', 'DFS', 'BFS'],
    sig: 'invertTree(root: TreeNode): TreeNode',
    description: 'Mirror the tree (swap the left and right child of every node) and return its root.',
    constraints: ['0 ≤ number of nodes ≤ 100', '-100 ≤ Node.val ≤ 100'],
    examples: [[[4, 2, 7, 1, 3, 6, 9]], [[2, 1, 3]], [[]]],
    gen: (r) => [anyTree(r, 100)],
    solve(t) { const inv = (n) => { if (n) { [n.left, n.right] = [inv(n.right), inv(n.left)]; } return n; }; return inv(t); },
  },
  {
    slug: 'maximum-depth-of-binary-tree', title: 'Maximum Depth of Binary Tree', difficulty: 'easy', topics: ['Tree', 'DFS', 'BFS'],
    sig: 'maxDepth(root: TreeNode): int',
    description: 'Return the number of nodes on the longest path from the root down to a leaf.',
    constraints: ['0 ≤ number of nodes ≤ 10⁴', '-100 ≤ Node.val ≤ 100'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[1, null, 2]], [[]]],
    gen: (r) => [anyTree(r, 300)],
    solve: (t) => height(t),
  },
  {
    slug: 'diameter-of-binary-tree', title: 'Diameter of Binary Tree', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'diameterOfBinaryTree(root: TreeNode): int',
    description: 'The diameter is the number of **edges** on the longest path between any two nodes (it may not pass through the root). Return it.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, 2, 3, 4, 5]], [[1, 2]], [[1]]],
    gen: (r) => [anyTree(r, 300, -100, 100, 1)],
    solve(t) { let best = 0; const h = (n) => { if (!n) return 0; const a = h(n.left), b = h(n.right); best = Math.max(best, a + b); return 1 + Math.max(a, b); }; h(t); return best; },
  },
  {
    slug: 'balanced-binary-tree', title: 'Balanced Binary Tree', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'isBalanced(root: TreeNode): bool',
    description: 'A tree is height-balanced if, for every node, the heights of its left and right subtrees differ by at most one. Return whether the tree is balanced.',
    constraints: ['0 ≤ number of nodes ≤ 5000', '-10⁴ ≤ Node.val ≤ 10⁴'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[1, 2, 2, 3, 3, null, null, 4, 4]], [[]]],
    gen: (r) => [balancedMix(r)],
    solve: (t) => balanced(t),
  },
  {
    slug: 'same-tree', title: 'Same Tree', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'isSameTree(p: TreeNode, q: TreeNode): bool',
    description: 'Two trees are the same if they have the same shape and the same values in matching nodes. Return whether `p` and `q` are the same.',
    constraints: ['0 ≤ number of nodes ≤ 100', '-10⁴ ≤ Node.val ≤ 10⁴'],
    examples: [[[1, 2, 3], [1, 2, 3]], [[1, 2], [1, null, 2]], [[1, 2, 1], [1, 1, 2]]],
    gen: (r) => { const p = anyTree(r, 60, -5, 5); const k = r.int(0, 2); if (k === 0 || !p.length) return [p, p.slice()]; if (k === 1) { const q = p.slice(); q[r.pick(nodeIndexes(q))] += 1; return [p, q]; } return [p, anyTree(r, 60, -5, 5)]; },
    solve: (p, q) => same(p, q),
  },
  {
    slug: 'subtree-of-another-tree', title: 'Subtree of Another Tree', difficulty: 'easy', topics: ['Tree', 'DFS', 'Hash Function'],
    sig: 'isSubtree(root: TreeNode, subRoot: TreeNode): bool',
    description: 'Return `true` if some node of `root` has a subtree (that node and all of its descendants) identical to `subRoot`.',
    constraints: ['1 ≤ nodes in root ≤ 2000', '1 ≤ nodes in subRoot ≤ 1000', '-10⁴ ≤ Node.val ≤ 10⁴'],
    examples: [[[3, 4, 5, 1, 2], [4, 1, 2]], [[3, 4, 5, 1, 2, null, null, null, null, 0], [4, 1, 2]], [[1, 1], [1]]],
    gen: (r) => {
      const t = r.tree(r.int(1, 150), 0, 3);
      let sub = toArr(r.pick(allNodes(toTree(t))));
      if (r.bool(0.35)) sub[r.pick(nodeIndexes(sub))] += 1;
      if (r.bool(0.15)) sub = r.tree(r.int(1, 4), 0, 3);
      return [t, sub];
    },
    solve: (t, s) => allNodes(t).some((n) => same(n, s)),
  },
  {
    slug: 'lowest-common-ancestor-of-a-binary-search-tree', title: 'Lowest Common Ancestor of a BST', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree', 'DFS'],
    sig: 'lowestCommonAncestor(root: TreeNode, p: int, q: int): int',
    description: 'In a binary search tree with distinct values, `p` and `q` are two different values that exist in the tree. Return the value of their lowest common ancestor — the deepest node that has both as descendants (a node counts as its own descendant).',
    constraints: ['2 ≤ number of nodes ≤ 10⁵', 'all values are distinct', 'p ≠ q'],
    examples: [[[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 2, 8], [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 2, 4], [[2, 1], 2, 1]],
    gen: (r) => { const t = r.bst(r.int(2, 300)); const [p, q] = r.shuffle(values(t)); return [t, p, q]; },
    solve(t, p, q) { while (t) { if (p < t.val && q < t.val) t = t.left; else if (p > t.val && q > t.val) t = t.right; else return t.val; } },
  },
  {
    slug: 'binary-tree-level-order-traversal', title: 'Binary Tree Level Order Traversal', difficulty: 'medium', topics: ['Tree', 'BFS'],
    sig: 'levelOrder(root: TreeNode): int[][]',
    description: 'Return the node values level by level, from left to right within each level.',
    constraints: ['0 ≤ number of nodes ≤ 2000', '-1000 ≤ Node.val ≤ 1000'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[1]], [[]]],
    gen: (r) => [anyTree(r, 300, -1000, 1000)],
    solve: (t) => levels(t),
  },
  {
    slug: 'binary-tree-right-side-view', title: 'Binary Tree Right Side View', difficulty: 'medium', topics: ['Tree', 'BFS', 'DFS'],
    sig: 'rightSideView(root: TreeNode): int[]',
    description: 'Standing on the right side of the tree, return the values you can see from top to bottom (the last node of each level).',
    constraints: ['0 ≤ number of nodes ≤ 100', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, 2, 3, null, 5, null, 4]], [[1, null, 3]], [[]]],
    gen: (r) => [anyTree(r, 200)],
    solve: (t) => levels(t).map((l) => l[l.length - 1]),
  },
  {
    slug: 'count-good-nodes-in-binary-tree', title: 'Count Good Nodes in Binary Tree', difficulty: 'medium', topics: ['Tree', 'DFS', 'BFS'],
    sig: 'goodNodes(root: TreeNode): int',
    description: 'A node is *good* if no node on the path from the root to it has a greater value. Return the number of good nodes.',
    constraints: ['1 ≤ number of nodes ≤ 10⁵', '-10⁴ ≤ Node.val ≤ 10⁴'],
    examples: [[[3, 1, 4, 3, null, 1, 5]], [[3, 3, null, 4, 2]], [[1]]],
    gen: (r) => [anyTree(r, 300, -20, 20, 1)],
    solve(t) { const go = (n, mx) => (n ? (n.val >= mx ? 1 : 0) + go(n.left, Math.max(mx, n.val)) + go(n.right, Math.max(mx, n.val)) : 0); return go(t, -Infinity); },
  },
  {
    slug: 'validate-binary-search-tree', title: 'Validate Binary Search Tree', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree', 'DFS'],
    sig: 'isValidBST(root: TreeNode): bool',
    description: 'A valid BST has, for every node, only **strictly smaller** values in its left subtree and only **strictly greater** values in its right subtree. Return whether the tree is a valid BST.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '-2³¹ ≤ Node.val ≤ 2³¹ − 1'],
    examples: [[[2, 1, 3]], [[5, 1, 4, null, null, 3, 6]], [[5, 4, 6, null, null, 3, 7]], [[2, 2, 2]]],
    gen: (r) => {
      const t = r.bst(r.int(1, 200));
      if (r.bool(0.5)) t[r.pick(nodeIndexes(t))] = r.int(-1000, 1000);
      if (r.bool(0.2)) t[r.pick(nodeIndexes(t))] = r.pick([-2147483648, 2147483647]);
      return [t];
    },
    solve: (t) => isBST(t),
  },
  {
    slug: 'kth-smallest-element-in-a-bst', title: 'Kth Smallest Element in a BST', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree', 'DFS'],
    sig: 'kthSmallest(root: TreeNode, k: int): int',
    description: 'Return the `k`-th smallest value (1-indexed) in the binary search tree.',
    constraints: ['1 ≤ k ≤ n ≤ 10⁴', '0 ≤ Node.val ≤ 10⁴'],
    examples: [[[3, 1, 4, null, 2], 1], [[5, 3, 6, 2, 4, null, null, 1], 3], [[1], 1]],
    gen: (r) => { const t = r.bst(r.int(1, 300), 0, 10000); return [t, r.int(1, values(t).length)]; },
    solve: (t, k) => inorder(t)[k - 1],
  },
  {
    slug: 'construct-binary-tree-from-preorder-and-inorder-traversal', title: 'Construct Binary Tree from Preorder and Inorder Traversal', difficulty: 'medium', topics: ['Tree', 'Divide and Conquer', 'Hash Table'],
    sig: 'buildTree(preorder: int[], inorder: int[]): TreeNode',
    description: 'Given the preorder and inorder traversals of a tree with distinct values, rebuild the tree and return its root.',
    constraints: ['1 ≤ n ≤ 3000', 'values are distinct', '-3000 ≤ value ≤ 3000'],
    examples: [[[3, 9, 20, 15, 7], [9, 3, 15, 20, 7]], [[-1], [-1]], [[1, 2], [2, 1]]],
    gen: (r) => { const t = toTree(distinctTree(r, r.int(1, 300), -3000, 3000)); return [preorder(t), inorder(t)]; },
    solve(pre, ino) { const idx = new Map(ino.map((v, i) => [v, i])); let p = 0; const build = (lo, hi) => { if (lo > hi) return null; const v = pre[p++]; const n = new TreeNode(v); const m = idx.get(v); n.left = build(lo, m - 1); n.right = build(m + 1, hi); return n; }; return build(0, ino.length - 1); },
  },
  {
    slug: 'construct-binary-tree-from-inorder-and-postorder-traversal', title: 'Construct Binary Tree from Inorder and Postorder Traversal', difficulty: 'medium', topics: ['Tree', 'Divide and Conquer', 'Hash Table'],
    sig: 'buildTree(inorder: int[], postorder: int[]): TreeNode',
    description: 'Given the inorder and postorder traversals of a tree with distinct values, rebuild the tree and return its root.',
    constraints: ['1 ≤ n ≤ 3000', 'values are distinct'],
    examples: [[[9, 3, 15, 20, 7], [9, 15, 7, 20, 3]], [[-1], [-1]], [[2, 1], [2, 1]]],
    gen: (r) => { const t = toTree(distinctTree(r, r.int(1, 300), -3000, 3000)); return [inorder(t), postorder(t)]; },
    solve(ino, post) { const idx = new Map(ino.map((v, i) => [v, i])); let p = post.length - 1; const build = (lo, hi) => { if (lo > hi) return null; const v = post[p--]; const n = new TreeNode(v); const m = idx.get(v); n.right = build(m + 1, hi); n.left = build(lo, m - 1); return n; }; return build(0, ino.length - 1); },
  },
  {
    slug: 'binary-tree-maximum-path-sum', title: 'Binary Tree Maximum Path Sum', difficulty: 'hard', topics: ['Tree', 'DFS', 'Dynamic Programming'],
    sig: 'maxPathSum(root: TreeNode): int',
    description: 'A path is a sequence of nodes where each adjacent pair is connected by an edge; a node appears at most once and the path need not pass through the root. Return the maximum sum of values over all non-empty paths.',
    constraints: ['1 ≤ number of nodes ≤ 3·10⁴', '-1000 ≤ Node.val ≤ 1000'],
    examples: [[[1, 2, 3]], [[-10, 9, 20, null, null, 15, 7]], [[-3]]],
    gen: (r) => [anyTree(r, 300, -1000, 1000, 1)],
    solve(t) { let best = -Infinity; const g = (n) => { if (!n) return 0; const a = Math.max(0, g(n.left)), b = Math.max(0, g(n.right)); best = Math.max(best, n.val + a + b); return n.val + Math.max(a, b); }; g(t); return best; },
  },
  {
    slug: 'symmetric-tree', title: 'Symmetric Tree', difficulty: 'easy', topics: ['Tree', 'DFS', 'BFS'],
    sig: 'isSymmetric(root: TreeNode): bool',
    description: 'Return whether the tree is a mirror of itself (symmetric around its center).',
    constraints: ['1 ≤ number of nodes ≤ 1000', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, 2, 2, 3, 4, 4, 3]], [[1, 2, 2, null, 3, null, 3]], [[1]]],
    gen: (r) => {
      const half = toTree(r.tree(r.int(0, 40), -3, 3));
      const mirror = (t) => (t ? new TreeNode(t.val, mirror(t.right), mirror(t.left)) : null);
      const copy = (t) => (t ? new TreeNode(t.val, copy(t.left), copy(t.right)) : null);
      const arr = toArr(new TreeNode(r.int(-3, 3), copy(half), mirror(half)));
      const idx = nodeIndexes(arr).filter((i) => i > 0);
      if (idx.length && r.bool(0.35)) arr[r.pick(idx)] += 1;
      return [arr];
    },
    solve(t) { const m = (a, b) => (!a && !b) || (!!a && !!b && a.val === b.val && m(a.left, b.right) && m(a.right, b.left)); return m(t.left, t.right); },
  },
  {
    slug: 'path-sum', title: 'Path Sum', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'hasPathSum(root: TreeNode, targetSum: int): bool',
    description: 'Return `true` if the tree has a root-to-leaf path whose values add up to `targetSum`. A leaf has no children. An empty tree has no paths.',
    constraints: ['0 ≤ number of nodes ≤ 5000', '-1000 ≤ Node.val, targetSum ≤ 1000'],
    examples: [[[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1], 22], [[1, 2, 3], 5], [[], 0]],
    gen: (r) => { const t = anyTree(r, 200, -10, 10); return [t, t.length && r.bool(0.6) ? randomLeafSum(r, t) : r.int(-30, 30)]; },
    solve(t, s) { const go = (n, rem) => { if (!n) return false; rem -= n.val; if (!n.left && !n.right) return rem === 0; return go(n.left, rem) || go(n.right, rem); }; return go(t, s); },
  },
  {
    slug: 'path-sum-ii', title: 'Path Sum II', difficulty: 'medium', topics: ['Tree', 'DFS', 'Backtracking'],
    sig: 'pathSum(root: TreeNode, targetSum: int): int[][]',
    description: 'Return every root-to-leaf path (as a list of node values from root to leaf) whose sum equals `targetSum`. The paths may be returned in any order.',
    constraints: ['0 ≤ number of nodes ≤ 5000', '-1000 ≤ Node.val, targetSum ≤ 1000'],
    examples: [[[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, 5, 1], 22], [[1, 2, 3], 5], [[1, 2], 0]],
    compare: 'unordered',
    gen: (r) => { const t = anyTree(r, 120, -3, 3); return [t, t.length && r.bool(0.7) ? randomLeafSum(r, t) : r.int(-10, 10)]; },
    solve(t, s) { const res = [], path = []; const go = (n, rem) => { if (!n) return; path.push(n.val); rem -= n.val; if (!n.left && !n.right) { if (rem === 0) res.push(path.slice()); } else { go(n.left, rem); go(n.right, rem); } path.pop(); }; go(t, s); return res; },
  },
  {
    slug: 'minimum-depth-of-binary-tree', title: 'Minimum Depth of Binary Tree', difficulty: 'easy', topics: ['Tree', 'BFS', 'DFS'],
    sig: 'minDepth(root: TreeNode): int',
    description: 'Return the number of nodes on the shortest path from the root down to the nearest **leaf** (a node with no children). An empty tree has depth 0.',
    constraints: ['0 ≤ number of nodes ≤ 10⁵', '-1000 ≤ Node.val ≤ 1000'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[2, null, 3, null, 4, null, 5, null, 6]], [[]]],
    gen: (r) => [anyTree(r, 300)],
    solve(t) { const d = (n) => { if (!n) return 0; if (!n.left) return 1 + d(n.right); if (!n.right) return 1 + d(n.left); return 1 + Math.min(d(n.left), d(n.right)); }; return d(t); },
  },
  {
    slug: 'binary-tree-inorder-traversal', title: 'Binary Tree Inorder Traversal', difficulty: 'easy', topics: ['Tree', 'Stack', 'DFS'],
    sig: 'inorderTraversal(root: TreeNode): int[]',
    description: 'Return the inorder traversal (left subtree, node, right subtree) of the tree. Recursion is easy — can you do it iteratively?',
    constraints: ['0 ≤ number of nodes ≤ 100', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, null, 2, 3]], [[1, 2, 3, 4, 5, null, 8, null, null, 6, 7, 9]], [[]]],
    gen: (r) => [anyTree(r, 200)],
    solve: (t) => inorder(t),
  },
  {
    slug: 'binary-tree-preorder-traversal', title: 'Binary Tree Preorder Traversal', difficulty: 'easy', topics: ['Tree', 'Stack', 'DFS'],
    sig: 'preorderTraversal(root: TreeNode): int[]',
    description: 'Return the preorder traversal (node, left subtree, right subtree) of the tree.',
    constraints: ['0 ≤ number of nodes ≤ 100', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, null, 2, 3]], [[1, 2, 3, 4, 5, null, 8, null, null, 6, 7, 9]], [[]]],
    gen: (r) => [anyTree(r, 200)],
    solve: (t) => preorder(t),
  },
  {
    slug: 'binary-tree-postorder-traversal', title: 'Binary Tree Postorder Traversal', difficulty: 'easy', topics: ['Tree', 'Stack', 'DFS'],
    sig: 'postorderTraversal(root: TreeNode): int[]',
    description: 'Return the postorder traversal (left subtree, right subtree, node) of the tree.',
    constraints: ['0 ≤ number of nodes ≤ 100', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, null, 2, 3]], [[1, 2, 3, 4, 5, null, 8, null, null, 6, 7, 9]], [[]]],
    gen: (r) => [anyTree(r, 200)],
    solve: (t) => postorder(t),
  },
  {
    slug: 'binary-tree-zigzag-level-order-traversal', title: 'Binary Tree Zigzag Level Order Traversal', difficulty: 'medium', topics: ['Tree', 'BFS'],
    sig: 'zigzagLevelOrder(root: TreeNode): int[][]',
    description: 'Return the values level by level, alternating direction: the first level left to right, the next right to left, and so on.',
    constraints: ['0 ≤ number of nodes ≤ 2000', '-100 ≤ Node.val ≤ 100'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[1]], [[]]],
    gen: (r) => [anyTree(r, 300)],
    solve: (t) => levels(t).map((l, i) => (i % 2 ? l.reverse() : l)),
  },
  {
    slug: 'binary-tree-level-order-traversal-ii', title: 'Binary Tree Level Order Traversal II', difficulty: 'medium', topics: ['Tree', 'BFS'],
    sig: 'levelOrderBottom(root: TreeNode): int[][]',
    description: 'Return the values level by level from the **bottom** level up; within a level, from left to right.',
    constraints: ['0 ≤ number of nodes ≤ 2000', '-1000 ≤ Node.val ≤ 1000'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[1]], [[]]],
    gen: (r) => [anyTree(r, 300, -1000, 1000)],
    solve: (t) => levels(t).reverse(),
  },
  {
    slug: 'lowest-common-ancestor-of-a-binary-tree', title: 'Lowest Common Ancestor of a Binary Tree', difficulty: 'medium', topics: ['Tree', 'DFS'],
    sig: 'lowestCommonAncestor(root: TreeNode, p: int, q: int): int',
    description: 'The tree has distinct values; `p` and `q` are two different values in it. Return the value of their lowest common ancestor (a node counts as a descendant of itself).',
    constraints: ['2 ≤ number of nodes ≤ 10⁵', 'all values are distinct', 'p ≠ q'],
    examples: [[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 1], [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 4], [[1, 2], 1, 2]],
    gen: (r) => { const t = distinctTree(r, r.int(2, 300)); const [p, q] = r.shuffle(values(t)); return [t, p, q]; },
    solve: (t, p, q) => lca(t, p, q).val,
  },
  {
    slug: 'sum-root-to-leaf-numbers', title: 'Sum Root to Leaf Numbers', difficulty: 'medium', topics: ['Tree', 'DFS'],
    sig: 'sumNumbers(root: TreeNode): int',
    description: 'Each node holds a digit 0–9, and each root-to-leaf path spells a number (e.g. 1 → 2 → 3 is 123). Return the sum of all these numbers.',
    constraints: ['1 ≤ number of nodes ≤ 1000', '0 ≤ Node.val ≤ 9', 'depth ≤ 9'],
    examples: [[[1, 2, 3]], [[4, 9, 0, 5, 1]], [[0]]],
    gen: (r) => { let t; do { t = r.tree(r.int(1, 40), 0, 9); } while (height(toTree(t)) > 9); return [t]; },
    solve(t) { const go = (n, cur) => { if (!n) return 0; cur = cur * 10 + n.val; if (!n.left && !n.right) return cur; return go(n.left, cur) + go(n.right, cur); }; return go(t, 0); },
  },
  {
    slug: 'flatten-binary-tree-to-linked-list', title: 'Flatten Binary Tree to Linked List', difficulty: 'medium', topics: ['Tree', 'DFS', 'Linked List'],
    sig: 'flatten(root: TreeNode): void@0',
    description: 'Flatten the tree **in place** into a "linked list" that uses `right` pointers, in preorder; every `left` pointer must become null. Return nothing.',
    constraints: ['0 ≤ number of nodes ≤ 2000', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, 2, 5, 3, 4, null, 6]], [[]], [[0]]],
    gen: (r) => [anyTree(r, 200)],
    solve(t) { const ns = []; const go = (n) => { if (n) { ns.push(n); go(n.left); go(n.right); } }; go(t); ns.forEach((n, i) => { n.left = null; n.right = ns[i + 1] ?? null; }); },
  },
  {
    slug: 'convert-sorted-array-to-binary-search-tree', title: 'Convert Sorted Array to Binary Search Tree', difficulty: 'easy', topics: ['Tree', 'Binary Search Tree', 'Divide and Conquer'],
    sig: 'sortedArrayToBST(nums: int[]): TreeNode',
    description: 'Turn the strictly increasing array into a **height-balanced** binary search tree. Any valid balanced BST is accepted.',
    constraints: ['1 ≤ n ≤ 10⁴', '-10⁴ ≤ nums[i] ≤ 10⁴', 'strictly increasing'],
    examples: [[[-10, -3, 0, 5, 9]], [[1, 3]], [[7]]],
    gen: (r) => [r.distinct(r.int(1, 500), -10000, 10000).sort((a, b) => a - b)],
    check: ([nums], got) => { if (!Array.isArray(got)) return false; const t = toTree(got); return isBST(t) && balanced(t) && JSON.stringify(inorder(t)) === JSON.stringify(nums); },
    solve(nums) { const b = (lo, hi) => { if (lo > hi) return null; const m = (lo + hi) >> 1; return new TreeNode(nums[m], b(lo, m - 1), b(m + 1, hi)); }; return b(0, nums.length - 1); },
  },
  {
    slug: 'insert-into-a-binary-search-tree', title: 'Insert into a Binary Search Tree', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree'],
    sig: 'insertIntoBST(root: TreeNode, val: int): TreeNode',
    description: 'Insert `val` (not already in the tree) into the BST as a **new leaf**, following the BST rule from the root down. Return the root.',
    constraints: ['0 ≤ number of nodes ≤ 10⁴', 'values are distinct', 'val is not in the tree'],
    examples: [[[4, 2, 7, 1, 3], 5], [[40, 20, 60, 10, 30, 50, 70], 25], [[], 5]],
    gen: (r) => { const t = r.bst(r.int(0, 300)); const have = new Set(values(t)); let v; do { v = r.int(-1100, 1100); } while (have.has(v)); return [t, v]; },
    solve(t, v) { const node = new TreeNode(v); if (!t) return node; let c = t; for (;;) { if (v < c.val) { if (!c.left) { c.left = node; break; } c = c.left; } else { if (!c.right) { c.right = node; break; } c = c.right; } } return t; },
  },
  {
    slug: 'delete-node-in-a-bst', title: 'Delete Node in a BST', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree'],
    sig: 'deleteNode(root: TreeNode, key: int): TreeNode',
    description: 'Delete the node with value `key` from the BST (if it exists) and return the root. The result must still be a valid BST with all other values; any such tree is accepted.',
    constraints: ['0 ≤ number of nodes ≤ 10⁴', 'values are distinct'],
    examples: [[[5, 3, 6, 2, 4, null, 7], 3], [[5, 3, 6, 2, 4, null, 7], 0], [[], 0]],
    gen: (r) => { const t = r.bst(r.int(0, 300)); return [t, t.length && r.bool(0.8) ? r.pick(values(t)) : r.int(-1000, 1000)]; },
    check: ([root, key], got) => { if (!Array.isArray(got)) return false; const t = toTree(got); const want = inorder(toTree(root)).filter((v) => v !== key); return isBST(t) && JSON.stringify(inorder(t)) === JSON.stringify(want); },
    solve(t, key) { const del = (n, k) => { if (!n) return null; if (k < n.val) n.left = del(n.left, k); else if (k > n.val) n.right = del(n.right, k); else { if (!n.left) return n.right; if (!n.right) return n.left; let s = n.right; while (s.left) s = s.left; n.val = s.val; n.right = del(n.right, s.val); } return n; }; return del(t, key); },
  },
  {
    slug: 'search-in-a-binary-search-tree', title: 'Search in a Binary Search Tree', difficulty: 'easy', topics: ['Tree', 'Binary Search Tree'],
    sig: 'searchBST(root: TreeNode, val: int): TreeNode',
    description: 'Find the node whose value is `val` and return the subtree rooted there, or an empty tree if it does not exist.',
    constraints: ['1 ≤ number of nodes ≤ 5000', 'values are distinct'],
    examples: [[[4, 2, 7, 1, 3], 2], [[4, 2, 7, 1, 3], 5], [[1], 1]],
    gen: (r) => { const t = r.bst(r.int(1, 300)); return [t, r.bool(0.7) ? r.pick(values(t)) : r.int(-1000, 1000)]; },
    solve(t, v) { while (t && t.val !== v) t = v < t.val ? t.left : t.right; return t; },
  },
  {
    slug: 'average-of-levels-in-binary-tree', title: 'Average of Levels in Binary Tree', difficulty: 'easy', topics: ['Tree', 'BFS'],
    sig: 'averageOfLevels(root: TreeNode): double[]',
    description: 'Return the average value of the nodes on each level. Answers within 10⁻⁵ are accepted.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '-2³¹ ≤ Node.val ≤ 2³¹ − 1'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[3, 9, 20, 15, 7]], [[5]]],
    gen: (r) => [anyTree(r, 300, r.pick([-1000, -2147483648]), r.pick([1000, 2147483647]), 1)],
    solve: (t) => levels(t).map((l) => l.reduce((a, b) => a + b, 0) / l.length),
  },
  {
    slug: 'maximum-width-of-binary-tree', title: 'Maximum Width of Binary Tree', difficulty: 'medium', topics: ['Tree', 'BFS'],
    sig: 'widthOfBinaryTree(root: TreeNode): int',
    description: 'The width of a level is the distance between its leftmost and rightmost non-null nodes, counting the null positions between them as if the tree were complete. Return the maximum width over all levels.',
    constraints: ['1 ≤ number of nodes ≤ 3000', 'the answer fits in a 32-bit signed integer'],
    examples: [[[1, 3, 2, 5, 3, null, 9]], [[1, 3, 2, 5, null, null, 9, 6, null, 7]], [[1, 3, 2, 5]]],
    gen: (r) => { let t; do { t = anyTree(r, 200, -100, 100, 1); } while (width(toTree(t)) > 2147483647n); return [t]; },
    solve: (t) => Number(width(t)),
  },
  {
    slug: 'binary-tree-paths', title: 'Binary Tree Paths', difficulty: 'easy', topics: ['Tree', 'DFS', 'Backtracking'],
    sig: 'binaryTreePaths(root: TreeNode): string[]',
    description: 'Return all root-to-leaf paths written like `"1->2->5"`, in any order.',
    constraints: ['1 ≤ number of nodes ≤ 100', '-100 ≤ Node.val ≤ 100'],
    examples: [[[1, 2, 3, null, 5]], [[1]], [[-1, 2]]],
    compare: 'unordered',
    gen: (r) => [anyTree(r, 100, -100, 100, 1)],
    solve(t) { const res = []; const go = (n, p) => { if (!n) return; const s = p ? `${p}->${n.val}` : String(n.val); if (!n.left && !n.right) res.push(s); go(n.left, s); go(n.right, s); }; go(t, ''); return res; },
  },
  {
    slug: 'sum-of-left-leaves', title: 'Sum of Left Leaves', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'sumOfLeftLeaves(root: TreeNode): int',
    description: 'Return the sum of all leaves that are the **left** child of their parent.',
    constraints: ['1 ≤ number of nodes ≤ 1000', '-1000 ≤ Node.val ≤ 1000'],
    examples: [[[3, 9, 20, null, null, 15, 7]], [[1]], [[1, 2, 3, 4, 5]]],
    gen: (r) => [anyTree(r, 300, -1000, 1000, 1)],
    solve(t) { const go = (n, isLeft) => { if (!n) return 0; if (!n.left && !n.right) return isLeft ? n.val : 0; return go(n.left, true) + go(n.right, false); }; return go(t, false); },
  },
  {
    slug: 'merge-two-binary-trees', title: 'Merge Two Binary Trees', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'mergeTrees(root1: TreeNode, root2: TreeNode): TreeNode',
    description: 'Overlay the two trees: where both have a node, the merged node holds the sum of the values; otherwise use the node that exists. Return the merged tree.',
    constraints: ['0 ≤ nodes in each tree ≤ 2000', '-10⁴ ≤ Node.val ≤ 10⁴'],
    examples: [[[1, 3, 2, 5], [2, 1, 3, null, 4, null, 7]], [[1], [1, 2]], [[], []]],
    gen: (r) => [anyTree(r, 150), anyTree(r, 150)],
    solve(a, b) { const m = (x, y) => (!x ? y : !y ? x : new TreeNode(x.val + y.val, m(x.left, y.left), m(x.right, y.right))); return m(a, b); },
  },
  {
    slug: 'house-robber-iii', title: 'House Robber III', difficulty: 'medium', topics: ['Tree', 'Dynamic Programming', 'DFS'],
    sig: 'rob(root: TreeNode): int',
    description: 'Houses form a binary tree. You cannot rob two houses that are directly connected (parent and child). Return the maximum amount you can rob.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '0 ≤ Node.val ≤ 10⁴'],
    examples: [[[3, 2, 3, null, 3, null, 1]], [[3, 4, 5, 1, 3, null, 1]], [[7]]],
    gen: (r) => [anyTree(r, 300, 0, 10000, 1)],
    solve(t) { const g = (n) => { if (!n) return [0, 0]; const a = g(n.left), b = g(n.right); return [n.val + a[1] + b[1], Math.max(...a) + Math.max(...b)]; }; return Math.max(...g(t)); },
  },
  {
    slug: 'path-sum-iii', title: 'Path Sum III', difficulty: 'medium', topics: ['Tree', 'DFS', 'Prefix Sum'],
    sig: 'pathSum(root: TreeNode, targetSum: int): int',
    description: 'Count the paths whose values add up to `targetSum`. A path can start and end at any nodes but must go **downwards** (from parent to child).',
    constraints: ['0 ≤ number of nodes ≤ 1000', '-10⁹ ≤ Node.val ≤ 10⁹', '-1000 ≤ targetSum ≤ 1000'],
    examples: [[[10, 5, -3, 3, 2, null, 11, 3, -2, null, 1], 8], [[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, 5, 1], 22], [[], 0]],
    gen: (r) => [anyTree(r, 200, -5, 5), r.int(-8, 8)],
    solve(t, s) { let c = 0; const down = (n, rem) => { if (!n) return; if (n.val === rem) c++; down(n.left, rem - n.val); down(n.right, rem - n.val); }; for (const n of allNodes(t)) down(n, s); return c; },
  },
  {
    slug: 'all-nodes-distance-k-in-binary-tree', title: 'All Nodes Distance K in Binary Tree', difficulty: 'medium', topics: ['Tree', 'BFS', 'Graph'],
    sig: 'distanceK(root: TreeNode, target: int, k: int): int[]',
    description: 'The tree has distinct values and `target` is one of them. Return the values of all nodes exactly `k` edges away from the target node, **sorted in increasing order**.',
    constraints: ['1 ≤ number of nodes ≤ 500', 'values are distinct', '0 ≤ k ≤ 1000'],
    examples: [[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 2], [[1], 1, 3], [[0, 1, null, 3, 2], 2, 1]],
    gen: (r) => { const t = distinctTree(r, r.int(1, 300), 0, 1000); return [t, r.pick(values(t)), r.int(0, 8)]; },
    solve(t, target, k) { const adj = new Map(); const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); }; for (const n of allNodes(t)) { adj.set(n.val, adj.get(n.val) ?? []); for (const c of [n.left, n.right]) if (c) { link(n.val, c.val); link(c.val, n.val); } } let level = [target]; const seen = new Set(level); for (let d = 0; d < k && level.length; d++) { const nx = []; for (const v of level) for (const w of adj.get(v)) if (!seen.has(w)) { seen.add(w); nx.push(w); } level = nx; } return level.sort((a, b) => a - b); },
  },
  {
    slug: 'trim-a-binary-search-tree', title: 'Trim a Binary Search Tree', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree', 'DFS'],
    sig: 'trimBST(root: TreeNode, low: int, high: int): TreeNode',
    description: 'Remove every node whose value is outside `[low, high]`, keeping the relative structure of the remaining nodes (a kept node stays a descendant of its kept ancestors). The result is unique; return its root.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', 'values are distinct', 'low ≤ high'],
    examples: [[[1, 0, 2], 1, 2], [[3, 0, 4, null, 2, null, null, 1], 1, 3], [[1], 2, 4]],
    gen: (r) => { const t = r.bst(r.int(1, 300)); const a = r.int(-1100, 1100), b = r.int(-1100, 1100); return [t, Math.min(a, b), Math.max(a, b)]; },
    solve(t, lo, hi) { const trim = (n) => { if (!n) return null; if (n.val < lo) return trim(n.right); if (n.val > hi) return trim(n.left); n.left = trim(n.left); n.right = trim(n.right); return n; }; return trim(t); },
  },
  {
    slug: 'cousins-in-binary-tree', title: 'Cousins in Binary Tree', difficulty: 'easy', topics: ['Tree', 'BFS', 'DFS'],
    sig: 'isCousins(root: TreeNode, x: int, y: int): bool',
    description: 'In a tree with distinct values, two nodes are cousins if they are at the same depth but have different parents. Return whether the nodes with values `x` and `y` are cousins.',
    constraints: ['2 ≤ number of nodes ≤ 100', 'values are distinct', 'x ≠ y, both exist'],
    examples: [[[1, 2, 3, 4], 4, 3], [[1, 2, 3, null, 4, null, 5], 5, 4], [[1, 2, 3, null, 4], 2, 3]],
    gen: (r) => { const t = distinctTree(r, r.int(2, 100), 1, 500); const v = values(t); if (r.bool(0.5)) { const lv = levels(toTree(t)).filter((l) => l.length >= 2); if (lv.length) { const [x, y] = r.shuffle(r.pick(lv)); return [t, x, y]; } } const [x, y] = r.shuffle(v); return [t, x, y]; },
    solve(t, x, y) { const info = new Map(); const go = (n, p, d) => { if (!n) return; info.set(n.val, [p, d]); go(n.left, n.val, d + 1); go(n.right, n.val, d + 1); }; go(t, null, 0); const a = info.get(x), b = info.get(y); return a[1] === b[1] && a[0] !== b[0]; },
  },
  {
    slug: 'count-complete-tree-nodes', title: 'Count Complete Tree Nodes', difficulty: 'easy', topics: ['Tree', 'Binary Search', 'DFS'],
    sig: 'countNodes(root: TreeNode): int',
    description: 'The tree is *complete*: every level except possibly the last is full, and the last level is filled from the left. Return the number of nodes in less than O(n) time.',
    constraints: ['0 ≤ number of nodes ≤ 5·10⁴'],
    examples: [[[1, 2, 3, 4, 5, 6]], [[]], [[1]]],
    gen: (r) => [r.arr(r.int(0, 2000), 1, 100)],
    solve: (t) => allNodes(t).length,
  },
  {
    slug: 'minimum-absolute-difference-in-bst', title: 'Minimum Absolute Difference in BST', difficulty: 'easy', topics: ['Tree', 'Binary Search Tree', 'DFS'],
    sig: 'getMinimumDifference(root: TreeNode): int',
    description: 'Return the minimum absolute difference between the values of any two different nodes of the BST.',
    constraints: ['2 ≤ number of nodes ≤ 10⁴', '0 ≤ Node.val ≤ 10⁵'],
    examples: [[[4, 2, 6, 1, 3]], [[1, 0, 48, null, null, 12, 49]], [[1, null, 3]]],
    gen: (r) => [r.bst(r.int(2, 300), 0, 100000)],
    solve(t) { const v = inorder(t); let best = Infinity; for (let i = 1; i < v.length; i++) best = Math.min(best, v[i] - v[i - 1]); return best; },
  },
  {
    slug: 'two-sum-iv-input-is-a-bst', title: 'Two Sum IV – Input is a BST', difficulty: 'easy', topics: ['Tree', 'Binary Search Tree', 'Hash Table'],
    sig: 'findTarget(root: TreeNode, k: int): bool',
    description: 'Return `true` if two **different** nodes of the BST have values that add up to `k`.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '-10⁴ ≤ Node.val ≤ 10⁴', '-10⁵ ≤ k ≤ 10⁵'],
    examples: [[[5, 3, 6, 2, 4, null, 7], 9], [[5, 3, 6, 2, 4, null, 7], 28], [[1], 2]],
    gen: (r) => { const t = r.bst(r.int(1, 300)); const v = values(t); return [t, v.length > 1 && r.bool(0.5) ? r.shuffle(v).slice(0, 2).reduce((a, b) => a + b) : r.int(-2000, 2000)]; },
    solve(t, k) { const v = inorder(t); let i = 0, j = v.length - 1; while (i < j) { const s = v[i] + v[j]; if (s === k) return true; if (s < k) i++; else j--; } return false; },
  },
  {
    slug: 'binary-tree-tilt', title: 'Binary Tree Tilt', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'findTilt(root: TreeNode): int',
    description: 'The tilt of a node is the absolute difference between the sum of its left subtree and the sum of its right subtree (an empty subtree sums to 0). Return the sum of all tilts.',
    constraints: ['0 ≤ number of nodes ≤ 10⁴', '-1000 ≤ Node.val ≤ 1000'],
    examples: [[[1, 2, 3]], [[4, 2, 9, 3, 5, null, 7]], [[]]],
    gen: (r) => [anyTree(r, 300, -1000, 1000)],
    solve(t) { let tilt = 0; const s = (n) => { if (!n) return 0; const a = s(n.left), b = s(n.right); tilt += Math.abs(a - b); return a + b + n.val; }; s(t); return tilt; },
  },
  {
    slug: 'maximum-difference-between-node-and-ancestor', title: 'Maximum Difference Between Node and Ancestor', difficulty: 'medium', topics: ['Tree', 'DFS'],
    sig: 'maxAncestorDiff(root: TreeNode): int',
    description: 'Return the maximum `|a.val − b.val|` where node `a` is an ancestor of node `b`.',
    constraints: ['2 ≤ number of nodes ≤ 5000', '0 ≤ Node.val ≤ 10⁵'],
    examples: [[[8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13]], [[1, null, 2, null, 0, 3]], [[5, 5]]],
    gen: (r) => [anyTree(r, 300, 0, 100000, 2)],
    solve(t) { const go = (n, lo, hi) => { if (!n) return hi - lo; lo = Math.min(lo, n.val); hi = Math.max(hi, n.val); return Math.max(go(n.left, lo, hi), go(n.right, lo, hi)); }; return go(t, t.val, t.val); },
  },
  {
    slug: 'deepest-leaves-sum', title: 'Deepest Leaves Sum', difficulty: 'medium', topics: ['Tree', 'BFS', 'DFS'],
    sig: 'deepestLeavesSum(root: TreeNode): int',
    description: 'Return the sum of the values on the deepest level of the tree.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '1 ≤ Node.val ≤ 100'],
    examples: [[[1, 2, 3, 4, 5, null, 6, 7, null, null, null, null, 8]], [[6, 7, 8, 2, 7, 1, 3, 9, null, 1, 4, null, null, null, 5]], [[1]]],
    gen: (r) => [anyTree(r, 300, 1, 100, 1)],
    solve: (t) => levels(t).pop().reduce((a, b) => a + b, 0),
  },
  {
    slug: 'univalued-binary-tree', title: 'Univalued Binary Tree', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'isUnivalTree(root: TreeNode): bool',
    description: 'Return `true` if every node in the tree has the same value.',
    constraints: ['1 ≤ number of nodes ≤ 100', '0 ≤ Node.val < 100'],
    examples: [[[1, 1, 1, 1, 1, null, 1]], [[2, 2, 2, 5, 2]], [[7]]],
    gen: (r) => { const t = r.tree(r.int(1, 100), 3, 3); if (r.bool(0.5)) t[r.pick(nodeIndexes(t))] = r.int(0, 99); return [t]; },
    solve: (t) => allNodes(t).every((n) => n.val === t.val),
  },
  {
    slug: 'leaf-similar-trees', title: 'Leaf-Similar Trees', difficulty: 'easy', topics: ['Tree', 'DFS'],
    sig: 'leafSimilar(root1: TreeNode, root2: TreeNode): bool',
    description: 'The leaf value sequence of a tree lists its leaves from left to right. Return `true` if both trees have the same leaf value sequence.',
    constraints: ['1 ≤ nodes in each tree ≤ 200', '0 ≤ Node.val ≤ 200'],
    examples: [[[3, 5, 1, 6, 2, 9, 8, null, null, 7, 4], [3, 5, 1, 6, 7, 4, 2, null, null, null, null, null, null, 9, 8]], [[1, 2, 3], [1, 3, 2]], [[1], [1]]],
    gen: (r) => {
      const a = r.tree(r.int(1, 120), 0, 5);
      if (r.bool(0.5)) { const t = toTree(a); for (const n of allNodes(t)) if (n.left || n.right) n.val = r.int(0, 200); return [a, toArr(t)]; }
      return [a, r.tree(r.int(1, 120), 0, 5)];
    },
    solve(a, b) { const leaves = (t) => allNodes(t).filter((n) => !n.left && !n.right).map((n) => n.val).join(','); return leaves(a) === leaves(b); },
  },
  {
    slug: 'range-sum-of-bst', title: 'Range Sum of BST', difficulty: 'easy', topics: ['Tree', 'Binary Search Tree', 'DFS'],
    sig: 'rangeSumBST(root: TreeNode, low: int, high: int): int',
    description: 'Return the sum of the values of all BST nodes whose value is in the inclusive range `[low, high]`.',
    constraints: ['1 ≤ number of nodes ≤ 2·10⁴', 'values are distinct', 'low ≤ high'],
    examples: [[[10, 5, 15, 3, 7, null, 18], 7, 15], [[10, 5, 15, 3, 7, 13, 18, 1, null, 6], 6, 10], [[1], 1, 1]],
    gen: (r) => { const t = r.bst(r.int(1, 300)); const a = r.int(-1000, 1000), b = r.int(-1000, 1000); return [t, Math.min(a, b), Math.max(a, b)]; },
    solve: (t, lo, hi) => inorder(t).filter((v) => v >= lo && v <= hi).reduce((a, b) => a + b, 0),
  },
  {
    slug: 'longest-zigzag-path-in-a-binary-tree', title: 'Longest ZigZag Path in a Binary Tree', difficulty: 'medium', topics: ['Tree', 'DFS', 'Dynamic Programming'],
    sig: 'longestZigZag(root: TreeNode): int',
    description: 'A zigzag path starts at any node, picks a direction (left or right), moves to that child, then keeps switching direction at each step. Its length is the number of edges. Return the longest zigzag length.',
    constraints: ['1 ≤ number of nodes ≤ 5·10⁴', '1 ≤ Node.val ≤ 100'],
    examples: [[[1, null, 1, 1, 1, null, null, 1, 1, null, 1, null, null, null, 1]], [[1, 1, 1, null, 1, null, null, 1, 1, null, 1]], [[1]]],
    gen: (r) => [anyTree(r, 300, 1, 100, 1)],
    solve(t) { let best = 0; const go = (n, l, rr) => { if (!n) return; best = Math.max(best, l, rr); go(n.left, rr + 1, 0); go(n.right, 0, l + 1); }; go(t, 0, 0); return best; },
  },
  {
    slug: 'maximum-level-sum-of-a-binary-tree', title: 'Maximum Level Sum of a Binary Tree', difficulty: 'medium', topics: ['Tree', 'BFS'],
    sig: 'maxLevelSum(root: TreeNode): int',
    description: 'Levels are numbered from 1 at the root. Return the smallest level number whose sum of values is the largest.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '-10⁵ ≤ Node.val ≤ 10⁵'],
    examples: [[[1, 7, 0, 7, -8, null, null]], [[989, null, 10250, 98693, -89388, null, null, null, -32127]], [[5]]],
    gen: (r) => [anyTree(r, 300, -100, 100, 1)],
    solve(t) { const s = levels(t).map((l) => l.reduce((a, b) => a + b, 0)); return s.indexOf(Math.max(...s)) + 1; },
  },
  {
    slug: 'find-bottom-left-tree-value', title: 'Find Bottom Left Tree Value', difficulty: 'medium', topics: ['Tree', 'BFS', 'DFS'],
    sig: 'findBottomLeftValue(root: TreeNode): int',
    description: 'Return the leftmost value in the last (deepest) level of the tree.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '-2³¹ ≤ Node.val ≤ 2³¹ − 1'],
    examples: [[[2, 1, 3]], [[1, 2, 3, 4, null, 5, 6, null, null, 7]], [[0]]],
    gen: (r) => [anyTree(r, 300, -1000, 1000, 1)],
    solve: (t) => levels(t).pop()[0],
  },
  {
    slug: 'find-largest-value-in-each-tree-row', title: 'Find Largest Value in Each Tree Row', difficulty: 'medium', topics: ['Tree', 'BFS', 'DFS'],
    sig: 'largestValues(root: TreeNode): int[]',
    description: 'Return the largest value of each level of the tree, from top to bottom.',
    constraints: ['0 ≤ number of nodes ≤ 10⁴', '-2³¹ ≤ Node.val ≤ 2³¹ − 1'],
    examples: [[[1, 3, 2, 5, 3, null, 9]], [[1, 2, 3]], [[]]],
    gen: (r) => [anyTree(r, 300, r.pick([-100, -2147483648]), r.pick([100, 2147483647]))],
    solve: (t) => levels(t).map((l) => Math.max(...l)),
  },
  {
    slug: 'binary-tree-pruning', title: 'Binary Tree Pruning', difficulty: 'medium', topics: ['Tree', 'DFS'],
    sig: 'pruneTree(root: TreeNode): TreeNode',
    description: 'Every node holds `0` or `1`. Remove every subtree that does not contain a `1` and return the root (which may become empty).',
    constraints: ['1 ≤ number of nodes ≤ 200', 'Node.val ∈ {0, 1}'],
    examples: [[[1, null, 0, 0, 1]], [[1, 0, 1, 0, 0, 0, 1]], [[0]]],
    gen: (r) => [r.tree(r.int(1, 200), 0, r.pick([1, 1, 0]))],
    solve(t) { const p = (n) => { if (!n) return null; n.left = p(n.left); n.right = p(n.right); return n.val === 0 && !n.left && !n.right ? null : n; }; return p(t); },
  },
  {
    slug: 'distribute-coins-in-binary-tree', title: 'Distribute Coins in Binary Tree', difficulty: 'medium', topics: ['Tree', 'DFS'],
    sig: 'distributeCoins(root: TreeNode): int',
    description: 'The tree has `n` nodes and `n` coins in total; `Node.val` is the number of coins at that node. One move takes one coin to an adjacent node. Return the minimum number of moves so that every node has exactly one coin.',
    constraints: ['1 ≤ n ≤ 100', '0 ≤ Node.val ≤ n', 'the sum of all values is n'],
    examples: [[[3, 0, 0]], [[0, 3, 0]], [[1]]],
    gen: (r) => { const shape = r.tree(r.int(1, 100), 0, 0); const idx = nodeIndexes(shape); const t = shape.slice(); for (let c = 0; c < idx.length; c++) t[r.pick(idx)]++; return [t]; },
    solve(t) { let moves = 0; const ex = (n) => { if (!n) return 0; const a = ex(n.left), b = ex(n.right); moves += Math.abs(a) + Math.abs(b); return n.val + a + b - 1; }; ex(t); return moves; },
  },
  {
    slug: 'sum-of-nodes-with-even-valued-grandparent', title: 'Sum of Nodes with Even-Valued Grandparent', difficulty: 'medium', topics: ['Tree', 'DFS', 'BFS'],
    sig: 'sumEvenGrandparent(root: TreeNode): int',
    description: 'Return the sum of the values of all nodes whose grandparent (parent of the parent) has an even value. Return `0` if there are none.',
    constraints: ['1 ≤ number of nodes ≤ 10⁴', '1 ≤ Node.val ≤ 100'],
    examples: [[[6, 7, 8, 2, 7, 1, 3, 9, null, 1, 4, null, null, null, 5]], [[1]], [[2, 1, 1, 3, 3]]],
    gen: (r) => [anyTree(r, 300, 1, 100, 1)],
    solve(t) { const go = (n, p, g) => (n ? (g % 2 === 0 ? n.val : 0) + go(n.left, n.val, p) + go(n.right, n.val, p) : 0); return go(t, 1, 1); },
  },
  {
    slug: 'construct-binary-search-tree-from-preorder-traversal', title: 'Construct BST from Preorder Traversal', difficulty: 'medium', topics: ['Tree', 'Binary Search Tree', 'Stack'],
    sig: 'bstFromPreorder(preorder: int[]): TreeNode',
    description: 'The array is the preorder traversal of a BST with distinct values. Rebuild the BST and return its root.',
    constraints: ['1 ≤ n ≤ 100', '1 ≤ preorder[i] ≤ 1000', 'values are distinct'],
    examples: [[[8, 5, 1, 7, 10, 12]], [[1, 3]], [[4]]],
    gen: (r) => [preorder(toTree(r.bst(r.int(1, 100), 1, 1000)))],
    solve(pre) { let i = 0; const b = (hi) => { if (i === pre.length || pre[i] > hi) return null; const n = new TreeNode(pre[i++]); n.left = b(n.val); n.right = b(hi); return n; }; return b(Infinity); },
  },
];
