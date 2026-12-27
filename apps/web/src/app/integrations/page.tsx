"use client";

import React, { useState } from "react";
import {
  Plug,
  Copy,
  KeyRound,
  Check,
  Activity,
  ShieldCheck,
  AlertTriangle,
  Terminal,
  RefreshCw,
} from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { API_URL, MCP_URL, apiFetch } from "@/lib/api";
import { useApp } from "@/components/app-context";

const MCP_TOOLS = [
  {
    name: "search_restaurants",
    required: "—",
    optional: "city, cuisine, query, maxPriceRupees, minRating, maxEtaMinutes, minSpiceLevel, maxSpiceLevel, openOnly",
    desc: "Search grounded restaurants and dishes with safety & ETA filtering.",
  },
  {
    name: "get_menu",
    required: "restaurantId",
    optional: "query, maxPriceRupees, minSpiceLevel, maxSpiceLevel, onlyEligible",
    desc: "Fetch restaurant menu with prices, spice level, and safety eligibility.",
  },
  {
    name: "add_to_cart",
    required: "dishId",
    optional: "quantity, replaceCart, setQuantity",
    desc: "Add dish to cart with server-side diet, allergen, and open checks.",
  },
  {
    name: "view_cart",
    required: "—",
    optional: "—",
    desc: "Return authoritative cart items, GST, delivery fee, ETA, and warnings.",
  },
  {
    name: "preview_order",
    required: "—",
    optional: "addressId, fulfillmentType, maxBudgetRupees",
    desc: "Create immutable snapshot and return cryptographically random confirmationId.",
  },
  {
    name: "place_order",
    required: "confirmationId",
    optional: "idempotencyKey",
    desc: "Atomically place simulated order using valid unconsumed confirmationId.",
  },
  {
    name: "track_order",
    required: "orderId",
    optional: "—",
    desc: "Return lifecycle status and history for an owned order.",
  },
  {
    name: "cancel_order",
    required: "orderId",
    optional: "reason",
    desc: "Cancel an owned order while in PLACED or ACCEPTED status.",
  },
];

interface CheckResult {
  ok: boolean;
  latencyMs: number;
  health?: string;
  restaurants?: number;
  dishes?: number;
  discoveredTools?: string[];
  error?: string;
}

export default function IntegrationsPage() {
  const { showToast } = useApp();
  const [token, setToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);

  const effectiveOrigin =
    typeof window !== "undefined" ? window.location.origin : API_URL || "http://localhost:4000";
  const displayApiUrl = API_URL || effectiveOrigin;
  const displayMcpUrl = MCP_URL.startsWith("http") ? MCP_URL : `${displayApiUrl}/mcp`;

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
      return res.token;
    } catch (err: any) {
      showToast(err.message || "Could not generate token", "error");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const runLiveMcpCheck = async () => {
    setChecking(true);
    const started = performance.now();
    try {
      const healthRes = await apiFetch<{ status: string }>("/health");
      const readyRes = await apiFetch<{ status: string; restaurants: number; dishes: number }>("/ready");
      const tok = token ?? (await generateToken());
      if (!tok) throw new Error("Failed to mint test token from /api/eval/token");

      const mcpResp = await fetch(displayMcpUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${tok}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/list",
          params: {},
        }),
      });
      const text = await mcpResp.text();
      let tools: string[] = [];
      try {
        const json = JSON.parse(text);
        tools = (json?.result?.tools ?? []).map((t: any) => t.name).sort();
      } catch {
        const dataLine = text.split("\n").find((l) => l.startsWith("data:"));
        if (dataLine) {
          const json = JSON.parse(dataLine.slice(5).trim());
          tools = (json?.result?.tools ?? []).map((t: any) => t.name).sort();
        }
      }

      if (!mcpResp.ok || tools.length === 0) {
        throw new Error(`MCP /mcp returned HTTP ${mcpResp.status}`);
      }

      setCheck({
        ok: true,
        latencyMs: Math.round(performance.now() - started),
        health: healthRes.status,
        restaurants: readyRes.restaurants,
        dishes: readyRes.dishes,
        discoveredTools: tools,
      });
      showToast(`MCP live check passed (${tools.length}/8 tools)`);
    } catch (err: any) {
      setCheck({
        ok: false,
        latencyMs: Math.round(performance.now() - started),
        error: err.message || "MCP check failed",
      });
      showToast(err.message || "MCP check failed", "error");
    } finally {
      setChecking(false);
    }
  };

  const copyText = (key: string, val: string) => {
    void navigator.clipboard.writeText(val);
    setCopiedKey(key);
    showToast("Copied to clipboard");
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        "twiggy-genie": {
          url: displayMcpUrl,
          headers: {
            Authorization: `Bearer ${token ?? "<PASTE_TOKEN>"}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <SidebarShell showCart={false}>
      <div className="p-6 max-w-5xl w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Plug className="text-emerald-400" size={22} /> MCP Integrations & Live Check
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Verify remote Streamable HTTP connectivity, mint isolated Bearer tokens, and copy client configs.
            </p>
          </div>
          <button
            disabled={checking}
            onClick={runLiveMcpCheck}
            data-cursor-color="emerald"
            data-cursor-label="CHECK"
            className="inline-flex items-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 px-5 py-2.5 text-xs font-bold text-black transition-all disabled:opacity-50"
          >
            <RefreshCw size={14} className={checking ? "animate-spin" : ""} />
            {checking ? "Running Live Check…" : "Run Live MCP Check"}
          </button>
        </div>

        {/* Live Check Result Banner */}
        {check && (
          <div
            className={`rounded-3xl border p-5 space-y-3 ${
              check.ok
                ? "bg-emerald-500/10 border-emerald-500/30"
                : "bg-red-500/10 border-red-500/30"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                {check.ok ? (
                  <>
                    <ShieldCheck size={18} className="text-emerald-400" />
                    <span className="text-emerald-400">
                      MCP Endpoint Healthy — {check.discoveredTools?.length}/8 Tools Verified
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={18} className="text-red-400" />
                    <span className="text-red-400">MCP Check Failed</span>
                  </>
                )}
              </div>
              <span className="font-mono text-xs text-ink-muted">{check.latencyMs}ms</span>
            </div>

            {check.ok ? (
              <>
                <div className="text-xs text-ink-muted flex flex-wrap gap-4 font-mono">
                  <span>/health: <strong className="text-emerald-400">{check.health}</strong></span>
                  <span>Restaurants: <strong className="text-ink">{check.restaurants}</strong></span>
                  <span>Dishes: <strong className="text-ink">{check.dishes}</strong></span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {check.discoveredTools?.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-xs font-mono text-red-300">{check.error}</div>
            )}
          </div>
        )}

        {/* Endpoint & Token Generator */}
        <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-ink-muted uppercase tracking-wider flex items-center gap-1.5">
                <Activity size={12} className="text-emerald-400" /> Remote MCP Endpoint
              </div>
              <div className="font-mono text-sm font-semibold text-brand mt-1">{displayMcpUrl}</div>
            </div>
            <button
              disabled={busy}
              onClick={generateToken}
              data-cursor-color="violet"
              data-cursor-label="MINT"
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
                  onClick={() => copyText("token", token)}
                  className="inline-flex items-center gap-1 text-ink-muted hover:text-brand"
                >
                  {copiedKey === "token" ? <Check size={13} /> : <Copy size={13} />} Copy
                </button>
              </div>
              <div className="font-mono text-[11px] break-all text-ink-muted">{token}</div>
            </div>
          )}

          {/* Client Config Snippet */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Terminal size={13} /> Claude Desktop / Cursor MCP Config (`mcp.json`)
              </span>
              <button
                onClick={() => copyText("cfg", claudeConfig)}
                className="inline-flex items-center gap-1 hover:text-brand"
              >
                {copiedKey === "cfg" ? <Check size={12} /> : <Copy size={12} />} Copy JSON
              </button>
            </div>
            <pre className="rounded-2xl bg-[#0b0d11] border border-white/10 p-4 text-[11px] font-mono text-emerald-300 overflow-x-auto">
              {claudeConfig}
            </pre>
          </div>
        </div>

        {/* 8-Tool Schema Explorer */}
        <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-4">
          <h2 className="text-base font-semibold">Registered MCP Tools (8)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MCP_TOOLS.map((t) => (
              <div
                key={t.name}
                data-cursor-color="emerald"
                className="rounded-2xl bg-surface-panel p-4 space-y-2 glass-border hover:border-emerald-500/40 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-brand">{t.name}</span>
                  <span className="rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-mono text-emerald-400">
                    req: {t.required}
                  </span>
                </div>
                <div className="text-xs text-ink-muted">{t.desc}</div>
                {t.optional !== "—" && (
                  <div className="text-[10px] font-mono text-ink-muted/80 pt-1 border-t">
                    opt: {t.optional}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </SidebarShell>
  );
}
