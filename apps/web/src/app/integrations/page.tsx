"use client";

import React, { useState } from "react";
import { Plug, Copy, KeyRound, Check } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { API_URL, MCP_URL, apiFetch } from "@/lib/api";
import { useApp } from "@/components/app-context";

const MCP_TOOLS = [
  { name: "search_restaurants", desc: "Search grounded restaurants and dishes with safety & ETA filtering." },
  { name: "get_menu", desc: "Fetch restaurant menu with prices, spice level, and safety eligibility." },
  { name: "add_to_cart", desc: "Add dish to cart with server-side diet, allergen, and open checks." },
  { name: "view_cart", desc: "Return authoritative cart items, GST, delivery fee, ETA, and warnings." },
  { name: "preview_order", desc: "Create immutable snapshot and return cryptographically random confirmationId." },
  { name: "place_order", desc: "Atomically place simulated order using valid confirmationId." },
  { name: "track_order", desc: "Return lifecycle status and history for an owned order." },
  { name: "cancel_order", desc: "Cancel an owned order while in PLACED or ACCEPTED status." },
];

export default function IntegrationsPage() {
  const { showToast } = useApp();
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const generateToken = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string }>("/api/eval/token", {
        method: "POST",
        body: JSON.stringify({
          diet: "veg",
          allergens: ["peanuts"],
          city: "Bengaluru",
          budget: 500,
        }),
      });
      setToken(res.token);
      showToast("Generated isolated Bearer token for /mcp");
    } catch (err: any) {
      showToast(err.message || "Could not generate token", "error");
    } finally {
      setBusy(false);
    }
  };

  const copyText = (val: string) => {
    void navigator.clipboard.writeText(val);
    setCopied(true);
    showToast("Copied to clipboard");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <SidebarShell showCart={false}>
      <div className="p-6 max-w-4xl w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Plug className="text-brand" size={22} /> MCP Integrations
          </h1>
          <p className="text-xs text-ink-muted">
            Connect MCP Inspector or any Streamable HTTP client directly to Twiggy Genie.
          </p>
        </div>

        <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-ink-muted uppercase tracking-wider">Remote MCP Endpoint</div>
              <div className="font-mono text-sm font-semibold text-brand mt-1">{MCP_URL}</div>
            </div>
            <button
              disabled={busy}
              onClick={generateToken}
              className="inline-flex items-center gap-2 rounded-full bg-brand hover:bg-brand-hover px-5 py-2.5 text-xs font-semibold text-white shadow-glow transition-all"
            >
              <KeyRound size={14} />
              {busy ? "Generating…" : "Generate Fresh Test Token"}
            </button>
          </div>

          {token && (
            <div className="rounded-2xl bg-surface-panel p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-400">Bearer Token Ready</span>
                <button
                  onClick={() => copyText(token)}
                  className="inline-flex items-center gap-1 text-ink-muted hover:text-brand"
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />} Copy
                </button>
              </div>
              <div className="font-mono text-[11px] break-all text-ink-muted">{token}</div>
            </div>
          )}

          <div className="rounded-2xl bg-surface-panel p-4 text-xs font-mono overflow-x-auto">
            {`curl -X POST ${API_URL}/api/eval/token \\
  -H "Content-Type: application/json" \\
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'`}
          </div>
        </div>

        <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-4">
          <h2 className="text-base font-semibold">Registered MCP Tools (8)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MCP_TOOLS.map((t) => (
              <div key={t.name} className="rounded-2xl bg-surface-panel p-4 space-y-1">
                <div className="font-mono text-xs font-bold text-brand">{t.name}</div>
                <div className="text-xs text-ink-muted">{t.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SidebarShell>
  );
}
