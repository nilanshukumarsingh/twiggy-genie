"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import { apiFetch, setStoredToken } from "@/lib/api";
import { useApp } from "@/components/app-context";

const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"];

export default function SignupPage() {
  const router = useRouter();
  const { refreshUser, showToast } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string }>("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ name, email, password, city, diet, allergens }),
      });
      setStoredToken(res.token);
      await refreshUser();
      showToast("Account created! Welcome to Twiggy Genie.");
      router.push("/genie");
    } catch (err: any) {
      showToast(err.message || "Could not create account", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl bg-surface-elevated glass-border p-8 shadow-card space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandLogo className="h-12 w-12" />
          <h1 className="text-xl font-bold tracking-tight">Create your Genie profile</h1>
          <p className="text-xs text-ink-muted">Your dietary & allergy rules are enforced server-side on every order.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/50"
            />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/50"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 8 chars)"
            className="w-full rounded-2xl bg-surface-panel px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/50"
          />

          <div className="space-y-2">
            <label className="text-xs font-medium text-ink-muted">Diet preference</label>
            <div className="grid grid-cols-4 gap-2">
              {["veg", "jain", "eggetarian", "nonveg"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={`rounded-full py-2 text-xs font-medium capitalize transition-all ${
                    diet === d ? "bg-brand text-white shadow-glow" : "bg-surface-panel text-ink-muted"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-ink-muted">Allergen exclusions</label>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full px-3 py-1.5 text-xs transition-all ${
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
            disabled={busy}
            className="w-full rounded-full bg-brand hover:bg-brand-hover py-3 text-sm font-semibold text-white shadow-glow transition-all disabled:opacity-50"
          >
            {busy ? "Creating account…" : "Get started"}
          </button>
        </form>

        <p className="text-center text-xs text-ink-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-brand font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
