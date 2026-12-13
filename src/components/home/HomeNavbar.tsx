'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, X, ArrowRight, Shield } from 'lucide-react';
import { GithubIcon } from '@/components/GithubIcon';
import { PersonaSigil } from '@/components/PersonaAvatar';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import { personas, type PersonaId } from '@/lib/personas';

interface HomeNavbarProps {
  isAuthenticated: boolean;
  userRole: 'admin' | 'user' | null;
  activePersonaId?: PersonaId;
}

export function HomeNavbar({
  isAuthenticated,
  userRole,
  activePersonaId = 'sarcastic_mentor',
}: HomeNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activePersona = personas[activePersonaId];
  const [r, g, b] = PERSONA_MATRIX_CONFIG[activePersonaId].rgb;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const navLinks = [
    { href: '#personas', label: 'Personas' },
    { href: '#features', label: 'Features' },
    { href: '#workflow', label: 'How It Works' },
  ];

  return (
    <header
      className="sticky top-0 z-50 border-b bg-[#09090b]/80 backdrop-blur-xl transition-colors duration-500"
      style={{
        borderColor: `rgba(${r}, ${g}, ${b}, 0.22)`,
        boxShadow: `0 6px 28px rgba(0, 0, 0, 0.45), 0 1px 0 rgba(${r}, ${g}, ${b}, 0.12)`,
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4">
        {/* Brand + Live Persona LED */}
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group shrink-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden ring-1 ring-white/15 group-hover:ring-white/35 transition-all shadow-lg">
            <Image
              src="/AlterEgoLogo.webp"
              alt="AlterEgo Logo"
              width={36}
              height={36}
              className="object-cover w-full h-full"
              priority
            />
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-base sm:text-lg font-bold tracking-tight text-white">
              AlterEgo
            </span>
            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border bg-black/50 text-[11px] font-medium text-zinc-300 transition-colors duration-500"
              style={{ borderColor: `rgba(${r}, ${g}, ${b}, 0.28)` }}
            >
              <PersonaSigil personaId={activePersonaId} size={14} />
              <span className="max-w-[115px] truncate">
                {activePersona.name}
              </span>
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav
          className="hidden md:flex items-center gap-1"
          aria-label="Primary navigation"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/changelog"
            className="px-3.5 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            Changelog
          </Link>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          <a
            href="https://github.com/jrrddev/AlterEgo"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition-colors"
            title="GitHub Repository"
            aria-label="GitHub Repository"
          >
            <GithubIcon size={18} />
          </a>

          {isAuthenticated ? (
            <>
              {userRole === 'admin' && (
                <Link
                  href="/admin"
                  className="px-3.5 py-2 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors inline-flex items-center gap-1.5"
                >
                  <Shield size={14} /> Admin
                </Link>
              )}
              <Link
                href="/chat"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all shadow-lg hover:brightness-110 inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: activePersona.secondaryColor,
                  boxShadow: `0 6px 20px -6px rgba(${r}, ${g}, ${b}, 0.65)`,
                }}
              >
                Open Workspace <ArrowRight size={15} />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/chat"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all shadow-lg hover:brightness-110 inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: activePersona.secondaryColor,
                  boxShadow: `0 6px 20px -6px rgba(${r}, ${g}, ${b}, 0.65)`,
                }}
              >
                Start Chatting <ArrowRight size={15} />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="md:hidden flex items-center gap-2">
          <Link
            href="/chat"
            className="px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 transition-all hover:brightness-110"
            style={{
              backgroundColor: activePersona.secondaryColor,
              boxShadow: `0 4px 14px -4px rgba(${r}, ${g}, ${b}, 0.65)`,
            }}
          >
            <span>{isAuthenticated ? 'Chat' : 'Start'}</span>
            <ArrowRight size={14} />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-zinc-300 hover:text-white transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-background/95 backdrop-blur-xl px-4 py-4 space-y-1.5 max-h-[calc(100dvh-3.5rem)] overflow-y-auto animate-fade-in">
          <div
            className="sm:hidden flex items-center justify-between gap-2 px-3 py-2 mb-2 rounded-xl border bg-black/50 text-xs text-zinc-300"
            style={{ borderColor: `rgba(${r}, ${g}, ${b}, 0.28)` }}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <PersonaSigil personaId={activePersonaId} size={16} />
              <span className="font-medium text-white truncate">
                {activePersona.name}
              </span>
            </span>
            <span className="text-[11px] text-zinc-400 shrink-0">
              Active theme
            </span>
          </div>

          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="min-h-[44px] flex items-center px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/changelog"
            onClick={() => setMobileOpen(false)}
            className="min-h-[44px] flex items-center px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            Changelog
          </Link>
          <a
            href="https://github.com/jrrddev/AlterEgo"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            <GithubIcon size={16} /> GitHub Repository
          </a>

          <div className="pt-2.5 border-t border-white/10 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                {userRole === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-medium bg-white/5 border border-white/10 flex items-center justify-center gap-1.5 text-zinc-200"
                  >
                    <Shield size={15} /> Admin Dashboard
                  </Link>
                )}
                <Link
                  href="/chat"
                  onClick={() => setMobileOpen(false)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: activePersona.secondaryColor }}
                >
                  Open Workspace <ArrowRight size={15} />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-medium bg-white/5 border border-white/10 flex items-center justify-center text-zinc-200"
                >
                  Sign In
                </Link>
                <Link
                  href="/chat"
                  onClick={() => setMobileOpen(false)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: activePersona.secondaryColor }}
                >
                  Start Chatting <ArrowRight size={15} />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
