'use client';
// The code editor (Monaco) is a large download. Start fetching it while the user is still on the
// problem list, dashboard or match page, so it opens instantly when they get to the editor.

let started = false;

export function preloadEditor(opts: { now?: boolean } = {}): void {
  if (started || typeof window === 'undefined') return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  // Respect data saver and very slow connections unless the editor is needed right away
  if (!opts.now && (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g')) return;
  started = true;
  const load = () => {
    import('@monaco-editor/react')
      .then((m) => m.loader.init())
      .catch(() => {
        // the editor tries again when it opens
        started = false;
      });
  };
  if (opts.now) {
    load();
    return;
  }
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 4000 });
  else setTimeout(load, 1500);
}
