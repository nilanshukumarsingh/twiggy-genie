"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Lock,
  Plug,
  Radio,
  Languages,
  ShieldAlert,
  Star,
  Clock,
  CheckCircle2,
  Sun,
  Moon,
  Terminal,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useApp } from "@/components/app-context";

const STATS = [
  { label: "Seeded Restaurants", value: "120" },
  { label: "Verified Dishes", value: "3,000" },
  { label: "Remote MCP Tools", value: "8" },
  { label: "Contract Eval Pass", value: "100%" },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Strict Diet & Allergen Engine",
    desc: "Enforced server-side before every cart mutation and order placement. Supports veg, jain, eggetarian, and nonveg with normalized allergen exclusions.",
    accent: "text-emerald-400 bg-emerald-500/10",
  },
  {
    icon: Lock,
    title: "Atomic Order Confirmation",
    desc: "Every order requires a cryptographically random confirmationId bound to your cart version, consumed once inside a Serializable transaction.",
    accent: "text-brand bg-brand-muted",
  },
  {
    icon: Plug,
    title: "Remote MCP Server (/mcp)",
    desc: "Streamable HTTP endpoint using the official Model Context Protocol SDK with per-user Bearer token isolation and structured audit logs.",
    accent: "text-sky-400 bg-sky-500/10",
  },
  {
    icon: Languages,
    title: "English & Hinglish AI",
    desc: "Chat naturally — “Bhai 300 ke andar spicy veg order karna hai” — while every commerce action routes strictly through live MCP tools.",
    accent: "text-amber-400 bg-amber-500/10",
  },
  {
    icon: Radio,
    title: "Live SSE Order Tracking",
    desc: "Deterministic lifecycle progression (PLACED → DELIVERED) streamed in real time over authenticated Server-Sent Events.",
    accent: "text-violet-400 bg-violet-500/10",
  },
  {
    icon: ShieldAlert,
    title: "Prompt-Injection Defense",
    desc: "Untrusted restaurant descriptions are sanitized and isolated as data only. Hidden instructions can never bypass safety rules or place orders.",
    accent: "text-rose-400 bg-rose-500/10",
  },
];

const DEMO_DISHES = [
  { name: "Kadai Paneer (Regular)", rest: "Tadka Cafe 73", price: 272, rating: 4.6, eta: 26, emoji: "🍛" },
  { name: "Mysore Masala Dosa", rest: "Sweet Corner 85", price: 245, rating: 4.7, eta: 22, emoji: "🥞" },
];

export default function LandingPage() {
  const { user, darkMode, toggleDarkMode } = useApp();
  const [selectedDemo, setSelectedDemo] = useState(0);

  return (
    <div className="min-h-screen bg-surface text-ink hero-glow">
      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-40 border-b bg-surface/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo className="h-9 w-9" />
            <span className="font-bold tracking-tight text-base">Twiggy Genie</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-ink-muted">
            <Link href="/genie" className="hover:text-ink transition-colors">Genie AI</Link>
            <Link href="/restaurants" className="hover:text-ink transition-colors">Restaurants</Link>
            <Link href="/integrations" className="hover:text-ink transition-colors">MCP</Link>
            <Link href="/evals" className="hover:text-ink transition-colors">Evals</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-panel text-ink-muted hover:text-ink transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {user ? (
              <Link
                href="/genie"
                className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white shadow-glow hover:bg-brand-hover transition-all"
              >
                Open Genie <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden sm:inline-flex rounded-full px-4 py-2 text-xs font-medium text-ink-muted hover:text-ink transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/genie"
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white shadow-glow hover:bg-brand-hover transition-all"
                >
                  Try Genie <ArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative grid-pattern border-b">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-muted border border-brand/25 px-3.5 py-1.5 text-xs font-semibold text-brand">
              <Sparkles size={13} /> Powered by Remote MCP & Deterministic Safety
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              Order intelligently.{" "}
              <span className="bg-gradient-to-r from-[#FF9A44] via-[#FF5A36] to-[#E11D48] bg-clip-text text-transparent">
                Anywhere.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed">
              Your AI food ordering workspace that enforces strict dietary and allergy rules in code, requires explicit confirmation before every order, and exposes a real Streamable HTTP MCP server.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/genie"
                className="inline-flex items-center gap-2 rounded-full bg-brand hover:bg-brand-hover px-6 py-3.5 text-sm font-semibold text-white shadow-glow transition-all"
              >
                Launch Genie Workspace <ArrowRight size={16} />
              </Link>
              <Link
                href="/restaurants"
                className="inline-flex items-center gap-2 rounded-full bg-surface-card glass-border hover:border-brand/40 px-6 py-3.5 text-sm font-semibold transition-all"
              >
                Explore 120 Restaurants
              </Link>
            </div>
          </motion.div>

          {/* Interactive Dual-Pane Product Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1, ease: "easeOut" }}
            className="lg:col-span-6"
          >
            <div className="rounded-[28px] bg-surface-elevated glass-border p-4 sm:p-5 shadow-card space-y-4">
              {/* Top mini window bar */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                </div>
                <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                  <ShieldCheck size={12} /> veg • no peanut • MCP live
                </span>
              </div>

              {/* User chat bubble */}
              <div className="flex justify-end">
                <div className="rounded-3xl rounded-br-md bg-brand px-4 py-2.5 text-xs sm:text-sm font-medium text-white shadow-glow">
                  Find something spicy under ₹300 in Bengaluru
                </div>
              </div>

              {/* Assistant response with embedded cards */}
              <div className="rounded-3xl rounded-bl-md bg-surface-card glass-border p-4 space-y-3">
                <div className="text-xs sm:text-sm text-ink-muted">
                  Checked live menus via <code className="text-brand">search_restaurants</code>. Here are safe matches:
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {DEMO_DISHES.map((d, idx) => {
                    const active = selectedDemo === idx;
                    return (
                      <button
                        key={d.name}
                        onClick={() => setSelectedDemo(idx)}
                        className={`text-left rounded-2xl p-3 transition-all glass-border ${
                          active
                            ? "bg-brand-muted border-brand/50"
                            : "bg-surface-panel hover:border-brand/30"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{d.emoji}</span>
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-400">
                            <Star size={10} fill="currentColor" /> {d.rating}
                          </span>
                        </div>
                        <div className="mt-2 text-xs font-semibold truncate">{d.name}</div>
                        <div className="text-[10px] text-ink-muted flex items-center gap-1.5 mt-0.5">
                          <span>{d.rest}</span>
                          <span>•</span>
                          <span className="flex items-center gap-0.5"><Clock size={10} /> {d.eta}m</span>
                        </div>
                        <div className="mt-2 text-sm font-bold text-brand">₹{d.price}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Cart Preview footer */}
                <div className="flex items-center justify-between rounded-2xl bg-surface-panel px-4 py-3">
                  <div>
                    <div className="text-[11px] text-ink-muted">Preview Total (incl. GST)</div>
                    <div className="text-sm font-bold">
                      ₹{Math.round((DEMO_DISHES[selectedDemo]?.price ?? 272) * 1.05)}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-400">
                    <CheckCircle2 size={13} /> Awaiting confirmation
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="border-b bg-surface-elevated/50">
        <div className="mx-auto max-w-6xl px-5 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          {STATS.map((s) => (
            <div key={s.label} className="space-y-1">
              <div className="text-3xl sm:text-4xl font-bold tracking-tight text-brand">{s.value}</div>
              <div className="text-xs text-ink-muted">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Bento Features Grid */}
      <section className="mx-auto max-w-6xl px-5 py-20 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Built for correctness, safety, and speed
          </h2>
          <p className="text-sm sm:text-base text-ink-muted">
            No LLM-guessed totals. No bypassed confirmations. Every invariant is enforced in TypeScript and PostgreSQL.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc, accent }, idx) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              className="rounded-3xl bg-surface-card glass-border p-6 space-y-4 hover:-translate-y-1 hover:border-brand/35 transition-all shadow-card"
            >
              <div className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${accent}`}>
                <Icon size={20} />
              </div>
              <h3 className="text-base font-semibold">{title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* MCP Developer Banner */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="rounded-[32px] bg-surface-elevated glass-border p-8 lg:p-10 grid lg:grid-cols-2 gap-8 items-center shadow-card">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-brand">
              <Terminal size={14} /> Open MCP Interoperability
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Connect any Streamable HTTP MCP client in seconds
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Mint a fresh, isolated user Bearer token via <code className="text-brand">/api/eval/token</code> and attach MCP Inspector or your own agent directly to <code className="text-brand">/mcp</code>.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/integrations"
                className="rounded-full bg-brand hover:bg-brand-hover px-5 py-2.5 text-xs font-semibold text-white shadow-glow transition-all"
              >
                Open MCP Hub
              </Link>
              <Link
                href="/evals"
                className="rounded-full bg-surface-panel hover:bg-surface-card px-5 py-2.5 text-xs font-semibold transition-all"
              >
                View 40/40 Eval Report
              </Link>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0b0d11] border border-white/10 p-5 font-mono text-xs text-emerald-300 overflow-x-auto leading-relaxed">
            <div className="text-white/40 mb-2"># Mint an isolated user token</div>
            <div>curl -X POST /api/eval/token \</div>
            <div className="pl-4">-H &quot;Content-Type: application/json&quot; \</div>
            <div className="pl-4">-d &apos;&#123;&quot;diet&quot;:&quot;veg&quot;,&quot;allergens&quot;:[&quot;peanuts&quot;],&quot;city&quot;:&quot;Bengaluru&quot;&#125;&apos;</div>
            <div className="text-white/40 mt-4 mb-2"># Connect to /mcp with Bearer token</div>
            <div>Authorization: Bearer &lt;TOKEN&gt;</div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 px-5 text-center text-xs text-ink-muted">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BrandLogo className="h-6 w-6" />
            <span className="font-semibold text-ink">Twiggy Genie</span>
            <span>— Order intelligently. Anywhere.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/genie" className="hover:text-brand">Genie</Link>
            <Link href="/restaurants" className="hover:text-brand">Restaurants</Link>
            <Link href="/integrations" className="hover:text-brand">MCP</Link>
            <Link href="/evals" className="hover:text-brand">Evals</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
