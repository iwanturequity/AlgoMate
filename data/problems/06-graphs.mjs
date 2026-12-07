// Graphs: grids, BFS/DFS, topological sort, union-find, shortest paths, MST
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const grid01 = (r, m, n, p = 0.5) => Array.from({ length: m }, () => Array.from({ length: n }, () => (r.bool(p) ? 1 : 0)));
const charGrid = (r, m, n, p, on, off) => Array.from({ length: m }, () => Array.from({ length: n }, () => (r.bool(p) ? on : off)));
const copy2 = (g) => g.map((row) => row.slice());
const randomPairs = (r, n, m, directed = false) => {
  const seen = new Set(), out = [];
  let tries = 0;
  while (out.length < m && tries++ < m * 30 + 10) {
    const u = r.int(0, n - 1), v = r.int(0, n - 1);
    if (u === v) continue;
    const k = directed ? `${u},${v}` : `${Math.min(u, v)},${Math.max(u, v)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push([u, v]);
  }
  return out;
};
class DSU {
  constructor(n) { this.p = Array.from({ length: n }, (_, i) => i); this.count = n; }
  find(x) { while (this.p[x] !== x) x = this.p[x] = this.p[this.p[x]]; return x; }
  union(a, b) { a = this.find(a); b = this.find(b); if (a === b) return false; this.p[a] = b; this.count--; return true; }
}
/** flood a grid region from (i, j) where ok(i, j) holds; marks visited in `seen`, returns cell count */
const flood = (m, n, i, j, ok, seen) => {
  const st = [[i, j]]; seen[i][j] = true; let c = 0;
  while (st.length) {
    const [x, y] = st.pop(); c++;
    for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < m && b < n && !seen[a][b] && ok(a, b)) { seen[a][b] = true; st.push([a, b]); } }
  }
  return c;
};
const falseGrid = (m, n) => Array.from({ length: m }, () => new Array(n).fill(false));
/** multi-source BFS distances on a grid; sources = list of [i, j]; passable(i, j) */
const gridBfs = (m, n, sources, passable) => {
  const d = Array.from({ length: m }, () => new Array(n).fill(-1));
  let q = sources.slice();
  for (const [i, j] of q) d[i][j] = 0;
  while (q.length) {
    const nq = [];
    for (const [x, y] of q) for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < m && b < n && d[a][b] < 0 && passable(a, b)) { d[a][b] = d[x][y] + 1; nq.push([a, b]); } }
    q = nq;
  }
  return d;
};
const cells = (m, n) => { const out = []; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) out.push([i, j]); return out; };

export default [
  {
    slug: 'number-of-islands', title: 'Number of Islands', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS', 'Union Find'],
    sig: 'numIslands(grid: string[][]): int',
    description: 'The grid holds `"1"` (land) and `"0"` (water). An island is land connected horizontally or vertically and surrounded by water. Return the number of islands.',
    constraints: ['1 ≤ m, n ≤ 300'],
    examples: [[[['1', '1', '1', '1', '0'], ['1', '1', '0', '1', '0'], ['1', '1', '0', '0', '0'], ['0', '0', '0', '0', '0']]], [[['1', '1', '0', '0', '0'], ['1', '1', '0', '0', '0'], ['0', '0', '1', '0', '0'], ['0', '0', '0', '1', '1']]], [[['0']]]],
    gen: (r) => [charGrid(r, r.int(1, 40), r.int(1, 40), r.pick([0.3, 0.5, 0.65]), '1', '0')],
    solve(g) { const m = g.length, n = g[0].length, seen = falseGrid(m, n); let c = 0; for (const [i, j] of cells(m, n)) if (g[i][j] === '1' && !seen[i][j]) { c++; flood(m, n, i, j, (a, b) => g[a][b] === '1', seen); } return c; },
  },
  {
    slug: 'max-area-of-island', title: 'Max Area of Island', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS'],
    sig: 'maxAreaOfIsland(grid: int[][]): int',
    description: 'In the 0/1 grid, an island is a group of `1`s connected horizontally or vertically. Return the area (cell count) of the largest island, or `0` if there is none.',
    constraints: ['1 ≤ m, n ≤ 50'],
    examples: [[[[0, 0, 1, 0, 0], [0, 1, 1, 0, 0], [0, 0, 0, 1, 1], [0, 0, 0, 1, 1]]], [[[0, 0, 0, 0]]], [[[1]]]],
    gen: (r) => [grid01(r, r.int(1, 40), r.int(1, 40), r.pick([0.3, 0.5, 0.6]))],
    solve(g) { const m = g.length, n = g[0].length, seen = falseGrid(m, n); let best = 0; for (const [i, j] of cells(m, n)) if (g[i][j] && !seen[i][j]) best = Math.max(best, flood(m, n, i, j, (a, b) => g[a][b] === 1, seen)); return best; },
  },
  {
    slug: 'flood-fill', title: 'Flood Fill', difficulty: 'easy', topics: ['Graph', 'DFS', 'BFS'],
    sig: 'floodFill(image: int[][], sr: int, sc: int, color: int): int[][]',
    description: 'Starting from pixel `(sr, sc)`, recolor it and every pixel connected to it horizontally or vertically that has the same original color, using `color`. Return the image.',
    constraints: ['1 ≤ m, n ≤ 50', '0 ≤ image[i][j], color < 2¹⁶'],
    examples: [[[[1, 1, 1], [1, 1, 0], [1, 0, 1]], 1, 1, 2], [[[0, 0, 0], [0, 0, 0]], 0, 0, 0], [[[5]], 0, 0, 7]],
    gen: (r) => { const m = r.int(1, 30), n = r.int(1, 30); return [r.matrix(m, n, 0, 2), r.int(0, m - 1), r.int(0, n - 1), r.int(0, 3)]; },
    solve(img, sr, sc, color) { const old = img[sr][sc]; if (old === color) return img; const m = img.length, n = img[0].length, seen = falseGrid(m, n); flood(m, n, sr, sc, (a, b) => img[a][b] === old, seen); for (const [i, j] of cells(m, n)) if (seen[i][j]) img[i][j] = color; return img; },
  },
  {
    slug: 'rotting-oranges', title: 'Rotting Oranges', difficulty: 'medium', topics: ['Graph', 'BFS', 'Matrix'],
    sig: 'orangesRotting(grid: int[][]): int',
    description: 'Cells are `0` (empty), `1` (fresh orange) or `2` (rotten). Every minute, fresh oranges next to a rotten one (4 directions) become rotten. Return the minutes until no fresh orange is left, or `-1` if that never happens.',
    constraints: ['1 ≤ m, n ≤ 10', 'grid[i][j] ∈ {0, 1, 2}'],
    examples: [[[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], [[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], [[[0, 2]]]],
    gen: (r) => { const m = r.int(1, 15), n = r.int(1, 15); const w = r.pick([[1, 6, 1], [3, 5, 1], [1, 1, 1]]); return [Array.from({ length: m }, () => Array.from({ length: n }, () => { let x = r.int(1, w[0] + w[1] + w[2]); return x <= w[0] ? 0 : x <= w[0] + w[1] ? 1 : 2; }))]; },
    solve(g) { const m = g.length, n = g[0].length; const src = cells(m, n).filter(([i, j]) => g[i][j] === 2); const d = gridBfs(m, n, src, (a, b) => g[a][b] === 1); let t = 0; for (const [i, j] of cells(m, n)) if (g[i][j] === 1) { if (d[i][j] < 0) return -1; t = Math.max(t, d[i][j]); } return t; },
  },
  {
    slug: 'pacific-atlantic-water-flow', title: 'Pacific Atlantic Water Flow', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS', 'Matrix'],
    sig: 'pacificAtlantic(heights: int[][]): int[][]',
    description: 'The Pacific touches the top and left edges of the island, the Atlantic the bottom and right edges. Rain flows from a cell to a neighbour (4 directions) with height less than or equal to its own. Return every cell `[r, c]` from which water can reach both oceans, in any order.',
    constraints: ['1 ≤ m, n ≤ 200', '0 ≤ heights[i][j] ≤ 10⁵'],
    examples: [[[[1, 2, 2, 3, 5], [3, 2, 3, 4, 4], [2, 4, 5, 3, 1], [6, 7, 1, 4, 5], [5, 1, 1, 2, 4]]], [[[1]]], [[[2, 1], [1, 2]]]],
    compare: 'unordered',
    gen: (r) => [r.matrix(r.int(1, 30), r.int(1, 30), 0, r.pick([3, 10, 100000]))],
    solve(h) { const m = h.length, n = h[0].length; const reach = (starts) => { const seen = falseGrid(m, n); const st = starts.filter(([i, j]) => !seen[i][j] && (seen[i][j] = true)); while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < m && b < n && !seen[a][b] && h[a][b] >= h[x][y]) { seen[a][b] = true; st.push([a, b]); } } } return seen; }; const all = cells(m, n); const p = reach(all.filter(([i, j]) => i === 0 || j === 0)); const a = reach(all.filter(([i, j]) => i === m - 1 || j === n - 1)); return all.filter(([i, j]) => p[i][j] && a[i][j]); },
  },
  {
    slug: 'surrounded-regions', title: 'Surrounded Regions', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS', 'Matrix'],
    sig: 'solve(board: string[][]): void@0',
    description: 'The board holds `"X"` and `"O"`. Capture every region of `"O"`s that is completely surrounded by `"X"` (not connected to the border, 4 directions) by flipping it to `"X"`. Modify the board in place.',
    constraints: ['1 ≤ m, n ≤ 200'],
    examples: [[[['X', 'X', 'X', 'X'], ['X', 'O', 'O', 'X'], ['X', 'X', 'O', 'X'], ['X', 'O', 'X', 'X']]], [[['X']]], [[['O', 'O'], ['O', 'O']]]],
    gen: (r) => [charGrid(r, r.int(1, 30), r.int(1, 30), r.pick([0.3, 0.5]), 'O', 'X')],
    solve(b) { const m = b.length, n = b[0].length, seen = falseGrid(m, n); for (const [i, j] of cells(m, n)) if ((i === 0 || j === 0 || i === m - 1 || j === n - 1) && b[i][j] === 'O' && !seen[i][j]) flood(m, n, i, j, (x, y) => b[x][y] === 'O', seen); for (const [i, j] of cells(m, n)) if (b[i][j] === 'O' && !seen[i][j]) b[i][j] = 'X'; },
  },
  {
    slug: 'course-schedule', title: 'Course Schedule', difficulty: 'medium', topics: ['Graph', 'Topological Sort', 'DFS'],
    sig: 'canFinish(numCourses: int, prerequisites: int[][]): bool',
    description: 'There are `numCourses` courses `0..numCourses-1`. `prerequisites[i] = [a, b]` means you must take `b` before `a`. Return whether you can finish all courses.',
    constraints: ['1 ≤ numCourses ≤ 2000', '0 ≤ prerequisites.length ≤ 5000', 'all pairs are distinct'],
    examples: [[2, [[1, 0]]], [2, [[1, 0], [0, 1]]], [3, []]],
    gen: (r) => { const n = r.int(1, 200); let e = randomPairs(r, n, r.int(0, n * 2), true); if (r.bool(0.6)) e = e.filter(([a, b]) => a > b); return [n, e]; },
    solve(n, pre) { const indeg = new Array(n).fill(0), adj = Array.from({ length: n }, () => []); for (const [a, b] of pre) { adj[b].push(a); indeg[a]++; } const q = []; indeg.forEach((d, i) => d || q.push(i)); let done = 0; while (q.length) { const c = q.pop(); done++; for (const x of adj[c]) if (--indeg[x] === 0) q.push(x); } return done === n; },
  },
  {
    slug: 'course-schedule-ii', title: 'Course Schedule II', difficulty: 'medium', topics: ['Graph', 'Topological Sort', 'BFS'],
    sig: 'findOrder(numCourses: int, prerequisites: int[][]): int[]',
    description: 'Same setup as Course Schedule: `[a, b]` means take `b` before `a`. Return an order in which you can take all courses (any valid order is accepted), or an empty array if it is impossible.',
    constraints: ['1 ≤ numCourses ≤ 2000', 'all pairs are distinct'],
    examples: [[2, [[1, 0]]], [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], [1, []]],
    gen: (r) => { const n = r.int(1, 200); let e = randomPairs(r, n, r.int(0, n * 2), true); if (r.bool(0.75)) e = e.filter(([a, b]) => a > b); return [n, e]; },
    check: ([n, pre], got, exp) => { if (!Array.isArray(got)) return false; if (exp.length === 0) return got.length === 0; if (got.length !== n) return false; const pos = new Array(n).fill(-1); got.forEach((c, i) => { if (Number.isInteger(c) && c >= 0 && c < n) pos[c] = i; }); return !pos.includes(-1) && pre.every(([a, b]) => pos[b] < pos[a]); },
    solve(n, pre) { const indeg = new Array(n).fill(0), adj = Array.from({ length: n }, () => []); for (const [a, b] of pre) { adj[b].push(a); indeg[a]++; } const q = [], order = []; indeg.forEach((d, i) => d || q.push(i)); while (q.length) { const c = q.shift(); order.push(c); for (const x of adj[c]) if (--indeg[x] === 0) q.push(x); } return order.length === n ? order : []; },
  },
  {
    slug: 'number-of-connected-components-in-an-undirected-graph', title: 'Number of Connected Components in an Undirected Graph', difficulty: 'medium', topics: ['Graph', 'Union Find', 'DFS'],
    sig: 'countComponents(n: int, edges: int[][]): int',
    description: 'The graph has `n` nodes labelled `0..n-1` and undirected `edges`. Return the number of connected components.',
    constraints: ['1 ≤ n ≤ 2000', '0 ≤ edges.length ≤ 5000', 'no repeated edges, no self-loops'],
    examples: [[5, [[0, 1], [1, 2], [3, 4]]], [5, [[0, 1], [1, 2], [2, 3], [3, 4]]], [1, []]],
    gen: (r) => { const n = r.int(1, 300); return [n, randomPairs(r, n, r.int(0, n))]; },
    solve(n, e) { const d = new DSU(n); for (const [a, b] of e) d.union(a, b); return d.count; },
  },
  {
    slug: 'graph-valid-tree', title: 'Graph Valid Tree', difficulty: 'medium', topics: ['Graph', 'Union Find', 'DFS'],
    sig: 'validTree(n: int, edges: int[][]): bool',
    description: 'Given `n` nodes `0..n-1` and a list of undirected edges, return whether these edges form a valid tree (connected and without cycles).',
    constraints: ['1 ≤ n ≤ 2000', '0 ≤ edges.length ≤ 5000', 'no repeated edges, no self-loops'],
    examples: [[5, [[0, 1], [0, 2], [0, 3], [1, 4]]], [5, [[0, 1], [1, 2], [2, 3], [1, 3], [1, 4]]], [1, []]],
    gen: (r) => { const n = r.int(1, 200); const k = r.int(0, 2); let e = r.edges(n, k === 1 ? r.int(1, 3) : 0); if (k === 2 && e.length) e = r.shuffle(e).slice(1); return [n, e]; },
    solve(n, e) { if (e.length !== n - 1) return false; const d = new DSU(n); for (const [a, b] of e) if (!d.union(a, b)) return false; return true; },
  },
  {
    slug: 'redundant-connection', title: 'Redundant Connection', difficulty: 'medium', topics: ['Graph', 'Union Find'],
    sig: 'findRedundantConnection(edges: int[][]): int[]',
    description: 'A tree with nodes `1..n` had one extra edge added, so the `n` edges contain exactly one cycle. Return an edge that can be removed to make it a tree again; if there are several, return the one that appears **last** in the input.',
    constraints: ['3 ≤ n ≤ 1000', 'edges[i] = [a, b] with a ≠ b', 'no repeated edges'],
    examples: [[[[1, 2], [1, 3], [2, 3]]], [[[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]], [[[1, 2], [2, 3], [3, 1]]]],
    gen: (r) => { const n = r.int(3, 300); const e = r.edges(n, 0).map(([a, b]) => [a + 1, b + 1]); const have = new Set(e.map(([a, b]) => `${Math.min(a, b)},${Math.max(a, b)}`)); let a, b; do { a = r.int(1, n); b = r.int(1, n); } while (a === b || have.has(`${Math.min(a, b)},${Math.max(a, b)}`)); return [r.shuffle([...e, [a, b]]).map(([x, y]) => (r.bool() ? [x, y] : [y, x]))]; },
    solve(e) { const d = new DSU(e.length + 1); for (const [a, b] of e) if (!d.union(a, b)) return [a, b]; },
  },
  {
    slug: 'network-delay-time', title: 'Network Delay Time', difficulty: 'medium', topics: ['Graph', 'Shortest Path', 'Heap'],
    sig: 'networkDelayTime(times: int[][], n: int, k: int): int',
    description: 'Nodes are labelled `1..n`. `times[i] = [u, v, w]` is a directed edge from `u` to `v` taking `w` time. A signal is sent from node `k`. Return the time until all nodes receive it, or `-1` if some node never does.',
    constraints: ['1 ≤ k ≤ n ≤ 100', '1 ≤ times.length ≤ 6000', '0 ≤ w ≤ 100', 'all (u, v) pairs are distinct'],
    examples: [[[[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2], [[[1, 2, 1]], 2, 1], [[[1, 2, 1]], 2, 2]],
    gen: (r) => { const n = r.int(1, 80); const e = r.bool(0.6) ? r.edges(n, r.int(0, n * 2), true) : randomPairs(r, n, r.int(0, n * 3), true); return [e.map(([u, v]) => [u + 1, v + 1, r.int(0, 100)]), n, r.bool(0.6) ? 1 : r.int(1, n)]; },
    solve(times, n, k) { const dist = new Array(n + 1).fill(Infinity), done = new Array(n + 1).fill(false); const adj = Array.from({ length: n + 1 }, () => []); for (const [u, v, w] of times) adj[u].push([v, w]); dist[k] = 0; for (let it = 0; it < n; it++) { let u = -1; for (let i = 1; i <= n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i; if (dist[u] === Infinity) break; done[u] = true; for (const [v, w] of adj[u]) dist[v] = Math.min(dist[v], dist[u] + w); } const mx = Math.max(...dist.slice(1)); return mx === Infinity ? -1 : mx; },
  },
  {
    slug: 'cheapest-flights-within-k-stops', title: 'Cheapest Flights Within K Stops', difficulty: 'medium', topics: ['Graph', 'Shortest Path', 'Dynamic Programming'],
    sig: 'findCheapestPrice(n: int, flights: int[][], src: int, dst: int, k: int): int',
    description: '`flights[i] = [from, to, price]` are one-way flights between cities `0..n-1`. Return the cheapest price from `src` to `dst` using at most `k` stops (so at most `k + 1` flights), or `-1` if there is no such route.',
    constraints: ['1 ≤ n ≤ 100', '1 ≤ price ≤ 10⁴', 'no duplicate flights', 'src ≠ dst', '0 ≤ k < n'],
    examples: [[4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1], [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 1], [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0]],
    gen: (r) => { const n = r.int(2, 50); const f = randomPairs(r, n, r.int(1, n * 4), true).map(([a, b]) => [a, b, r.int(1, 1000)]); const src = r.int(0, n - 1); let dst; do { dst = r.int(0, n - 1); } while (dst === src); return [n, f, src, dst, r.int(0, n - 1)]; },
    solve(n, f, src, dst, k) { let d = new Array(n).fill(Infinity); d[src] = 0; for (let i = 0; i <= k; i++) { const nd = d.slice(); for (const [a, b, p] of f) if (d[a] + p < nd[b]) nd[b] = d[a] + p; d = nd; } return d[dst] === Infinity ? -1 : d[dst]; },
  },
  {
    slug: 'min-cost-to-connect-all-points', title: 'Min Cost to Connect All Points', difficulty: 'medium', topics: ['Graph', 'Minimum Spanning Tree', 'Union Find'],
    sig: 'minCostConnectPoints(points: int[][]): int',
    description: 'Connecting points `[x1, y1]` and `[x2, y2]` costs their Manhattan distance `|x1 − x2| + |y1 − y2|`. Return the minimum total cost to connect all points (there is exactly one simple path between any two points).',
    constraints: ['1 ≤ points.length ≤ 1000', '-10⁶ ≤ xi, yi ≤ 10⁶', 'all points are distinct'],
    examples: [[[[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]], [[[3, 12], [-2, 5], [-4, 1]]], [[[0, 0]]]],
    gen: (r) => { const n = r.int(1, 300); const seen = new Set(), pts = []; while (pts.length < n) { const p = [r.int(-10000, 10000), r.int(-10000, 10000)]; if (!seen.has(p.join())) { seen.add(p.join()); pts.push(p); } } return [pts]; },
    solve(p) { const n = p.length, best = new Array(n).fill(Infinity), used = new Array(n).fill(false); best[0] = 0; let total = 0; for (let it = 0; it < n; it++) { let u = -1; for (let i = 0; i < n; i++) if (!used[i] && (u < 0 || best[i] < best[u])) u = i; used[u] = true; total += best[u]; for (let v = 0; v < n; v++) if (!used[v]) best[v] = Math.min(best[v], Math.abs(p[u][0] - p[v][0]) + Math.abs(p[u][1] - p[v][1])); } return total; },
  },
  {
    slug: 'word-ladder', title: 'Word Ladder', difficulty: 'hard', topics: ['Graph', 'BFS', 'String'],
    sig: 'ladderLength(beginWord: string, endWord: string, wordList: string[]): int',
    description: 'A transformation sequence goes from `beginWord` to `endWord`, changing one letter at a time; every word after `beginWord` must be in `wordList`. Return the number of words in the shortest sequence (including both ends), or `0` if none exists.',
    constraints: ['1 ≤ word length ≤ 10', '1 ≤ wordList.length ≤ 5000', 'all words have the same length and are lowercase', 'beginWord ≠ endWord', 'wordList has no duplicates'],
    examples: [['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log', 'cog']], ['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log']], ['a', 'c', ['a', 'b', 'c']]],
    gen: (r) => { const alpha = r.pick(['abc', 'abcd']); const L = r.int(2, 4); const all = new Set(); const want = r.int(1, 60); let tries = 0; while (all.size < want && tries++ < 500) all.add(r.str(L, alpha)); const list = r.shuffle([...all]); const end = r.bool(0.8) ? r.pick(list) : r.str(L, alpha); let begin = r.str(L, alpha); while (begin === end) begin = r.str(L, alpha); return [begin, end, list]; },
    solve(b, e, list) { const words = new Set(list); if (!words.has(e)) return 0; let q = [b], steps = 1; const seen = new Set([b]); while (q.length) { const nq = []; for (const w of q) { if (w === e) return steps; for (const x of words) { if (seen.has(x)) continue; let diff = 0; for (let i = 0; i < w.length && diff < 2; i++) if (w[i] !== x[i]) diff++; if (diff === 1) { seen.add(x); nq.push(x); } } } q = nq; steps++; } return 0; },
  },
  {
    slug: 'swim-in-rising-water', title: 'Swim in Rising Water', difficulty: 'hard', topics: ['Graph', 'Binary Search', 'Heap', 'Union Find'],
    sig: 'swimInWater(grid: int[][]): int',
    description: 'In an `n × n` grid, `grid[i][j]` is the elevation (all values are distinct, from `0` to `n² − 1`). At time `t` the water level is `t`, and you can swim between 4-adjacent cells if both elevations are at most `t`. Return the least time to go from the top-left to the bottom-right cell.',
    constraints: ['1 ≤ n ≤ 50', 'grid is a permutation of 0 … n² − 1'],
    examples: [[[[0, 2], [1, 3]]], [[[0, 1, 2, 3, 4], [24, 23, 22, 21, 5], [12, 13, 14, 15, 16], [11, 17, 18, 19, 20], [10, 9, 8, 7, 6]]], [[[0]]]],
    gen: (r) => { const n = r.int(1, 25); const p = r.shuffle(Array.from({ length: n * n }, (_, i) => i)); return [Array.from({ length: n }, (_, i) => p.slice(i * n, (i + 1) * n))]; },
    solve(g) { const n = g.length, d = new DSU(n * n), order = cells(n, n).sort((a, b) => g[a[0]][a[1]] - g[b[0]][b[1]]); const on = falseGrid(n, n); for (const [i, j] of order) { on[i][j] = true; for (const [dx, dy] of DIRS) { const a = i + dx, b = j + dy; if (a >= 0 && b >= 0 && a < n && b < n && on[a][b]) d.union(i * n + j, a * n + b); } if (on[0][0] && on[n - 1][n - 1] && d.find(0) === d.find(n * n - 1)) return g[i][j]; } },
  },
  {
    slug: 'find-the-town-judge', title: 'Find the Town Judge', difficulty: 'easy', topics: ['Graph', 'Array'],
    sig: 'findJudge(n: int, trust: int[][]): int',
    description: 'People are labelled `1..n`. The town judge trusts nobody, and everybody else trusts the judge. `trust[i] = [a, b]` means `a` trusts `b`. Return the judge\'s label, or `-1` if there is no judge.',
    constraints: ['1 ≤ n ≤ 1000', 'all pairs are distinct, a ≠ b'],
    examples: [[2, [[1, 2]]], [3, [[1, 3], [2, 3]]], [3, [[1, 3], [2, 3], [3, 1]]]],
    gen: (r) => { const n = r.int(1, 100); let t = randomPairs(r, n, r.int(0, n * 2), true).map(([a, b]) => [a + 1, b + 1]); if (r.bool(0.6)) { const j = r.int(1, n); t = t.filter(([a]) => a !== j); const have = new Set(t.map((p) => p.join())); for (let p = 1; p <= n; p++) if (p !== j && !have.has(`${p},${j}`) && r.bool(0.95)) t.push([p, j]); t = r.shuffle(t); } return [n, t]; },
    solve(n, t) { const score = new Array(n + 1).fill(0); for (const [a, b] of t) { score[a]--; score[b]++; } for (let i = 1; i <= n; i++) if (score[i] === n - 1) return i; return -1; },
  },
  {
    slug: 'find-if-path-exists-in-graph', title: 'Find if Path Exists in Graph', difficulty: 'easy', topics: ['Graph', 'DFS', 'BFS', 'Union Find'],
    sig: 'validPath(n: int, edges: int[][], source: int, destination: int): bool',
    description: 'Given an undirected graph with nodes `0..n-1`, return whether there is a path from `source` to `destination`.',
    constraints: ['1 ≤ n ≤ 2·10⁵', '0 ≤ edges.length ≤ 2·10⁵', 'no duplicate edges or self-loops'],
    examples: [[3, [[0, 1], [1, 2], [2, 0]], 0, 2], [6, [[0, 1], [0, 2], [3, 5], [5, 4], [4, 3]], 0, 5], [1, [], 0, 0]],
    gen: (r) => { const n = r.int(1, 400); return [n, randomPairs(r, n, r.int(0, n)), r.int(0, n - 1), r.int(0, n - 1)]; },
    solve(n, e, s, t) { const d = new DSU(n); for (const [a, b] of e) d.union(a, b); return d.find(s) === d.find(t); },
  },
  {
    slug: 'shortest-path-in-binary-matrix', title: 'Shortest Path in Binary Matrix', difficulty: 'medium', topics: ['Graph', 'BFS', 'Matrix'],
    sig: 'shortestPathBinaryMatrix(grid: int[][]): int',
    description: 'In the `n × n` 0/1 grid, find the shortest clear path (only `0` cells) from the top-left to the bottom-right cell, moving in any of the **8** directions. Return the number of cells on the path, or `-1` if there is none.',
    constraints: ['1 ≤ n ≤ 100'],
    examples: [[[[0, 1], [1, 0]]], [[[0, 0, 0], [1, 1, 0], [1, 1, 0]]], [[[1, 0, 0], [1, 1, 0], [1, 1, 0]]]],
    gen: (r) => { const n = r.int(1, 30); return [grid01(r, n, n, r.pick([0.2, 0.35, 0.45]))]; },
    solve(g) { const n = g.length; if (g[0][0] || g[n - 1][n - 1]) return -1; const d = Array.from({ length: n }, () => new Array(n).fill(0)); d[0][0] = 1; let q = [[0, 0]]; while (q.length) { const nq = []; for (const [x, y] of q) { if (x === n - 1 && y === n - 1) return d[x][y]; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < n && b < n && !g[a][b] && !d[a][b]) { d[a][b] = d[x][y] + 1; nq.push([a, b]); } } } q = nq; } return -1; },
  },
  {
    slug: '01-matrix', title: '01 Matrix', difficulty: 'medium', topics: ['Graph', 'BFS', 'Dynamic Programming', 'Matrix'],
    sig: 'updateMatrix(mat: int[][]): int[][]',
    description: 'For each cell of the 0/1 matrix, return its distance (number of 4-directional steps) to the nearest `0`. There is at least one `0`.',
    constraints: ['1 ≤ m, n ≤ 10⁴', '1 ≤ m·n ≤ 10⁴'],
    examples: [[[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], [[[0, 0, 0], [0, 1, 0], [1, 1, 1]]], [[[0]]]],
    gen: (r) => { const m = r.int(1, 30), n = r.int(1, 30); const g = grid01(r, m, n, r.pick([0.5, 0.8, 0.95])); g[r.int(0, m - 1)][r.int(0, n - 1)] = 0; return [g]; },
    solve(g) { const m = g.length, n = g[0].length; return gridBfs(m, n, cells(m, n).filter(([i, j]) => g[i][j] === 0), () => true); },
  },
  {
    slug: 'keys-and-rooms', title: 'Keys and Rooms', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS'],
    sig: 'canVisitAllRooms(rooms: int[][]): bool',
    description: 'Rooms `0..n-1` are locked except room 0. `rooms[i]` lists the keys found in room `i` (each key opens the room with that number). Return whether you can visit every room.',
    constraints: ['2 ≤ n ≤ 1000', 'keys within one room are distinct'],
    examples: [[[[1], [2], [3], []]], [[[1, 3], [3, 0, 1], [2], [0]]], [[[1], []]]],
    gen: (r) => { const n = r.int(2, 200); return [Array.from({ length: n }, () => r.distinct(Math.min(n, r.int(0, 3)), 0, n - 1))]; },
    solve(rooms) { const seen = new Set([0]), st = [0]; while (st.length) for (const k of rooms[st.pop()]) if (!seen.has(k)) { seen.add(k); st.push(k); } return seen.size === rooms.length; },
  },
  {
    slug: 'number-of-provinces', title: 'Number of Provinces', difficulty: 'medium', topics: ['Graph', 'Union Find', 'DFS'],
    sig: 'findCircleNum(isConnected: int[][]): int',
    description: '`isConnected[i][j] = 1` means cities `i` and `j` are directly connected (the matrix is symmetric with 1s on the diagonal). A province is a group of directly or indirectly connected cities. Return the number of provinces.',
    constraints: ['1 ≤ n ≤ 200'],
    examples: [[[[1, 1, 0], [1, 1, 0], [0, 0, 1]]], [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]], [[[1]]]],
    gen: (r) => { const n = r.int(1, 60); const m = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))); for (const [a, b] of randomPairs(r, n, r.int(0, n))) m[a][b] = m[b][a] = 1; return [m]; },
    solve(m) { const d = new DSU(m.length); m.forEach((row, i) => row.forEach((v, j) => v && d.union(i, j))); return d.count; },
  },
  {
    slug: 'is-graph-bipartite', title: 'Is Graph Bipartite?', difficulty: 'medium', topics: ['Graph', 'BFS', 'DFS', 'Union Find'],
    sig: 'isBipartite(graph: int[][]): bool',
    description: '`graph[u]` lists the neighbours of node `u` in an undirected graph (no self-loops, no parallel edges; the graph may be disconnected). Return whether the nodes can be split into two groups so that every edge connects the two groups.',
    constraints: ['1 ≤ n ≤ 100'],
    examples: [[[[1, 2, 3], [0, 2], [0, 1, 3], [0, 2]]], [[[1, 3], [0, 2], [1, 3], [0, 2]]], [[[]]]],
    gen: (r) => { const n = r.int(1, 80); const col = r.arr(n, 0, 1); let e = randomPairs(r, n, r.int(0, n * 2)); if (r.bool(0.6)) e = e.filter(([a, b]) => col[a] !== col[b]); const adj = Array.from({ length: n }, () => []); for (const [a, b] of e) { adj[a].push(b); adj[b].push(a); } return [adj.map((l) => l.sort((x, y) => x - y))]; },
    solve(g) { const c = new Array(g.length).fill(-1); for (let s = 0; s < g.length; s++) { if (c[s] >= 0) continue; c[s] = 0; const st = [s]; while (st.length) { const u = st.pop(); for (const v of g[u]) { if (c[v] < 0) { c[v] = 1 - c[u]; st.push(v); } else if (c[v] === c[u]) return false; } } } return true; },
  },
  {
    slug: 'evaluate-division', title: 'Evaluate Division', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS', 'Union Find'],
    sig: 'calcEquation(equations: string[][], values: double[], queries: string[][]): double[]',
    description: '`equations[i] = [A, B]` with `values[i] = k` means `A / B = k`. For each query `[C, D]`, return `C / D`, or `-1.0` if it cannot be determined (including when a variable never appears in the equations). The equations never contradict each other. Answers within 10⁻⁵ are accepted.',
    constraints: ['1 ≤ equations.length ≤ 20', '0 < values[i] ≤ 20', '1 ≤ queries.length ≤ 20'],
    examples: [[[['a', 'b'], ['b', 'c']], [2.0, 3.0], [['a', 'c'], ['b', 'a'], ['a', 'e'], ['a', 'a'], ['x', 'x']]], [[['a', 'b'], ['b', 'c'], ['bc', 'cd']], [1.5, 2.5, 5.0], [['a', 'c'], ['c', 'b'], ['bc', 'cd'], ['cd', 'bc']]], [[['a', 'b']], [0.5], [['a', 'b'], ['b', 'a'], ['a', 'c'], ['x', 'y']]]],
    gen: (r) => {
      const names = r.shuffle(['a', 'b', 'c', 'x', 'y', 'z', 'p', 'q', 'ab', 'bc', 'kg', 'lb', 'm1']).slice(0, r.int(2, 12));
      const h = Object.fromEntries(names.map((v) => [v, r.int(1, 20)]));
      const eq = randomPairs(r, names.length, r.int(1, Math.min(20, names.length + 4))).map(([a, b]) => [names[a], names[b]]);
      const pool = [...names, 'unk'];
      const qs = Array.from({ length: r.int(1, 15) }, () => [r.pick(pool), r.pick(pool)]);
      return [eq, eq.map(([a, b]) => h[a] / h[b]), qs];
    },
    solve(eq, vals, qs) { const adj = new Map(); const add = (a, b, v) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push([b, v]); }; eq.forEach(([a, b], i) => { add(a, b, vals[i]); add(b, a, 1 / vals[i]); }); return qs.map(([c, d]) => { if (!adj.has(c) || !adj.has(d)) return -1; const seen = new Map([[c, 1]]), st = [c]; while (st.length) { const u = st.pop(); if (u === d) return seen.get(u); for (const [v, w] of adj.get(u)) if (!seen.has(v)) { seen.set(v, seen.get(u) * w); st.push(v); } } return -1; }); },
  },
  {
    slug: 'path-with-minimum-effort', title: 'Path With Minimum Effort', difficulty: 'medium', topics: ['Graph', 'Binary Search', 'Heap', 'Union Find'],
    sig: 'minimumEffortPath(heights: int[][]): int',
    description: 'Walk from the top-left to the bottom-right cell, moving in 4 directions. A route\'s effort is the largest absolute height difference between two consecutive cells on it. Return the minimum possible effort.',
    constraints: ['1 ≤ m, n ≤ 100', '1 ≤ heights[i][j] ≤ 10⁶'],
    examples: [[[[1, 2, 2], [3, 8, 2], [5, 3, 5]]], [[[1, 2, 3], [3, 8, 4], [5, 3, 5]]], [[[1, 2, 1, 1, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 1, 1, 2, 1]]]],
    gen: (r) => [r.matrix(r.int(1, 25), r.int(1, 25), 1, r.pick([10, 1000000]))],
    solve(h) { const m = h.length, n = h[0].length, d = new DSU(m * n), es = []; for (const [i, j] of cells(m, n)) { if (i + 1 < m) es.push([Math.abs(h[i][j] - h[i + 1][j]), i * n + j, (i + 1) * n + j]); if (j + 1 < n) es.push([Math.abs(h[i][j] - h[i][j + 1]), i * n + j, i * n + j + 1]); } es.sort((a, b) => a[0] - b[0]); if (m * n === 1) return 0; for (const [w, a, b] of es) { d.union(a, b); if (d.find(0) === d.find(m * n - 1)) return w; } },
  },
  {
    slug: 'island-perimeter', title: 'Island Perimeter', difficulty: 'easy', topics: ['Matrix', 'DFS', 'Array'],
    sig: 'islandPerimeter(grid: int[][]): int',
    description: 'The grid contains exactly one island of `1`s (connected horizontally/vertically), surrounded by water. Return the length of the island\'s perimeter.',
    constraints: ['1 ≤ m, n ≤ 100', 'exactly one island'],
    examples: [[[[0, 1, 0, 0], [1, 1, 1, 0], [0, 1, 0, 0], [1, 1, 0, 0]]], [[[1]]], [[[1, 0]]]],
    gen: (r) => { const m = r.int(1, 30), n = r.int(1, 30); const g = grid01(r, m, n, 0); let x = r.int(0, m - 1), y = r.int(0, n - 1); for (let s = r.int(1, m * n); s > 0; s--) { g[x][y] = 1; const [dx, dy] = r.pick(DIRS); if (x + dx >= 0 && x + dx < m && y + dy >= 0 && y + dy < n) { x += dx; y += dy; } } return [g]; },
    solve(g) { let p = 0; g.forEach((row, i) => row.forEach((v, j) => { if (v) { p += 4; if (i && g[i - 1][j]) p -= 2; if (j && row[j - 1]) p -= 2; } })); return p; },
  },
  {
    slug: 'number-of-enclaves', title: 'Number of Enclaves', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS', 'Matrix'],
    sig: 'numEnclaves(grid: int[][]): int',
    description: 'In the 0/1 grid (`1` = land), a move goes to a 4-adjacent land cell or off the edge of the grid. Return the number of land cells from which you cannot walk off the grid.',
    constraints: ['1 ≤ m, n ≤ 500'],
    examples: [[[[0, 0, 0, 0], [1, 0, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]]], [[[0, 1, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 0, 0]]], [[[1]]]],
    gen: (r) => [grid01(r, r.int(1, 40), r.int(1, 40), r.pick([0.4, 0.55, 0.7]))],
    solve(g) { const m = g.length, n = g[0].length, seen = falseGrid(m, n); for (const [i, j] of cells(m, n)) if ((i === 0 || j === 0 || i === m - 1 || j === n - 1) && g[i][j] && !seen[i][j]) flood(m, n, i, j, (a, b) => g[a][b] === 1, seen); return cells(m, n).filter(([i, j]) => g[i][j] && !seen[i][j]).length; },
  },
  {
    slug: 'all-paths-from-source-to-target', title: 'All Paths From Source to Target', difficulty: 'medium', topics: ['Graph', 'DFS', 'Backtracking'],
    sig: 'allPathsSourceTarget(graph: int[][]): int[][]',
    description: 'The directed acyclic graph has nodes `0..n-1`; `graph[i]` lists the nodes you can go to from `i`. Return every path from node `0` to node `n − 1`, in any order.',
    constraints: ['2 ≤ n ≤ 15', 'the graph is acyclic', 'no self-loops or repeated edges'],
    examples: [[[[1, 2], [3], [3], []]], [[[4, 3, 1], [3, 2, 4], [3], [4], []]], [[[1], []]]],
    compare: 'unordered',
    gen: (r) => { const n = r.int(2, 12); const p = r.pick([0.25, 0.4, 0.55]); return [Array.from({ length: n }, (_, i) => r.shuffle(Array.from({ length: n - i - 1 }, (_, k) => i + 1 + k).filter(() => r.bool(p))))]; },
    solve(g) { const res = [], n = g.length; const go = (u, path) => { if (u === n - 1) { res.push(path.slice()); return; } for (const v of g[u]) { path.push(v); go(v, path); path.pop(); } }; go(0, [0]); return res; },
  },
  {
    slug: 'as-far-from-land-as-possible', title: 'As Far from Land as Possible', difficulty: 'medium', topics: ['Graph', 'BFS', 'Matrix'],
    sig: 'maxDistance(grid: int[][]): int',
    description: 'In the `n × n` grid (`0` water, `1` land), find a water cell whose Manhattan distance to the nearest land is as large as possible, and return that distance. Return `-1` if there is no land or no water.',
    constraints: ['1 ≤ n ≤ 100'],
    examples: [[[[1, 0, 1], [0, 0, 0], [1, 0, 1]]], [[[1, 0, 0], [0, 0, 0], [0, 0, 0]]], [[[1, 1], [1, 1]]]],
    gen: (r) => { const n = r.int(1, 30); return [grid01(r, n, n, r.pick([0.02, 0.1, 0.3, 0.9]))]; },
    solve(g) { const n = g.length; const land = cells(n, n).filter(([i, j]) => g[i][j]); if (!land.length || land.length === n * n) return -1; const d = gridBfs(n, n, land, () => true); return Math.max(...d.flat()); },
  },
  {
    slug: 'minimum-height-trees', title: 'Minimum Height Trees', difficulty: 'medium', topics: ['Graph', 'Topological Sort', 'BFS'],
    sig: 'findMinHeightTrees(n: int, edges: int[][]): int[]',
    description: 'The undirected graph with nodes `0..n-1` is a tree. Choosing any node as the root gives a rooted tree with some height. Return all roots that give the minimum height, in any order.',
    constraints: ['1 ≤ n ≤ 2·10⁴', 'edges.length = n − 1'],
    examples: [[4, [[1, 0], [1, 2], [1, 3]]], [6, [[3, 0], [3, 1], [3, 2], [3, 4], [5, 4]]], [1, []]],
    compare: 'unordered',
    gen: (r) => { const n = r.int(1, 150); return [n, r.edges(n, 0)]; },
    solve(n, e) { const adj = Array.from({ length: n }, () => []); for (const [a, b] of e) { adj[a].push(b); adj[b].push(a); } const h = (s) => { const d = new Array(n).fill(-1); d[s] = 0; const q = [s]; for (let i = 0; i < q.length; i++) for (const v of adj[q[i]]) if (d[v] < 0) { d[v] = d[q[i]] + 1; q.push(v); } return Math.max(...d); }; const hs = Array.from({ length: n }, (_, i) => h(i)); const mn = Math.min(...hs); return hs.map((x, i) => (x === mn ? i : -1)).filter((i) => i >= 0); },
  },
  {
    slug: 'count-sub-islands', title: 'Count Sub Islands', difficulty: 'medium', topics: ['Graph', 'DFS', 'Union Find', 'Matrix'],
    sig: 'countSubIslands(grid1: int[][], grid2: int[][]): int',
    description: 'Two 0/1 grids have the same size. An island in `grid2` is a *sub-island* if every one of its cells is also land in `grid1`. Return the number of sub-islands in `grid2`.',
    constraints: ['1 ≤ m, n ≤ 500'],
    examples: [[[[1, 1, 1, 0, 0], [0, 1, 1, 1, 1], [0, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 1, 0, 1, 1]], [[1, 1, 1, 0, 0], [0, 0, 1, 1, 1], [0, 1, 0, 0, 0], [1, 0, 1, 1, 0], [0, 1, 0, 1, 0]]], [[[1, 0, 1, 0, 1], [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [1, 0, 1, 0, 1]], [[0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [0, 1, 0, 1, 0], [0, 1, 0, 1, 0], [1, 0, 0, 0, 1]]], [[[1]], [[1]]]],
    gen: (r) => { const m = r.int(1, 30), n = r.int(1, 30); const g1 = grid01(r, m, n, r.pick([0.6, 0.8])); return [g1, grid01(r, m, n, r.pick([0.3, 0.5]))]; },
    solve(g1, g2) { const m = g1.length, n = g1[0].length, seen = falseGrid(m, n); let c = 0; for (const [i, j] of cells(m, n)) if (g2[i][j] && !seen[i][j]) { const before = falseGrid(m, n); flood(m, n, i, j, (a, b) => g2[a][b] === 1, before); let ok = true; for (const [a, b] of cells(m, n)) if (before[a][b]) { seen[a][b] = true; if (!g1[a][b]) ok = false; } if (ok) c++; } return c; },
  },
  {
    slug: 'time-needed-to-inform-all-employees', title: 'Time Needed to Inform All Employees', difficulty: 'medium', topics: ['Tree', 'DFS', 'BFS'],
    sig: 'numOfMinutes(n: int, headID: int, manager: int[], informTime: int[]): int',
    description: 'Employees `0..n-1` form a tree under the head `headID` (`manager[headID] = -1`). Employee `i` needs `informTime[i]` minutes to inform all of their direct reports. Return the minutes needed until everyone has heard the news.',
    constraints: ['1 ≤ n ≤ 10⁵', '0 ≤ informTime[i] ≤ 1000', 'informTime[i] = 0 if employee i has no reports'],
    examples: [[1, 0, [-1], [0]], [6, 2, [2, 2, -1, 2, 2, 2], [0, 0, 1, 0, 0, 0]], [4, 0, [-1, 0, 1, 2], [3, 2, 1, 0]]],
    gen: (r) => { const n = r.int(1, 300); const order = r.shuffle(Array.from({ length: n }, (_, i) => i)); const manager = new Array(n); manager[order[0]] = -1; for (let k = 1; k < n; k++) manager[order[k]] = order[r.int(0, k - 1)]; const hasKids = new Set(manager.filter((m) => m >= 0)); return [n, order[0], manager, Array.from({ length: n }, (_, i) => (hasKids.has(i) ? r.int(1, 1000) : 0))]; },
    solve(n, head, mgr, t) { const kids = Array.from({ length: n }, () => []); mgr.forEach((m, i) => m >= 0 && kids[m].push(i)); let best = 0; const st = [[head, 0]]; while (st.length) { const [u, d] = st.pop(); best = Math.max(best, d); for (const v of kids[u]) st.push([v, d + t[u]]); } return best; },
  },
  {
    slug: 'reorder-routes-to-make-all-paths-lead-to-the-city-zero', title: 'Reorder Routes to Make All Paths Lead to City Zero', difficulty: 'medium', topics: ['Graph', 'DFS', 'BFS'],
    sig: 'minReorder(n: int, connections: int[][]): int',
    description: 'Cities `0..n-1` are joined by `n − 1` one-way roads (`[a, b]` goes from `a` to `b`) forming a tree if directions are ignored. Return the minimum number of roads to reverse so that every city can reach city `0`.',
    constraints: ['2 ≤ n ≤ 5·10⁴', 'connections.length = n − 1'],
    examples: [[6, [[0, 1], [1, 3], [2, 3], [4, 0], [4, 5]]], [5, [[1, 0], [1, 2], [3, 2], [3, 4]]], [3, [[1, 0], [2, 0]]]],
    gen: (r) => { const n = r.int(2, 300); return [n, r.edges(n, 0).map(([a, b]) => (r.bool() ? [a, b] : [b, a]))]; },
    solve(n, c) { const adj = Array.from({ length: n }, () => []); for (const [a, b] of c) { adj[a].push([b, 1]); adj[b].push([a, 0]); } let cnt = 0; const seen = new Set([0]), st = [0]; while (st.length) { const u = st.pop(); for (const [v, cost] of adj[u]) if (!seen.has(v)) { seen.add(v); cnt += cost; st.push(v); } } return cnt; },
  },
  {
    slug: 'find-eventual-safe-states', title: 'Find Eventual Safe States', difficulty: 'medium', topics: ['Graph', 'Topological Sort', 'DFS'],
    sig: 'eventualSafeNodes(graph: int[][]): int[]',
    description: 'In the directed graph, `graph[i]` lists the nodes reachable by one edge from `i`. A node is *safe* if every path starting from it ends at a node with no outgoing edges. Return all safe nodes in increasing order.',
    constraints: ['1 ≤ n ≤ 10⁴', 'graph[i] is sorted with distinct values'],
    examples: [[[[1, 2], [2, 3], [5], [0], [5], [], []]], [[[1, 2, 3, 4], [1, 2], [3, 4], [0, 4], []]], [[[]]]],
    gen: (r) => { const n = r.int(1, 150); const adj = Array.from({ length: n }, () => []); for (const [a, b] of randomPairs(r, n, r.int(0, Math.floor(n * r.pick([0.8, 1.5]))), true)) adj[a].push(b); return [adj.map((l) => l.sort((x, y) => x - y))]; },
    solve(g) { const n = g.length, state = new Array(n).fill(0); const safe = (u) => { if (state[u]) return state[u] === 2; state[u] = 1; for (const v of g[u]) if (!safe(v)) return false; state[u] = 2; return true; }; return Array.from({ length: n }, (_, i) => i).filter(safe); },
  },
];
