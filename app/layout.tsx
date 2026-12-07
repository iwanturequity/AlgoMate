import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { AuthProvider } from '@/lib/auth';
import { Navbar } from '@/components/Navbar';
import './globals.css';

const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const appName = process.env.NEXT_PUBLIC_APP_NAME || 'AlgoMate';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${appName} – practice DSA interviews with a partner`, template: `%s · ${appName}` },
  description:
    'Get matched with a coding partner, solve 340+ DSA problems together in a shared editor, talk over video and chat, and get instant results from the built-in judge.',
  openGraph: {
    title: `${appName} – practice DSA interviews with a partner`,
    description: 'Matchmaking, shared code editor, video call, chat and a judge for 340+ problems.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#07080c',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <AuthProvider>
          <Navbar />
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </AuthProvider>
      </body>
    </html>
  );
}
