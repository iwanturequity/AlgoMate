import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <div className="font-mono text-6xl font-semibold text-brand-400">404</div>
      <h1 className="mt-4 text-xl font-semibold text-white">This page does not exist</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">The link may be old or mistyped.</p>
      <div className="mt-6 flex gap-2">
        <Link href="/" className="btn-secondary">
          Home
        </Link>
        <Link href="/problems" className="btn-primary">
          Browse problems
        </Link>
      </div>
    </main>
  );
}
