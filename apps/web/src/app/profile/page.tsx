"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";
import { SidebarShell } from "@/components/sidebar-shell";
import { useApp } from "@/components/app-context";
import { apiFetch } from "@/lib/api";

const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"];

export default function ProfilePage() {
  const { user, refreshUser, showToast } = useApp();
  const [name, setName] = useState("");
  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState("500");
  const [preferences, setPreferences] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || "");
    const load = async () => {
      const res = await apiFetch<{ profile: any; preferences: any[] }>("/api/profile");
      if (res.profile) {
        setDiet(res.profile.diet);
        setCity(res.profile.city);
        setAllergens(res.profile.allergens || []);
        setBudget(String(res.profile.defaultBudgetRupees ?? 500));
      }
      setPreferences(res.preferences || []);
    };
    void load();
  }, [user]);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim() || undefined,
          diet,
          city,
          allergens,
          defaultBudgetRupees: Number(budget) || null,
        }),
      });
      await refreshUser();
      showToast("Safety profile updated!");
    } catch (err: any) {
      showToast(err.message || "Update failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SidebarShell showCart={false}>
      <div className="p-6 max-w-3xl w-full mx-auto space-y-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="text-brand" size={22} /> Profile & Safety Rules
        </h1>

        {!user ? (
          <div className="rounded-3xl bg-surface-card glass-border p-8 text-center text-sm text-ink-muted">
            Please <Link href="/login" className="text-brand font-semibold">sign in</Link> to configure your dietary rules.
          </div>
        ) : (
          <>
            {/* Account Summary Card */}
            <div className="rounded-3xl bg-surface-card glass-border p-6 flex flex-wrap items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-xl font-bold text-white shadow-glow uppercase">
                {(name || user.name || "T").slice(0, 1)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold truncate">{name || user.name}</div>
                <div className="text-xs text-ink-muted truncate">
                  {user.email || "Guest / Demo Session"} • {city}
                </div>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-400 uppercase">
                {diet}
              </span>
            </div>

            <form onSubmit={handleSave} className="rounded-3xl bg-surface-card glass-border p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-muted">Full Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-muted">Email</label>
                  <input
                    value={user.email || "Guest session (no email)"}
                    disabled
                    className="w-full rounded-2xl bg-surface-panel/60 px-4 py-3 text-sm text-ink-muted cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-muted">City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-muted">Default budget (INR)</label>
                  <input
                    type="number"
                    min={50}
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-ink-muted">Strict Diet Mode</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {["veg", "jain", "eggetarian", "nonveg"].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDiet(d)}
                      className={`rounded-full py-2.5 text-xs font-semibold capitalize transition-all ${
                        diet === d ? "bg-brand text-white shadow-glow" : "bg-surface-panel text-ink-muted"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-ink-muted">Strict Allergen Exclusions</label>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAllergen(a)}
                      className={`rounded-full px-3.5 py-2 text-xs font-medium transition-all ${
                        allergens.includes(a)
                          ? "bg-red-500/20 text-red-400 border border-red-500/40"
                          : "bg-surface-panel text-ink-muted"
                      }`}
                    >
                      {a.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>

              <button
                disabled={saving}
                className="rounded-full bg-brand hover:bg-brand-hover px-6 py-3 text-sm font-semibold text-white shadow-glow transition-all disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save Safety Profile"}
              </button>
            </form>

            {preferences.length > 0 && (
              <div className="rounded-3xl bg-surface-card glass-border p-6 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles size={16} className="text-brand" /> Learned Preference Memory
                </h2>
                <div className="flex flex-wrap gap-2">
                  {preferences.map((p) => (
                    <span
                      key={p.id}
                      className="rounded-full bg-surface-panel px-3 py-1.5 text-xs text-ink-muted"
                    >
                      {p.prefType.replace("_", " ")}: <strong className="text-ink">{p.value}</strong> ({p.count}×)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </SidebarShell>
  );
}
