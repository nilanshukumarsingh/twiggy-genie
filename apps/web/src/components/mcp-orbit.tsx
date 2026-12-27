"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";

const ORBIT_TOOLS = [
  { name: "search_restaurants", req: "optional filters", desc: "Grounded catalog search applying user diet, allergens, budget, spice, and Haversine ETA." },
  { name: "get_menu", req: "restaurantId", desc: "Live menu with authoritative paise pricing, allergen lists, and safety eligibility." },
  { name: "add_to_cart", req: "dishId", desc: "Server-side safety check, open-status guard, and single-restaurant cart version bump." },
  { name: "view_cart", req: "none", desc: "Returns authoritative subtotal, GST, delivery fee, ETA, and cross-contact warnings." },
  { name: "preview_order", req: "none", desc: "Creates an immutable snapshot and cryptographically random confirmationId with TTL." },
  { name: "place_order", req: "confirmationId", desc: "Atomically consumes preview inside a Serializable Postgres transaction." },
  { name: "track_order", req: "orderId", desc: "Returns lifecycle state and full transition history for an owned order." },
  { name: "cancel_order", req: "orderId", desc: "Cancels an owned order strictly while in PLACED or ACCEPTED status." },
];

export function McpOrbitConstellation() {
  const [active, setActive] = useState(0);
  const current = ORBIT_TOOLS[active] ?? ORBIT_TOOLS[0]!;
  // Use percentage-based radius so pills stay cleanly distributed on desktop and mobile
  const radiusPct = 44;

  return (
    <div className="grid lg:grid-cols-12 gap-10 items-center">
      {/* Symmetrical Polar Orbital Ring */}
      <div className="lg:col-span-7 flex items-center justify-center">
        <div className="relative aspect-square w-full max-w-[440px]">
          {/* Outer & inner concentric rings */}
          <div className="absolute inset-[6%] rounded-full border border-dashed border-brand/35" />
          <div className="absolute inset-[24%] rounded-full border border-black/10 dark:border-white/10" />

          {/* Smooth rotating radar sweep dot */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
            className="absolute inset-[6%] rounded-full pointer-events-none"
          >
            <div className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-brand shadow-[0_0_16px_rgba(255,90,54,0.95)]" />
          </motion.div>

          {/* Glowing center core */}
          <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 flex h-24 w-24 sm:h-28 sm:w-28 flex-col items-center justify-center rounded-full bg-surface-elevated glass-border shadow-[0_0_55px_rgba(255,90,54,0.28)] text-center">
            <ShieldCheck size={22} className="text-brand mb-1" />
            <span className="font-mono text-xs font-bold text-ink">/mcp</span>
            <span className="text-[10px] text-ink-muted">8 Tools</span>
          </div>

          {/* 8 Polar Nodes — positioning stays on plain outer div so Framer Motion never overrides translate() */}
          {ORBIT_TOOLS.map((tool, i) => {
            const angle = (i / ORBIT_TOOLS.length) * Math.PI * 2 - Math.PI / 2;
            const leftPct = 50 + Math.cos(angle) * radiusPct;
            const topPct = 50 + Math.sin(angle) * radiusPct;
            const isSelected = active === i;

            return (
              <div
                key={tool.name}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  transform: "translate(-50%, -50%)",
                }}
                className="absolute z-20"
              >
                <motion.button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => setActive(i)}
                  data-cursor-color="emerald"
                  initial={{ opacity: 0, scale: 0.75 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.04, duration: 0.3 }}
                  className={`rounded-full px-2.5 sm:px-3.5 py-1.5 text-[9.5px] sm:text-[11px] font-mono font-semibold whitespace-nowrap transition-all glass-border shadow-card ${
                    isSelected
                      ? "bg-brand text-white shadow-glow scale-110 border-brand"
                      : "bg-surface-elevated/95 text-ink-muted hover:text-ink hover:border-brand/50"
                  }`}
                >
                  {tool.name}
                </motion.button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Inspector Readout */}
      <div className="lg:col-span-5">
        <motion.div
          key={current.name}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="rounded-3xl bg-surface-elevated glass-border p-7 space-y-4 shadow-card"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-widest text-ink-muted font-semibold">
              MCP Tool Schema #{active + 1} / 8
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] text-emerald-400 font-semibold">
              Streamable HTTP
            </span>
          </div>

          <div className="font-mono text-xl sm:text-2xl font-bold text-brand tracking-tight break-all">
            {current.name}
          </div>

          <p className="text-sm text-ink-muted leading-relaxed">{current.desc}</p>

          <div className="rounded-2xl bg-surface-panel p-4 font-mono text-xs flex items-center justify-between">
            <span className="text-ink-muted">Required arg</span>
            <span className="font-semibold text-emerald-400">{current.req}</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
