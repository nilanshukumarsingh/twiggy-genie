"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import { apiFetch, setStoredToken } from "@/lib/api";
import { useApp } from "@/components/app-context";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser, showToast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.token);
      await refreshUser();
      showToast("Welcome back!");
      router.push("/genie");
    } catch (err: any) {
      showToast(err.message || "Invalid credentials", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4">
      <div className="w-full max-w-md rounded-3xl bg-surface-elevated glass-border p-8 shadow-card space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandLogo className="h-12 w-12" />
          <h1 className="text-xl font-bold tracking-tight">Sign in to Twiggy Genie</h1>
          <p className="text-xs text-ink-muted">Order intelligently. Anywhere.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/50"
            />
          </div>
          <button
            disabled={busy}
            className="w-full rounded-full bg-brand hover:bg-brand-hover py-3 text-sm font-semibold text-white shadow-glow transition-all disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail("demo@twiggygenie.app");
              setPassword("GenieDemo@2026");
            }}
            className="w-full rounded-full bg-surface-panel hover:bg-brand-muted hover:text-brand py-2.5 text-xs font-semibold text-ink-muted transition-all"
          >
            Fill Demo Credentials (demo@twiggygenie.app)
          </button>
        </form>

        <p className="text-center text-xs text-ink-muted">
          New here?{" "}
          <Link href="/signup" className="text-brand font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
