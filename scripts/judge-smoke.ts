// End-to-end judge check: real solutions in every language against the real runner.
// Usage (from the project root): npx tsx scripts/judge-smoke.ts [slug-filter]
import { runJudge } from '../lib/runner/index';
import type { LangId } from '../lib/languages';
import { TYPE_SOLUTIONS } from './smoke-solutions-types';

type Sol = Partial<Record<LangId, string>>;

export const SOLUTIONS: Record<string, Sol> = {
  'two-sum': {
    python: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, x in enumerate(nums):
            if target - x in seen:
                return [seen[target - x], i]
            seen.setdefault(x, i)`,
    cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> m;
        for (int i = 0; i < (int)nums.size(); i++) {
            auto it = m.find(target - nums[i]);
            if (it != m.end()) return {it->second, i};
            if (!m.count(nums[i])) m[nums[i]] = i;
        }
        return {};
    }
};`,
    java: `import java.util.HashMap;
class Solution {
    public int[] twoSum(int[] nums, int target) {
        HashMap<Integer, Integer> m = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            Integer j = m.get(target - nums[i]);
            if (j != null) return new int[]{j, i};
            m.putIfAbsent(nums[i], i);
        }
        return new int[0];
    }
}`,
    javascript: `var twoSum = function(nums, target) {
  const m = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (m.has(target - nums[i])) return [m.get(target - nums[i]), i];
    if (!m.has(nums[i])) m.set(nums[i], i);
  }
};`,
    typescript: `function twoSum(nums: number[], target: number): number[] {
  const m = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    if (m.has(target - nums[i])) return [m.get(target - nums[i])!, i];
    if (!m.has(nums[i])) m.set(nums[i], i);
  }
  return [];
}`,
  },
  'move-zeroes': {
    python: `class Solution:
    def moveZeroes(self, nums: List[int]) -> None:
        k = 0
        for x in nums:
            if x != 0:
                nums[k] = x
                k += 1
        for i in range(k, len(nums)):
            nums[i] = 0`,
    cpp: `class Solution {
public:
    void moveZeroes(vector<int>& nums) {
        stable_partition(nums.begin(), nums.end(), [](int x) { return x != 0; });
    }
};`,
    java: `class Solution {
    public void moveZeroes(int[] nums) {
        int k = 0;
        for (int x : nums) if (x != 0) nums[k++] = x;
        while (k < nums.length) nums[k++] = 0;
    }
}`,
    javascript: `var moveZeroes = function(nums) {
  let k = 0;
  for (const x of nums) if (x !== 0) nums[k++] = x;
  while (k < nums.length) nums[k++] = 0;
};`,
    typescript: `function moveZeroes(nums: number[]): void {
  const nz = nums.filter((x) => x !== 0);
  for (let i = 0; i < nums.length; i++) nums[i] = i < nz.length ? nz[i] : 0;
}`,
  },
  'group-anagrams': {
    python: `class Solution:
    def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
        g = defaultdict(list)
        for s in strs:
            g[''.join(sorted(s))].append(s)
        return list(g.values())`,
    cpp: `class Solution {
public:
    vector<vector<string>> groupAnagrams(vector<string>& strs) {
        unordered_map<string, vector<string>> g;
        for (auto& s : strs) { string k = s; sort(k.begin(), k.end()); g[k].push_back(s); }
        vector<vector<string>> res;
        for (auto& [k, v] : g) res.push_back(v);
        return res;
    }
};`,
    java: `import java.util.*;
class Solution {
    public String[][] groupAnagrams(String[] strs) {
        Map<String, List<String>> g = new LinkedHashMap<>();
        for (String s : strs) { char[] c = s.toCharArray(); Arrays.sort(c); g.computeIfAbsent(new String(c), k -> new ArrayList<>()).add(s); }
        String[][] res = new String[g.size()][];
        int i = 0;
        for (List<String> v : g.values()) res[i++] = v.toArray(new String[0]);
        return res;
    }
}`,
    javascript: `var groupAnagrams = function(strs) {
  const g = new Map();
  for (const s of strs) { const k = [...s].sort().join(''); if (!g.has(k)) g.set(k, []); g.get(k).push(s); }
  return [...g.values()];
};`,
    typescript: `function groupAnagrams(strs: string[]): string[][] {
  const g: Record<string, string[]> = {};
  for (const s of strs) { const k = s.split('').sort().join(''); (g[k] ||= []).push(s); }
  return Object.values(g);
}`,
  },
  'invert-binary-tree': {
    python: `class Solution:
    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
        if root:
            root.left, root.right = self.invertTree(root.right), self.invertTree(root.left)
        return root`,
    cpp: `class Solution {
public:
    TreeNode* invertTree(TreeNode* root) {
        if (!root) return nullptr;
        swap(root->left, root->right);
        invertTree(root->left); invertTree(root->right);
        return root;
    }
};`,
    java: `class Solution {
    public TreeNode invertTree(TreeNode root) {
        if (root == null) return null;
        TreeNode t = root.left; root.left = invertTree(root.right); root.right = invertTree(t);
        return root;
    }
}`,
    javascript: `var invertTree = function(root) {
  if (root) [root.left, root.right] = [invertTree(root.right), invertTree(root.left)];
  return root;
};`,
    typescript: `function invertTree(root: TreeNode | null): TreeNode | null {
  if (!root) return null;
  const l = invertTree(root.left); root.left = invertTree(root.right); root.right = l;
  return root;
}`,
  },
  'binary-tree-level-order-traversal': {
    python: `class Solution:
    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:
        res, q = [], deque([root] if root else [])
        while q:
            res.append([n.val for n in q])
            q = deque(c for n in q for c in (n.left, n.right) if c)
        return res`,
    cpp: `class Solution {
public:
    vector<vector<int>> levelOrder(TreeNode* root) {
        vector<vector<int>> res; if (!root) return res;
        queue<TreeNode*> q; q.push(root);
        while (!q.empty()) {
            int k = q.size(); vector<int> lv;
            while (k--) { auto n = q.front(); q.pop(); lv.push_back(n->val); if (n->left) q.push(n->left); if (n->right) q.push(n->right); }
            res.push_back(lv);
        }
        return res;
    }
};`,
    java: `import java.util.*;
class Solution {
    public int[][] levelOrder(TreeNode root) {
        List<int[]> res = new ArrayList<>();
        Deque<TreeNode> q = new ArrayDeque<>(); if (root != null) q.add(root);
        while (!q.isEmpty()) {
            int k = q.size(); int[] lv = new int[k];
            for (int i = 0; i < k; i++) { TreeNode n = q.poll(); lv[i] = n.val; if (n.left != null) q.add(n.left); if (n.right != null) q.add(n.right); }
            res.add(lv);
        }
        return res.toArray(new int[0][]);
    }
}`,
    javascript: `var levelOrder = function(root) {
  const res = []; let q = root ? [root] : [];
  while (q.length) { res.push(q.map(n => n.val)); q = q.flatMap(n => [n.left, n.right].filter(Boolean)); }
  return res;
};`,
    typescript: `function levelOrder(root: TreeNode | null): number[][] {
  const res: number[][] = []; let q: TreeNode[] = root ? [root] : [];
  while (q.length) { res.push(q.map(n => n.val)); q = q.flatMap(n => [n.left, n.right].filter((x): x is TreeNode => !!x)); }
  return res;
}`,
  },
  'reorder-list': {
    python: `class Solution:
    def reorderList(self, head: Optional[ListNode]) -> None:
        nodes = []
        while head:
            nodes.append(head); head = head.next
        i, j = 0, len(nodes) - 1
        while i < j:
            nodes[i].next = nodes[j]; i += 1
            if i == j: break
            nodes[j].next = nodes[i]; j -= 1
        nodes[i].next = None`,
    cpp: `class Solution {
public:
    void reorderList(ListNode* head) {
        vector<ListNode*> v; for (auto c = head; c; c = c->next) v.push_back(c);
        int i = 0, j = v.size() - 1;
        while (i < j) { v[i]->next = v[j]; i++; if (i == j) break; v[j]->next = v[i]; j--; }
        v[i]->next = nullptr;
    }
};`,
    java: `import java.util.*;
class Solution {
    public void reorderList(ListNode head) {
        List<ListNode> v = new ArrayList<>(); for (ListNode c = head; c != null; c = c.next) v.add(c);
        int i = 0, j = v.size() - 1;
        while (i < j) { v.get(i).next = v.get(j); i++; if (i == j) break; v.get(j).next = v.get(i); j--; }
        v.get(i).next = null;
    }
}`,
    javascript: `var reorderList = function(head) {
  const v = []; for (let c = head; c; c = c.next) v.push(c);
  let i = 0, j = v.length - 1;
  while (i < j) { v[i].next = v[j]; i++; if (i === j) break; v[j].next = v[i]; j--; }
  v[i].next = null;
};`,
    typescript: `function reorderList(head: ListNode | null): void {
  const v: ListNode[] = []; for (let c = head; c; c = c.next) v.push(c);
  let i = 0, j = v.length - 1;
  while (i < j) { v[i].next = v[j]; i++; if (i === j) break; v[j].next = v[i]; j--; }
  v[i].next = null;
}`,
  },
  'merge-k-sorted-lists': {
    python: `class Solution:
    def mergeKLists(self, lists: List[Optional[ListNode]]) -> Optional[ListNode]:
        h = [(n.val, i, n) for i, n in enumerate(lists) if n]
        heapify(h)
        d = c = ListNode()
        while h:
            v, i, n = heappop(h)
            c.next = n; c = n
            if n.next: heappush(h, (n.next.val, i, n.next))
        return d.next`,
    cpp: `class Solution {
public:
    ListNode* mergeKLists(vector<ListNode*>& lists) {
        auto cmp = [](ListNode* a, ListNode* b) { return a->val > b->val; };
        priority_queue<ListNode*, vector<ListNode*>, decltype(cmp)> pq(cmp);
        for (auto l : lists) if (l) pq.push(l);
        ListNode d; ListNode* c = &d;
        while (!pq.empty()) { auto n = pq.top(); pq.pop(); c->next = n; c = n; if (n->next) pq.push(n->next); }
        return d.next;
    }
};`,
    java: `import java.util.*;
class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        PriorityQueue<ListNode> pq = new PriorityQueue<>((a, b) -> a.val - b.val);
        for (ListNode l : lists) if (l != null) pq.add(l);
        ListNode d = new ListNode(), c = d;
        while (!pq.isEmpty()) { ListNode n = pq.poll(); c.next = n; c = n; if (n.next != null) pq.add(n.next); }
        return d.next;
    }
}`,
    javascript: `var mergeKLists = function(lists) {
  const vals = [];
  for (let l of lists) for (; l; l = l.next) vals.push(l.val);
  vals.sort((a, b) => a - b);
  const d = new ListNode(); let c = d;
  for (const v of vals) { c.next = new ListNode(v); c = c.next; }
  return d.next;
};`,
    typescript: `function mergeKLists(lists: Array<ListNode | null>): ListNode | null {
  const vals: number[] = [];
  for (let l of lists) for (; l; l = l.next) vals.push(l.val);
  vals.sort((a, b) => a - b);
  const d = new ListNode(); let c = d;
  for (const v of vals) { c.next = new ListNode(v); c = c.next; }
  return d.next;
}`,
  },
  'average-of-levels-in-binary-tree': {
    python: `class Solution:
    def averageOfLevels(self, root: Optional[TreeNode]) -> List[float]:
        res, q = [], [root]
        while q:
            res.append(sum(n.val for n in q) / len(q))
            q = [c for n in q for c in (n.left, n.right) if c]
        return res`,
    cpp: `class Solution {
public:
    vector<double> averageOfLevels(TreeNode* root) {
        vector<double> res; vector<TreeNode*> q{root};
        while (!q.empty()) {
            double s = 0; vector<TreeNode*> nq;
            for (auto n : q) { s += n->val; if (n->left) nq.push_back(n->left); if (n->right) nq.push_back(n->right); }
            res.push_back(s / q.size()); q = nq;
        }
        return res;
    }
};`,
    java: `import java.util.*;
class Solution {
    public double[] averageOfLevels(TreeNode root) {
        List<Double> res = new ArrayList<>(); List<TreeNode> q = new ArrayList<>(List.of(root));
        while (!q.isEmpty()) {
            double s = 0; List<TreeNode> nq = new ArrayList<>();
            for (TreeNode n : q) { s += n.val; if (n.left != null) nq.add(n.left); if (n.right != null) nq.add(n.right); }
            res.add(s / q.size()); q = nq;
        }
        return res.stream().mapToDouble(Double::doubleValue).toArray();
    }
}`,
    javascript: `var averageOfLevels = function(root) {
  const res = []; let q = [root];
  while (q.length) { res.push(q.reduce((s, n) => s + n.val, 0) / q.length); q = q.flatMap(n => [n.left, n.right].filter(Boolean)); }
  return res;
};`,
    typescript: `function averageOfLevels(root: TreeNode | null): number[] {
  const res: number[] = []; let q: TreeNode[] = [root!];
  while (q.length) { res.push(q.reduce((s, n) => s + n.val, 0) / q.length); q = q.flatMap(n => [n.left, n.right].filter((x): x is TreeNode => !!x)); }
  return res;
}`,
  },
};
Object.assign(SOLUTIONS, TYPE_SOLUTIONS);

const NEGATIVE:{ slug: string; language: LangId; code: string; want: string }[] = [
  { slug: 'two-sum', language: 'python', code: 'class Solution:\n    def twoSum(self, nums, target):\n        return [0, 0]', want: 'wrong_answer' },
  { slug: 'two-sum', language: 'cpp', code: 'class Solution { public: vector<int> twoSum(vector<int>& n, int t) { return {} } };', want: 'compile_error' },
  { slug: 'two-sum', language: 'python', code: 'class Solution:\n    def twoSum(self, nums, target):\n        raise ValueError("boom")', want: 'runtime_error' },
  { slug: 'two-sum', language: 'java', code: 'class Solution { public int[] twoSum(int[] a, int t) { int[] x = new int[1]; return new int[]{x[5], 0}; } }', want: 'runtime_error' },
  { slug: 'two-sum', language: 'javascript', code: 'var twoSum = function(nums, target) {\n  return [0, 1\n};', want: 'compile_error' },
  { slug: 'two-sum', language: 'python', code: 'class Solution:\n    def twoSum(self, nums, target):\n        while True: pass', want: 'time_limit' },
  {
    slug: 'group-anagrams',
    language: 'typescript',
    code: 'function groupAnagrams(strs: string[]): string[][] {\n  const g = new Map<string, string[]>();\n  for (const s of strs) { const k = [...s].sort().join(""); if (!g.has(k)) g.set(k, []); g.get(k)!.push(s); }\n  return [...g.values()];\n}',
    want: 'accepted',
  },
];

async function main() {
  const filter = process.argv[2];
  const jobs: { name: string; want: string; run: () => ReturnType<typeof runJudge> }[] = [];
  for (const [slug, sols] of Object.entries(SOLUTIONS)) {
    if (filter && !slug.includes(filter)) continue;
    for (const [lang, code] of Object.entries(sols)) {
      jobs.push({ name: `${slug} [${lang}]`, want: 'accepted', run: () => runJudge({ slug, language: lang as LangId, code: code!, mode: 'submit' }) });
    }
  }
  if (!filter) for (const n of NEGATIVE) jobs.push({ name: `${n.slug} [${n.language}] negative`, want: n.want, run: () => runJudge({ slug: n.slug, language: n.language, code: n.code, mode: 'submit' }) });

  let failures = 0;
  const queue = jobs.slice();
  const worker = async () => {
    while (queue.length) {
      const job = queue.shift()!;
      try {
        const r = await job.run();
        const ok = r.verdict === job.want;
        if (!ok) failures++;
        console.log(`${ok ? 'PASS' : 'FAIL'} ${job.name}: ${r.verdict} ${r.passed}/${r.total} ${r.durationMs}ms${ok ? '' : ' ' + JSON.stringify({ msg: r.message, ce: r.compileError?.slice(0, 300), re: r.runtimeError?.slice(0, 300), c: r.cases[0] }).slice(0, 700)}`);
      } catch (e) {
        failures++;
        console.log(`FAIL ${job.name}: threw ${(e as Error).message}`);
      }
    }
  };
  const workers = Number(process.env.SMOKE_WORKERS || 2);
  await Promise.all(Array.from({ length: workers }, worker));
  console.log(failures ? `\n${failures} failure(s)` : '\nall passed');
  process.exit(failures ? 1 : 0);
}

main();
