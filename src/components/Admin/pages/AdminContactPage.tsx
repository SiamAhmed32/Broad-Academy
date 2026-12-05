"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Archive,
  CheckCircle2,
  Eye,
  Inbox,
  Mail,
  MessageSquareReply,
  RotateCcw,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminEmpty,
  AdminInput,
  AdminLoading,
  AdminPageHeader,
  AdminPagination,
  AdminSelect,
  AdminTextarea,
  type AdminPaginationMeta,
  useAdminToast,
} from "@/components/Admin";
import Modal from "@/components/reusables/Modal";
import { adminFetch, formatAdminDate } from "@/lib/admin/client";

type MessageStatus = "NEW" | "READ" | "ARCHIVED";

type Message = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  subject: string;
  message: string;
  source: string;
  status: MessageStatus;
  replyMessage: string | null;
  repliedAt: string | null;
  createdAt: string;
};

const statusVariant = {
  NEW: "info" as const,
  READ: "muted" as const,
  ARCHIVED: "warning" as const,
};

const statusLabel = {
  NEW: "Unread",
  READ: "Read",
  ARCHIVED: "Archived",
};

const PAGE_SIZE = 10;

const emptyPagination: AdminPaginationMeta = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
};

export default function AdminContactPage() {
  const shouldReduceMotion = useReducedMotion();
  const [cachedMessages, setCachedMessages] = useState<Message[] | null>(null);
  const [remoteMessages, setRemoteMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [remotePagination, setRemotePagination] = useState(emptyPagination);
  const [counts, setCounts] = useState({ NEW: 0, READ: 0, ARCHIVED: 0 });
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const { showToast } = useAdminToast();
  const lastSearchRef = useRef("");

  const applyInitialResponse = useCallback(
    (res: Awaited<ReturnType<typeof adminFetch<{
      messages: Message[];
      counts: typeof counts;
      pagination: AdminPaginationMeta;
    }>>>) => {
      if (res.success && res.data) {
        setCounts(res.data.counts);
        if (res.data.pagination.total <= res.data.messages.length) {
          setCachedMessages(res.data.messages);
        } else {
          setCachedMessages(null);
          setRemoteMessages(res.data.messages.slice(0, PAGE_SIZE));
          setRemotePagination({
            ...res.data.pagination,
            limit: PAGE_SIZE,
            totalPages: Math.max(1, Math.ceil(res.data.pagination.total / PAGE_SIZE)),
          });
        }
        setHasLoaded(true);
      }
      setLoading(false);
    },
    [],
  );

  const loadInitial = useCallback(async (signal?: AbortSignal) => {
    const res = await adminFetch<{
      messages: Message[];
      counts: typeof counts;
      pagination: AdminPaginationMeta;
    }>("/api/admin/contact?page=1&limit=100&sort=newest", { signal });

    if (!signal?.aborted) applyInitialResponse(res);
  }, [applyInitialResponse]);

  const loadRemoteMessages = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      sort,
    });
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);

    const res = await adminFetch<{
      messages: Message[];
      counts: typeof counts;
      pagination: AdminPaginationMeta;
    }>(`/api/admin/contact?${params}`, { signal });

    if (signal?.aborted) return;
    if (res.success && res.data) {
      setRemoteMessages(res.data.messages);
      setCounts(res.data.counts);
      setRemotePagination(res.data.pagination);
      setHasLoaded(true);
    }
    setLoading(false);
  }, [page, search, sort, status]);

  const reloadMessages = useCallback(async () => {
    if (cachedMessages !== null) {
      await loadInitial();
    } else {
      await loadRemoteMessages();
    }
  }, [cachedMessages, loadInitial, loadRemoteMessages]);

  useEffect(() => {
    const controller = new AbortController();
    void adminFetch<{
      messages: Message[];
      counts: typeof counts;
      pagination: AdminPaginationMeta;
    }>("/api/admin/contact?page=1&limit=100&sort=newest", { signal: controller.signal }).then(
      (res) => {
        if (!controller.signal.aborted) applyInitialResponse(res);
      },
    );
    return () => controller.abort();
  }, [applyInitialResponse]);

  useEffect(() => {
    if (!hasLoaded || cachedMessages !== null) return;
    const controller = new AbortController();
    const searchChanged = search !== lastSearchRef.current;
    const timer = setTimeout(() => {
      lastSearchRef.current = search;
      void loadRemoteMessages(controller.signal);
    }, searchChanged ? 180 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cachedMessages, hasLoaded, loadRemoteMessages, search]);

  const localResult = useMemo(() => {
    if (cachedMessages === null) return null;
    const query = search.trim().toLowerCase();
    const filtered = cachedMessages.filter((item) => {
      if (status && item.status !== status) return false;
      if (!query) return true;
      return (
        item.fullName.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query) ||
        item.subject.toLowerCase().includes(query) ||
        item.message.toLowerCase().includes(query)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
      if (sort === "name-asc") return a.fullName.localeCompare(b.fullName);
      if (sort === "subject-asc") return a.subject.localeCompare(b.subject);
      return b.createdAt.localeCompare(a.createdAt);
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return {
      messages: sorted.slice(start, start + PAGE_SIZE),
      pagination: { page: safePage, limit: PAGE_SIZE, total, totalPages },
    };
  }, [cachedMessages, page, search, sort, status]);

  const messages = localResult ? localResult.messages : remoteMessages;
  const pagination = localResult ? localResult.pagination : remotePagination;

  async function updateStatus(nextStatus: MessageStatus) {
    if (!selected) return;
    setUpdating(true);
    const result = await adminFetch<Message>("/api/admin/contact", {
      method: "PATCH",
      body: JSON.stringify({ id: selected.id, status: nextStatus }),
    });
    setUpdating(false);
    if (result.success && result.data) {
      setSelected(result.data);
      await reloadMessages();
    }
  }

  async function sendReply() {
    if (!selected) return;
    if (replyText.trim().length < 2) {
      setReplyError("Write a reply first.");
      return;
    }
    setSendingReply(true);
    setReplyError("");
    const result = await adminFetch<Message>(`/api/admin/contact/${selected.id}/reply`, {
      method: "POST",
      body: JSON.stringify({ reply: replyText.trim() }),
    });
    setSendingReply(false);
    if (result.success && result.data) {
      setSelected(result.data);
      setReplyText("");
      showToast(`Reply emailed to ${result.data.email}.`);
      await reloadMessages();
    } else {
      setReplyError(result.message ?? "Could not send the reply.");
    }
  }

  async function openMessage(message: Message) {
    setReplyText("");
    setReplyError("");
    setSelected(message);
    if (message.status === "NEW") {
      const result = await adminFetch<Message>("/api/admin/contact", {
        method: "PATCH",
        body: JSON.stringify({ id: message.id, status: "READ" }),
      });
      if (result.success && result.data) {
        setSelected(result.data);
        await reloadMessages();
      }
    }
  }

  const totalMessages = counts.NEW + counts.READ + counts.ARCHIVED;

  return (
    <div>
      <AdminPageHeader
        title="Contact messages"
        description="Search and manage website enquiries. Archived messages remain available and can be restored."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="Unread" value={counts.NEW} icon={Inbox} accent="text-sky-600" />
        <StatCard label="Read" value={counts.READ} icon={CheckCircle2} accent="text-emerald-600" />
        <StatCard label="Archived" value={counts.ARCHIVED} icon={Archive} accent="text-amber-600" />
      </div>

      <AdminCard className="overflow-hidden p-0">
        <div className="border-b border-slate-200 p-4 sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_200px_200px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <AdminInput
                className="pl-10"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, subject, phone or message..."
              />
            </div>
            <AdminSelect
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All statuses ({totalMessages})</option>
              <option value="NEW">Unread ({counts.NEW})</option>
              <option value="READ">Read ({counts.READ})</option>
              <option value="ARCHIVED">Archived ({counts.ARCHIVED})</option>
            </AdminSelect>
            <AdminSelect
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
              aria-label="Sort messages"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name-asc">Name A–Z</option>
              <option value="subject-asc">Subject A–Z</option>
            </AdminSelect>
          </div>
        </div>

        {loading && !hasLoaded ? (
          <AdminLoading label="Loading contact messages..." />
        ) : messages.length === 0 ? (
          <AdminEmpty
            title="No messages found"
            description="Try changing your search or status filter."
          />
        ) : (
          <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="px-5 py-3 font-semibold text-navy">Sender</th>
                    <th className="px-5 py-3 font-semibold text-navy">Subject</th>
                    <th className="px-5 py-3 font-semibold text-navy">Status</th>
                    <th className="px-5 py-3 font-semibold text-navy">Received</th>
                    <th className="px-5 py-3 text-right font-semibold text-navy">View</th>
                  </tr>
                </thead>
                <tbody>
                  {messages.map((message, index) => (
                    <motion.tr
                      key={message.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.02 }}
                      className={`border-b border-slate-100 last:border-0 hover:bg-slate-50/70 ${
                        message.status === "NEW" ? "bg-sky-50/35" : ""
                      }`}
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-navy">{message.fullName}</div>
                        <div className="mt-0.5 max-w-[230px] truncate text-xs text-slate-500">
                          {message.email}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="max-w-[280px] truncate font-medium text-navy">
                          {message.subject}
                        </div>
                        <div className="mt-0.5 max-w-[280px] truncate text-xs text-slate-500">
                          {message.message}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          <AdminBadge variant={statusVariant[message.status]}>
                            {statusLabel[message.status]}
                          </AdminBadge>
                          {message.repliedAt ? (
                            <AdminBadge variant="success">Replied</AdminBadge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-500">
                        {formatAdminDate(message.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => void openMessage(message)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy transition hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
                          aria-label={`View message from ${message.fullName}`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            <AdminPagination pagination={pagination} onPageChange={setPage} />
          </div>
        )}
      </AdminCard>

      <Modal
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
        title="Contact message details"
        size="lg"
      >
        {selected ? (
          <div className="p-6 sm:p-7">
            <div className="pr-10">
              <div className="flex flex-wrap items-center gap-2">
                <AdminBadge variant={statusVariant[selected.status]}>
                  {statusLabel[selected.status]}
                </AdminBadge>
                <span className="text-xs text-slate-400">
                  {formatAdminDate(selected.createdAt)}
                </span>
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-navy">
                {selected.subject}
              </h2>
            </div>

            <div className="mt-6 grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
              <Detail icon={UserRound} label="Sender" value={selected.fullName} />
              <Detail icon={Mail} label="Email" value={selected.email} href={`mailto:${selected.email}`} />
              <Detail label="Phone" value={selected.phone || "Not provided"} href={selected.phone ? `tel:${selected.phone}` : undefined} />
              <Detail label="Role" value={selected.role} />
            </div>

            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                Message
              </p>
              <p className="mt-3 whitespace-pre-wrap rounded-2xl border border-slate-200 p-5 text-sm leading-7 text-slate-700">
                {selected.message}
              </p>
            </div>

            {selected.replyMessage ? (
              <div className="mt-6">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-emerald-600">
                  <MessageSquareReply className="h-3.5 w-3.5" />
                  Your reply
                  {selected.repliedAt ? (
                    <span className="font-medium normal-case tracking-normal text-slate-400">
                      · sent {formatAdminDate(selected.repliedAt)}
                    </span>
                  ) : null}
                </p>
                <p className="mt-3 whitespace-pre-wrap rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5 text-sm leading-7 text-slate-700">
                  {selected.replyMessage}
                </p>
              </div>
            ) : null}

            <div className="mt-6">
              <label
                htmlFor="contact-reply"
                className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400"
              >
                {selected.replyMessage ? "Send another reply" : "Reply"}
              </label>
              <AdminTextarea
                id="contact-reply"
                className="mt-3"
                rows={5}
                maxLength={5000}
                value={replyText}
                onChange={(event) => {
                  setReplyText(event.target.value);
                  if (replyError) setReplyError("");
                }}
                placeholder={`Write your reply to ${selected.fullName}. It will be emailed to ${selected.email}.`}
                invalid={Boolean(replyError)}
              />
              {replyError ? (
                <p className="mt-1.5 text-xs text-red-600">{replyError}</p>
              ) : null}
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-5">
              {selected.status === "ARCHIVED" ? (
                <AdminButton
                  variant="ghost"
                  isLoading={updating}
                  onClick={() => void updateStatus("READ")}
                >
                  <RotateCcw className="h-4 w-4" />
                  Restore to inbox
                </AdminButton>
              ) : (
                <AdminButton
                  variant="ghost"
                  isLoading={updating}
                  onClick={() => void updateStatus("ARCHIVED")}
                >
                  <Archive className="h-4 w-4" />
                  Archive
                </AdminButton>
              )}
              <AdminButton
                isLoading={sendingReply}
                onClick={() => void sendReply()}
              >
                <Send className="h-4 w-4" />
                Send reply
              </AdminButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: typeof Inbox;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 ${accent}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="mt-0.5 text-xl font-bold text-navy">{value.toLocaleString()}</p>
      </div>
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon?: typeof UserRound;
  label: string;
  value: string;
  href?: string;
}) {
  const content = (
    <>
      {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> : null}
      <span>
        <span className="block text-xs text-slate-400">{label}</span>
        <span className="mt-0.5 block break-all text-sm font-medium text-navy">{value}</span>
      </span>
    </>
  );

  return href ? (
    <a href={href} className="flex gap-2 rounded-xl p-2 transition hover:bg-white">
      {content}
    </a>
  ) : (
    <div className="flex gap-2 p-2">{content}</div>
  );
}
