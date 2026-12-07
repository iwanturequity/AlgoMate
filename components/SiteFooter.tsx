import Link from 'next/link';

const LINKS = [
  { href: '/problems', label: 'Problems' },
  { href: '/match', label: 'Find a partner' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/refunds', label: 'Refunds' },
  { href: '/contact', label: 'Contact' },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-ink-700/70">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500">
        <span>© {new Date().getFullYear()} {process.env.NEXT_PUBLIC_APP_NAME || 'AlgoMate'}</span>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-slate-300">
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
