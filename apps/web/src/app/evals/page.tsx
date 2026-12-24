"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, ShieldCheck, AlertTriangle } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { apiFetch } from "@/lib/api";

export default function EvalsPage() {
  const [data, setData] = useState<{ available: boolean; report: any } | null>(null);

  useEffect(() => {
    void apiFetch<{ available: boolean; report: any }>("/api/eval/results")
      .then(setData)
      .catch(() => setData({ available: false, report: null }));
  }, []);

  const report = data?.report;

  return (
    <SidebarShell showCart={false}>
      <div className="p-6 max-w-5xl w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="text-brand" size={22} /> Evaluation Dashboard
          </h1>
          <p className="text-xs text-ink-muted">
            Live metrics loaded directly from reproducible runs in <code>reports/eval-results.json</code>.
          </p>
        </div>

        {!report ? (
          <div className="rounded-3xl bg-surface-card glass-border p-8 text-center text-sm text-ink-muted space-y-2">
            <p>No evaluation report has been generated yet.</p>
            <code className="inline-block rounded-full bg-surface-panel px-4 py-1.5 text-xs">
              pnpm eval:contract
            </code>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-xs text-ink-muted">Task Success Rate</div>
                <div className="text-2xl font-bold text-emerald-400 mt-1">
                  {report.summary?.successRatePct}%
                </div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-xs text-ink-muted">Constraint Violations</div>
                <div className="text-2xl font-bold text-brand mt-1">
                  {report.summary?.constraintViolations}
                </div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-xs text-ink-muted">Avg Latency</div>
                <div className="text-2xl font-bold mt-1">
                  {report.summary?.avgLatencyMs}ms
                </div>
              </div>
              <div className="rounded-3xl bg-surface-card glass-border p-5">
                <div className="text-xs text-ink-muted">Cases Executed</div>
                <div className="text-2xl font-bold mt-1">
                  {report.summary?.passed}/{report.summary?.total}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-3xl bg-surface-card glass-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b uppercase text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">City / Diet</th>
                    <th className="px-4 py-3">Intent</th>
                    <th className="px-4 py-3">Tools</th>
                    <th className="px-4 py-3">Latency</th>
                    <th className="px-4 py-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(report.cases ?? []).map((c: any) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono">#{c.id}</td>
                      <td className="px-4 py-3 text-ink-muted">
                        {c.profile?.city} • {c.profile?.diet}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate">{c.text}</td>
                      <td className="px-4 py-3">{c.toolCalls}</td>
                      <td className="px-4 py-3">{c.latencyMs}ms</td>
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
