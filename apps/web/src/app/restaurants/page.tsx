"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Star, Clock, Plus } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { useApp } from "@/components/app-context";
import { apiFetch, formatInr } from "@/lib/api";

const CUISINES = [
  { name: "All", emoji: "🍽️" },
  { name: "South Indian", emoji: "🥞" },
  { name: "North Indian", emoji: "🍛" },
  { name: "Biryani", emoji: "🍚" },
  { name: "Chinese", emoji: "🍜" },
  { name: "Street Food", emoji: "🌮" },
  { name: "Healthy", emoji: "🥗" },
  { name: "Desserts", emoji: "🍰" },
  { name: "Seafood", emoji: "🦐" },
];

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"];

export default function RestaurantsPage() {
  const { user, addDishToCart } = useApp();
  const [city, setCity] = useState(user?.profile?.city || "Bengaluru");
  const [cuisine, setCuisine] = useState("All");
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ city, limit: "30" });
      if (cuisine !== "All") params.set("cuisine", cuisine);
      if (query.trim()) params.set("q", query.trim());
      if (openOnly) params.set("openOnly", "true");
      try {
        const res = await apiFetch<{ items: any[] }>(`/api/restaurants?${params}`);
        setItems(res.items || []);
      } catch (err: any) {
        setItems([]);
        setError(err?.message || "Unable to reach the API server right now.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [city, cuisine, query, openOnly, reloadTick]);

  return (
    <SidebarShell showCart>
      <div className="p-6 space-y-7 max-w-5xl w-full mx-auto">
        {/* Search Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="flex-1 flex items-center gap-3 rounded-full bg-surface-elevated glass-border px-5 py-3">
            <Search size={18} className="text-ink-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurant, cuisine, or dish…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-ink-muted"
            />
          </div>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-full bg-surface-elevated glass-border px-4 py-3 text-sm outline-none"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            onClick={() => setOpenOnly((v) => !v)}
            className={`rounded-full px-4 py-3 text-xs font-semibold transition-all ${
              openOnly ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "bg-surface-elevated glass-border text-ink-muted"
            }`}
          >
            Open Only
          </button>
        </div>

        {/* Circular Cuisine Categories (Reference Screenshot 1) */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Categories</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {CUISINES.map((c) => {
              const active = cuisine === c.name;
              return (
                <button
                  key={c.name}
                  onClick={() => setCuisine(c.name)}
                  className="flex flex-col items-center gap-2 shrink-0 group"
                >
                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-full text-2xl transition-all glass-border ${
                      active
                        ? "bg-brand-muted border-brand shadow-glow scale-105"
                        : "bg-surface-card group-hover:scale-105"
                    }`}
                  >
                    {c.emoji}
                  </div>
                  <span className={`text-[11px] font-medium ${active ? "text-brand" : "text-ink-muted"}`}>
                    {c.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Restaurant Cards */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Restaurants in {city}</h2>
            <span className="text-xs text-ink-muted">{items.length} found</span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-52 rounded-3xl bg-surface-card animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-3xl bg-red-500/10 border border-red-500/30 p-8 text-center space-y-3">
              <div className="text-sm font-semibold text-red-400">
                Could not load restaurants from the API
              </div>
              <p className="text-xs text-ink-muted max-w-md mx-auto">{error}</p>
              <button
                onClick={() => setReloadTick((t) => t + 1)}
                className="rounded-full bg-brand hover:bg-brand-hover px-5 py-2 text-xs font-semibold text-white shadow-glow transition-all"
              >
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-3xl bg-surface-card glass-border p-10 text-center text-sm text-ink-muted">
              No restaurants matched your current filters in {city}. Try clearing the search or switching cuisine.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((r) => {
                const topDish = r.matchingDishes?.[0];
                return (
                  <div
                    key={r.id}
                    className="rounded-3xl bg-surface-card glass-border p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:border-brand/40 transition-all shadow-card"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/restaurants/${r.id}`}
                          className="font-semibold text-base hover:text-brand transition-colors"
                        >
                          {r.name}
                        </Link>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            r.isOpen
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-red-500/15 text-red-400"
                          }`}
                        >
                          {r.isOpen ? "OPEN" : "CLOSED"}
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted">{r.cuisine}</div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="flex items-center gap-1 text-amber-400 font-semibold">
                          <Star size={13} fill="currentColor" /> {r.rating}
                        </span>
                        <span className="flex items-center gap-1 text-ink-muted">
                          <Clock size={13} /> ~{r.etaMinutes} min
                        </span>
                      </div>
                    </div>

                    {topDish && (
                      <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-panel px-3 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium">{topDish.name}</div>
                          <div className="text-xs font-bold text-brand">
                            {formatInr(topDish.priceRupees)}
                          </div>
                        </div>
                        <button
                          disabled={!r.isOpen}
                          onClick={() => void addDishToCart(topDish.id)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover disabled:opacity-30 transition-colors"
                          title="Add to cart"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </SidebarShell>
  );
}
