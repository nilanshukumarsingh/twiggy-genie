"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Sparkles,
  Store,
  ShoppingBag,
  ClipboardList,
  Plug,
  BarChart3,
  UserCircle,
  Sun,
  Moon,
  LogOut,
  LogIn,
  X,
} from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { useApp } from "./app-context";
import { CartPanel } from "./cart-panel";

const NAV_ITEMS = [
  { href: "/genie", label: "Genie", icon: Sparkles },
  { href: "/restaurants", label: "Restaurants", icon: Store },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/integrations", label: "MCP", icon: Plug },
  { href: "/evals", label: "Evals", icon: BarChart3 },
  { href: "/profile", label: "Profile", icon: UserCircle },
];

export function SidebarShell({
  children,
  showCart = true,
}: {
  children: React.ReactNode;
  showCart?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cart, darkMode, toggleDarkMode, logout } = useApp();
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-surface text-ink">
      {/* Left Navigation Sidebar — fixed so it stays pinned at all scroll positions */}
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 z-30 w-[88px] lg:w-[216px] flex-col justify-between bg-surface-elevated border-r px-3 lg:px-4 py-6">
        <div>
          <Link href="/" className="flex items-center gap-3 px-2 mb-8">
            <BrandLogo className="h-9 w-9 shrink-0" />
            <div className="hidden lg:block leading-tight">
              <div className="font-semibold tracking-tight text-sm">Twiggy Genie</div>
              <div className="text-[10px] text-ink-muted">Order intelligently.</div>
            </div>
          </Link>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = href === "/genie" ? pathname === "/genie" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? "bg-brand-muted text-brand shadow-sm"
                      : "text-ink-muted hover:bg-surface-panel hover:text-ink"
                  }`}
                >
                  {active && (
                    <span className="absolute -left-3 lg:-left-4 h-7 w-1 rounded-r-full bg-brand shadow-glow" />
                  )}
                  <Icon className="h-4.5 w-4.5 shrink-0" size={19} />
                  <span className="hidden lg:inline">{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <button
            onClick={toggleDarkMode}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-ink-muted hover:bg-surface-panel hover:text-ink transition-colors"
            title="Toggle theme"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            <span className="hidden lg:inline">{darkMode ? "Light Mode" : "Dark Mode"}</span>
          </button>

          {user ? (
            <button
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-ink-muted hover:bg-red-500/10 hover:text-red-400 transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden lg:inline">Sign out</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-brand bg-brand-muted hover:bg-brand hover:text-white transition-colors"
            >
              <LogIn size={18} />
              <span className="hidden lg:inline">Sign in</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={`flex-1 min-w-0 flex flex-col pb-20 md:pb-0 md:ml-[88px] lg:ml-[216px] ${
          showCart ? "xl:mr-[340px]" : ""
        }`}
      >
        {children}
      </main>

      {/* Desktop Right Persistent Cart Panel — fixed so it stays pinned at all scroll positions */}
      {showCart && (
        <aside className="hidden xl:flex fixed right-0 top-0 bottom-0 z-30 w-[340px] flex-col bg-surface-elevated border-l overflow-y-auto">
          <CartPanel />
        </aside>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex items-center justify-around bg-surface-elevated/95 backdrop-blur border-t px-2 py-2">
        {NAV_ITEMS.slice(0, 4).map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[10px] ${
                active ? "text-brand" : "text-ink-muted"
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
        {showCart && (
          <button
            onClick={() => setMobileCartOpen(true)}
            className="relative flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[10px] text-ink-muted"
          >
            <ShoppingBag size={18} />
            Cart
            {cart && cart.itemCount > 0 && (
              <span className="absolute right-1.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
                {cart.itemCount}
              </span>
            )}
          </button>
        )}
      </nav>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="relative h-full w-full max-w-sm bg-surface-elevated overflow-y-auto shadow-2xl">
            <button
              onClick={() => setMobileCartOpen(false)}
              className="absolute right-4 top-4 rounded-full p-2 bg-surface-panel text-ink"
              aria-label="Close cart"
            >
              <X size={18} />
            </button>
            <CartPanel />
          </div>
        </div>
      )}
    </div>
  );
}
