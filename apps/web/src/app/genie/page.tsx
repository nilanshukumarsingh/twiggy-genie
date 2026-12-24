"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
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
} from "lucide-react";
import { motion } from "framer-motion";
import { SidebarShell } from "@/components/sidebar-shell";
import { useApp } from "@/components/app-context";
import { apiFetch, formatInr } from "@/lib/api";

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
}

const QUICK_PROMPTS = [
  "Find something spicy under 300 rupees",
  "Bhai 300 ke andar veg order karna hai",
  "What's in my cart?",
  "Preview my order",
  "Where is my food?",
];

export default function GenieWorkspacePage() {
  const { user, addDishToCart, refreshCart, showToast } = useApp();
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Welcome to **Twiggy Genie** — I order food strictly through your verified safety profile and live MCP tools. Tell me what you're craving (English or Hinglish)!",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!user) {
      showToast("Please sign in to chat with Genie and place orders.", "error");
      return;
    }

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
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
        },
      ]);
      await refreshCart();
    } catch (err: any) {
      showToast(err.message || "Genie encountered an error", "error");
    } finally {
      setSending(false);
    }
  };

  const toggleVoice = () => {
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) {
      showToast("Voice input is not supported in this browser. Please type instead.", "error");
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

  return (
    <SidebarShell showCart>
      <div className="flex flex-col h-screen">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4 border-b px-6 py-4 bg-surface-elevated/60 backdrop-blur">
          <div>
            <h1 className="text-lg font-semibold flex items-center gap-2">
              <Sparkles size={18} className="text-brand" />
              Genie AI Workspace
            </h1>
            <p className="text-xs text-ink-muted">
              {user?.profile
                ? `${user.profile.city} • ${user.profile.diet.toUpperCase()}${user.profile.allergens.length ? ` • Excludes: ${user.profile.allergens.join(", ")}` : ""}`
                : "Order intelligently. Anywhere."}
            </p>
          </div>
          {!user ? (
            <Link
              href="/login"
              className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white shadow-glow hover:bg-brand-hover transition-all"
            >
              Sign in
            </Link>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 text-[11px] font-medium text-emerald-400">
              <ShieldCheck size={14} /> MCP Connected
            </div>
          )}
        </header>

        {/* Chat scroll area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-2xl rounded-3xl px-5 py-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-brand text-white shadow-glow rounded-br-md"
                    : "bg-surface-card glass-border text-ink rounded-bl-md"
                }`}
              >
                {msg.content}
              </div>

              {/* Embedded Rich Cards (inspired by reference screenshot 2) */}
              {msg.cards?.map((card, i) => {
                if (card.type === "restaurants" && card.payload?.items?.length > 0) {
                  return (
                    <div key={i} className="mt-3 grid w-full max-w-2xl grid-cols-1 sm:grid-cols-2 gap-3">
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

                if (card.type === "order" && card.payload) {
                  const oid = card.payload.orderId ?? card.payload.id;
                  return (
                    <Link
                      key={i}
                      href={`/orders/${oid}`}
                      className="mt-3 flex items-center justify-between gap-4 w-full max-w-md rounded-3xl bg-surface-card glass-border p-4 hover:border-brand/50 transition-colors"
                    >
                      <div>
                        <div className="text-xs text-ink-muted">Simulated Order</div>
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
                <div className="mt-2 max-w-2xl">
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
            <div className="flex items-center gap-2 text-xs text-ink-muted px-2">
              <Sparkles size={14} className="animate-pulse text-brand" />
              Calling MCP tools & verifying safety rules…
            </div>
          )}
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
      </div>
    </SidebarShell>
  );
}
