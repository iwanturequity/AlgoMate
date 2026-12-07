// Languages, type mapping and starter-code templates.
// Shared by the browser (editor starter code) and the server (judge harness).

export type LangId = 'python' | 'javascript' | 'typescript' | 'cpp' | 'java';

export const LANGUAGES: { id: LangId; label: string; monaco: string }[] = [
  { id: 'python', label: 'Python 3', monaco: 'python' },
  { id: 'cpp', label: 'C++ 17', monaco: 'cpp' },
  { id: 'java', label: 'Java', monaco: 'java' },
  { id: 'javascript', label: 'JavaScript', monaco: 'javascript' },
  { id: 'typescript', label: 'TypeScript', monaco: 'typescript' },
];

export const LANG_IDS = LANGUAGES.map((l) => l.id);

export function isLangId(v: unknown): v is LangId {
  return typeof v === 'string' && (LANG_IDS as string[]).includes(v);
}

export function langLabel(id: string): string {
  return LANGUAGES.find((l) => l.id === id)?.label ?? id;
}

export interface Param {
  name: string;
  type: string;
}

export interface Signature {
  fn: string;
  params: Param[];
  returns: string; // 'void' when the function modifies an argument in place
  outputArg?: number; // index of the argument to print when returns === 'void'
}

/** The type that is actually printed and compared. */
export function resultType(sig: Signature): string {
  return sig.returns === 'void' ? sig.params[sig.outputArg ?? 0].type : sig.returns;
}

function splitType(t: string): { base: string; dims: number } {
  let dims = 0;
  let base = t;
  while (base.endsWith('[]')) {
    base = base.slice(0, -2);
    dims++;
  }
  return { base, dims };
}

export function usesListNode(sig: Signature): boolean {
  return [sig.returns, ...sig.params.map((p) => p.type)].some((t) => t.startsWith('ListNode'));
}

export function usesTreeNode(sig: Signature): boolean {
  return [sig.returns, ...sig.params.map((p) => p.type)].some((t) => t.startsWith('TreeNode'));
}

// ---------------------------------------------------------------------------
// Per-language type names
// ---------------------------------------------------------------------------
export function pyType(t: string): string {
  if (t === 'void') return 'None';
  const { base, dims } = splitType(t);
  const map: Record<string, string> = {
    int: 'int',
    long: 'int',
    double: 'float',
    bool: 'bool',
    string: 'str',
    ListNode: 'Optional[ListNode]',
    TreeNode: 'Optional[TreeNode]',
  };
  let r = map[base] ?? base;
  for (let i = 0; i < dims; i++) r = `List[${r}]`;
  return r;
}

export function tsType(t: string): string {
  if (t === 'void') return 'void';
  const { base, dims } = splitType(t);
  const map: Record<string, string> = {
    int: 'number',
    long: 'number',
    double: 'number',
    bool: 'boolean',
    string: 'string',
    ListNode: 'ListNode | null',
    TreeNode: 'TreeNode | null',
  };
  let r = map[base] ?? base;
  if (dims > 0 && r.includes('|')) r = `(${r})`;
  for (let i = 0; i < dims; i++) r += '[]';
  return r;
}

export function cppType(t: string): string {
  if (t === 'void') return 'void';
  const { base, dims } = splitType(t);
  const map: Record<string, string> = {
    int: 'int',
    long: 'long long',
    double: 'double',
    bool: 'bool',
    string: 'string',
    ListNode: 'ListNode*',
    TreeNode: 'TreeNode*',
  };
  let r = map[base] ?? base;
  for (let i = 0; i < dims; i++) r = `vector<${r}>`;
  return r;
}

export function cppParam(t: string): string {
  const ct = cppType(t);
  return ct.startsWith('vector<') ? `${ct}&` : ct;
}

export function javaType(t: string): string {
  if (t === 'void') return 'void';
  const { base, dims } = splitType(t);
  const map: Record<string, string> = {
    int: 'int',
    long: 'long',
    double: 'double',
    bool: 'boolean',
    string: 'String',
    ListNode: 'ListNode',
    TreeNode: 'TreeNode',
  };
  return (map[base] ?? base) + '[]'.repeat(dims);
}

// ---------------------------------------------------------------------------
// Starter code
// ---------------------------------------------------------------------------
const PY_LIST = `# Definition for singly-linked list (already provided):
# class ListNode:
#     def __init__(self, val=0, next=None):
#         self.val = val
#         self.next = next
`;
const PY_TREE = `# Definition for a binary tree node (already provided):
# class TreeNode:
#     def __init__(self, val=0, left=None, right=None):
#         self.val = val
#         self.left = left
#         self.right = right
`;
const C_LIST = (lang: 'cpp' | 'java' | 'js') =>
  lang === 'cpp'
    ? `// Definition for singly-linked list (already provided):
// struct ListNode {
//     int val;
//     ListNode *next;
//     ListNode(int x = 0, ListNode *next = nullptr);
// };
`
    : lang === 'java'
      ? `// Definition for singly-linked list (already provided):
// class ListNode {
//     int val; ListNode next;
//     ListNode(int val); ListNode(int val, ListNode next);
// }
`
      : `// Definition for singly-linked list (already provided):
// class ListNode { constructor(val = 0, next = null) }
`;
const C_TREE = (lang: 'cpp' | 'java' | 'js') =>
  lang === 'cpp'
    ? `// Definition for a binary tree node (already provided):
// struct TreeNode {
//     int val;
//     TreeNode *left, *right;
//     TreeNode(int x = 0, TreeNode *left = nullptr, TreeNode *right = nullptr);
// };
`
    : lang === 'java'
      ? `// Definition for a binary tree node (already provided):
// class TreeNode {
//     int val; TreeNode left, right;
//     TreeNode(int val); TreeNode(int val, TreeNode left, TreeNode right);
// }
`
      : `// Definition for a binary tree node (already provided):
// class TreeNode { constructor(val = 0, left = null, right = null) }
`;

export function starterCode(lang: LangId, sig: Signature): string {
  const list = usesListNode(sig);
  const tree = usesTreeNode(sig);
  const args = sig.params;
  switch (lang) {
    case 'python': {
      const head = (list ? PY_LIST : '') + (tree ? PY_TREE : '');
      const ps = args.map((p) => `${p.name}: ${pyType(p.type)}`).join(', ');
      const ret = sig.returns === 'void' ? 'None' : pyType(sig.returns);
      const body = sig.returns === 'void' ? '        # modify the input in place\n        pass' : '        pass';
      return `${head}${head ? '\n' : ''}class Solution:\n    def ${sig.fn}(self${ps ? ', ' + ps : ''}) -> ${ret}:\n${body}\n`;
    }
    case 'javascript': {
      const head = (list ? C_LIST('js') : '') + (tree ? C_TREE('js') : '');
      const doc = ['/**', ...args.map((p) => ` * @param {${tsType(p.type)}} ${p.name}`), ` * @return {${tsType(sig.returns)}}`, ' */'].join('\n');
      return `${head}${head ? '\n' : ''}${doc}\nvar ${sig.fn} = function(${args.map((p) => p.name).join(', ')}) {\n    \n};\n`;
    }
    case 'typescript': {
      const head = (list ? C_LIST('js') : '') + (tree ? C_TREE('js') : '');
      const ps = args.map((p) => `${p.name}: ${tsType(p.type)}`).join(', ');
      return `${head}${head ? '\n' : ''}function ${sig.fn}(${ps}): ${tsType(sig.returns)} {\n    \n}\n`;
    }
    case 'cpp': {
      const head = (list ? C_LIST('cpp') : '') + (tree ? C_TREE('cpp') : '');
      const ps = args.map((p) => `${cppParam(p.type)} ${p.name}`).join(', ');
      return `${head}${head ? '\n' : ''}class Solution {\npublic:\n    ${cppType(sig.returns)} ${sig.fn}(${ps}) {\n        \n    }\n};\n`;
    }
    case 'java': {
      const head = (list ? C_LIST('java') : '') + (tree ? C_TREE('java') : '');
      const ps = args.map((p) => `${javaType(p.type)} ${p.name}`).join(', ');
      return `${head}${head ? '\n' : ''}class Solution {\n    public ${javaType(sig.returns)} ${sig.fn}(${ps}) {\n        \n    }\n}\n`;
    }
  }
}
