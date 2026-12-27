"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Headphones,
  Loader2,
  MessageCircle,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import { getVisitorId } from "@/lib/analytics";
import { cn, formatBDT, safeImageSrc } from "@/lib/utils";

const QUICK_PROMPTS = [
  "Sweater stock & colours?",
  "Delivery charge koto?",
  "How do I place an order?",
  "Return policy?",
];

function renderCleanText(text) {
  const value = String(text || "");
  const segments = value.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function getStatusMeta(status) {
  switch (status) {
    case "human_active":
      return {
        label: "Live Support Agent",
        dot: "bg-emerald-400",
        note: "A human support agent has joined this chat.",
      };
    case "needs_human":
      return {
        label: "Support Team Notified",
        dot: "bg-amber-300",
        note: "Our support team has been alerted and will follow up shortly.",
      };
    default:
      return {
        label: "Support 24 Hours",
        dot: "bg-emerald-400",
        note: "",
      };
  }
}

export function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [sending, setSending] = useState(false);
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const loadedRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const forceScrollNextRef = useRef(true);

  const loadSession = useCallback(async ({ silent = false } = {}) => {
    const visitorId = getVisitorId();
    if (!visitorId) return;
    if (!silent) {
      setLoadingSession(true);
      setError("");
    }
    try {
      const response = await fetch(
        `/api/backend/chat/session?visitorId=${encodeURIComponent(visitorId)}`,
        {
          method: "GET",
          headers: { "X-Visitor-Id": visitorId },
          cache: "no-store",
        }
      );
      const envelope = await response.json();
      if (envelope?.success && envelope?.data) {
        setSession(envelope.data.session || null);
        setMessages(Array.isArray(envelope.data.messages) ? envelope.data.messages : []);
        loadedRef.current = true;
      } else if (!silent) {
        setError(envelope?.message || "Unable to connect to support chat right now.");
      }
    } catch {
      if (!silent) {
        setError("Connection issue. Please try again in a moment.");
      }
    } finally {
      if (!silent) setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!loadedRef.current) {
      loadSession();
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, loadSession]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadSession({ silent: true });
      }
    }, 10000);
    return () => window.clearInterval(interval);
  }, [open, loadSession]);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (!el) return;
    if (forceScrollNextRef.current || isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      forceScrollNextRef.current = false;
    }
  }, [open, messages, sending]);

  const handleChatScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 90;
  };

  const sendMessage = useCallback(
    async (rawText) => {
      const text = String(rawText ?? input).trim();
      if (!text || sending) return;
      const visitorId = getVisitorId();
      if (!visitorId) return;

      const optimisticId = `temp-${Date.now()}`;
      forceScrollNextRef.current = true;
      setInput("");
      setError("");
      setSending(true);
      setMessages((prev) => [
        ...prev,
        {
          _id: optimisticId,
          sender: "customer",
          senderName: "You",
          text,
          createdAt: new Date().toISOString(),
        },
      ]);

      try {
        const response = await fetch("/api/backend/chat/message", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Visitor-Id": visitorId,
          },
          body: JSON.stringify({ visitorId, message: text }),
        });
        const envelope = await response.json();
        if (!envelope?.success || !envelope?.data) {
          throw new Error(envelope?.message || "Could not send message.");
        }
        setSession(envelope.data.session || null);
        setMessages((prev) => {
          const withoutTemp = prev.filter((item) => item._id !== optimisticId);
          const next = [...withoutTemp];
          if (envelope.data.customerMessage) {
            next.push(envelope.data.customerMessage);
          }
          if (envelope.data.replyMessage) {
            next.push(envelope.data.replyMessage);
          }
          return next;
        });
      } catch (err) {
        setMessages((prev) => prev.filter((item) => item._id !== optimisticId));
        setInput(text);
        setError(err?.message || "Could not send your message. Please try again.");
      } finally {
        setSending(false);
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
    },
    [input, sending]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  const statusMeta = getStatusMeta(session?.status);
  const showQuickPrompts = messages.length <= 1 && !loadingSession;

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {open && (
        <section
          role="dialog"
          aria-label="BERA Customer Support Chat"
          data-testid="support-chat-dialog"
          className="mb-3 flex h-[min(560px,calc(100vh-6.5rem))] w-[min(385px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[#800000]/15 bg-white shadow-[0_24px_70px_-20px_rgba(61,0,0,0.38)]"
        >
          <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#5a0000] via-[#800000] to-[#690000] px-4 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl border border-[#C9A24B]/50 bg-white/10">
                {session?.status === "human_active" ? (
                  <UserCheck className="size-5 text-[#F2D58B]" />
                ) : (
                  <Headphones className="size-5 text-[#F2D58B]" />
                )}
                <span
                  className={cn(
                    "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-[#690000]",
                    statusMeta.dot
                  )}
                />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-serif text-[15px] font-semibold tracking-tight text-white">
                  BERA Support
                </h2>
                <p className="flex items-center gap-1.5 text-[11px] text-white/85">
                  <span className="truncate">{statusMeta.label}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support chat"
              className="rounded-xl p-1.5 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="size-5" />
            </button>
          </header>

          {statusMeta.note && (
            <div className="border-b border-amber-200/70 bg-amber-50/90 px-4 py-2 text-[11px] font-medium text-amber-900">
              {statusMeta.note}
            </div>
          )}

          <div
            ref={scrollRef}
            onScroll={handleChatScroll}
            className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain bg-[#FAF7F5] px-4 py-4 scroll-smooth"
          >
            {loadingSession ? (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-ink-500">
                <Loader2 className="size-4 animate-spin text-[#800000]" />
                <span>Connecting to BERA Support...</span>
              </div>
            ) : (
              messages.map((msg) => {
                const isCustomer = msg.sender === "customer";
                const isAdmin = msg.sender === "admin";
                const suggested = Array.isArray(msg.suggestedProducts)
                  ? msg.suggestedProducts
                  : [];

                return (
                  <div
                    key={msg._id}
                    className={cn(
                      "flex flex-col gap-1.5",
                      isCustomer ? "items-end" : "items-start"
                    )}
                  >
                    <span className="px-1 text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                      {isCustomer
                        ? "You"
                        : isAdmin
                        ? msg.senderName || "BERA Support Team"
                        : "BERA Support"}
                    </span>
                    <div
                      className={cn(
                        "max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs",
                        isCustomer
                          ? "rounded-br-md bg-[#800000] text-white"
                          : isAdmin
                          ? "rounded-bl-md border border-[#C9A24B]/45 bg-[#FFFDF8] text-ink-800"
                          : "rounded-bl-md border border-ink-200/80 bg-white text-ink-800"
                      )}
                    >
                      {renderCleanText(msg.text)}
                    </div>

                    {msg.escalated && (
                      <div className="flex max-w-[88%] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                        <AlertCircle className="size-3.5 shrink-0" />
                        <span>Flagged for our human support team</span>
                      </div>
                    )}

                    {suggested.length > 0 && (
                      <div className="mt-1 grid w-full max-w-[92%] gap-2">
                        {suggested.map((prod) => (
                          <Link
                            key={prod.slug || prod.productId}
                            href={`/products/${prod.slug}`}
                            onClick={() => setOpen(false)}
                            className="group flex items-center gap-2.5 rounded-2xl border border-ink-200/80 bg-white p-2 shadow-xs transition-all hover:border-[#800000]/40 hover:shadow-sm"
                          >
                            <Image
                              src={safeImageSrc(prod.image)}
                              alt={prod.name || prod.title || "Product"}
                              width={48}
                              height={48}
                              unoptimized
                              className="size-12 shrink-0 rounded-xl object-cover bg-ink-100"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-ink-900 group-hover:text-[#800000]">
                                {prod.name || prod.title}
                              </p>
                              <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                                <span className="font-bold text-[#800000]">
                                  {formatBDT(prod.price)}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                                    prod.inStock
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-rose-50 text-rose-700"
                                  )}
                                >
                                  {prod.inStock ? "In Stock" : "Out of Stock"}
                                </span>
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-[#800000]/8 px-2 py-1 text-[10px] font-semibold text-[#800000] transition-colors group-hover:bg-[#800000] group-hover:text-white">
                              View
                              <ArrowRight className="size-3" />
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {showQuickPrompts && (
              <div className="pt-1">
                <p className="mb-2 text-[11px] font-semibold text-ink-500">
                  Quick questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      disabled={sending}
                      className="rounded-full border border-[#800000]/20 bg-white px-3 py-1.5 text-[11px] font-medium text-[#800000] transition-colors hover:border-[#800000] hover:bg-[#800000] hover:text-white disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sending && (
              <div className="flex items-start gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-ink-200/80 bg-white px-3.5 py-2.5 text-xs text-ink-500 shadow-xs">
                  <Loader2 className="size-3.5 animate-spin text-[#800000]" />
                  <span>BERA Support is typing...</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-[11px] font-medium text-rose-700">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="border-t border-ink-200/80 bg-white px-3 py-2.5"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-ink-200 bg-[#FAF7F5] px-3 py-1.5 focus-within:border-[#800000]/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#800000]/10">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about stock, colours, sizes, delivery..."
                maxLength={1000}
                disabled={sending}
                aria-label="Message BERA support"
                className="flex-1 bg-transparent py-1 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#800000] text-white transition-all hover:bg-[#660000] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-ink-400">
              Live store stock & guidance • Orders are placed directly on the product page
            </p>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        data-testid="support-chat-launcher"
        aria-label={open ? "Close BERA Support Chat" : "Open BERA Support Chat"}
        aria-expanded={open}
        className={cn(
          "group ml-auto flex items-center gap-2.5 rounded-full border-2 border-[#C9A24B]/70 bg-gradient-to-br from-[#800000] to-[#560000] px-4 py-3 text-white shadow-[0_14px_34px_-10px_rgba(128,0,0,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-10px_rgba(201,162,75,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B] focus-visible:ring-offset-2",
          open && "px-3.5"
        )}
      >
        {open ? (
          <X className="size-5 text-white" />
        ) : (
          <>
            <span className="relative flex size-5 items-center justify-center">
              <MessageCircle className="size-5 text-[#F2D58B] transition-transform group-hover:scale-110" />
              <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-emerald-400 ring-2 ring-[#800000]" />
            </span>
            <span className="hidden text-xs font-semibold tracking-wide sm:inline">
              Chat with us
            </span>
          </>
        )}
      </button>
    </div>
  );
}
