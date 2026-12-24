"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { useApp } from "@/components/app-context";
import { apiFetch, formatInr } from "@/lib/api";

const STATUS_STYLES: Record<string, string> = {
  PLACED: "bg-blue-500/15 text-blue-400",
  ACCEPTED: "bg-indigo-500/15 text-indigo-400",
  PREPARING: "bg-amber-500/15 text-amber-400",
  OUT_FOR_DELIVERY: "bg-orange-500/15 text-orange-400",
  DELIVERED: "bg-emerald-500/15 text-emerald-400",
  CANCELLED: "bg-red-500/15 text-red-400",
};

export default function OrdersPage() {
  const { user } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const load = async () => {
      try {
        const res = await apiFetch<{ items: any[] }>("/api/orders");
        setOrders(res.items || []);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [user]);

  return (
    <SidebarShell showCart>
      <div className="p-6 max-w-5xl w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ClipboardList className="text-brand" size={22} /> Order Reports
            </h1>
            <p className="text-xs text-ink-muted">All simulated orders placed through your account.</p>
          </div>
        </div>

        {!user ? (
          <div className="rounded-3xl bg-surface-card glass-border p-8 text-center text-sm text-ink-muted">
            Please <Link href="/login" className="text-brand font-semibold">sign in</Link> to view your orders.
          </div>
        ) : loading ? (
          <div className="h-48 rounded-3xl bg-surface-card animate-pulse" />
        ) : orders.length === 0 ? (
          <div className="rounded-3xl bg-surface-card glass-border p-8 text-center text-sm text-ink-muted">
            No orders yet. Ask Genie to help you find something delicious!
          </div>
        ) : (
          <div className="overflow-x-auto rounded-3xl bg-surface-card glass-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs text-ink-muted uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-4">Restaurant</th>
                  <th className="px-5 py-4">Order ID</th>
                  <th className="px-5 py-4">Items</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-surface-panel/50 transition-colors">
                    <td className="px-5 py-4 font-medium">
                      <Link href={`/orders/${o.id}`} className="hover:text-brand">
                        {o.restaurant?.name}
                      </Link>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-ink-muted">
                      {o.id.slice(0, 12)}…
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      {o.items?.length} item(s)
                    </td>
                    <td className="px-5 py-4 font-semibold">
                      {formatInr(o.totalRupees)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          STATUS_STYLES[o.status] ?? "bg-surface-panel text-ink"
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SidebarShell>
  );
}
