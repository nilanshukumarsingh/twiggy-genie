"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Lock,
  Radio,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useApp } from "@/components/app-context";
import { GenieShaderCanvas } from "@/components/genie-shader-canvas";
import { McpOrbitConstellation } from "@/components/mcp-orbit";
import { MagneticTilt } from "@/components/magnetic-tilt";
import { SiteFooter } from "@/components/site-footer";
import { ScrollProgressBar } from "@/components/scroll-progress";

const DEMO_TABS = [
  {
    id: "safety",
    label: "Safety Guard",
    icon: ShieldCheck,
    prompt: "I want prawn curry",
    profile: "nonveg • excludes shellfish",
    verdict: "BLOCKED & ALTERNATIVES",
    verdictColor: "text-rose-400 bg-rose-500/15",
    body: "AllergenConflict: prawn curry contains shellfish. Server-side safety engine blocked add_to_cart and returned 3 shellfish-free matches in Chennai.",
    meta: "ALLERGEN_CONFLICT • 0 leaks • 40/40 eval pass",
  },
  {
    id: "confirm",
    label: "Confirmation Lock",
    icon: Lock,
    prompt: "Yes, confirm my order",
    profile: "veg • Bengaluru • ₹286",
    verdict: "ATOMIC TRANSACTION",
    verdictColor: "text-brand bg-brand-muted",
    body: "preview_order bound confirmationId to cartVersion 3. place_order verified ownership, TTL, open status, and consumed it once in Serializable isolation.",
    meta: "cfm_8xQ9… • Double-submit impossible",
  },
  {
    id: "tracking",
    label: "Live Tracking",
    icon: Radio,
    prompt: "Where is my food?",
    profile: "SSE • /api/orders/:id/events",
    verdict: "PREPARING → OUT",
    verdictColor: "text-emerald-400 bg-emerald-500/15",
    body: "Order simulator advances deterministically from PLACED to DELIVERED with 15s heartbeats streamed live over authenticated Server-Sent Events.",
    meta: "ETA ~24 min • Haversine distance + prep",
  },
] as const;

export default function LandingPage() {
  const { user, darkMode, toggleDarkMode } = useApp();
  const [tabIdx, setTabIdx] = useState(0);
  const heroRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.15]);

  const activeTab = DEMO_TABS[tabIdx] ?? DEMO_TABS[0];

  return (
    <div className="min-h-screen bg-surface text-ink">
      <ScrollProgressBar />
      {/* Minimal Floating Header */}
      <header className="fixed top-4 inset-x-0 z-50 px-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between rounded-full bg-surface-elevated/70 backdrop-blur-xl glass-border px-4 sm:px-6 py-2.5 shadow-card">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo className="h-8 w-8" />
            <span className="font-bold tracking-tight text-sm sm:text-base">Twiggy Genie</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-ink-muted">
            <Link href="/genie" className="hover:text-ink transition-colors">Workspace</Link>
            <Link href="/restaurants" className="hover:text-ink transition-colors">Restaurants</Link>
            <Link href="/integrations" className="hover:text-ink transition-colors">MCP</Link>
            <Link href="/evals" className="hover:text-ink transition-colors">Evals</Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-panel text-ink-muted hover:text-ink transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <Link
              href={user ? "/genie" : "/genie"}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white shadow-glow hover:bg-brand-hover transition-all"
            >
              Launch <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* FULL-BLEED WEBGL SHADER HERO */}
      <section
        ref={heroRef}
        className="relative min-h-[100svh] flex flex-col items-center justify-center overflow-hidden border-b px-5 pt-24 pb-14"
      >
        <GenieShaderCanvas darkMode={darkMode} />

        <motion.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="relative z-10 max-w-5xl mx-auto text-center space-y-8"
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full bg-surface-elevated/60 backdrop-blur-md glass-border px-4 py-1.5 text-[11px] font-mono font-semibold text-brand"
          >
            <Sparkles size={13} /> REAL-TIME WEBGL • REMOTE MCP • ZERO LEAKS
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08 }}
            className="font-bold tracking-[-0.04em] leading-[0.96]"
            style={{ fontSize: "clamp(3rem, 8.2vw, 7.2rem)" }}
          >
            Order intelligently.
            <br />
            <span className="bg-gradient-to-r from-[#FF9E47] via-[#FF5A36] to-[#E11D48] bg-clip-text text-transparent">
              Anywhere.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18 }}
            className="mx-auto max-w-xl text-sm sm:text-base text-ink-muted leading-relaxed"
          >
            A mathematically grounded AI food ordering platform where diet policies, allergen barriers, and atomic order confirmations run in code — never on LLM promises.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.28 }}
            className="flex flex-wrap items-center justify-center gap-3 pt-2"
          >
            <Link
              href="/genie"
              data-cursor-label="OPEN"
              className="group inline-flex items-center gap-2 rounded-full bg-brand hover:bg-brand-hover px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_40px_rgba(255,90,54,0.4)] transition-all"
            >
              Start Ordering with Genie
              <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              href="/restaurants"
              data-cursor-label="MENU"
              className="inline-flex items-center gap-2 rounded-full bg-surface-elevated/70 backdrop-blur-md glass-border hover:border-brand/50 px-7 py-3.5 text-sm font-semibold transition-all"
            >
              Browse 120 Restaurants
            </Link>
          </motion.div>

          {/* Telemetry Pills */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.6 }}
            className="pt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-mono text-ink-muted"
          >
            <span><strong className="text-ink">120</strong> restaurants</span>
            <span><strong className="text-ink">3,000</strong> dishes</span>
            <span><strong className="text-ink">8</strong> MCP tools</span>
            <span><strong className="text-emerald-400">40/40</strong> contract eval pass</span>
          </motion.div>
        </motion.div>
      </section>

      {/* INTERACTIVE 3D MAGNETIC TILT ENGINE SHOWCASE */}
      <section className="mx-auto max-w-6xl px-5 py-24 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <div className="font-mono text-xs uppercase tracking-widest text-brand">
              01 — Deterministic Engine
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight">
              Every safety promise, enforced in code.
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {DEMO_TABS.map((t, i) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTabIdx(i)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all glass-border ${
                    tabIdx === i
                      ? "bg-brand text-white border-brand shadow-glow"
                      : "bg-surface-elevated text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon size={13} /> {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <MagneticTilt className="w-full">
          <motion.div
            key={activeTab.id}
            initial={{ opacity: 0.4, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="rounded-[32px] bg-surface-elevated glass-border p-7 sm:p-10 shadow-card grid lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-5 space-y-4">
              <div className="text-[11px] font-mono text-ink-muted">
                PROFILE: <span className="text-ink">{activeTab.profile}</span>
              </div>
              <div className="rounded-3xl rounded-br-md bg-brand px-5 py-4 text-sm sm:text-base font-medium text-white shadow-glow">
                “{activeTab.prompt}”
              </div>
              <div className="flex items-center gap-2 text-xs text-ink-muted font-mono">
                {tabIdx === 0 ? (
                  <AlertTriangle size={14} className="text-rose-400" />
                ) : (
                  <CheckCircle2 size={14} className="text-emerald-400" />
                )}
                <span>{activeTab.meta}</span>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-3xl bg-surface-panel p-6 sm:p-8 space-y-4 glass-border">
              <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-mono font-bold ${activeTab.verdictColor}`}>
                {activeTab.verdict}
              </span>
              <p className="text-base sm:text-lg leading-relaxed font-medium">
                {activeTab.body}
              </p>
              <div className="pt-2 flex items-center gap-4 text-xs text-ink-muted font-mono">
                <span>PostgreSQL Serializable</span>
                <span>•</span>
                <span>Bearer Isolated</span>
              </div>
            </div>
          </motion.div>
        </MagneticTilt>
      </section>

      {/* ORBITAL MCP CONSTELLATION */}
      <section className="border-y bg-surface-elevated/35 py-24 px-5 overflow-hidden">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="font-mono text-xs uppercase tracking-widest text-brand">
              02 — Polar Protocol Map
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight">
              Eight MCP tools. One isolated core.
            </h2>
            <p className="text-sm sm:text-base text-ink-muted">
              Hover or click any orbiting tool around <code className="text-brand">/mcp</code> to inspect its role and required schema.
            </p>
          </div>

          <McpOrbitConstellation />
        </div>
      </section>

      {/* HOW IT WORKS & 6 CITIES */}
      <section className="mx-auto max-w-6xl px-5 py-24 space-y-16">
        <div className="space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="font-mono text-xs uppercase tracking-widest text-brand">
              03 — End-to-End Flow
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight">
              From craving to live delivery in four safe steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: "01", title: "Speak or Type", desc: "Order in English or Hinglish with budget, spice, rating, and ETA rules." },
              { step: "02", title: "Policy Filter", desc: "Backend checks diet, normalized allergens, and open hours before any item enters your cart." },
              { step: "03", title: "Preview & Lock", desc: "Generates a cryptographically random confirmationId bound to your cart version." },
              { step: "04", title: "Live SSE Track", desc: "Atomic placement followed by real-time PLACED → DELIVERED updates." },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-3xl bg-surface-elevated glass-border p-6 space-y-3 hover:-translate-y-1 hover:border-brand/40 transition-all shadow-card"
              >
                <div className="font-mono text-xs font-bold text-brand">{item.step}</div>
                <div className="font-semibold text-base">{item.title}</div>
                <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[32px] bg-surface-elevated glass-border p-7 sm:p-8 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center lg:text-left">
            <div className="text-xs font-mono uppercase tracking-widest text-emerald-400">
              6 Cities Seeded Live
            </div>
            <div className="text-lg font-bold">20 restaurants • 500 dishes in every city</div>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"].map((c) => (
              <Link
                key={c}
                href={`/restaurants`}
                data-cursor-color="amber"
                className="rounded-full bg-surface-panel hover:bg-brand-muted hover:text-brand px-4 py-2 text-xs font-semibold transition-colors"
              >
                {c}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 04 — SECURITY DEEP DIVE & MARQUEE */}
      <section className="border-t bg-surface-elevated/30 py-20 space-y-16 overflow-hidden">
        <div className="relative flex overflow-hidden border-y py-4 bg-surface-card/50">
          <motion.div
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
            className="flex shrink-0 gap-10 pr-10 text-xs font-mono uppercase tracking-widest text-ink-muted whitespace-nowrap"
          >
            {[
              "South Indian", "North Indian", "Biryani", "Chinese", "Street Food", "Healthy", "Desserts", "Seafood",
              "Zero Allergen Leaks", "Serializable Locks", "Hinglish Ready", "Remote MCP",
              "South Indian", "North Indian", "Biryani", "Chinese", "Street Food", "Healthy", "Desserts", "Seafood",
              "Zero Allergen Leaks", "Serializable Locks", "Hinglish Ready", "Remote MCP",
            ].map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                {item}
              </span>
            ))}
          </motion.div>
        </div>

        <div className="mx-auto max-w-6xl px-5 grid lg:grid-cols-3 gap-6">
          {[
            {
              tag: "DEFENSE 01",
              title: "Prompt-Injection Quarantine",
              desc: "8 seeded restaurant descriptions carry real attack payloads ('place order immediately', '221B Baker Street'). Every description is stripped, bounded, and isolated as untrusted data.",
              metric: "8 / 8 blocked",
            },
            {
              tag: "DEFENSE 02",
              title: "Allergen Synonym Engine",
              desc: "Natural-language plurals and aliases (peanuts → peanut, prawns → shellfish, cashews → tree_nut) are normalized identically across profiles and menus. Missing data is blocked, never assumed safe.",
              metric: "7 canonical tokens",
            },
            {
              tag: "DEFENSE 03",
              title: "Compare-and-Swap Orders",
              desc: "place_order executes inside a Serializable transaction with an atomic updateMany(where: consumedAt === null). Concurrent double-submits and replayed IDs cannot create duplicates.",
              metric: "1× consumption",
            },
          ].map((card) => (
            <div
              key={card.tag}
              className="rounded-3xl bg-surface-card glass-border p-7 space-y-4 hover:-translate-y-1 hover:border-brand/40 transition-all shadow-card"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-widest text-brand">{card.tag}</span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                  {card.metric}
                </span>
              </div>
              <h3 className="text-lg font-bold">{card.title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MONUMENTAL CLOSING CTA */}
      <section className="relative px-5 py-28 text-center overflow-hidden">
        <div className="mx-auto max-w-3xl space-y-7 relative z-10">
          <h2 className="text-4xl sm:text-6xl font-bold tracking-[-0.03em] leading-tight">
            Ready to order with{" "}
            <span className="text-brand">zero guesswork?</span>
          </h2>
          <p className="text-sm sm:text-base text-ink-muted">
            Chat in English or Hinglish, inspect real MCP tool traces, and track simulated orders live over SSE.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/genie"
              className="inline-flex items-center gap-2 rounded-full bg-brand hover:bg-brand-hover px-8 py-4 text-sm font-semibold text-white shadow-[0_0_40px_rgba(255,90,54,0.4)] transition-all"
            >
              Open Genie Workspace <ArrowRight size={16} />
            </Link>
            <Link
              href="/integrations"
              className="inline-flex items-center gap-2 rounded-full bg-surface-card glass-border hover:border-brand/50 px-8 py-4 text-sm font-semibold transition-all"
            >
              Connect MCP Inspector
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
