"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Send,
  Mic,
  MicOff,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Star,
  Clock,
  ShieldCheck,
  Plus,
  Wrench,
  Flame,
  Languages,
  Leaf,
  Award,
  ShoppingCart,
  CheckCircle2,
  Copy,
  Check,
  MessageSquarePlus,
  History,
  X,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SidebarShell } from "@/components/sidebar-shell";
import { BrandLogo } from "@/components/brand-logo";
import { RichMessage } from "@/components/rich-message";
import { useApp } from "@/components/app-context";
import { apiFetch, formatInr, setStoredToken } from "@/lib/api";

interface TraceEntry {
  toolName: string;
  statusLabel: string;
  input: Record<string, unknown>;
  outputSummary: string;
  ok: boolean;
  errorCode?: string;
  durationMs: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: string;
  toolTrace?: TraceEntry[];
  cards?: Array<{ type: string; payload: any }>;
  createdAt?: string;
}

const STARTER_CARDS = [
  {
    title: "Spicy & Under ₹300",
    prompt: "Find something spicy under 300 rupees",
    subtitle: "Fast matches with spice ≥ 3",
    icon: Flame,
    accent: "text-brand bg-brand-muted",
  },
  {
    title: "Hinglish Ordering",
    prompt: "Bhai 300 ke andar veg order karna hai",
    subtitle: "Natural mixed-language search",
    icon: Languages,
    accent: "text-sky-400 bg-sky-500/10",
  },
  {
    title: "Quick Jain Meal",
    prompt: "Find a light jain meal within 30 minutes",
    subtitle: "Verified Jain-friendly dishes",
    icon: Leaf,
    accent: "text-emerald-400 bg-emerald-500/10",
  },
  {
    title: "Top-Rated 4.5★+",
    prompt: "Only show restaurants with a 4.5-star rating or above",
    subtitle: "Highest-rated open kitchens",
    icon: Award,
    accent: "text-amber-400 bg-amber-500/10",
  },
];

const QUICK_PROMPTS = [
  "Find something spicy under 300 rupees",
  "What's in my cart?",
  "Make it two",
  "Preview my order",
  "Where is my food?",
];

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Welcome to **Twiggy Genie** — I order food strictly through your verified safety profile and live MCP tools. Ask me anything in **English** or **Hinglish**!",
};

export default function GenieWorkspacePage() {
  const router = useRouter();
  const { user, addDishToCart, refreshCart, refreshUser, showToast } = useApp();
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<Array<{ id: string; title: string; updatedAt: string }>>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [startingDemo, setStartingDemo] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const loadConversations = async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ items: Array<{ id: string; title: string; updatedAt: string }> }>(
        "/api/conversations"
      );
      setConversations(res.items || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const openConversation = async (id: string) => {
    try {
      const res = await apiFetch<{ conversation: any }>(`/api/conversations/${id}`);
      const conv = res.conversation;
      setConversationId(conv.id);
      setMessages(
        (conv.messages || []).map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          mode: m.toolMetadata?.mode,
          toolTrace: m.toolMetadata?.toolTrace,
          cards: m.toolMetadata?.cards,
        }))
      );
      setHistoryOpen(false);
    } catch (err: any) {
      showToast(err.message || "Could not load conversation", "error");
    }
  };

  const startNewChat = () => {
    setConversationId(undefined);
    setMessages([WELCOME_MSG]);
    setHistoryOpen(false);
  };

  const startInstantDemo = async () => {
    setStartingDemo(true);
    try {
      const res = await apiFetch<{ token: string }>("/api/eval/token", {
        method: "POST",
        body: JSON.stringify({
          diet: "veg",
          allergens: ["peanut"],
          city: "Bengaluru",
          budget: 500,
          name: "Demo Guest",
        }),
      });
      setStoredToken(res.token);
      await refreshUser();
      showToast("Instant demo ready — veg • no peanut • Bengaluru!");
    } catch (err: any) {
      showToast(err.message || "Could not start demo session", "error");
    } finally {
      setStartingDemo(false);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!user) {
      showToast("Sign in or click Instant Demo to chat with Genie.", "error");
      return;
    }

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await apiFetch<{
        conversationId: string;
        reply: string;
        mode: string;
        toolTrace: TraceEntry[];
        cards: Array<{ type: string; payload: any }>;
      }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, conversationId }),
      });
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: res.reply,
          mode: res.mode,
          toolTrace: res.toolTrace,
          cards: res.cards,
          createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      await refreshCart();
      void loadConversations();
    } catch (err: any) {
      showToast(err.message || "Genie encountered an error", "error");
    } finally {
      setSending(false);
    }
  };

  const confirmFromCard = async (preview: any) => {
    setConfirmingId(preview.confirmationId);
    try {
      if (preview.requiresHighValueApproval && !preview.highValueApproved) {
        await apiFetch(`/api/orders/preview/${preview.confirmationId}/approve-high-value`, {
          method: "POST",
        });
        showToast("High-value approval saved — click Confirm again to place");
        setMessages((prev) =>
          prev.map((m) => ({
            ...m,
            cards: m.cards?.map((c) =>
              c.type === "preview" && c.payload?.confirmationId === preview.confirmationId
                ? { ...c, payload: { ...c.payload, highValueApproved: true } }
                : c
            ),
          }))
        );
        return;
      }

      const placed = await apiFetch<{ orderId: string }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({ confirmationId: preview.confirmationId }),
      });
      await refreshCart();
      showToast("Simulated order placed!");
      router.push(`/orders/${placed.orderId}`);
    } catch (err: any) {
      showToast(err.message || "Could not confirm order", "error");
    } finally {
      setConfirmingId(null);
    }
  };

  const copyReply = (id: string, text: string) => {
    void navigator.clipboard.writeText(text.replace(/\*\*/g, ""));
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const toggleVoice = () => {
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) {
      showToast("Voice input is not supported in this browser.", "error");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const isEmptyChat = messages.length === 1 && messages[0]?.id === "welcome";

  return (
    <SidebarShell showCart>
      <div className="relative flex flex-col h-screen">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 border-b px-4 sm:px-6 py-3.5 bg-surface-elevated/70 backdrop-blur-xl">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold flex items-center gap-2">
              <Sparkles size={17} className="text-brand shrink-0" />
              <span className="truncate">Genie AI Workspace</span>
            </h1>
            <p className="text-[11px] text-ink-muted truncate">
              {user?.profile
                ? `${user.profile.city} • ${user.profile.diet.toUpperCase()}${user.profile.allergens.length ? ` • Excludes: ${user.profile.allergens.join(", ")}` : ""}`
                : "Order intelligently. Anywhere."}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <>
                <button
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-panel hover:bg-surface-card glass-border px-3 py-1.5 text-xs text-ink-muted hover:text-ink transition-colors"
                  title="Conversation history"
                >
                  <History size={14} />
                  <span className="hidden sm:inline">History</span>
                </button>
                <button
                  onClick={startNewChat}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-panel hover:bg-brand-muted hover:text-brand glass-border px-3 py-1.5 text-xs transition-colors"
                  title="New chat"
                >
                  <MessageSquarePlus size={14} />
                  <span className="hidden sm:inline">New</span>
                </button>
                <div className="hidden lg:flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 text-[11px] font-medium text-emerald-400">
                  <ShieldCheck size={13} /> MCP Live
                </div>
              </>
            )}

            {!user && (
              <div className="flex items-center gap-2">
                <button
                  disabled={startingDemo}
                  onClick={startInstantDemo}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-muted border border-brand/30 text-brand hover:bg-brand hover:text-white px-3.5 py-1.5 text-xs font-semibold transition-all disabled:opacity-50"
                >
                  <Zap size={13} />
                  {startingDemo ? "Starting…" : "Instant Demo"}
                </button>
                <Link
                  href="/login"
                  className="rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white shadow-glow hover:bg-brand-hover transition-all"
                >
                  Sign in
                </Link>
              </div>
            )}
          </div>
        </header>

        {/* Chat scroll area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
          {isEmptyChat && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="mx-auto max-w-2xl py-6 space-y-6"
            >
              <div className="flex flex-col items-center text-center gap-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-muted border border-brand/25 shadow-[0_0_40px_rgba(255,90,54,0.22)]">
                  <BrandLogo className="h-11 w-11" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  What are we craving today?
                </h2>
                <p className="text-xs sm:text-sm text-ink-muted max-w-md">
                  Every search, cart check, and order goes through real MCP tools with strict dietary and allergen protection.
                </p>
              </div>

              {!user && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-3xl bg-brand-muted/60 border border-brand/25 p-4 text-xs">
                  <div className="text-center sm:text-left">
                    <div className="font-semibold text-ink">Try Genie immediately — no signup needed</div>
                    <div className="text-ink-muted mt-0.5">
                      Creates an isolated Bengaluru veg • peanut-free session in 1 click.
                    </div>
                  </div>
                  <button
                    disabled={startingDemo}
                    onClick={startInstantDemo}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-brand hover:bg-brand-hover px-4 py-2 text-xs font-semibold text-white shadow-glow transition-all disabled:opacity-50"
                  >
                    <Zap size={13} /> {startingDemo ? "Launching…" : "Start Instant Demo"}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_CARDS.map(({ title, prompt, subtitle, icon: Icon, accent }) => (
                  <button
                    key={title}
                    onClick={() => void sendMessage(prompt)}
                    className="group text-left rounded-3xl bg-surface-card glass-border p-4 hover:border-brand/45 hover:-translate-y-0.5 transition-all shadow-sm space-y-2"
                  >
                    <div className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl ${accent}`}>
                      <Icon size={17} />
                    </div>
                    <div className="font-semibold text-sm group-hover:text-brand transition-colors">
                      {title}
                    </div>
                    <div className="text-[11px] text-ink-muted">{subtitle}</div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {!isEmptyChat &&
            messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                <div className={`flex items-start gap-2.5 max-w-2xl ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                  {msg.role === "assistant" && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-brand-muted border border-brand/25">
                      <Sparkles size={14} className="text-brand" />
                    </div>
                  )}

                  <div className="space-y-1 min-w-0">
                    <div
                      className={`rounded-3xl px-5 py-3.5 text-sm ${
                        msg.role === "user"
                          ? "bg-brand text-white shadow-glow rounded-br-md"
                          : "bg-surface-card glass-border text-ink rounded-bl-md"
                      }`}
                    >
                      <RichMessage content={msg.content} isUser={msg.role === "user"} />
                    </div>

                    <div
                      className={`flex items-center gap-3 px-2 text-[10px] text-ink-muted ${
                        msg.role === "user" ? "justify-end" : ""
                      }`}
                    >
                      {msg.createdAt && <span>{msg.createdAt}</span>}
                      {msg.role === "assistant" && (
                        <button
                          onClick={() => copyReply(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-brand transition-colors"
                        >
                          {copiedId === msg.id ? <Check size={10} /> : <Copy size={10} />}
                          {copiedId === msg.id ? "Copied" : "Copy"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Embedded Rich Cards */}
                {msg.cards?.map((card, i) => {
                  if (card.type === "restaurants" && card.payload?.items?.length > 0) {
                    return (
                      <div key={i} className="mt-3 ml-10 grid w-full max-w-2xl grid-cols-1 sm:grid-cols-2 gap-3">
                        {card.payload.items.slice(0, 4).map((r: any) => (
                          <div
                            key={r.id}
                            className="rounded-3xl bg-surface-card glass-border p-4 flex flex-col justify-between gap-3 hover:border-brand/40 transition-colors"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/restaurants/${r.id}`}
                                  className="font-semibold text-sm hover:text-brand transition-colors"
                                >
                                  {r.name}
                                </Link>
                                <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                                  <Star size={11} fill="currentColor" /> {r.rating}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                                <span>{r.cuisine}</span>
                                <span>•</span>
                                <span className="flex items-center gap-1">
                                  <Clock size={11} /> ~{r.etaMinutes} min
                                </span>
                              </div>
                            </div>
                            {r.matchingDishes?.[0] && (
                              <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-panel px-3 py-2">
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-medium">
                                    {r.matchingDishes[0].name}
                                  </div>
                                  <div className="text-[11px] text-brand font-semibold">
                                    {formatInr(r.matchingDishes[0].priceRupees)}
                                  </div>
                                </div>
                                <button
                                  onClick={() => void addDishToCart(r.matchingDishes[0].id)}
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover transition-colors"
                                  title="Add to cart"
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  }

                  if (card.type === "cart" && card.payload) {
                    return (
                      <div
                        key={i}
                        className="mt-3 ml-10 w-full max-w-md rounded-3xl bg-surface-card glass-border p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="flex items-center gap-1.5 text-brand">
                            <ShoppingCart size={14} /> Your Cart
                          </span>
                          <span className="text-ink-muted">
                            {card.payload.itemCount ?? 0} item(s)
                          </span>
                        </div>
                        {(card.payload.items || []).map((item: any) => (
                          <div key={item.id} className="flex justify-between text-xs">
                            <span>
                              {item.quantity} × {item.name}
                            </span>
                            <span className="font-semibold">{formatInr(item.lineTotalRupees)}</span>
                          </div>
                        ))}
                        {card.payload.itemCount > 0 && (
                          <div className="flex justify-between border-t pt-2 text-sm font-bold">
                            <span>Total</span>
                            <span className="text-brand">{formatInr(card.payload.totalRupees)}</span>
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (card.type === "preview" && card.payload) {
                    const p = card.payload;
                    const busy = confirmingId === p.confirmationId;
                    return (
                      <div
                        key={i}
                        className="mt-3 ml-10 w-full max-w-md rounded-3xl bg-brand-muted/70 border border-brand/30 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-brand">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 size={14} /> Order Preview Ready
                          </span>
                          <span>~{p.etaMinutes} min ETA</span>
                        </div>
                        <div className="text-xs text-ink-muted">
                          {p.restaurant?.name} • {p.items?.length} item(s)
                        </div>
                        <div className="flex justify-between border-t border-brand/20 pt-2 text-sm font-bold">
                          <span>Authoritative Total</span>
                          <span className="text-brand">{formatInr(p.totalRupees)}</span>
                        </div>
                        <button
                          disabled={busy}
                          onClick={() => void confirmFromCard(p)}
                          className={`w-full rounded-full py-2.5 text-xs font-semibold transition-all disabled:opacity-50 ${
                            p.requiresHighValueApproval && !p.highValueApproved
                              ? "bg-amber-500 text-black hover:bg-amber-400"
                              : "bg-brand text-white hover:bg-brand-hover shadow-glow"
                          }`}
                        >
                          {busy
                            ? "Processing…"
                            : p.requiresHighValueApproval && !p.highValueApproved
                              ? "Approve High-Value Order (> ₹2,000)"
                              : "Confirm & Place Simulated Order"}
                        </button>
                      </div>
                    );
                  }

                  if (card.type === "order" && card.payload) {
                    const oid = card.payload.orderId ?? card.payload.id;
                    return (
                      <Link
                        key={i}
                        href={`/orders/${oid}`}
                        className="mt-3 ml-10 flex items-center justify-between gap-4 w-full max-w-md rounded-3xl bg-surface-card glass-border p-4 hover:border-brand/50 transition-colors"
                      >
                        <div>
                          <div className="text-[11px] text-ink-muted">Simulated Order</div>
                          <div className="font-semibold text-sm">{card.payload.status}</div>
                          <div className="text-xs text-ink-muted mt-0.5">
                            Total {formatInr(card.payload.totalRupees ?? 0)} • ETA ~{card.payload.etaMinutes} min
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
                          Track →
                        </span>
                      </Link>
                    );
                  }

                  return null;
                })}

                {/* Expandable MCP Tool Trace */}
                {msg.toolTrace && msg.toolTrace.length > 0 && (
                  <div className="mt-2 ml-10 max-w-2xl">
                    <button
                      onClick={() =>
                        setExpandedTraceId((prev) => (prev === msg.id ? null : msg.id))
                      }
                      className="flex items-center gap-1.5 text-[11px] text-ink-muted hover:text-brand transition-colors"
                    >
                      <Wrench size={12} />
                      <span>
                        {msg.toolTrace.length} MCP tool call(s) • {msg.mode}
                      </span>
                      {expandedTraceId === msg.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>

                    {expandedTraceId === msg.id && (
                      <div className="mt-2 rounded-2xl bg-surface-panel p-3 space-y-2 text-[11px] font-mono">
                        {msg.toolTrace.map((t, idx) => (
                          <div key={idx} className="border-b last:border-b-0 pb-2 last:pb-0">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-brand">{t.toolName}</span>
                              <span className={t.ok ? "text-emerald-400" : "text-red-400"}>
                                {t.ok ? "OK" : t.errorCode} • {t.durationMs}ms
                              </span>
                            </div>
                            <div className="text-ink-muted mt-0.5">{t.outputSummary}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-ink-muted px-2 ml-10">
              <Sparkles size={14} className="animate-pulse text-brand" />
              Calling MCP tools & verifying safety rules…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick prompts + Input bar */}
        <div className="border-t bg-surface-elevated/80 backdrop-blur px-4 sm:px-6 py-4 space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                onClick={() => void sendMessage(chip)}
                className="shrink-0 rounded-full bg-surface-panel hover:bg-brand-muted hover:text-brand px-3.5 py-1.5 text-xs text-ink-muted transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 rounded-full bg-surface-card glass-border pl-4 pr-2 py-2 shadow-sm focus-within:border-brand/60 transition-colors"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Genie in English or Hinglish… e.g. 'spicy veg under 300'"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-ink-muted"
            />
            <button
              type="button"
              onClick={toggleVoice}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                listening ? "bg-red-500 text-white" : "hover:bg-surface-panel text-ink-muted"
              }`}
              title="Voice input"
            >
              {listening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover shadow-glow transition-all disabled:opacity-40"
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </div>

        {/* Conversation History Drawer */}
        <AnimatePresence>
          {historyOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 bg-black/50 backdrop-blur-sm flex justify-start"
              onClick={() => setHistoryOpen(false)}
            >
              <motion.div
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
                className="w-72 h-full bg-surface-elevated border-r p-4 flex flex-col gap-4 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">Chat History</span>
                  <button
                    onClick={() => setHistoryOpen(false)}
                    className="rounded-full p-1.5 hover:bg-surface-panel"
                  >
                    <X size={15} />
                  </button>
                </div>
                <button
                  onClick={startNewChat}
                  className="w-full flex items-center justify-center gap-2 rounded-full bg-brand text-white py-2 text-xs font-semibold shadow-glow"
                >
                  <MessageSquarePlus size={14} /> New Chat
                </button>
                <div className="flex-1 overflow-y-auto space-y-1.5">
                  {conversations.length === 0 ? (
                    <p className="text-xs text-ink-muted text-center py-8">
                      No saved chats yet.
                    </p>
                  ) : (
                    conversations.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => void openConversation(c.id)}
                        className={`w-full text-left rounded-2xl px-3 py-2.5 text-xs transition-colors truncate ${
                          conversationId === c.id
                            ? "bg-brand-muted text-brand font-semibold"
                            : "hover:bg-surface-panel text-ink-muted hover:text-ink"
                        }`}
                      >
                        {c.title}
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </SidebarShell>
  );
}
