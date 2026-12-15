import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AlterEgoLogo } from '@/components/AlterEgoLogo';

interface LegalPageShellProps {
  title: string;
  lastUpdated: string;
  summary: string;
  activePage: 'privacy' | 'terms';
  children: ReactNode;
}

export function LegalPageShell({
  title,
  lastUpdated,
  summary,
  activePage,
  children,
}: LegalPageShellProps) {
  const counterpartHref = activePage === 'privacy' ? '/terms' : '/privacy';
  const counterpartLabel =
    activePage === 'privacy' ? 'Terms of Service' : 'Privacy Policy';

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative overflow-x-hidden">
      {/* Subtle Dot Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-grid-pattern opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_78%)]"
      />

      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-background/75 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <AlterEgoLogo
              size={36}
              className="w-9 h-9 shrink-0 transition-transform duration-300 group-hover:scale-[1.04]"
            />
            <span className="text-lg font-bold tracking-tight text-white">
              AlterEgo
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
          <header className="mb-8 sm:mb-10 space-y-3">
            <div className="font-pixel-dots text-xs uppercase tracking-widest text-zinc-400">
              Legal
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {title}
            </h1>
            <p className="text-xs font-mono text-zinc-500">
              Last updated: {lastUpdated}
            </p>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed pt-1">
              {summary}
            </p>
          </header>

          <div className="glass-panel rounded-2xl p-6 sm:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] space-y-8 sm:space-y-10">
            {children}
          </div>

          <footer className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href="/" className="py-1 hover:text-white transition-colors">
                Home
              </Link>
              <Link
                href={counterpartHref}
                className="py-1 hover:text-white transition-colors"
              >
                {counterpartLabel}
              </Link>
              <Link
                href="/changelog"
                className="py-1 hover:text-white transition-colors"
              >
                Changelog
              </Link>
            </div>
            <a
              href="https://jrrd.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 hover:text-white transition-colors"
            >
              jrrd.dev
            </a>
          </footer>
        </div>
      </main>
    </div>
  );
}
