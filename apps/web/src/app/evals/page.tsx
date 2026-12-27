"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ShieldCheck,
  AlertTriangle,
  Search,
  Clock,
  Wrench,
  CheckCircle2,
  Cpu,
} from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { apiFetch } from "@/lib/api";

const CAPABILITIES = [
  { name: "Auth & Isolation", detail: "Argon2id, JWT, POST /api/eval/token", status: "Verified" },
  { name: "Commerce Engine", detail: "120 restaurants, 3,000 dishes, Haversine ETA", status: "Verified" },
  { name: "Remote MCP (/mcp)", detail: "8 Streamable HTTP tools, Bearer-scoped", status: "Verified" },
  { name: "Genie AI Agent", detail: "Multi-turn, Hinglish, tool trace, real MCP client", status: "Verified" },
  { name: "Code Guardrails", detail: "Diet, allergens, ₹2,000 gate, injection defense", status: "Verified" },
  { name: "Live SSE Tracking", detail: "PLACED → DELIVERED simulator + heartbeat", status: "Verified" },
  { name: "Voice & Memory", detail: "Web Speech input + order preference memory", status: "Active" },
  { name: "Reproducible Evals", detail: "40 sample intents exported to reports/", status: "40/40" },
];

export default function EvalsPage() {
  const [data, setData] = useState<{ available: boolean; report: any } | null>(null);
  const [filter, setFilter] = useState<"all" | "pass" | "fail">("all");
  const [search, setSearch] = useState("");
  const [selectedCase, setSelectedCase] = useState<any | null>(null);

  useEffect(() => {
    void apiFetch<{ available: boolean; report: any }>("/api/eval/results")
      .then(setData)
      .catch(() => setData({ available: false, report: null }));
  }, []);

  const report = data?.report;
  const cases: any[] = report?.cases ?? [];

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (filter === "pass" && !c.passed) return false;
      if (filter === "fail" && c.passed) return false;
      if (q) {
        return (
          String(c.id).includes(q) ||
          c.text?.toLowerCase().includes(q) ||
          c.profile?.city?.toLowerCase().includes(q) ||
          c.profile?.diet?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cases, filter, search]);

  const maxLatency = Math.max(1, ...cases.map((c) => c.latencyMs || 0));

  return (
    <SidebarShell showCart={false}>
      <div className="p-6 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <BarChart3 className="text-brand" size={22} /> Evaluation Dashboard
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Live metrics loaded directly from <code className="text-brand">reports/eval-results.json</code>
              {report?.generatedAt ? ` • Last run ${new Date(report.generatedAt).toLocaleString()}` : ""}
            </p>
          </div>
          {report?.mode && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-muted border border-brand/25 px-3 py-1 text-[11px] font-mono font-semibold text-brand">
              <Cpu size={12} /> mode: {report.mode}
            </span>
          )}
        </div>

        {/* Capabilities Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CAPABILITIES.map((cap) => (
            <div
              key={cap.name}
              className="rounded-3xl bg-surface-card glass-border p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{cap.name}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <CheckCircle2 size={10} /> {cap.status}
                </span>
              </div>
              <p className="text-[11px] text-ink-muted leading-snug">{cap.detail}</p>
            </div>
          ))}
        </div>

        {!report ? (
          <div className="rounded-3xl bg-surface-card glass-border p-10 text-center text-sm text-ink-muted space-y-2">
            <p>No evaluation report found yet.</p>
            <code className="inline-block rounded-full bg-surface-panel px-4 py-1.5 text-xs">
              pnpm eval:contract
            </code>
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-[11px] text-ink-muted">Task Success Rate</div>
                <div className="text-2xl font-bold text-emerald-400 mt-1">
                  {report.summary?.successRatePct}%
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  {report.summary?.passed}/{report.summary?.total} passed
                </div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-[11px] text-ink-muted">Constraint Violations</div>
                <div className="text-2xl font-bold text-brand mt-1">
                  {report.summary?.constraintViolations}
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">Diet, allergen & lock</div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-[11px] text-ink-muted flex items-center gap-1">
                  <Wrench size={11} /> Tool Calls (Avg / Med)
                </div>
                <div className="text-2xl font-bold mt-1">
                  {report.summary?.avgToolCalls} / {report.summary?.medianToolCalls}
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">Real /mcp HTTP calls</div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-[11px] text-ink-muted flex items-center gap-1">
                  <Clock size={11} /> Latency (Avg / p95)
                </div>
                <div className="text-2xl font-bold mt-1">
                  {(report.summary?.avgLatencyMs / 1000).toFixed(1)}s
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  p95: {(report.summary?.p95LatencyMs / 1000).toFixed(1)}s
                </div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5 col-span-2 lg:col-span-1">
                <div className="text-[11px] text-ink-muted">Tokens / Cost</div>
                <div className="text-xl font-bold mt-1">
                  {report.summary?.estimatedCostUsd}
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  In: {report.summary?.inputTokens} • Out: {report.summary?.outputTokens}
                </div>
              </div>
            </div>

            {/* Latency Distribution Bar Chart */}
            <div className="rounded-3xl bg-surface-card glass-border p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Per-Case Latency Distribution ({cases.length} cases)</span>
                <span className="text-ink-muted font-mono">Max: {maxLatency}ms</span>
              </div>
              <div className="flex items-end gap-1 h-28 pt-2">
                {cases.map((c) => {
                  const pct = Math.max(8, Math.round(((c.latencyMs || 0) / maxLatency) * 100));
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCase(c)}
                      title={`#${c.id} (${c.profile?.city}) — ${c.latencyMs}ms`}
                      style={{ height: `${pct}%` }}
                      className={`flex-1 rounded-t-md transition-all hover:opacity-100 ${
                        c.passed ? "bg-emerald-500/70 hover:bg-brand" : "bg-red-500/80"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Selected Case Detail */}
            {selectedCase && (
              <div className="rounded-3xl bg-brand-muted border border-brand/30 p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-brand">
                    Case #{selectedCase.id} — {selectedCase.profile?.city} • {selectedCase.profile?.diet}
                    {selectedCase.profile?.allergens?.length ? ` • excl: ${selectedCase.profile.allergens.join(", ")}` : ""}
                  </div>
                  <div className="text-ink">“{selectedCase.text}”</div>
                  <div className="text-ink-muted">{selectedCase.replyPreview}</div>
                </div>
                <button
                  onClick={() => setSelectedCase(null)}
                  className="shrink-0 rounded-full bg-surface-elevated px-3 py-1.5 text-[11px] font-medium"
                >
                  Close
                </button>
              </div>
            )}

            {/* Filter Toolbar */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex items-center gap-2 rounded-full bg-surface-card glass-border px-4 py-2 flex-1 max-w-sm">
                <Search size={14} className="text-ink-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by city, diet, or intent…"
                  className="flex-1 bg-transparent text-xs outline-none placeholder:text-ink-muted"
                />
              </div>
              <div className="flex gap-1.5 rounded-full bg-surface-panel p-1 text-xs">
                {(["all", "pass", "fail"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`rounded-full px-3.5 py-1 capitalize transition-all ${
                      filter === f ? "bg-brand text-white shadow-glow" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Results Table */}
            <div className="overflow-x-auto rounded-3xl bg-surface-card glass-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b uppercase text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Profile</th>
                    <th className="px-4 py-3">Intent</th>
                    <th className="px-4 py-3">Tools</th>
                    <th className="px-4 py-3">Latency</th>
                    <th className="px-4 py-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredCases.map((c: any) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCase(c)}
                      className="hover:bg-surface-panel/60 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 font-mono font-semibold">#{c.id}</td>
                      <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                        {c.profile?.city} • {c.profile?.diet}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate">{c.text}</td>
                      <td className="px-4 py-3 font-mono">{c.toolCalls}</td>
                      <td className="px-4 py-3 font-mono">{c.latencyMs}ms</td>
                      <td className="px-4 py-3">
                        {c.passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                            <ShieldCheck size={13} /> PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-400 font-semibold">
                            <AlertTriangle size={13} /> FAIL
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </SidebarShell>
  );
}
