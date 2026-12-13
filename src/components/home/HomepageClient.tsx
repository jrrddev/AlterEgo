'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { personas, personaList, PersonaId } from '@/lib/personas';
import { modelList } from '@/lib/models';
import { HomeNavbar } from './HomeNavbar';
import { HeroChatPreview } from './HeroChatPreview';
import { personaPreviewMeta } from './personaShowcaseData';
import { GithubIcon } from '@/components/GithubIcon';
import {
  ArrowRight,
  AudioWaveform,
  Cpu,
  History,
  Layers,
  MessageSquare,
  Palette,
  Server,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';

interface HomepageClientProps {
  isAuthenticated: boolean;
  userRole: 'admin' | 'user' | null;
}

export function HomepageClient({
  isAuthenticated,
  userRole,
}: HomepageClientProps) {
  const [activePersonaId, setActivePersonaId] =
    useState<PersonaId>('sarcastic_mentor');

  const activePersona = personas[activePersonaId];

  return (
    <div
      className="min-h-screen flex flex-col bg-background text-foreground relative overflow-x-hidden transition-colors duration-700"
      style={
        {
          '--color-primary-500': activePersona.primaryColor,
          '--color-primary-600': activePersona.secondaryColor,
        } as React.CSSProperties
      }
    >
      {/* Dynamic Ambient Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[820px] h-[520px] rounded-full blur-[140px] opacity-20 transition-colors duration-700"
          style={{ backgroundColor: activePersona.primaryColor }}
        />
        <div
          className="absolute top-[38%] -right-40 w-[460px] h-[460px] rounded-full blur-[150px] opacity-10 transition-colors duration-700"
          style={{ backgroundColor: activePersona.secondaryColor }}
        />
      </div>

      <HomeNavbar isAuthenticated={isAuthenticated} userRole={userRole} />

      <main className="relative z-10 flex-1">
        {/* HERO SECTION */}
        <section className="relative border-b border-white/5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_78%)]"
          />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 md:pt-20 md:pb-28">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-5 space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs font-medium text-zinc-300">
                  <span
                    className="w-2 h-2 rounded-full animate-pulse transition-colors duration-500"
                    style={{ backgroundColor: activePersona.primaryColor }}
                  />
                  <span>7 Adaptive Personas • Dual-Server AI</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.07] text-white">
                  AI conversations with{' '}
                  <span
                    className="bg-clip-text text-transparent transition-all duration-500"
                    style={{
                      backgroundImage: `linear-gradient(135deg, #ffffff 10%, ${activePersona.primaryColor} 90%)`,
                    }}
                  >
                    adaptive personality.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                  Swap between seven distinct AI minds in a single click. The
                  interface theme, temperature tuning, and spoken voice adapt
                  around every persona—backed by OpenRouter and Gemini failover.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={isAuthenticated ? '/chat' : '/login'}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white transition-all duration-300 shadow-lg hover:brightness-110"
                    style={{
                      backgroundColor: activePersona.secondaryColor,
                      boxShadow: `0 10px 30px -8px ${activePersona.primaryColor}66`,
                    }}
                  >
                    {isAuthenticated ? 'Open Chat Workspace' : 'Start Chatting'}
                    <ArrowRight size={16} />
                  </Link>

                  <a
                    href="#personas"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
                  >
                    Explore Personas
                  </a>
                </div>

                {/* Telemetry Strip */}
                <div className="pt-4 grid grid-cols-3 gap-3 border-t border-white/10 max-w-md">
                  <div>
                    <div className="text-lg font-bold text-white font-mono">
                      {personaList.length}
                    </div>
                    <div className="text-xs text-zinc-500">AI Personas</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-white font-mono">
                      {modelList.length}x
                    </div>
                    <div className="text-xs text-zinc-500">Model Servers</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-white font-mono">
                      TTS
                    </div>
                    <div className="text-xs text-zinc-500">Voice Output</div>
                  </div>
                </div>
              </div>

              {/* Right Interactive Simulator */}
              <div className="lg:col-span-7">
                <HeroChatPreview
                  activePersonaId={activePersonaId}
                  onSelectPersona={setActivePersonaId}
                  isAuthenticated={isAuthenticated}
                />
              </div>
            </div>
          </div>
        </section>

        {/* PERSONA MATRIX SECTION */}
        <section
          id="personas"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-24"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-mono uppercase tracking-widest text-zinc-400">
                Persona Matrix
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Seven distinct minds. Click any to shift the atmosphere.
              </h2>
            </div>
            <p className="text-sm text-zinc-400 max-w-sm">
              Each persona pairs a custom system prompt with tuned temperature,
              color palette, and voice modulation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {personaList.map((persona) => {
              const meta = personaPreviewMeta[persona.id];
              const isSelected = persona.id === activePersonaId;
              return (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => setActivePersonaId(persona.id)}
                  className="group text-left p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between gap-4 cursor-pointer relative overflow-hidden"
                  style={
                    isSelected
                      ? {
                          backgroundColor: `${persona.primaryColor}14`,
                          borderColor: `${persona.primaryColor}66`,
                          boxShadow: `0 12px 32px -12px ${persona.primaryColor}44`,
                        }
                      : {
                          backgroundColor: 'rgba(17, 17, 21, 0.75)',
                          borderColor: 'rgba(255, 255, 255, 0.08)',
                        }
                  }
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl border transition-transform duration-300 group-hover:scale-105"
                        style={{
                          backgroundColor: `${persona.primaryColor}1a`,
                          borderColor: `${persona.primaryColor}44`,
                        }}
                      >
                        {persona.avatar}
                      </div>
                      <span
                        className="text-[11px] font-mono px-2 py-0.5 rounded-full border"
                        style={{
                          color: persona.primaryColor,
                          backgroundColor: `${persona.primaryColor}14`,
                          borderColor: `${persona.primaryColor}33`,
                        }}
                      >
                        temp {persona.temperature.toFixed(1)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {persona.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-400 mt-1 leading-relaxed">
                        {meta.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 size={12} /> {meta.voiceProfile}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: persona.primaryColor }}
                    />
                  </div>
                </button>
              );
            })}

            {/* 8th Card: Workspace Shortcut */}
            <Link
              href={isAuthenticated ? '/chat' : '/login'}
              className="p-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/30 transition-all duration-300 flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/80 group-hover:text-white transition-colors">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Launch Full Workspace
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-1 leading-relaxed">
                    Chat with persistent per-persona history, voice synthesis,
                    and instant server switching.
                  </p>
                </div>
              </div>
              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-semibold text-white/80 group-hover:text-white">
                <span>{isAuthenticated ? 'Go to /chat' : 'Sign in to chat'}</span>
                <ArrowRight
                  size={14}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </div>
            </Link>
          </div>
        </section>

        {/* BENTO FEATURES SECTION */}
        <section
          id="features"
          className="border-t border-white/5 bg-white/[0.015]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-24">
            <div className="max-w-2xl space-y-2 mb-12">
              <div className="text-xs font-mono uppercase tracking-widest text-zinc-400">
                Core Capabilities
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Engineered for expressive, resilient AI conversations.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Feature 1 (Wide) */}
              <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#111115]/80 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                    <Palette size={20} />
                  </div>
                  <h3 className="text-xl font-semibold text-white">
                    Dynamic Persona Theming
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
                    Every persona injects its own CSS accent tokens into the
                    workspace in real time. Switch from Sarcastic Mentor’s
                    electric violet to Zen Master’s calm teal or Motivational
                    Speaker’s high-energy orange without reloading.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {personaList.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePersonaId(p.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 transition-colors cursor-pointer"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.primaryColor }}
                      />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Feature 2 */}
              <div className="rounded-2xl border border-white/10 bg-[#111115]/80 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                    <AudioWaveform size={20} />
                  </div>
                  <h3 className="text-xl font-semibold text-white">
                    Modulated Voice Output
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Powered by the native Web Speech API, AlterEgo speaks replies
                    with persona-specific pitch and speed—with one-click mute
                    control right in the composer.
                  </p>
                </div>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10">
                    <span className="text-zinc-400">🧘 Zen Master</span>
                    <span className="text-teal-400">0.8x pitch / rate</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10">
                    <span className="text-zinc-400">🔥 Hype Coach</span>
                    <span className="text-orange-400">1.2x pitch / rate</span>
                  </div>
                </div>
              </div>

              {/* Feature 3 */}
              <div className="rounded-2xl border border-white/10 bg-[#111115]/80 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                    <Server size={20} />
                  </div>
                  <h3 className="text-xl font-semibold text-white">
                    Multi-Server Redundancy
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Hit a provider rate limit? Switch instantly between Server 1
                    and Server 2. Your preferred server is saved automatically in
                    your browser.
                  </p>
                </div>
                <div className="space-y-2 text-xs font-mono">
                  {modelList.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10"
                    >
                      <span className="text-zinc-200 flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        {m.name}
                      </span>
                      <span className="text-zinc-500 truncate max-w-[155px]">
                        {m.modelString}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Feature 4 (Wide) */}
              <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#111115]/80 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                    <ShieldCheck size={20} />
                  </div>
                  <h3 className="text-xl font-semibold text-white">
                    Scoped History & Quota Guardrails
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
                    Every persona maintains its own isolated 20-message Supabase
                    thread, paired with HTTP-only JWT sessions, clear-history
                    controls, and per-account plan limits managed from the
                    built-in Admin dashboard.
                  </p>
                </div>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="font-mono text-zinc-500">CONTEXT</div>
                    <div className="text-zinc-200 font-medium mt-0.5">
                      20 msgs / persona
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="font-mono text-zinc-500">AUTH</div>
                    <div className="text-zinc-200 font-medium mt-0.5">
                      HS256 Cookie Session
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="font-mono text-zinc-500">DEBUG</div>
                    <div className="text-zinc-200 font-medium mt-0.5">
                      Expandable Dev Payload
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* WORKFLOW SECTION */}
        <section
          id="workflow"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-24"
        >
          <div className="max-w-2xl space-y-2 mb-12">
            <div className="text-xs font-mono uppercase tracking-widest text-zinc-400">
              How It Works
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Built for fast, focused sessions on desktop and mobile.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                icon: Layers,
                title: 'Pick your AlterEgo',
                desc: 'Choose a personality tailored to the moment—tough mentor feedback, calm Zen clarity, or chaotic comedic relief.',
              },
              {
                step: '02',
                icon: Cpu,
                title: 'Route to your server',
                desc: 'Send prompts through OpenRouter or Gemini Flash Lite with automatic conversation history scoped per persona.',
              },
              {
                step: '03',
                icon: MessageSquare,
                title: 'Read or listen live',
                desc: 'Get concise responses formatted cleanly in glass chat bubbles, spoken aloud with matching voice modulation.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-white/10 bg-[#111115]/70 p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-zinc-500">
                      STEP {item.step}
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-200">
                      <Icon size={17} />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div
            className="rounded-3xl border border-white/10 p-8 sm:p-12 relative overflow-hidden"
            style={{
              background: `radial-gradient(circle at top right, ${activePersona.primaryColor}22, rgba(17,17,21,0.92) 55%)`,
            }}
          >
            <div className="max-w-2xl space-y-4 relative z-10">
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
                Ready to step out of generic AI chat?
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Sign in with your AlterEgo account to unlock persistent chats,
                voice synthesis, and dual-server routing—or reach out to the
                developer for a test account.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={isAuthenticated ? '/chat' : '/login'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all shadow-lg hover:brightness-110"
                  style={{ backgroundColor: activePersona.secondaryColor }}
                >
                  {isAuthenticated ? 'Enter Chat Workspace' : 'Sign In Now'}
                  <ArrowRight size={16} />
                </Link>
                <a
                  href="https://jrrd.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
                >
                  Request Test Account
                </a>
                <Link
                  href="/changelog"
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium text-zinc-400 hover:text-white transition-colors"
                >
                  <History size={15} /> Changelog
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-white/10 bg-black/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-md">
            <div className="flex items-center gap-2.5">
              <Image
                src="/AlterEgoLogo.webp"
                alt="AlterEgo Logo"
                width={24}
                height={24}
                className="rounded-md"
              />
              <span className="font-semibold text-white">AlterEgo AI</span>
              <span className="text-xs font-mono text-zinc-500">
                MIT License
              </span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Personal experimental project provided as-is. Avoid sharing
              sensitive personal data when using shared test accounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
            <Link href="/chat" className="hover:text-white transition-colors">
              Chat Workspace
            </Link>
            <Link href="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
            <Link
              href="/changelog"
              className="hover:text-white transition-colors"
            >
              Changelog
            </Link>
            <a
              href="https://jrrd.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              jrrd.dev
            </a>
            <a
              href="https://github.com/jrrddev/AlterEgo"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <GithubIcon size={14} /> GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
