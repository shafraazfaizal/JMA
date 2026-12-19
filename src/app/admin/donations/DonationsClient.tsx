"use client";

import { useMemo, useState, useTransition, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    Search, Download, X, Copy, Check, CheckCircle2, XCircle, RotateCcw, Clock, Mail, Phone,
    FileText, ExternalLink, Gift, Inbox, PoundSterling, CalendarCheck, Landmark, Save, Loader2,
} from "lucide-react";
import { privateFileHref } from "@/lib/private-files";
import { DONATION_STATUS_LABEL, type DBDonation, type DonationStatus } from "@/lib/admin/donations-shared";
import { updateDonationStatusAction, saveDonationNotesAction } from "./actions";

// ─── Formatting (fixed to UK time so server and browser always agree) ────────

const TZ = "Europe/London";
const gbp = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const gbpShort = (n: number) => `£${n.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const fmtDateTime = (iso: string) =>
    `${fmtDate(iso)}, ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ })}`;
const monthKey = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { month: "2-digit", year: "numeric", timeZone: TZ });
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";

const STATUS_STYLE: Record<DonationStatus, { bg: string; fg: string; border: string; Icon: typeof Clock }> = {
    pending_verification: { bg: "#FAF5E8", fg: "#8A6A1F", border: "#EBD9A8", Icon: Clock },
    verified: { bg: "#ECFDF3", fg: "#15803D", border: "#BBF7D0", Icon: CheckCircle2 },
    rejected: { bg: "#FEF2F2", fg: "#B91C1C", border: "#FECACA", Icon: XCircle },
};

type Filter = DonationStatus | "all";
const FILTERS: { value: Filter; label: string }[] = [
    { value: "pending_verification", label: "Awaiting check" },
    { value: "verified", label: "Verified" },
    { value: "rejected", label: "Rejected" },
    { value: "all", label: "All" },
];

function StatusPill({ status, size = "sm" }: { status: DonationStatus; size?: "sm" | "md" }) {
    const s = STATUS_STYLE[status] ?? STATUS_STYLE.pending_verification;
    return (
        <span style={{
            display: "inline-flex", alignItems: "center", gap: "0.3rem", whiteSpace: "nowrap",
            padding: size === "md" ? "0.3rem 0.7rem" : "0.2rem 0.55rem", borderRadius: "9999px",
            backgroundColor: s.bg, color: s.fg, border: `1px solid ${s.border}`,
            fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: size === "md" ? "0.8125rem" : "0.75rem",
        }}>
            <s.Icon size={size === "md" ? 14 : 12} aria-hidden="true" />
            {DONATION_STATUS_LABEL[status] ?? status}
        </span>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────

export default function DonationsClient({ donations, initialId }: { donations: DBDonation[]; initialId: string | null }) {
    // Local edits win over server data until the page refreshes with the same values.
    const [overrides, setOverrides] = useState<Record<string, DBDonation>>({});
    const all = useMemo(() => donations.map((d) => overrides[d.id] ?? d), [donations, overrides]);

    const [filter, setFilter] = useState<Filter>(() => {
        const opened = initialId ? donations.find((d) => d.id === initialId) : null;
        if (opened) return opened.status;
        return donations.some((d) => d.status === "pending_verification") ? "pending_verification" : "all";
    });
    const [query, setQuery] = useState("");
    const [campaign, setCampaign] = useState("");
    const [selectedId, setSelectedId] = useState<string | null>(initialId && donations.some((d) => d.id === initialId) ? initialId : null);
    const [toast, setToast] = useState<string | null>(null);

    const stats = useMemo(() => {
        const nowMonth = monthKey(new Date().toISOString());
        const verified = all.filter((d) => d.status === "verified");
        const pending = all.filter((d) => d.status === "pending_verification");
        const thisMonth = verified.filter((d) => monthKey(d.verified_at ?? d.created_at) === nowMonth);
        const giftAid = verified.filter((d) => d.gift_aid);
        const sum = (list: DBDonation[]) => list.reduce((t, d) => t + d.amount, 0);
        return {
            pendingCount: pending.length, pendingSum: sum(pending),
            monthSum: sum(thisMonth), monthCount: thisMonth.length,
            totalSum: sum(verified), totalCount: verified.length,
            giftAidSum: sum(giftAid) * 0.25, giftAidCount: giftAid.length,
        };
    }, [all]);

    const counts = useMemo(() => {
        const c: Record<Filter, number> = { all: all.length, pending_verification: 0, verified: 0, rejected: 0 };
        for (const d of all) if (d.status in c) c[d.status] += 1;
        return c;
    }, [all]);

    const campaigns = useMemo(() => Array.from(new Set(all.map((d) => d.campaign))).sort(), [all]);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return all.filter((d) =>
            (filter === "all" || d.status === filter) &&
            (!campaign || d.campaign === campaign) &&
            (!q || [d.full_name, d.email, d.payment_ref, d.campaign, d.phone ?? "", String(d.amount)].some((v) => v.toLowerCase().includes(q))),
        );
    }, [all, filter, query, campaign]);

    const selected = selectedId ? all.find((d) => d.id === selectedId) ?? null : null;

    useEffect(() => {
        if (!toast) return;
        const t = window.setTimeout(() => setToast(null), 3200);
        return () => window.clearTimeout(t);
    }, [toast]);

    const exportHref = `/admin/donations/export${filter !== "all" ? `?status=${filter}` : ""}`;

    return (
        <div className="jma-donations">
            {/* Header */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
                <div>
                    <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.75rem", color: "#073D47", margin: "0 0 0.375rem" }}>Donations</h1>
                    <p style={{ color: "#6B7280", fontSize: "0.9375rem", margin: 0 }}>
                        Check each bank transfer against the statement, then verify or reject it.
                    </p>
                </div>
                <a href={exportHref} style={{
                    display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.625rem 1rem", borderRadius: "0.5rem",
                    border: "1px solid #D1D5DB", backgroundColor: "#ffffff", color: "#073D47", textDecoration: "none",
                    fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.875rem",
                }}>
                    <Download size={16} aria-hidden="true" /> Export CSV
                </a>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "0.875rem", marginBottom: "1.5rem" }}>
                <StatCard icon={Clock} tone="gold" label="Awaiting check" value={String(stats.pendingCount)} sub={`${gbp(stats.pendingSum)} to verify`}
                    onClick={() => setFilter("pending_verification")} />
                <StatCard icon={CalendarCheck} tone="teal" label="Verified this month" value={gbpShort(stats.monthSum)} sub={`${stats.monthCount} donation${stats.monthCount === 1 ? "" : "s"}`} />
                <StatCard icon={PoundSterling} tone="teal" label="Verified all time" value={gbpShort(stats.totalSum)} sub={`${stats.totalCount} donation${stats.totalCount === 1 ? "" : "s"}`} />
                <StatCard icon={Landmark} tone="green" label="Gift Aid to claim" value={gbp(stats.giftAidSum)} sub={`from ${stats.giftAidCount} donation${stats.giftAidCount === 1 ? "" : "s"}`} />
            </div>

            {/* Toolbar */}
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", marginBottom: "1rem" }}>
                <div role="tablist" aria-label="Filter by status" className="jma-don-tabs" style={{
                    display: "flex", gap: "0.25rem", padding: "0.25rem", borderRadius: "0.625rem", backgroundColor: "#EEF1F2", overflowX: "auto", maxWidth: "100%",
                }}>
                    {FILTERS.map((f) => {
                        const active = filter === f.value;
                        return (
                            <button key={f.value} role="tab" aria-selected={active} type="button" onClick={() => setFilter(f.value)} style={{
                                display: "inline-flex", alignItems: "center", gap: "0.4rem", whiteSpace: "nowrap",
                                padding: "0.5rem 0.8rem", borderRadius: "0.5rem", border: "none", cursor: "pointer",
                                backgroundColor: active ? "#ffffff" : "transparent", color: active ? "#073D47" : "#6B7280",
                                boxShadow: active ? "0 1px 3px rgba(7,61,71,0.12)" : "none",
                                fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.8125rem",
                            }}>
                                {f.label}
                                <span style={{
                                    minWidth: "1.25rem", padding: "0 0.35rem", borderRadius: "9999px", fontSize: "0.6875rem", lineHeight: "1.25rem", textAlign: "center",
                                    backgroundColor: f.value === "pending_verification" && counts[f.value] > 0 ? "#C9A84C" : active ? "#E8F4F6" : "#E2E6E8",
                                    color: f.value === "pending_verification" && counts[f.value] > 0 ? "#073D47" : "#4B5563",
                                }}>{counts[f.value]}</span>
                            </button>
                        );
                    })}
                </div>

                <label style={{ position: "relative", flex: "1 1 220px", minWidth: 0 }}>
                    <span className="sr-only">Search donations</span>
                    <Search size={16} aria-hidden="true" style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#9CA3AF" }} />
                    <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, reference…"
                        style={{
                            width: "100%", boxSizing: "border-box", padding: "0.625rem 0.75rem 0.625rem 2.25rem", borderRadius: "0.5rem",
                            border: "1px solid #D1D5DB", backgroundColor: "#ffffff", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#111827", outline: "none",
                        }} />
                </label>

                {campaigns.length > 1 && (
                    <select value={campaign} onChange={(e) => setCampaign(e.target.value)} aria-label="Filter by campaign"
                        style={{
                            flex: "0 1 220px", minWidth: 0, padding: "0.625rem 0.75rem", borderRadius: "0.5rem", border: "1px solid #D1D5DB",
                            backgroundColor: "#ffffff", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#111827",
                        }}>
                        <option value="">All campaigns</option>
                        {campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                )}
            </div>

            {/* List */}
            <div style={{ backgroundColor: "#ffffff", borderRadius: "1rem", border: "1px solid #E5E7EB", overflow: "hidden" }}>
                {visible.length === 0 ? (
                    <div style={{ padding: "3.5rem 1.5rem", textAlign: "center" }}>
                        <div style={{ width: 52, height: 52, margin: "0 auto 0.875rem", borderRadius: "1rem", backgroundColor: "#E8F4F6", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Inbox size={24} style={{ color: "#0D5C6B" }} aria-hidden="true" />
                        </div>
                        <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, color: "#111827", margin: "0 0 0.25rem" }}>
                            {filter === "pending_verification" && !query && !campaign ? "All caught up" : "No donations found"}
                        </p>
                        <p style={{ color: "#6B7280", fontSize: "0.875rem", margin: 0 }}>
                            {filter === "pending_verification" && !query && !campaign
                                ? "There are no transfers waiting to be checked."
                                : "Try another filter or search."}
                        </p>
                    </div>
                ) : (
                    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                        {visible.map((d, i) => (
                            <li key={d.id} style={{ borderTop: i === 0 ? "none" : "1px solid #F3F4F6" }}>
                                <button type="button" onClick={() => setSelectedId(d.id)} className="jma-don-row" style={{
                                    width: "100%", display: "flex", alignItems: "center", gap: "0.875rem", padding: "0.9rem 1.125rem",
                                    border: "none", backgroundColor: d.id === selectedId ? "#F3FAFB" : "transparent", cursor: "pointer", textAlign: "left",
                                }}>
                                    <span aria-hidden="true" style={{
                                        width: 40, height: 40, flexShrink: 0, borderRadius: "0.75rem", display: "flex", alignItems: "center", justifyContent: "center",
                                        background: "linear-gradient(135deg, #0D5C6B, #073D47)", color: "#ffffff",
                                        fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.8125rem",
                                    }}>{initials(d.full_name)}</span>
                                    <span style={{ flex: 1, minWidth: 0 }}>
                                        <span style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
                                            <span style={{ fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.9375rem", color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.full_name}</span>
                                            {d.gift_aid && (
                                                <span title="Gift Aid" style={{ display: "inline-flex", alignItems: "center", gap: "0.2rem", flexShrink: 0, padding: "0.05rem 0.4rem", borderRadius: "9999px", backgroundColor: "#ECFDF3", color: "#15803D", fontSize: "0.6875rem", fontWeight: 600 }}>
                                                    <Gift size={11} aria-hidden="true" /> Gift Aid
                                                </span>
                                            )}
                                        </span>
                                        <span style={{ display: "block", marginTop: "0.15rem", fontSize: "0.8125rem", color: "#6B7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {d.campaign} · {d.donation_type}{d.frequency === "monthly" ? " · Monthly" : ""} · {fmtDate(d.created_at)}
                                        </span>
                                    </span>
                                    <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.3rem", flexShrink: 0 }}>
                                        <span style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1rem", color: "#073D47" }}>{gbp(d.amount)}</span>
                                        <StatusPill status={d.status} />
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {visible.length > 0 && (
                <p style={{ margin: "0.75rem 0.25rem 0", fontSize: "0.8125rem", color: "#9CA3AF" }}>
                    Showing {visible.length} of {all.length} · {gbp(visible.reduce((t, d) => t + d.amount, 0))}
                </p>
            )}

            <DonationDrawer
                donation={selected}
                onClose={() => setSelectedId(null)}
                onSaved={(d, message) => { setOverrides((o) => ({ ...o, [d.id]: d })); if (message) setToast(message); }}
            />

            <AnimatePresence>
                {toast && (
                    <motion.div role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
                        className="jma-don-toast"
                        style={{
                            position: "fixed", left: "50%", transform: "translateX(-50%)", zIndex: 90,
                            display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1rem", borderRadius: "0.75rem",
                            backgroundColor: "#073D47", color: "#ffffff", boxShadow: "0 12px 32px rgba(7,61,71,0.3)",
                            fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.875rem", whiteSpace: "nowrap",
                        }}>
                        <CheckCircle2 size={16} style={{ color: "#C9A84C" }} aria-hidden="true" /> {toast}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ─── Stat card ────────────────────────────────────────────────────────────

const TONES = {
    gold: { bg: "#FAF5E8", fg: "#B08D35" },
    teal: { bg: "#E8F4F6", fg: "#0D5C6B" },
    green: { bg: "#ECFDF3", fg: "#15803D" },
};

function StatCard({ icon: Icon, tone, label, value, sub, onClick }: {
    icon: typeof Clock; tone: keyof typeof TONES; label: string; value: string; sub: string; onClick?: () => void;
}) {
    const t = TONES[tone];
    const body = (
        <>
            <span style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.625rem" }}>
                <span style={{ width: 30, height: 30, borderRadius: "0.5rem", backgroundColor: t.bg, color: t.fg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon size={16} aria-hidden="true" />
                </span>
                <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#6B7280" }}>{label}</span>
            </span>
            <span style={{ display: "block", fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.5rem", color: "#073D47", lineHeight: 1.1 }}>{value}</span>
            <span style={{ display: "block", marginTop: "0.25rem", fontSize: "0.75rem", color: "#9CA3AF" }}>{sub}</span>
        </>
    );
    const style: React.CSSProperties = {
        display: "block", textAlign: "left", padding: "1rem 1.125rem", borderRadius: "1rem", border: "1px solid #E5E7EB",
        backgroundColor: "#ffffff", fontFamily: "var(--font-inter)", boxShadow: "0 1px 2px rgba(7,61,71,0.04)",
    };
    return onClick
        ? <button type="button" onClick={onClick} style={{ ...style, cursor: "pointer" }}>{body}</button>
        : <div style={style}>{body}</div>;
}

// ─── Detail drawer ────────────────────────────────────────────────────────

const IMAGE_EXT = /\.(png|jpe?g|webp|gif)$/i;

function DonationDrawer({ donation, onClose, onSaved }: {
    donation: DBDonation | null;
    onClose: () => void;
    onSaved: (d: DBDonation, message?: string) => void;
}) {
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        if (!donation) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKey);
        return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
    }, [donation, onClose]);

    return (
        <AnimatePresence>
            {donation && (
                <>
                    <motion.div key="don-backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        style={{ position: "fixed", inset: 0, zIndex: 80, backgroundColor: "rgba(7,61,71,0.35)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)" }} />
                    <motion.aside key="don-drawer" role="dialog" aria-modal="true" aria-label={`Donation from ${donation.full_name}`}
                        className="jma-don-drawer"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 40 }}
                        animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 40 }}
                        transition={{ type: "spring", stiffness: 380, damping: 36 }}>
                        {/* key resets notes/checkbox when another donation is opened */}
                        <DrawerBody key={donation.id} donation={donation} onClose={onClose} onSaved={onSaved} />
                    </motion.aside>
                </>
            )}
        </AnimatePresence>
    );
}

function DrawerBody({ donation: d, onClose, onSaved }: {
    donation: DBDonation;
    onClose: () => void;
    onSaved: (d: DBDonation, message?: string) => void;
}) {
    const [notes, setNotes] = useState(d.admin_notes ?? "");
    const [notify, setNotify] = useState(true);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState<DonationStatus | "notes" | null>(null);
    const [, startTransition] = useTransition();

    const receiptHref = d.receipt_url ? privateFileHref(d.receipt_url) : "";
    const receiptPath = d.receipt_url ? d.receipt_url.split("?")[0] : "";
    const isImage = IMAGE_EXT.test(receiptPath);
    const notesChanged = notes.trim() !== (d.admin_notes ?? "").trim();
    const canEmail = !d.verified_at;

    const setStatus = (status: DonationStatus) => {
        setError(""); setBusy(status);
        startTransition(async () => {
            const res = await updateDonationStatusAction(d.id, status, notes, status === "verified" && notify && canEmail);
            setBusy(null);
            if (!res.ok) { setError(res.error); return; }
            const msg = status === "verified"
                ? (res.emailed ? "Verified · donor emailed" : "Verified")
                : status === "rejected" ? "Marked as rejected" : "Moved back to awaiting check";
            onSaved(res.donation, msg);
        });
    };

    const saveNotes = () => {
        setError(""); setBusy("notes");
        startTransition(async () => {
            const res = await saveDonationNotesAction(d.id, notes);
            setBusy(null);
            if (!res.ok) { setError(res.error); return; }
            onSaved(res.donation, "Notes saved");
        });
    };

    const copyRef = async () => {
        try { await navigator.clipboard.writeText(d.payment_ref); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
    };

    const row = (label: string, value: React.ReactNode) => (
        <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", padding: "0.625rem 0", borderTop: "1px solid #F3F4F6" }}>
            <span style={{ color: "#6B7280", fontSize: "0.875rem", flexShrink: 0 }}>{label}</span>
            <span style={{ color: "#111827", fontSize: "0.875rem", fontWeight: 600, textAlign: "right", minWidth: 0, overflowWrap: "anywhere" }}>{value}</span>
        </div>
    );

    const btn = (bg: string, fg: string, border = bg): React.CSSProperties => ({
        flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.45rem", minHeight: 46,
        padding: "0 1rem", borderRadius: "0.5rem", border: `1px solid ${border}`, backgroundColor: bg, color: fg, cursor: busy ? "wait" : "pointer",
        fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.9375rem", opacity: busy ? 0.75 : 1,
    });
    const spin = <Loader2 size={16} className="jma-spin" aria-hidden="true" />;

    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", padding: "1rem 1.25rem", borderBottom: "1px solid #F3F4F6" }}>
                <StatusPill status={d.status} size="md" />
                <button type="button" onClick={onClose} aria-label="Close" style={{
                    width: 36, height: 36, borderRadius: "0.5rem", border: "none", backgroundColor: "#F3F4F6", color: "#374151",
                    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                }}><X size={18} aria-hidden="true" /></button>
            </div>

            {/* Scrollable body */}
            <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", padding: "1.25rem" }}>
                <p style={{ margin: 0, fontSize: "0.8125rem", color: "#9CA3AF" }}>Submitted {fmtDateTime(d.created_at)}</p>
                <p style={{ margin: "0.25rem 0 0", fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "2.25rem", color: "#073D47", lineHeight: 1.1 }}>{gbp(d.amount)}</p>
                {d.gift_aid && (
                    <p style={{ margin: "0.35rem 0 0", display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.8125rem", fontWeight: 600, color: "#15803D" }}>
                        <Gift size={14} aria-hidden="true" /> + {gbp(d.amount * 0.25)} Gift Aid
                    </p>
                )}

                {/* Donor */}
                <div style={{ marginTop: "1.25rem", padding: "1rem", borderRadius: "0.875rem", backgroundColor: "#F9FAFB", border: "1px solid #F3F4F6" }}>
                    <p style={{ margin: "0 0 0.5rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#111827" }}>{d.full_name}</p>
                    <a href={`mailto:${d.email}`} style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#0D5C6B", fontSize: "0.875rem", textDecoration: "none", padding: "0.2rem 0", overflowWrap: "anywhere" }}>
                        <Mail size={15} aria-hidden="true" /> {d.email}
                    </a>
                    {d.phone && (
                        <a href={`tel:${d.phone.replace(/\s+/g, "")}`} style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#0D5C6B", fontSize: "0.875rem", textDecoration: "none", padding: "0.2rem 0" }}>
                            <Phone size={15} aria-hidden="true" /> {d.phone}
                        </a>
                    )}
                </div>

                {/* Details */}
                <div style={{ marginTop: "1rem" }}>
                    {row("Payment reference", (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                            <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{d.payment_ref}</span>
                            <button type="button" onClick={copyRef} aria-label="Copy reference" style={{ border: "none", background: "none", padding: 4, cursor: "pointer", color: copied ? "#15803D" : "#9CA3AF", display: "flex" }}>
                                {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                            </button>
                        </span>
                    ))}
                    {row("Campaign", d.campaign)}
                    {row("Type", d.donation_type)}
                    {row("Frequency", d.frequency === "monthly" ? "Monthly" : "One-time")}
                    {d.is_dedication && row(d.dedication_type || "Dedication", (
                        <>
                            {d.dedication_name}
                            {d.dedication_message && <span style={{ display: "block", fontWeight: 400, color: "#6B7280", marginTop: "0.2rem" }}>&ldquo;{d.dedication_message}&rdquo;</span>}
                        </>
                    ))}
                    {d.verified_at && row("Verified", `${fmtDateTime(d.verified_at)}${d.verified_by ? ` · ${d.verified_by}` : ""}`)}
                </div>

                {/* Receipt */}
                <p style={{ margin: "1.25rem 0 0.5rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#9CA3AF" }}>Bank receipt</p>
                {!receiptHref ? (
                    <p style={{ fontSize: "0.875rem", color: "#6B7280", margin: 0 }}>No receipt was uploaded.</p>
                ) : isImage ? (
                    <a href={receiptHref} target="_blank" rel="noopener noreferrer" style={{ display: "block", borderRadius: "0.875rem", overflow: "hidden", border: "1px solid #E5E7EB", backgroundColor: "#F9FAFB" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL, not optimisable */}
                        <img src={receiptHref} alt={`Bank receipt from ${d.full_name}`} style={{ display: "block", width: "100%", maxHeight: 420, objectFit: "contain" }} />
                        <span style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.6rem 0.875rem", fontSize: "0.8125rem", fontWeight: 600, color: "#0D5C6B", borderTop: "1px solid #E5E7EB", backgroundColor: "#ffffff" }}>
                            <ExternalLink size={14} aria-hidden="true" /> Open full size
                        </span>
                    </a>
                ) : (
                    <a href={receiptHref} target="_blank" rel="noopener noreferrer" style={{
                        display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.875rem 1rem", borderRadius: "0.875rem",
                        border: "1px solid #E5E7EB", textDecoration: "none", color: "#111827",
                    }}>
                        <span style={{ width: 38, height: 38, borderRadius: "0.625rem", backgroundColor: "#E8F4F6", color: "#0D5C6B", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <FileText size={18} aria-hidden="true" />
                        </span>
                        <span style={{ flex: 1, fontWeight: 600, fontSize: "0.875rem" }}>Open receipt</span>
                        <ExternalLink size={15} style={{ color: "#9CA3AF" }} aria-hidden="true" />
                    </a>
                )}

                {/* Notes */}
                <label htmlFor="don-notes" style={{ display: "block", margin: "1.25rem 0 0.5rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#9CA3AF" }}>
                    Admin notes (private)
                </label>
                <textarea id="don-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
                    placeholder="e.g. Matched on Barclays statement 18 Dec"
                    style={{ width: "100%", boxSizing: "border-box", padding: "0.75rem", borderRadius: "0.625rem", border: "1px solid #D1D5DB", fontFamily: "var(--font-inter)", fontSize: "max(16px, 0.875rem)", resize: "vertical", outline: "none" }} />
                {notesChanged && (
                    <button type="button" onClick={saveNotes} disabled={!!busy} style={{
                        marginTop: "0.5rem", display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.5rem 0.875rem",
                        borderRadius: "0.5rem", border: "1px solid #D1D5DB", backgroundColor: "#ffffff", color: "#073D47",
                        fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.8125rem", cursor: "pointer",
                    }}>
                        {busy === "notes" ? spin : <Save size={14} aria-hidden="true" />} Save notes
                    </button>
                )}

                {d.status !== "verified" && (
                    <div style={{ marginTop: "1.25rem", padding: "0.875rem 1rem", borderRadius: "0.75rem", backgroundColor: "#FAF5E8", border: "1px solid #EBD9A8", fontSize: "0.8125rem", color: "#6B5418", lineHeight: 1.5 }}>
                        Before verifying, find <strong>{gbp(d.amount)}</strong> with reference <strong>{d.payment_ref}</strong> on the bank statement.
                    </div>
                )}
            </div>

            {/* Actions */}
            <div className="jma-don-actions" style={{ borderTop: "1px solid #F3F4F6", padding: "0.875rem 1.25rem", backgroundColor: "#ffffff" }}>
                {error && <p role="alert" style={{ margin: "0 0 0.625rem", color: "#B91C1C", fontSize: "0.8125rem", fontWeight: 600 }}>{error}</p>}
                {d.status !== "verified" && canEmail && (
                    <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem", fontSize: "0.8125rem", color: "#374151", cursor: "pointer" }}>
                        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#0D5C6B" }} />
                        Email {d.full_name.split(" ")[0]} a confirmation when verified
                    </label>
                )}
                <div style={{ display: "flex", gap: "0.625rem" }}>
                    {d.status === "pending_verification" && (
                        <>
                            <button type="button" disabled={!!busy} onClick={() => setStatus("rejected")} style={btn("#ffffff", "#B91C1C", "#FECACA")}>
                                {busy === "rejected" ? spin : <XCircle size={17} aria-hidden="true" />} Reject
                            </button>
                            <button type="button" disabled={!!busy} onClick={() => setStatus("verified")} style={{ ...btn("#0D5C6B", "#ffffff"), flex: 1.6 }}>
                                {busy === "verified" ? spin : <CheckCircle2 size={17} aria-hidden="true" />} Verify payment
                            </button>
                        </>
                    )}
                    {d.status === "rejected" && (
                        <>
                            <button type="button" disabled={!!busy} onClick={() => setStatus("pending_verification")} style={btn("#ffffff", "#374151", "#D1D5DB")}>
                                {busy === "pending_verification" ? spin : <RotateCcw size={16} aria-hidden="true" />} Back to check
                            </button>
                            <button type="button" disabled={!!busy} onClick={() => setStatus("verified")} style={btn("#0D5C6B", "#ffffff")}>
                                {busy === "verified" ? spin : <CheckCircle2 size={17} aria-hidden="true" />} Verify
                            </button>
                        </>
                    )}
                    {d.status === "verified" && (
                        <button type="button" disabled={!!busy} onClick={() => setStatus("pending_verification")} style={btn("#ffffff", "#374151", "#D1D5DB")}>
                            {busy === "pending_verification" ? spin : <RotateCcw size={16} aria-hidden="true" />} Undo — back to check
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
