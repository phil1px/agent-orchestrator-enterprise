"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LogIn, Loader2 } from "lucide-react";
import { api } from "../../lib/api";

const COOKIE_NAME = "session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("demo@meridian.com");
  const [password, setPassword] = useState("demo123");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await api.login(email, password);
      // Set the session cookie client-side. Server (App Router layout) reads
      // it on the next request to gate /(app) routes.
      document.cookie = `${COOKIE_NAME}=${result.session}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
      // Hard navigation so the server-side auth gate runs fresh
      window.location.href = "/dashboard";
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg.includes("401") ? "Invalid email or password." : msg);
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-zinc-100">
      <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-900/40 shadow-2xl overflow-hidden">
        {/* Hero illustration */}
        <div className="relative h-40 w-full bg-zinc-950">
          <Image
            src="/agent.png"
            alt="AgentOrch"
            fill
            sizes="(max-width: 640px) 100vw, 384px"
            className="object-contain"
            priority
          />
        </div>

        <div className="p-6">
          {/* Brand */}
          <div className="mb-5">
            <h1 className="text-lg font-semibold leading-none">AgentOrch</h1>
            <p className="mt-1.5 text-[11px] text-zinc-500">Meridian Structural Consultants</p>
          </div>

        <h2 className="mb-1 text-sm font-semibold text-zinc-100">Sign in</h2>
        <p className="mb-4 text-[12px] text-zinc-500">
          Use the demo credentials below - no account creation needed.
        </p>

        <form onSubmit={onSubmit} className="space-y-3">
          <label className="block">
            <span className="text-[11px] uppercase tracking-wider text-zinc-500">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-blue-500"
            />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-wider text-zinc-500">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-blue-500"
            />
          </label>

          {error && (
            <div className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                Sign in
              </>
            )}
          </button>
        </form>

        <div className="mt-4 rounded border border-zinc-800 bg-zinc-950 p-3 text-[11px] text-zinc-400">
          <div className="font-semibold text-zinc-300">Demo credentials</div>
          <div className="mt-1 font-mono">
            demo@meridian.com / demo123
          </div>
        </div>
        </div>
      </div>
    </main>
  );
}
