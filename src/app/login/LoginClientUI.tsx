'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from 'lucide-react';
import { login } from '@/app/actions';
import { GithubIcon } from '@/components/GithubIcon';

export function LoginClientUI() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = await login(formData);

    if (result.error) {
      setError(result.error);
      setIsLoading(false);
    } else if (result.role === 'admin') {
      router.push('/admin');
    } else {
      router.push('/chat');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative overflow-x-hidden">
      {/* Subtle Dot Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-grid-pattern opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_78%)]"
      />

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-background/75 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-9 h-9 rounded-xl overflow-hidden ring-1 ring-white/15 group-hover:ring-primary-500/60 transition-all shadow-lg">
              <Image
                src="/AlterEgoLogo.webp"
                alt="AlterEgo Logo"
                width={36}
                height={36}
                className="object-cover w-full h-full"
                priority
              />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">
              AlterEgo
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
            >
              <ArrowLeft size={14} />
              Back to Home
            </Link>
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
          </div>
        </div>
      </header>

      {/* Centered Auth Container */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-md space-y-5">
          <div className="glass-panel rounded-2xl p-7 sm:p-8 w-full animate-slide-up shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            {/* Header Block */}
            <div className="flex flex-col items-center text-center mb-7">
              <div className="w-12 h-12 rounded-xl overflow-hidden ring-1 ring-white/15 mb-4 shadow-lg">
                <Image
                  src="/AlterEgoLogo.webp"
                  alt="AlterEgo Logo"
                  width={48}
                  height={48}
                  className="object-cover w-full h-full"
                  priority
                />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Welcome back
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                Sign in to continue your AlterEgo chats.
              </p>
            </div>

            {/* Credentials Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <User
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    placeholder="Enter your username"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-10 pr-11 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="bg-red-500/10 border border-red-500/25 text-red-300 rounded-xl px-3.5 py-2.5 text-sm flex items-center gap-2"
                >
                  <AlertCircle size={16} className="shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-primary-600 hover:bg-primary-500 inline-flex items-center justify-center gap-2 transition-all duration-300 disabled:opacity-50 cursor-pointer mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Support Footer */}
          <p className="text-center text-xs text-zinc-500">
            Need an account or having trouble?{' '}
            <a
              href="https://jrrd.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-300 hover:text-white underline underline-offset-2 font-medium transition-colors"
            >
              Contact Developer
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
