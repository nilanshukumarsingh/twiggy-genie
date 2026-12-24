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
  const radius = 152;
  const current = ORBIT_TOOLS[active] ?? ORBIT_TOOLS[0]!;

  return (
    <div className="grid lg:grid-cols-12 gap-10 items-center">
      {/* Polar Orbital Ring */}
      <div className="lg:col-span-7 flex items-center justify-center">
        <div className="relative h-[380px] w-[380px] sm:h-[420px] sm:w-[420px] flex items-center justify-center">
          {/* Concentric math rings */}
          <div className="absolute h-[304px] w-[304px] rounded-full border border-dashed border-brand/30" />
          <div className="absolute h-[210px] w-[210px] rounded-full border border-white/10 dark:border-white/10 border-black/10" />
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
            className="absolute h-[304px] w-[304px] rounded-full"
          >
            <div className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-brand shadow-glow" />
          </motion.div>

          {/* Center Core */}
          <div className="relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full bg-surface-elevated glass-border shadow-[0_0_50px_rgba(255,90,54,0.28)] text-center">
            <ShieldCheck size={22} className="text-brand mb-1" />
            <span className="font-mono text-xs font-bold text-ink">/mcp</span>
            <span className="text-[10px] text-ink-muted">8 Tools</span>
          </div>

          {/* 8 Polar Nodes */}
          {ORBIT_TOOLS.map((tool, i) => {
            const angle = (i / ORBIT_TOOLS.length) * Math.PI * 2 - Math.PI / 2;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            const isSelected = active === i;

            return (
              <motion.button
                key={tool.name}
                onMouseEnter={() => setActive(i)}
                onClick={() => setActive(i)}
                initial={{ opacity: 0, scale: 0.7 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.04, duration: 0.35 }}
                style={{
                  transform: `translate(${x}px, ${y}px)`,
                }}
                className={`absolute z-20 rounded-full px-3 py-1.5 text-[10px] sm:text-[11px] font-mono font-semibold whitespace-nowrap transition-all glass-border ${
                  isSelected
                    ? "bg-brand text-white shadow-glow scale-110 border-brand"
                    : "bg-surface-elevated/95 text-ink-muted hover:text-ink hover:border-brand/50"
                }`}
              >
                {tool.name}
              </motion.button>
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
            <span className="rounded-full bg-brand-muted px-2.5 py-0.5 font-mono text-[10px] text-brand font-semibold">
              Streamable HTTP
            </span>
          </div>

          <div className="font-mono text-2xl font-bold text-brand tracking-tight">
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
