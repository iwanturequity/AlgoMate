'use client';
// Monaco editor wrapper. Solo mode keeps its own text (onChange); collab mode binds the model to a
// shared Y.Text so both partners edit the same code with live cursors.
import dynamic from 'next/dynamic';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type * as MonacoNS from 'monaco-editor';
import type * as Y from 'yjs';
import type { Awareness } from 'y-protocols/awareness';
import { LANGUAGES, type LangId } from '@/lib/languages';
import { MonacoBinding } from '@/lib/collab/monaco-binding';
import { seedText } from '@/lib/collab/room-connection';
import { Spinner } from './ui';

const Editor = dynamic(() => import('@monaco-editor/react').then((m) => m.default), {
  ssr: false,
  loading: () => <EditorLoading />,
});

function EditorLoading() {
  return (
    <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
      <Spinner /> Loading editor…
    </div>
  );
}

type Monaco = typeof MonacoNS;

export interface CodeEditorHandle {
  getValue(): string;
  /** Replace all code (undoable). */
  replaceAll(text: string): void;
  focus(): void;
}

interface Props {
  language: LangId;
  /** Unique id of this file, e.g. "two-sum:python" */
  path: string;
  /** Solo mode */
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Collab mode */
  collab?: { doc: Y.Doc; awareness: Awareness; seed: string };
  onRun?: () => void;
  onSubmit?: () => void;
}

const EXTRA_LIB = `
declare class ListNode { val: number; next: ListNode | null; constructor(val?: number, next?: ListNode | null); }
declare class TreeNode { val: number; left: TreeNode | null; right: TreeNode | null; constructor(val?: number, left?: TreeNode | null, right?: TreeNode | null); }
`;

let configured = false;
function configureMonaco(monaco: Monaco) {
  if (configured) return;
  configured = true;
  monaco.editor.defineTheme('algomate', {
    base: 'vs-dark',
    inherit: true,
    rules: [{ token: 'comment', foreground: '6b7a99', fontStyle: 'italic' }],
    colors: {
      'editor.background': '#0b0d13',
      'editor.lineHighlightBackground': '#151924',
      'editorLineNumber.foreground': '#3a4358',
      'editorLineNumber.activeForeground': '#a5b4fc',
      'editorGutter.background': '#0b0d13',
      'editor.selectionBackground': '#4f46e555',
      'editorIndentGuide.background1': '#1d2230',
      'editorWidget.background': '#10131b',
      'editorSuggestWidget.background': '#10131b',
      'editorSuggestWidget.border': '#2a3142',
    },
  });
  // Newer Monaco versions expose the TypeScript API as `monaco.typescript`, older ones as `monaco.languages.typescript`
  const ts: any = (monaco as any).typescript ?? (monaco.languages as any).typescript;
  if (!ts?.typescriptDefaults) return;
  const compilerOptions = {
    target: ts.ScriptTarget.ESNext,
    allowNonTsExtensions: true,
    lib: ['esnext'],
    strict: false,
    noImplicitAny: false,
  };
  ts.typescriptDefaults.setCompilerOptions(compilerOptions);
  ts.javascriptDefaults.setCompilerOptions({ ...compilerOptions, allowJs: true, checkJs: false });
  // Every open file shares one global scope in the editor, so ignore "duplicate"/"unused" noise
  const ignore = [2300, 2393, 2451, 2403, 6133, 6196, 7027, 7044, 80001, 80002, 80005, 80006];
  ts.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false, diagnosticCodesToIgnore: ignore });
  ts.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false, diagnosticCodesToIgnore: ignore });
  ts.typescriptDefaults.addExtraLib(EXTRA_LIB, 'file:///algomate-globals.d.ts');
  ts.javascriptDefaults.addExtraLib(EXTRA_LIB, 'file:///algomate-globals.d.ts');
}

function monoFont(): string {
  if (typeof window === 'undefined') return 'monospace';
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim();
  return `${v ? v + ', ' : ''}"JetBrains Mono", Consolas, "Courier New", monospace`;
}

export const CodeEditor = forwardRef<CodeEditorHandle, Props>(function CodeEditor(
  { language, path, defaultValue, onChange, collab, onRun, onSubmit },
  ref,
) {
  const editorRef = useRef<MonacoNS.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const [ready, setReady] = useState(false);
  const runRef = useRef(onRun);
  const submitRef = useRef(onSubmit);
  runRef.current = onRun;
  submitRef.current = onSubmit;
  const monacoLang = LANGUAGES.find((l) => l.id === language)?.monaco ?? 'plaintext';

  useImperativeHandle(ref, () => ({
    getValue: () => editorRef.current?.getModel()?.getValue() ?? '',
    replaceAll: (text: string) => {
      const ed = editorRef.current;
      const model = ed?.getModel();
      if (!ed || !model) return;
      ed.pushUndoStop();
      ed.executeEdits('reset', [{ range: model.getFullModelRange(), text }]);
      ed.pushUndoStop();
    },
    focus: () => editorRef.current?.focus(),
  }));

  // Collab: bind the current model to the shared text for this file
  const doc = collab?.doc;
  const awareness = collab?.awareness;
  const seed = collab?.seed;
  useEffect(() => {
    const ed = editorRef.current;
    const monaco = monacoRef.current;
    if (!ready || !ed || !monaco || !doc || !awareness || seed === undefined) return;
    const model = ed.getModel();
    if (!model) return;
    const ytext = doc.getText(path);
    if (ytext.length === 0) seedText(doc, path, seed);
    const binding = new MonacoBinding(monaco, ytext, model, ed, awareness, path);
    return () => binding.dispose();
  }, [ready, doc, awareness, seed, path]);

  useEffect(() => {
    return () => {
      editorRef.current = null;
    };
  }, []);

  return (
    <div className="h-full min-h-0 w-full">
      <Editor
        path={path}
        language={monacoLang}
        defaultValue={collab ? '' : defaultValue}
        theme="algomate"
        loading={<EditorLoading />}
        beforeMount={configureMonaco}
        onMount={(ed, monaco) => {
          editorRef.current = ed;
          monacoRef.current = monaco;
          ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current?.());
          ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => submitRef.current?.());
          if (typeof document !== 'undefined' && document.fonts) {
            void document.fonts.ready.then(() => monaco.editor.remeasureFonts());
          }
          setReady(true);
        }}
        onChange={(v) => {
          if (!collab) onChange?.(v ?? '');
        }}
        options={{
          fontFamily: monoFont(),
          fontSize: 14,
          fontLigatures: false,
          lineHeight: 22,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          insertSpaces: true,
          padding: { top: 12, bottom: 12 },
          smoothScrolling: true,
          cursorSmoothCaretAnimation: 'on',
          renderLineHighlight: 'all',
          bracketPairColorization: { enabled: true },
          fixedOverflowWidgets: true,
          stickyScroll: { enabled: false },
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
          overviewRulerLanes: 0,
          wordWrap: 'off',
          tabIndex: 0,
        }}
      />
    </div>
  );
});
