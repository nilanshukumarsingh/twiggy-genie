"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Radio } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { useApp } from "@/components/app-context";
import { API_URL, apiFetch, formatInr, getStoredToken } from "@/lib/api";

const STEPS = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

export default function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useApp();
  const [order, setOrder] = useState<any | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        const res = await apiFetch<{ order: any }>(`/api/orders/${id}`);
        setOrder(res.order);
      } catch (err: any) {
        showToast(err.message || "Could not load order", "error");
      }
    };
    void load();

    // Real-time SSE stream with Authorization fallback via fetch streaming
    const token = getStoredToken();
    if (!token) return;
    const ctrl = new AbortController();
    (async () => {
      try {
        const resp = await fetch(`${API_URL}/api/orders/${id}/events`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: ctrl.signal,
        });
        if (!resp.ok || !resp.body) return;
        setLive(true);
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";
          for (const block of blocks) {
            const eventLine = block.split("\n").find((l) => l.startsWith("event:"));
            const dataLine = block.split("\n").find((l) => l.startsWith("data:"));
            if (!eventLine || !dataLine) continue;
            const evt = eventLine.replace("event:", "").trim();
            const payload = JSON.parse(dataLine.replace("data:", "").trim());
            if (evt === "snapshot") setOrder(payload);
            if (evt === "status") {
              setOrder((prev: any) =>
                prev
                  ? {
                      ...prev,
                      status: payload.toStatus,
                      statusHistory: [...(prev.statusHistory ?? []), payload],
                    }
                  : prev
              );
            }
          }
        }
      } catch {
        setLive(false);
      }
    })();

    return () => ctrl.abort();
  }, [id, showToast]);

  const handleCancel = async () => {
    try {
      const res = await apiFetch<{ order: any }>(`/api/orders/${id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by user" }),
      });
      setOrder(res.order);
      showToast("Order cancelled");
    } catch (err: any) {
      showToast(err.message || "Unable to cancel order", "error");
    }
  };

  const currentIdx = order ? STEPS.indexOf(order.status) : -1;

  return (
    <SidebarShell showCart={false}>
      <div className="p-6 max-w-3xl w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/orders" className="inline-flex items-center gap-2 text-xs text-ink-muted hover:text-brand">
            <ArrowLeft size={14} /> Back to orders
          </Link>
          {live && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-400">
              <Radio size={12} className="animate-pulse" /> Live SSE
            </span>
          )}
        </div>

        {!order ? (
          <div className="h-56 rounded-3xl bg-surface-card animate-pulse" />
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-ink-muted uppercase tracking-wider">Simulated Order Tracking</div>
                  <h1 className="text-2xl font-bold mt-1">{order.restaurant?.name}</h1>
                  <div className="text-xs font-mono text-ink-muted mt-1">{order.id}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-brand">{formatInr(order.totalRupees)}</div>
                  <div className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    <Clock size={12} /> ~{order.etaMinutes} min ETA
                  </div>
                </div>
              </div>
            </div>

            {order.status !== "CANCELLED" ? (
              <div className="rounded-3xl bg-surface-card glass-border p-6">
                <div className="grid grid-cols-5 gap-2">
                  {STEPS.map((step, idx) => {
                    const done = currentIdx >= idx;
                    return (
                      <div key={step} className="flex flex-col items-center text-center gap-2">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                            done
                              ? "bg-brand border-brand text-white shadow-glow"
                              : "bg-surface-panel text-ink-muted"
                          }`}
                        >
                          <CheckCircle2 size={16} />
                        </div>
                        <span className={`text-[10px] font-semibold ${done ? "text-ink" : "text-ink-muted"}`}>
                          {step.replace(/_/g, " ")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-3xl bg-red-500/10 border border-red-500/30 p-5 text-sm text-red-400 font-medium">
                This order was cancelled: {order.cancellationReason || "Cancelled by user"}
              </div>
            )}

            <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-3">
              <h2 className="font-semibold text-sm">Items</h2>
              {order.items?.map((item: any) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span>{item.quantity} × {item.name}</span>
                  <span className="font-medium">{formatInr(item.lineTotalRupees)}</span>
                </div>
              ))}
              {["PLACED", "ACCEPTED"].includes(order.status) && (
                <div className="pt-4 border-t">
                  <button
                    onClick={handleCancel}
                    className="rounded-full bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white px-5 py-2 text-xs font-semibold transition-all"
                  >
                    Cancel Order
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </SidebarShell>
  );
}
