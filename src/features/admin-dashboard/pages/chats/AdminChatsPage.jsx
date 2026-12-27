"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { PageHeading } from "@/components/ui/section-heading";
import { cn, formatBDT, formatDateTime, timeAgo } from "@/lib/utils";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "needs_human", label: "Needs Attention" },
  { key: "ai_active", label: "AI Active" },
  { key: "human_active", label: "Human Active" },
  { key: "resolved", label: "Resolved" },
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

function statusBadge(status) {
  switch (status) {
    case "needs_human":
      return { label: "Needs Attention", tone: "warning" };
    case "human_active":
      return { label: "Human Active", tone: "info" };
    case "resolved":
      return { label: "Resolved", tone: "success" };
    default:
      return { label: "AI Active", tone: "neutral" };
  }
}

export default function AdminChatsPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [sessions, setSessions] = useState([]);
  const [needsHumanCount, setNeedsHumanCount] = useState(0);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  const [selectedId, setSelectedId] = useState(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchSessions = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
      status: statusFilter,
    });
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/backend/chat/admin/sessions?${params.toString()}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((envelope) => {
        if (cancelled) return;
        if (!envelope?.success) {
          throw new Error(envelope?.message || "Failed to load support chats.");
        }
        const list = Array.isArray(envelope.data?.sessions) ? envelope.data.sessions : [];
        setSessions(list);
        setNeedsHumanCount(Number(envelope.data?.needsHumanCount || 0));
        if (envelope.data?.pagination) {
          setPagination(envelope.data.pagination);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err?.message || "Could not load support chats.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, search, reloadKey]);

  const loadThread = useCallback(async (sessionId) => {
    if (!sessionId) return;
    setSelectedId(sessionId);
    setLoadingThread(true);
    try {
      const response = await fetch(`/api/backend/chat/admin/sessions/${sessionId}`, {
        cache: "no-store",
      });
      const envelope = await response.json();
      if (!envelope?.success || !envelope?.data) {
        throw new Error(envelope?.message || "Could not load chat transcript.");
      }
      setActiveSession(envelope.data.session || null);
      setMessages(Array.isArray(envelope.data.messages) ? envelope.data.messages : []);
      setSessions((prev) =>
        prev.map((item) =>
          item._id === sessionId ? { ...item, unreadByAdmin: 0 } : item
        )
      );
    } catch (err) {
      toast.error(err?.message || "Failed to load conversation.");
    } finally {
      setLoadingThread(false);
    }
  }, []);

  const handleSendReply = async (event) => {
    event.preventDefault();
    const clean = replyText.trim();
    if (!clean || !selectedId || sendingReply) return;
    setSendingReply(true);
    try {
      const response = await fetch(`/api/backend/chat/admin/sessions/${selectedId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean }),
      });
      const envelope = await response.json();
      if (!envelope?.success || !envelope?.data) {
        throw new Error(envelope?.message || "Could not send reply.");
      }
      setReplyText("");
      setActiveSession(envelope.data.session);
      if (envelope.data.message) {
        setMessages((prev) => [...prev, envelope.data.message]);
      }
      toast.success("Reply sent. AI auto-reply is paused on this chat.");
      fetchSessions();
    } catch (err) {
      toast.error(err?.message || "Could not send reply.");
    } finally {
      setSendingReply(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    if (!selectedId || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const response = await fetch(`/api/backend/chat/admin/sessions/${selectedId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const envelope = await response.json();
      if (!envelope?.success || !envelope?.data) {
        throw new Error(envelope?.message || "Could not update chat status.");
      }
      setActiveSession(envelope.data);
      const label =
        nextStatus === "ai_active"
          ? "Handed back to AI assistant."
          : nextStatus === "human_active"
          ? "Chat taken over by human support."
          : "Chat marked as resolved.";
      toast.success(label);
      fetchSessions();
    } catch (err) {
      toast.error(err?.message || "Could not update status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading
          title="Support Chats"
          description="Monitor AI assistant conversations, handle escalated customer issues, and take over live chats."
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            fetchSessions();
            if (selectedId) loadThread(selectedId);
          }}
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? "bg-[#800000] text-white shadow-xs"
                    : "border border-ink-200 bg-white text-ink-600 hover:border-[#800000]/40 hover:text-[#800000]"
                )}
              >
                <span>{tab.label}</span>
                {tab.key === "needs_human" && needsHumanCount > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                      active ? "bg-[#C9A24B] text-[#1b1b23]" : "bg-amber-100 text-amber-800"
                    )}
                  >
                    {needsHumanCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search customer, phone, message..."
            className="pl-10"
            aria-label="Search support chats"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card className="flex flex-col overflow-hidden">
          <div className="border-b border-ink-100 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              Conversations ({pagination.total})
            </p>
          </div>

          <div className="divide-y divide-ink-100">
            {loadingList ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-500">
                <Loader2 className="size-4 animate-spin text-[#800000]" />
                Loading chats...
              </div>
            ) : sessions.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <MessageSquare className="mx-auto size-8 text-ink-300" />
                <p className="mt-2 text-sm font-semibold text-ink-800">No conversations yet</p>
                <p className="mt-1 text-xs text-ink-500">
                  Customer chats from the storefront widget will appear here automatically.
                </p>
              </div>
            ) : (
              sessions.map((item) => {
                const badge = statusBadge(item.status);
                const selected = item._id === selectedId;
                const displayName =
                  item.user?.name || item.customerName || "Guest Visitor";
                const contact =
                  item.customerPhone || item.user?.phone || item.customerEmail || item.user?.email || "";

                return (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => loadThread(item._id)}
                    className={cn(
                      "w-full px-4 py-3.5 text-left transition-colors hover:bg-ink-50/70",
                      selected && "bg-[#800000]/[0.05]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-ink-900">
                            {displayName}
                          </span>
                          {item.unreadByAdmin > 0 && (
                            <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#800000] text-[10px] font-bold text-white">
                              {item.unreadByAdmin}
                            </span>
                          )}
                        </div>
                        {contact && (
                          <p className="truncate text-[11px] text-ink-500">{contact}</p>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-ink-400">
                        {timeAgo(item.lastMessageAt)}
                      </span>
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs text-ink-600">
                      {item.lastMessagePreview || "New conversation"}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                      {item.escalationReason && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                          <AlertTriangle className="size-3" />
                          Escalated
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-auto border-t border-ink-100 px-4 py-3">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onChange={setPage}
              />
            </div>
          )}
        </Card>

        <Card className="flex min-h-[540px] flex-col overflow-hidden">
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-[#800000]/10 text-[#800000]">
                <MessageSquare className="size-6" />
              </div>
              <h3 className="mt-4 font-serif text-lg font-semibold text-ink-900">
                Select a conversation
              </h3>
              <p className="mt-1 max-w-sm text-xs text-ink-500">
                Inspect AI replies, review escalated complaints, or reply manually to take over any customer chat.
              </p>
            </div>
          ) : loadingThread ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-xs text-ink-500">
              <Loader2 className="size-4 animate-spin text-[#800000]" />
              Loading conversation...
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-ink-900">
                      {activeSession?.user?.name || activeSession?.customerName || "Guest Visitor"}
                    </h3>
                    {activeSession && (
                      <Badge tone={statusBadge(activeSession.status).tone}>
                        {statusBadge(activeSession.status).label}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {activeSession?.customerPhone ||
                      activeSession?.user?.phone ||
                      activeSession?.customerEmail ||
                      activeSession?.user?.email ||
                      `Visitor ${String(activeSession?.visitorId || "").slice(0, 10)}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeSession?.status !== "human_active" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={updatingStatus}
                      onClick={() => handleStatusChange("human_active")}
                    >
                      <UserCheck className="size-3.5" />
                      Take Over
                    </Button>
                  )}
                  {activeSession?.status !== "ai_active" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={updatingStatus}
                      onClick={() => handleStatusChange("ai_active")}
                    >
                      <Bot className="size-3.5" />
                      Hand back to AI
                    </Button>
                  )}
                  {activeSession?.status !== "resolved" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={updatingStatus}
                      onClick={() => handleStatusChange("resolved")}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Resolve
                    </Button>
                  )}
                </div>
              </div>

              {activeSession?.escalationReason && (
                <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-semibold">Escalation reason: </span>
                    {activeSession.escalationReason}
                  </div>
                </div>
              )}

              <div className="flex-1 space-y-3.5 overflow-y-auto bg-[#FAF7F5] px-5 py-4">
                {messages.map((msg) => {
                  const isCustomer = msg.sender === "customer";
                  const isAdmin = msg.sender === "admin";
                  return (
                    <div
                      key={msg._id}
                      className={cn(
                        "flex flex-col gap-1",
                        isCustomer ? "items-start" : "items-end"
                      )}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                        {isCustomer
                          ? msg.senderName || "Customer"
                          : isAdmin
                          ? `${msg.senderName || "Admin"} (Human)`
                          : "BERA AI Assistant"}{" "}
                        • {formatDateTime(msg.createdAt)}
                      </span>
                      <div
                        className={cn(
                          "max-w-[82%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs",
                          isCustomer
                            ? "rounded-bl-md border border-ink-200 bg-white text-ink-800"
                            : isAdmin
                            ? "rounded-br-md bg-[#800000] text-white"
                            : "rounded-br-md border border-[#C9A24B]/40 bg-[#FFFDF7] text-ink-800"
                        )}
                      >
                        {renderCleanText(msg.text)}
                      </div>

                      {Array.isArray(msg.suggestedProducts) && msg.suggestedProducts.length > 0 && (
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {msg.suggestedProducts.map((p) => (
                            <span
                              key={p.slug || p.productId}
                              className="rounded-lg border border-ink-200 bg-white px-2 py-1 text-[11px] font-medium text-ink-700"
                            >
                              {p.name || p.title} ({formatBDT(p.price)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSendReply}
                className="border-t border-ink-100 bg-white px-4 py-3"
              >
                <div className="flex items-center gap-2">
                  <Input
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    placeholder="Write a manual reply (this pauses AI for this customer)..."
                    disabled={sendingReply}
                    aria-label="Admin reply message"
                  />
                  <Button type="submit" disabled={sendingReply || !replyText.trim()}>
                    {sendingReply ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    Reply
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
