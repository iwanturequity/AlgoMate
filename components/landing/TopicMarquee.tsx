// Two rows of problem topics scrolling in opposite directions on a tilted 3D plane (CSS only).
export function TopicMarquee({ topics }: { topics: { name: string; count: number }[] }) {
  const half = Math.ceil(topics.length / 2);
  const rows = [topics.slice(0, half), topics.slice(half)];
  return (
    <section aria-label="Problem topics" className="relative overflow-hidden py-10 [perspective:900px]">
      <div className="[transform:rotateX(18deg)_rotateZ(-2deg)] [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        {rows.map((row, r) => (
          <div key={r} className="flex overflow-hidden py-2">
            <div className={`marquee flex shrink-0 gap-3 pr-3 ${r ? 'marquee-reverse' : ''}`} style={{ ['--marquee-duration' as string]: `${45 + r * 10}s` }}>
              {[...row, ...row].map((t, i) => (
                <span
                  key={`${t.name}-${i}`}
                  aria-hidden={i >= row.length}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-ink-600/80 bg-ink-900/70 px-4 py-2 text-sm text-slate-300 shadow-[0_8px_30px_-12px_rgba(99,102,241,0.4)]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-brand-300 to-fuchsia-300" />
                  {t.name}
                  <span className="rounded-full bg-ink-800 px-1.5 text-xs tabular-nums text-slate-500">{t.count}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
