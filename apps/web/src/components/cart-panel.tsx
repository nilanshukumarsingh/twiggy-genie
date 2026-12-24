"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  ShoppingCart,
  Minus,
  Plus,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useApp } from "./app-context";
import { apiFetch, formatInr } from "@/lib/api";

export function CartPanel() {
  const router = useRouter();
  const { user, cart, updateCartQty, clearCart, refreshCart, showToast } = useApp();
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "DINE_IN" | "TAKEAWAY">("DELIVERY");
  const [preview, setPreview] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const handlePreview = async () => {
    setBusy(true);
    try {
      const p = await apiFetch("/api/orders/preview", {
        method: "POST",
        body: JSON.stringify({ fulfillmentType: fulfillment }),
      });
      setPreview(p);
      showToast("Order preview ready — confirm to place");
    } catch (err: any) {
      showToast(err.message || "Unable to preview order", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveHighValue = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      await apiFetch(`/api/orders/preview/${preview.confirmationId}/approve-high-value`, {
        method: "POST",
      });
      setPreview({ ...preview, highValueApproved: true });
      showToast("High-value approval recorded");
    } catch (err: any) {
      showToast(err.message || "Approval failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const placed = await apiFetch<{ orderId: string }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({ confirmationId: preview.confirmationId }),
      });
      setPreview(null);
      await refreshCart();
      showToast("Simulated order placed!");
      router.push(`/orders/${placed.orderId}`);
    } catch (err: any) {
      showToast(err.message || "Could not place order", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-5 gap-5">
      {/* Delivery address card */}
      <div className="rounded-3xl bg-surface-card glass-border p-4 space-y-2">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-ink-muted">
          Delivery Address
        </div>
        <div className="flex items-start gap-2 text-sm font-medium">
          <MapPin size={16} className="mt-0.5 text-brand shrink-0" />
          <span>{user?.profile?.city ? `${user.profile.city} Central` : "Sign in to set address"}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <Clock size={14} className="shrink-0" />
          <span>{cart?.etaMinutes ? `~${cart.etaMinutes} min ETA` : "ETA shown after adding items"}</span>
        </div>
      </div>

      {/* Cart header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-base">
          <ShoppingCart size={18} className="text-brand" />
          Cart
        </div>
        {cart && cart.itemCount > 0 && (
          <button
            onClick={() => {
              setPreview(null);
              void clearCart();
            }}
            className="flex items-center gap-1 text-xs text-ink-muted hover:text-red-400 transition-colors"
          >
            <Trash2 size={13} /> Clear
          </button>
        )}
      </div>

      {/* Fulfillment Pill Switcher */}
      <div className="grid grid-cols-3 rounded-full bg-surface-panel p-1 text-xs font-medium">
        {(["DELIVERY", "DINE_IN", "TAKEAWAY"] as const).map((type) => (
          <button
            key={type}
            onClick={() => {
              setFulfillment(type);
              setPreview(null);
            }}
            className={`rounded-full py-1.5 transition-all ${
              fulfillment === type
                ? "bg-brand text-white shadow-glow"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {type === "DELIVERY" ? "Delivery" : type === "DINE_IN" ? "Dine In" : "Takeaway"}
          </button>
        ))}
      </div>

      {/* Items */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {!cart || cart.items.length === 0 ? (
          <div className="rounded-3xl border border-dashed p-6 text-center text-sm text-ink-muted space-y-2">
            <Sparkles size={24} className="mx-auto text-brand/60" />
            <p>Your cart is empty.</p>
            <p className="text-xs">Ask Genie or pick a dish from Restaurants.</p>
          </div>
        ) : (
          <>
            {cart.restaurant && (
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-semibold text-ink">{cart.restaurant.name}</span>
                <span className="text-ink-muted">{cart.restaurant.city}</span>
              </div>
            )}
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-2xl bg-surface-card glass-border p-3"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-muted text-lg">
                  {item.vegType === "nonveg" ? "🍗" : item.vegType === "egg" ? "🥚" : "🍲"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{item.name}</div>
                  <div className="text-xs text-ink-muted">
                    {formatInr(item.unitPriceRupees)} each
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setPreview(null);
                        void updateCartQty(item.id, item.quantity - 1);
                      }}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-panel hover:bg-brand hover:text-white transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="text-xs font-semibold w-5 text-center">{item.quantity}</span>
                    <button
                      onClick={() => {
                        setPreview(null);
                        void updateCartQty(item.id, item.quantity + 1);
                      }}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-panel hover:bg-brand hover:text-white transition-colors"
                      aria-label="Increase quantity"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
                <div className="text-sm font-semibold">{formatInr(item.lineTotalRupees)}</div>
              </div>
            ))}
          </>
        )}

        {cart?.warnings?.map((w, idx) => (
          <div
            key={idx}
            className="flex items-start gap-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-amber-300"
          >
            <ShieldAlert size={14} className="mt-0.5 shrink-0" />
            <span>{w}</span>
          </div>
        ))}
      </div>

      {/* Totals & Actions */}
      {cart && cart.items.length > 0 && (
        <div className="space-y-3 border-t pt-4">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-ink-muted">
              <span>Sub Total</span>
              <span>{formatInr(cart.subtotalRupees)}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>GST (5%)</span>
              <span>{formatInr(cart.gstRupees)}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>Delivery Fee</span>
              <span>{cart.deliveryFeeRupees === 0 ? "FREE" : formatInr(cart.deliveryFeeRupees)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t text-base font-bold">
              <span>TOTAL</span>
              <span className="text-brand">{formatInr(cart.totalRupees)}</span>
            </div>
          </div>

          {!preview ? (
            <button
              disabled={busy}
              onClick={handlePreview}
              className="w-full rounded-full bg-surface-panel hover:bg-brand hover:text-white py-3 text-sm font-semibold transition-all disabled:opacity-50"
            >
              {busy ? "Preparing preview…" : "Preview Order"}
            </button>
          ) : (
            <div className="space-y-2 rounded-2xl bg-brand-muted border border-brand/30 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-brand">
                <CheckCircle2 size={14} />
                Preview Locked • {formatInr(preview.totalRupees)}
              </div>
              {preview.requiresHighValueApproval && !preview.highValueApproved ? (
                <button
                  disabled={busy}
                  onClick={handleApproveHighValue}
                  className="w-full rounded-full bg-amber-500 text-black py-2.5 text-xs font-bold hover:bg-amber-400 transition-all"
                >
                  Approve High-Value Order (&gt; ₹2,000)
                </button>
              ) : (
                <button
                  disabled={busy}
                  onClick={handleConfirm}
                  className="w-full rounded-full bg-brand hover:bg-brand-hover text-white py-2.5 text-sm font-semibold shadow-glow transition-all disabled:opacity-50"
                >
                  {busy ? "Placing order…" : "Confirm Order (Simulated)"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
