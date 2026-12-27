"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Star, Clock, Plus } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { CitySelect } from "@/components/city-select";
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

const CUISINE_VISUALS: Record<string, { emoji: string; grad: string }> = {
  "South Indian": { emoji: "🥞", grad: "from-amber-500/20 via-orange-500/10 to-transparent" },
  "North Indian": { emoji: "🍛", grad: "from-orange-500/20 via-red-500/10 to-transparent" },
  Biryani: { emoji: "🍚", grad: "from-yellow-500/20 via-amber-500/10 to-transparent" },
  Chinese: { emoji: "🍜", grad: "from-rose-500/20 via-pink-500/10 to-transparent" },
  "Street Food": { emoji: "🌮", grad: "from-emerald-500/20 via-teal-500/10 to-transparent" },
  Healthy: { emoji: "🥗", grad: "from-green-500/20 via-emerald-500/10 to-transparent" },
  Desserts: { emoji: "🍰", grad: "from-pink-500/20 via-violet-500/10 to-transparent" },
  Seafood: { emoji: "🦐", grad: "from-sky-500/20 via-cyan-500/10 to-transparent" },
};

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
          <CitySelect value={city} options={CITIES} onChange={setCity} />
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
          <div className="flex gap-4 overflow-x-auto px-3 py-3 -mx-3">
            {CUISINES.map((c) => {
              const active = cuisine === c.name;
              return (
                <button
                  key={c.name}
                  onClick={() => setCuisine(c.name)}
                  className="flex flex-col items-center gap-2 shrink-0 group"
                >
                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-full text-2xl transition-all border ${
                      active
                        ? "bg-brand-muted border-brand ring-2 ring-brand/40 ring-offset-2 ring-offset-surface shadow-sm scale-105"
                        : "bg-surface-card border-black/10 dark:border-white/10 group-hover:border-brand/40 group-hover:scale-105"
                    }`}
                  >
                    {c.emoji}
                  </div>
                  <span className={`text-[11px] font-medium ${active ? "text-brand font-semibold" : "text-ink-muted"}`}>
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
                const vis = CUISINE_VISUALS[r.cuisine] ?? {
                  emoji: "🍽️",
                  grad: "from-brand/20 via-orange-500/10 to-transparent",
                };
                return (
                  <div
                    key={r.id}
                    className={`group overflow-hidden rounded-3xl bg-surface-card glass-border flex flex-col justify-between hover:-translate-y-1 hover:border-brand/45 transition-all shadow-card ${
                      r.isOpen ? "" : "opacity-70"
                    }`}
                  >
                    {/* Gradient Cuisine Banner */}
                    <div
                      className={`relative h-24 bg-gradient-to-br ${vis.grad} p-4 flex items-start justify-between border-b`}
                    >
                      <span className="text-4xl drop-shadow-sm group-hover:scale-110 transition-transform duration-200">
                        {vis.emoji}
                      </span>
                      <div className="flex flex-col items-end gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                            r.isOpen
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/25"
                              : "bg-red-500/20 text-red-400 border border-red-500/25"
                          }`}
                        >
                          {r.isOpen ? "OPEN" : "CLOSED"}
                        </span>
                        <span className="flex items-center gap-1 rounded-full bg-surface-elevated/80 backdrop-blur px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                          <Star size={11} fill="currentColor" /> {r.rating}
                        </span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-4 flex flex-col justify-between flex-1 gap-3.5">
                      <div>
                        <Link
                          href={`/restaurants/${r.id}`}
                          className="font-semibold text-base hover:text-brand transition-colors block truncate"
                        >
                          {r.name}
                        </Link>
                        <div className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                          <span>{r.cuisine}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> ~{r.etaMinutes} min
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
                            data-cursor-label="ADD"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover disabled:opacity-30 shadow-glow transition-all"
                            title="Add to cart"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                      )}
                    </div>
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
