'use client';
// Two-way binding between a Y.Text and a Monaco model, with shared undo/redo
// (only your own edits are undone) and remote cursors/selections from Yjs awareness.
import * as Y from 'yjs';
import type * as MonacoNS from 'monaco-editor';
import type { Awareness } from 'y-protocols/awareness';

type Monaco = typeof MonacoNS;

interface CursorState {
  key: string;
  anchor: unknown;
  head: unknown;
}

interface UserState {
  id: string;
  name: string;
  color: string;
}

const styleRules = new Map<number, string>();
let styleEl: HTMLStyleElement | null = null;

function ensureCursorStyle(clientId: number, color: string, name: string) {
  const safeName = name.replace(/[\\"]/g, (c) => '\\' + c).replace(/[\n\r]/g, ' ').slice(0, 30);
  const safeColor = /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#818cf8';
  const css =
    `.yRemoteSelection-${clientId}{background-color:${safeColor}33;}` +
    `.yRemoteCaret-${clientId}{border-left:2px solid ${safeColor};margin-left:-1px;position:relative;}` +
    `.yRemoteCaret-${clientId}::after{content:"${safeName}";position:absolute;top:-1.35em;left:-2px;font:600 10px/1.4 var(--font-sans),sans-serif;` +
    `background:${safeColor};color:#0b0d13;padding:0 4px;border-radius:3px;white-space:nowrap;pointer-events:none;z-index:5;}`;
  if (styleRules.get(clientId) === css) return;
  styleRules.set(clientId, css);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'algomate-remote-cursors';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = Array.from(styleRules.values()).join('\n');
}

export class MonacoBinding {
  private applying = false;
  private disposables: MonacoNS.IDisposable[] = [];
  private decorations: string[] = [];
  readonly undoManager: Y.UndoManager;

  constructor(
    private monaco: Monaco,
    private ytext: Y.Text,
    private model: MonacoNS.editor.ITextModel,
    private editor: MonacoNS.editor.IStandaloneCodeEditor,
    private awareness: Awareness | null,
    private key: string,
  ) {
    this.undoManager = new Y.UndoManager(ytext, { trackedOrigins: new Set([this]), captureTimeout: 500 });
    this.applying = true;
    model.setValue(ytext.toString());
    model.setEOL(monaco.editor.EndOfLineSequence.LF);
    this.applying = false;

    ytext.observe(this.onYText);
    this.disposables.push(model.onDidChangeContent(this.onModelChange));
    this.disposables.push(editor.onDidChangeCursorSelection(this.onSelection));
    this.disposables.push(
      editor.addAction({
        id: `algomate-undo-${key}`,
        label: 'Undo',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyZ],
        run: () => {
          this.undoManager.undo();
        },
      }),
      editor.addAction({
        id: `algomate-redo-${key}`,
        label: 'Redo',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyZ, monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyY],
        run: () => {
          this.undoManager.redo();
        },
      }),
    );
    if (awareness) {
      awareness.on('change', this.renderCursors);
      this.onSelection();
    }
  }

  dispose() {
    this.ytext.unobserve(this.onYText);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    if (this.awareness) {
      this.awareness.off('change', this.renderCursors);
      const cur = this.awareness.getLocalState()?.cursor as CursorState | undefined;
      if (cur?.key === this.key) this.awareness.setLocalStateField('cursor', null);
    }
    try {
      this.decorations = this.editor.deltaDecorations(this.decorations, []);
    } catch {
      // editor already disposed
    }
    this.undoManager.destroy();
  }

  private onModelChange = (e: MonacoNS.editor.IModelContentChangedEvent) => {
    if (this.applying) return;
    const changes = [...e.changes].sort((a, b) => b.rangeOffset - a.rangeOffset);
    const doc = this.ytext.doc;
    if (!doc) return;
    doc.transact(() => {
      for (const c of changes) {
        if (c.rangeLength) this.ytext.delete(c.rangeOffset, c.rangeLength);
        if (c.text) this.ytext.insert(c.rangeOffset, c.text);
      }
    }, this);
  };

  private onYText = (event: Y.YTextEvent, tr: Y.Transaction) => {
    if (tr.origin === this) return;
    const { model, monaco } = this;
    this.applying = true;
    try {
      let index = 0;
      for (const op of event.delta) {
        if (op.retain !== undefined) {
          index += op.retain;
        } else if (op.insert !== undefined) {
          const text = typeof op.insert === 'string' ? op.insert : '';
          const p = model.getPositionAt(index);
          model.applyEdits([{ range: new monaco.Range(p.lineNumber, p.column, p.lineNumber, p.column), text }]);
          index += text.length;
        } else if (op.delete !== undefined) {
          const s = model.getPositionAt(index);
          const e = model.getPositionAt(index + op.delete);
          model.applyEdits([{ range: new monaco.Range(s.lineNumber, s.column, e.lineNumber, e.column), text: '' }]);
        }
      }
    } finally {
      this.applying = false;
    }
    // Safety net: if the model ever drifts from the shared text, reset it
    if (model.getValue() !== this.ytext.toString()) {
      this.applying = true;
      model.setValue(this.ytext.toString());
      this.applying = false;
    }
    this.renderCursors();
  };

  private onSelection = () => {
    if (!this.awareness || this.editor.getModel() !== this.model) return;
    const sel = this.editor.getSelection();
    if (!sel) return;
    const anchor = this.model.getOffsetAt({ lineNumber: sel.selectionStartLineNumber, column: sel.selectionStartColumn });
    const head = this.model.getOffsetAt(sel.getPosition());
    this.awareness.setLocalStateField('cursor', {
      key: this.key,
      anchor: Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(this.ytext, anchor)),
      head: Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(this.ytext, head)),
    } satisfies CursorState);
  };

  private renderCursors = () => {
    const { awareness, monaco, model } = this;
    const doc = this.ytext.doc;
    if (!awareness || !doc || model.isDisposed()) return;
    const decos: MonacoNS.editor.IModelDeltaDecoration[] = [];
    awareness.getStates().forEach((state, clientId) => {
      if (clientId === doc.clientID) return;
      const cursor = state.cursor as CursorState | null | undefined;
      const user = state.user as UserState | undefined;
      if (!cursor || !user || cursor.key !== this.key) return;
      try {
        const a = Y.createAbsolutePositionFromRelativePosition(Y.createRelativePositionFromJSON(cursor.anchor), doc);
        const h = Y.createAbsolutePositionFromRelativePosition(Y.createRelativePositionFromJSON(cursor.head), doc);
        if (!a || !h || a.type !== this.ytext || h.type !== this.ytext) return;
        ensureCursorStyle(clientId, user.color, user.name);
        const hp = model.getPositionAt(h.index);
        if (a.index !== h.index) {
          const s = model.getPositionAt(Math.min(a.index, h.index));
          const e = model.getPositionAt(Math.max(a.index, h.index));
          decos.push({ range: new monaco.Range(s.lineNumber, s.column, e.lineNumber, e.column), options: { className: `yRemoteSelection-${clientId}` } });
        }
        decos.push({
          range: new monaco.Range(hp.lineNumber, hp.column, hp.lineNumber, hp.column),
          options: { beforeContentClassName: `yRemoteCaret-${clientId}`, stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges },
        });
      } catch {
        // ignore bad positions from other clients
      }
    });
    try {
      this.decorations = this.editor.deltaDecorations(this.decorations, decos);
    } catch {
      // editor disposed
    }
  };
}
