"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";

export interface UserProfile {
  diet: "veg" | "jain" | "eggetarian" | "nonveg";
  allergens: string[];
  city: string;
  defaultBudgetRupees: number | null;
  preferredSpiceLevel: number | null;
}

export interface AuthUser {
  id: string;
  email: string | null;
  name: string;
  profile: UserProfile | null;
}

export interface CartState {
  cartId: string;
  version: number;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    rating: number;
  } | null;
  items: Array<{
    id: string;
    dishId: string;
    name: string;
    quantity: number;
    unitPriceRupees: number;
    lineTotalRupees: number;
    vegType: string;
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string[];
  }>;
  itemCount: number;
  subtotalRupees: number;
  gstRupees: number;
  deliveryFeeRupees: number;
  totalRupees: number;
  etaMinutes: number | null;
  requiresHighValueApproval: boolean;
  warnings: string[];
}

interface AppContextValue {
  user: AuthUser | null;
  loading: boolean;
  cart: CartState | null;
  darkMode: boolean;
  toggleDarkMode: () => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addDishToCart: (dishId: string, quantity?: number, replaceCart?: boolean) => Promise<void>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  logout: () => Promise<void>;
  toast: { message: string; type: "ok" | "error" } | null;
  showToast: (message: string, type?: "ok" | "error") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartState | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "ok" | "error" } | null>(null);

  const showToast = useCallback((message: string, type: "ok" | "error" = "ok") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("tg_theme") : null;
    const isDark = saved ? saved === "dark" : true;
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("tg_theme", next ? "dark" : "light");
      return next;
    });
  }, []);

  const refreshCart = useCallback(async () => {
    if (!getStoredToken()) {
      setCart(null);
      return;
    }
    try {
      const data = await apiFetch<CartState>("/api/cart");
      setCart(data);
    } catch {
      setCart(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser }>("/api/auth/me");
      setUser(data.user);
      await refreshCart();
    } catch {
      setUser(null);
      setCart(null);
    } finally {
      setLoading(false);
    }
  }, [refreshCart]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const addDishToCart = useCallback(
    async (dishId: string, quantity = 1, replaceCart = false) => {
      if (!user) {
        showToast("Please sign in to add items to your cart.", "error");
        return;
      }
      try {
        const updated = await apiFetch<CartState>("/api/cart/items", {
          method: "POST",
          body: JSON.stringify({ dishId, quantity, replaceCart }),
        });
        setCart(updated);
        showToast("Added to cart");
      } catch (err: any) {
        if (err.code === "RESTAURANT_MISMATCH") {
          const confirmReplace = window.confirm(
            "Your cart has items from another restaurant. Replace your cart with this item?"
          );
          if (confirmReplace) {
            const updated = await apiFetch<CartState>("/api/cart/items", {
              method: "POST",
              body: JSON.stringify({ dishId, quantity, replaceCart: true }),
            });
            setCart(updated);
            showToast("Cart replaced with new restaurant");
          }
          return;
        }
        showToast(err.message || "Blocked by safety policy", "error");
      }
    },
    [user, showToast]
  );

  const updateCartQty = useCallback(
    async (itemId: string, quantity: number) => {
      try {
        const updated = await apiFetch<CartState>(`/api/cart/items/${itemId}`, {
          method: "PATCH",
          body: JSON.stringify({ quantity }),
        });
        setCart(updated);
      } catch (err: any) {
        showToast(err.message || "Could not update cart", "error");
      }
    },
    [showToast]
  );

  const clearCart = useCallback(async () => {
    try {
      const updated = await apiFetch<CartState>("/api/cart", { method: "DELETE" });
      setCart(updated);
      showToast("Cart cleared");
    } catch (err: any) {
      showToast(err.message || "Could not clear cart", "error");
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setStoredToken(null);
    setUser(null);
    setCart(null);
    showToast("Signed out");
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        cart,
        darkMode,
        toggleDarkMode,
        refreshUser,
        refreshCart,
        addDishToCart,
        updateCartQty,
        clearCart,
        logout,
        toast,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-[9000] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium shadow-card transition-all ${
            toast.type === "error"
              ? "bg-red-600 text-white"
              : "bg-brand text-white"
          }`}
        >
          {toast.message}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
