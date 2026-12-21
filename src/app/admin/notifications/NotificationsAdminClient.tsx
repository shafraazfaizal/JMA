"use client";

import { useState, useTransition } from "react";
import { BellRing, Send, Smartphone, Users, AlertTriangle, CheckCircle2, Loader2, Megaphone, CalendarDays, Newspaper, Flag } from "lucide-react";
import { AUDIENCE_LABEL, type PushAudience, type PushTopic } from "@/lib/push/topics";
import { sendManualPushAction } from "./actions";

export interface PushStats {
    total: number;
    topics: Record<PushTopic, number>;
    platforms: { ios: number; android: number; desktop: number };
}

export interface PushLogRow {
    id: string; title: string; body: string; url: string; topic: PushAudience;
    source_type: string | null; sent_count: number; failed_count: number; removed_count: number;
    status: string; created_by: string | null; created_at: string;
}

const SOURCE_ICON: Record<string, typeof Flag> = { campaign: Flag, event: CalendarDays, news: Newspaper, manual: Megaphone };
/** A send still marked "sending" after 10 minutes was cut off (e.g. the server timed out). */
const stuck = (iso: string) => Date.now() - new Date(iso).getTime() > 10 * 60 * 1000;
const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

const input: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "0.75rem 0.875rem", borderRadius: "0.5rem", border: "1.5px solid #E5E7EB",
    fontFamily: "var(--font-inter)", fontSize: "max(16px, 0.9375rem)", color: "#111827", backgroundColor: "#ffffff", outline: "none",
};
const label: React.CSSProperties = { display: "block", fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.8125rem", color: "#374151", marginBottom: "0.4rem" };
const card: React.CSSProperties = { backgroundColor: "#ffffff", borderRadius: "1rem", border: "1px solid #E5E7EB" };

export default function NotificationsAdminClient({ configured, stats, history }: { configured: boolean; stats: PushStats | null; history: PushLogRow[] }) {
    const [audience, setAudience] = useState<PushAudience>("everyone");
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [url, setUrl] = useState("/");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [pending, startTransition] = useTransition();

    const reach = stats ? (audience === "everyone" ? stats.total : stats.topics[audience]) : 0;

    const send = () => {
        setError(""); setSuccess("");
        if (!title.trim() || !body.trim()) { setError("Add a title and a message."); return; }
        if (!window.confirm(`Send this notification to ${reach} device${reach === 1 ? "" : "s"} (${AUDIENCE_LABEL[audience]})?`)) return;
        startTransition(async () => {
            const res = await sendManualPushAction({ title, body, url, audience });
            if (!res.ok) { setError(res.error); return; }
            const r = res.result;
            setSuccess(`Sent to ${r.sent} device${r.sent === 1 ? "" : "s"}${r.failed ? ` · ${r.failed} failed` : ""}${r.removed ? ` · ${r.removed} old device${r.removed === 1 ? "" : "s"} removed` : ""}.`);
            setTitle(""); setBody(""); setUrl("/");
        });
    };

    return (
        <div style={{ fontFamily: "var(--font-inter)" }}>
            <div style={{ marginBottom: "1.5rem" }}>
                <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.75rem", color: "#073D47", margin: "0 0 0.375rem" }}>Notifications</h1>
                <p style={{ color: "#6B7280", fontSize: "0.9375rem", margin: 0 }}>
                    New campaigns, events and articles are announced automatically when &ldquo;Notify app users&rdquo; is ticked. Use this page for anything else.
                </p>
            </div>

            {!configured && (
                <div style={{ ...card, borderColor: "#EBD9A8", backgroundColor: "#FAF5E8", padding: "1.125rem 1.25rem", marginBottom: "1.5rem", display: "flex", gap: "0.875rem" }}>
                    <AlertTriangle size={20} style={{ color: "#8A6A1F", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <div style={{ fontSize: "0.875rem", color: "#5C4712", lineHeight: 1.6 }}>
                        <strong>Notifications aren&apos;t switched on yet.</strong> Add <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> and <code>VAPID_PRIVATE_KEY</code> in
                        Vercel → Settings → Environment Variables (Production and Preview), then redeploy. Until then nothing is sent and the app hides the opt-in.
                    </div>
                </div>
            )}
            {configured && !stats && (
                <div style={{ ...card, borderColor: "#FECACA", backgroundColor: "#FEF2F2", padding: "1rem 1.25rem", marginBottom: "1.5rem", fontSize: "0.875rem", color: "#991B1B" }}>
                    Couldn&apos;t read subscribers — has the <code>2026-12-21_push_notifications.sql</code> migration been run?
                </div>
            )}

            {/* Reach */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.875rem", marginBottom: "1.5rem" }}>
                <Stat icon={Users} label="Devices opted in" value={stats?.total ?? 0} sub={stats ? `${stats.platforms.ios} iPhone · ${stats.platforms.android} Android · ${stats.platforms.desktop} computer` : "—"} highlight />
                <Stat icon={Flag} label="Campaigns" value={stats?.topics.campaigns ?? 0} sub="following" />
                <Stat icon={CalendarDays} label="Events" value={stats?.topics.events ?? 0} sub="following" />
                <Stat icon={Newspaper} label="News & newsletter" value={stats?.topics.news ?? 0} sub="following" />
            </div>

            <div className="jma-push-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: "1.25rem", alignItems: "start", marginBottom: "2rem" }}>
                {/* Compose */}
                <div style={{ ...card, padding: "1.25rem" }}>
                    <p style={{ margin: "0 0 1rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#111827" }}>Send a notification</p>
                    <div style={{ display: "grid", gap: "1rem" }}>
                        <div>
                            <label style={label} htmlFor="pn-audience">Send to</label>
                            <select id="pn-audience" value={audience} onChange={(e) => setAudience(e.target.value as PushAudience)} style={{ ...input, cursor: "pointer" }}>
                                {(Object.keys(AUDIENCE_LABEL) as PushAudience[]).map((a) => (
                                    <option key={a} value={a}>{AUDIENCE_LABEL[a]}{stats ? ` (${a === "everyone" ? stats.total : stats.topics[a]})` : ""}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={label} htmlFor="pn-title">Title <span style={{ color: "#9CA3AF", fontWeight: 400 }}>({title.length}/60)</span></label>
                            <input id="pn-title" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Eid Mubarak from JMA UK" style={input} />
                        </div>
                        <div>
                            <label style={label} htmlFor="pn-body">Message <span style={{ color: "#9CA3AF", fontWeight: 400 }}>({body.length}/180)</span></label>
                            <textarea id="pn-body" value={body} maxLength={180} rows={3} onChange={(e) => setBody(e.target.value)} placeholder="Keep it short — most phones show about two lines." style={{ ...input, resize: "vertical" }} />
                        </div>
                        <div>
                            <label style={label} htmlFor="pn-url">Opens this page</label>
                            <input id="pn-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/campaigns/your-campaign" style={input} />
                            <p style={{ margin: "0.35rem 0 0", fontSize: "0.75rem", color: "#9CA3AF" }}>A page on jaffnamuslimuk.org, e.g. /donate or /events/eid-gathering</p>
                        </div>
                        {error && <p role="alert" style={{ margin: 0, color: "#B91C1C", fontSize: "0.875rem", fontWeight: 600 }}>{error}</p>}
                        {success && <p role="status" style={{ margin: 0, color: "#15803D", fontSize: "0.875rem", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.4rem" }}><CheckCircle2 size={16} aria-hidden="true" /> {success}</p>}
                        <button type="button" onClick={send} disabled={pending || !configured || !stats} style={{
                            display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", minHeight: 48, borderRadius: "0.5rem", border: "none",
                            backgroundColor: !configured || !stats ? "#9CA3AF" : "#0D5C6B", color: "#ffffff", fontWeight: 700, fontSize: "0.9375rem",
                            cursor: pending ? "wait" : !configured || !stats ? "not-allowed" : "pointer",
                        }}>
                            {pending ? <Loader2 size={17} className="jma-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                            {pending ? "Sending…" : `Send to ${reach} device${reach === 1 ? "" : "s"}`}
                        </button>
                    </div>
                </div>

                {/* Preview */}
                <div>
                    <p style={{ margin: "0 0 0.625rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#9CA3AF" }}>Preview</p>
                    <div style={{ borderRadius: "1.5rem", padding: "1.25rem 0.875rem", background: "linear-gradient(160deg, #1a7a8f 0%, #0D5C6B 45%, #073D47 100%)" }}>
                        <div style={{ display: "flex", gap: "0.625rem", padding: "0.75rem", borderRadius: "1.125rem", backgroundColor: "rgba(255,255,255,0.82)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", boxShadow: "0 8px 24px rgba(0,0,0,0.15)" }}>
                            {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
                            <img src="/icons/icon-192.png" alt="" width={38} height={38} style={{ borderRadius: 9, flexShrink: 0 }} />
                            <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                                    <span style={{ fontWeight: 700, fontSize: "0.875rem", color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title || "Your title"}</span>
                                    <span style={{ fontSize: "0.75rem", color: "#6B7280", flexShrink: 0 }}>now</span>
                                </div>
                                <p style={{ margin: "0.1rem 0 0", fontSize: "0.8125rem", color: "#1F2937", lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                                    {body || "Your message appears here."}
                                </p>
                            </div>
                        </div>
                    </div>
                    <p style={{ margin: "0.625rem 0 0", fontSize: "0.75rem", color: "#9CA3AF", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                        <Smartphone size={13} aria-hidden="true" /> Roughly how it looks on an iPhone lock screen.
                    </p>
                </div>
            </div>

            {/* History */}
            <p style={{ margin: "0 0 0.75rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#111827" }}>Sent</p>
            <div style={{ ...card, overflow: "hidden" }}>
                {history.length === 0 ? (
                    <div style={{ padding: "2.5rem 1.5rem", textAlign: "center", color: "#6B7280", fontSize: "0.9375rem" }}>
                        <BellRing size={22} style={{ color: "#0D5C6B", marginBottom: "0.5rem" }} aria-hidden="true" />
                        <p style={{ margin: 0 }}>Nothing sent yet.</p>
                    </div>
                ) : (
                    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                        {history.map((h, i) => {
                            const Icon = SOURCE_ICON[h.source_type ?? "manual"] ?? Megaphone;
                            return (
                                <li key={h.id} style={{ display: "flex", gap: "0.875rem", padding: "0.875rem 1.125rem", borderTop: i === 0 ? "none" : "1px solid #F3F4F6", alignItems: "flex-start" }}>
                                    <span style={{ width: 36, height: 36, flexShrink: 0, borderRadius: "0.625rem", backgroundColor: "#E8F4F6", color: "#0D5C6B", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon size={17} aria-hidden="true" /></span>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontWeight: 600, fontSize: "0.9375rem", color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.title}</p>
                                        <p style={{ margin: "0.1rem 0 0", fontSize: "0.8125rem", color: "#6B7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.body}</p>
                                        <p style={{ margin: "0.25rem 0 0", fontSize: "0.75rem", color: "#9CA3AF" }}>
                                            {fmt(h.created_at)} · {AUDIENCE_LABEL[h.topic] ?? h.topic}{h.created_by ? ` · ${h.created_by}` : " · automatic"}
                                        </p>
                                    </div>
                                    <div style={{ textAlign: "right", flexShrink: 0, fontSize: "0.8125rem" }}>
                                        <p style={{ margin: 0, fontWeight: 700, color: h.status === "failed" ? "#B91C1C" : "#073D47" }}>{h.status === "sending" ? (stuck(h.created_at) ? "Didn't finish" : "Sending…") : `${h.sent_count} sent`}</p>
                                        {h.failed_count > 0 && <p style={{ margin: "0.1rem 0 0", color: "#B91C1C" }}>{h.failed_count} failed</p>}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            <style>{`@media (max-width: 900px) { .jma-push-grid { grid-template-columns: 1fr !important; } }`}</style>
        </div>
    );
}

function Stat({ icon: Icon, label, value, sub, highlight }: { icon: typeof Users; label: string; value: number; sub: string; highlight?: boolean }) {
    return (
        <div style={{ ...card, padding: "1rem 1.125rem", ...(highlight ? { background: "linear-gradient(135deg, #0D5C6B, #073D47)", borderColor: "#0D5C6B" } : {}) }}>
            <span style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem", fontSize: "0.8125rem", fontWeight: 600, color: highlight ? "rgba(255,255,255,0.75)" : "#6B7280" }}>
                <Icon size={15} style={{ color: highlight ? "#C9A84C" : "#0D5C6B" }} aria-hidden="true" /> {label}
            </span>
            <span style={{ display: "block", fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.625rem", color: highlight ? "#ffffff" : "#073D47", lineHeight: 1.1 }}>{value}</span>
            <span style={{ display: "block", marginTop: "0.25rem", fontSize: "0.75rem", color: highlight ? "rgba(255,255,255,0.6)" : "#9CA3AF" }}>{sub}</span>
        </div>
    );
}
