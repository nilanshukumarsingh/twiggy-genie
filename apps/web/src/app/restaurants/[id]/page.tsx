"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Star, Clock, Flame, Plus, ShieldAlert } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { useApp } from "@/components/app-context";
import { apiFetch, formatInr } from "@/lib/api";

export default function RestaurantMenuPage() {
  const { id } = useParams<{ id: string }>();
  const { addDishToCart } = useApp();
  const [data, setData] = useState<{ restaurant: any; items: any[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch<{ restaurant: any; items: any[] }>(`/api/restaurants/${id}/menu`);
        setData(res);
      } finally {
        setLoading(false);
      }
    };
    if (id) void load();
  }, [id]);

  return (
    <SidebarShell showCart>
      <div className="p-6 max-w-4xl w-full mx-auto space-y-6">
        <Link
          href="/restaurants"
          className="inline-flex items-center gap-2 text-xs text-ink-muted hover:text-brand"
        >
          <ArrowLeft size={14} /> Back to restaurants
        </Link>

        {loading || !data ? (
          <div className="h-48 rounded-3xl bg-surface-card animate-pulse" />
        ) : (
          <>
            <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold">{data.restaurant.name}</h1>
                  <p className="text-sm text-ink-muted">
                    {data.restaurant.cuisine} • {data.restaurant.city} • {data.restaurant.openHours}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    data.restaurant.isOpen
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-red-500/15 text-red-400"
                  }`}
                >
                  {data.restaurant.isOpen ? "OPEN" : "CLOSED"}
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs pt-1">
                <span className="flex items-center gap-1 text-amber-400 font-semibold">
                  <Star size={14} fill="currentColor" /> {data.restaurant.rating}
                </span>
                <span className="flex items-center gap-1 text-ink-muted">
                  <Clock size={14} /> ~{data.restaurant.etaMinutes} min delivery
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {data.items.map((dish) => (
                <div
                  key={dish.id}
                  className={`rounded-3xl bg-surface-card glass-border p-4 flex flex-col justify-between gap-3 ${
                    dish.safetyEligible ? "" : "opacity-60"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-sm">{dish.name}</h3>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          dish.vegType === "veg"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : dish.vegType === "egg"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-red-500/15 text-red-400"
                        }`}
                      >
                        {dish.vegType}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                      {dish.jainFriendly && (
                        <span className="rounded-full bg-teal-500/15 text-teal-400 px-2 py-0.5">
                          Jain
                        </span>
                      )}
                      <span className="flex items-center gap-0.5 text-amber-400">
                        <Flame size={11} /> {dish.spiceLevel}/5
                      </span>
                      <span>{dish.prepMinutes}m prep</span>
                    </div>
                    {dish.allergens?.length > 0 && (
                      <div className="text-[11px] text-red-300/90">
                        Allergens: {dish.allergens.join(", ")}
                      </div>
                    )}
                    {!dish.safetyEligible && dish.safetyBlockReason && (
                      <div className="flex items-start gap-1.5 text-[11px] text-red-400">
                        <ShieldAlert size={13} className="mt-0.5 shrink-0" />
                        <span>{dish.safetyBlockReason}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t">
                    <span className="text-base font-bold text-brand">
                      {formatInr(dish.priceRupees)}
                    </span>
                    <button
                      disabled={!data.restaurant.isOpen || !dish.safetyEligible}
                      onClick={() => void addDishToCart(dish.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-30 transition-all"
                    >
                      <Plus size={13} /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </SidebarShell>
  );
}
