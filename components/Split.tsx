'use client';
// Two resizable panes (drag the divider). Sizes are remembered per `id`.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface Props {
  id: string;
  direction: 'horizontal' | 'vertical';
  initial: number; // percent of the first pane
  min?: number;
  max?: number;
  className?: string;
  children: [ReactNode, ReactNode];
}

export function Split({ id, direction, initial, min = 20, max = 80, className = '', children }: Props) {
  const [size, setSize] = useState(initial);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const horizontal = direction === 'horizontal';

  useEffect(() => {
    const saved = Number(localStorage.getItem(`algomate:split:${id}`));
    if (saved >= min && saved <= max) setSize(saved);
  }, [id, min, max]);

  const onMove = useCallback(
    (e: PointerEvent) => {
      if (!dragging.current || !boxRef.current) return;
      const r = boxRef.current.getBoundingClientRect();
      const pct = horizontal ? ((e.clientX - r.left) / r.width) * 100 : ((e.clientY - r.top) / r.height) * 100;
      setSize(Math.min(max, Math.max(min, pct)));
    },
    [horizontal, min, max],
  );

  const onUp = useCallback(() => {
    if (!dragging.current) return;
    dragging.current = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    setSize((s) => {
      localStorage.setItem(`algomate:split:${id}`, String(Math.round(s * 10) / 10));
      return s;
    });
  }, [id]);

  useEffect(() => {
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onMove, onUp]);

  return (
    <div ref={boxRef} className={`flex min-h-0 min-w-0 ${horizontal ? 'flex-row' : 'flex-col'} ${className}`}>
      <div className="min-h-0 min-w-0 overflow-hidden" style={{ flexBasis: `${size}%`, flexGrow: 0, flexShrink: 0 }}>
        {children[0]}
      </div>
      <div
        role="separator"
        aria-orientation={horizontal ? 'vertical' : 'horizontal'}
        onPointerDown={(e) => {
          e.preventDefault();
          dragging.current = true;
          document.body.style.cursor = horizontal ? 'col-resize' : 'row-resize';
          document.body.style.userSelect = 'none';
        }}
        onDoubleClick={() => setSize(initial)}
        className={`group relative shrink-0 bg-ink-700 transition-colors hover:bg-brand-500/60 ${horizontal ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize'}`}
      >
        <span className={`absolute ${horizontal ? '-left-1.5 -right-1.5 inset-y-0' : '-top-1.5 -bottom-1.5 inset-x-0'}`} />
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{children[1]}</div>
    </div>
  );
}
