"use client";

import { useState } from "react";
import { BellRing, BellOff, Share, PlusSquare, Smartphone, Send, Check, Loader2, Settings } from "lucide-react";
import { usePush } from "@/lib/push/use-push";
import { PUSH_TOPICS, type PushTopic } from "@/lib/push/topics";
import Switch from "./Switch";

const card: React.CSSProperties = {
    backgroundColor: "#ffffff", borderRadius: "1.25rem", border: "1px solid #E5E7EB",
    boxShadow: "0 1px 2px rgba(7,61,71,0.04)", overflow: "hidden",
};

export default function NotificationsClient() {
    const push = usePush();
    const [tested, setTested] = useState(false);
    const on = push.state === "on";

    const toggleTopic = (id: PushTopic, value: boolean) => {
        const next = value ? Array.from(new Set([...push.topics, id])) : push.topics.filter((t) => t !== id);
        void push.setTopics(next);
    };

    return (
        <main style={{ minHeight: "100vh", backgroundColor: "#F9FAFB" }}>
            <style>{`@media (max-width: 720px) { .nt-hero { padding: 7.5rem 1.25rem 2.5rem !important; } }`}</style>

            <section className="nt-hero" style={{ background: "linear-gradient(135deg, #073D47 0%, #0D5C6B 60%, #1a7a8f 100%)", padding: "8.5rem 1.5rem 3rem" }}>
                <div style={{ maxWidth: "40rem", margin: "0 auto", textAlign: "center" }}>
                    <div style={{ width: 60, height: 60, margin: "0 auto 1rem", borderRadius: "1.25rem", backgroundColor: "rgba(201,168,76,0.16)", border: "1px solid rgba(201,168,76,0.35)", display: "flex", alignItems: "center", justifyContent: "center", color: "#C9A84C" }}>
                        <BellRing size={28} aria-hidden="true" />
                    </div>
                    <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "clamp(2rem, 5vw, 2.75rem)", color: "#ffffff", lineHeight: 1.1, margin: "0 0 0.625rem" }}>
                        Notifications
                    </h1>
                    <p style={{ fontFamily: "var(--font-inter)", fontSize: "1rem", color: "rgba(255,255,255,0.75)", margin: 0, lineHeight: 1.6 }}>
                        Be the first to know about new campaigns, events and the monthly newsletter. No spam — only what you choose.
                    </p>
                </div>
            </section>

            <div style={{ maxWidth: "40rem", margin: "0 auto", padding: "1.75rem 1.25rem 3rem", display: "grid", gap: "1rem", fontFamily: "var(--font-inter)" }}>
                {push.state === "loading" && (
                    <div style={{ ...card, padding: "1.5rem", display: "flex", alignItems: "center", gap: "0.75rem", color: "#6B7280" }}>
                        <Loader2 size={18} className="jma-spin" aria-hidden="true" /> Checking this device…
                    </div>
                )}

                {push.state === "needs-install" && <InstallSteps />}

                {(push.state === "unsupported" || push.state === "unavailable") && (
                    <div style={{ ...card, padding: "1.5rem" }}>
                        <p style={{ margin: "0 0 0.375rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, color: "#111827", fontSize: "1.0625rem" }}>
                            {push.state === "unavailable" ? "Coming soon" : "Not available on this browser"}
                        </p>
                        <p style={{ margin: 0, color: "#6B7280", fontSize: "0.9375rem", lineHeight: 1.6 }}>
                            {push.state === "unavailable"
                                ? "Notifications are being set up. Please check back shortly."
                                : "Try the JMA UK app on your phone (add this site to your Home Screen), or a recent version of Chrome, Edge, Firefox or Safari."}
                        </p>
                    </div>
                )}

                {push.state === "denied" && (
                    <div style={{ ...card, padding: "1.5rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.625rem" }}>
                            <span style={{ width: 40, height: 40, borderRadius: "0.75rem", backgroundColor: "#FEF2F2", color: "#B91C1C", display: "flex", alignItems: "center", justifyContent: "center" }}><BellOff size={20} aria-hidden="true" /></span>
                            <p style={{ margin: 0, fontFamily: "var(--font-jakarta)", fontWeight: 700, color: "#111827", fontSize: "1.0625rem" }}>Notifications are blocked</p>
                        </div>
                        <p style={{ margin: "0 0 0.75rem", color: "#6B7280", fontSize: "0.9375rem", lineHeight: 1.6 }}>
                            You said no earlier, so your phone won&apos;t let us ask again. To turn them on:
                        </p>
                        <ul style={{ margin: 0, paddingLeft: "1.1rem", color: "#374151", fontSize: "0.9375rem", lineHeight: 1.8 }}>
                            <li><strong>iPhone:</strong> Settings → Notifications → JMA UK → Allow Notifications</li>
                            <li><strong>Android:</strong> long-press the JMA UK app → App info → Notifications</li>
                            <li><strong>Computer:</strong> click the padlock next to the address → Notifications → Allow</li>
                        </ul>
                        <p style={{ margin: "0.75rem 0 0", color: "#9CA3AF", fontSize: "0.8125rem" }}>Then come back to this page.</p>
                    </div>
                )}

                {(push.state === "off" || push.state === "on") && (
                    <>
                        {/* Main switch */}
                        <div style={{ ...card, padding: "1.25rem 1.25rem", display: "flex", alignItems: "center", gap: "1rem" }}>
                            <span style={{ width: 44, height: 44, flexShrink: 0, borderRadius: "0.875rem", display: "flex", alignItems: "center", justifyContent: "center", background: on ? "linear-gradient(135deg, #0D5C6B, #073D47)" : "#F3F4F6", color: on ? "#C9A84C" : "#9CA3AF", transition: "all 200ms ease" }}>
                                {on ? <BellRing size={22} aria-hidden="true" /> : <BellOff size={22} aria-hidden="true" />}
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{ margin: 0, fontFamily: "var(--font-jakarta)", fontWeight: 700, color: "#111827", fontSize: "1.0625rem" }}>Push notifications</p>
                                <p style={{ margin: "0.125rem 0 0", color: on ? "#15803D" : "#6B7280", fontSize: "0.875rem", fontWeight: on ? 600 : 400 }}>
                                    {push.busy ? "Saving…" : on ? "On for this device" : "Off"}
                                </p>
                            </div>
                            <Switch label="Push notifications" checked={on} disabled={push.busy}
                                onChange={(v) => { setTested(false); void (v ? push.enable(push.topics.length ? push.topics : undefined) : push.disable()); }} />
                        </div>

                        {/* Topics */}
                        <div style={{ ...card, opacity: on ? 1 : 0.55, transition: "opacity 200ms ease" }} aria-disabled={!on}>
                            <p style={{ margin: 0, padding: "1rem 1.25rem 0.25rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#9CA3AF" }}>Notify me about</p>
                            {PUSH_TOPICS.map((t, i) => (
                                <div key={t.id} style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.875rem 1.25rem", borderTop: i === 0 ? "none" : "1px solid #F3F4F6" }}>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontWeight: 600, color: "#111827", fontSize: "0.9375rem" }}>{t.label}</p>
                                        <p style={{ margin: "0.125rem 0 0", color: "#6B7280", fontSize: "0.8125rem", lineHeight: 1.5 }}>{t.description}</p>
                                    </div>
                                    <Switch label={t.label} checked={on && push.topics.includes(t.id)} disabled={!on || push.busy} onChange={(v) => toggleTopic(t.id, v)} />
                                </div>
                            ))}
                        </div>

                        {on && (
                            <button type="button" disabled={push.busy || tested} onClick={async () => { if (await push.sendTest()) setTested(true); }}
                                style={{
                                    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", minHeight: 48,
                                    borderRadius: "0.5rem", border: "1px solid #D1D5DB", backgroundColor: "#ffffff", color: tested ? "#15803D" : "#073D47",
                                    fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.9375rem", cursor: push.busy ? "wait" : "pointer",
                                }}>
                                {tested ? <><Check size={17} aria-hidden="true" /> Test sent — check your notifications</> : <><Send size={16} aria-hidden="true" /> Send me a test notification</>}
                            </button>
                        )}
                    </>
                )}

                {push.error && <p role="alert" style={{ margin: 0, color: "#B91C1C", fontSize: "0.875rem", fontWeight: 600 }}>{push.error}</p>}

                <p style={{ margin: "0.5rem 0 0", display: "flex", gap: "0.5rem", color: "#9CA3AF", fontSize: "0.8125rem", lineHeight: 1.6 }}>
                    <Settings size={15} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    Your choice is saved for this device only. We don&apos;t collect your name, number or email for notifications.
                </p>
            </div>
        </main>
    );
}

function InstallSteps() {
    const step = (n: number, icon: React.ReactNode, text: React.ReactNode) => (
        <li style={{ display: "flex", alignItems: "center", gap: "0.875rem", padding: "0.75rem 0", borderTop: n === 1 ? "none" : "1px solid #F3F4F6" }}>
            <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: "50%", backgroundColor: "#0D5C6B", color: "#ffffff", fontWeight: 700, fontSize: "0.8125rem", display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
            <span style={{ flex: 1, color: "#374151", fontSize: "0.9375rem", lineHeight: 1.5 }}>{text}</span>
            <span style={{ color: "#0D5C6B", display: "flex" }} aria-hidden="true">{icon}</span>
        </li>
    );
    return (
        <div style={{ ...card, padding: "1.25rem 1.25rem 0.75rem" }}>
            <p style={{ margin: "0 0 0.25rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, color: "#111827", fontSize: "1.0625rem" }}>Add JMA UK to your Home Screen first</p>
            <p style={{ margin: "0 0 0.5rem", color: "#6B7280", fontSize: "0.9375rem", lineHeight: 1.6 }}>
                On iPhone and iPad, notifications work in the JMA UK app. It takes ten seconds:
            </p>
            <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {step(1, <Share size={18} />, <>Tap the <strong>Share</strong> button in Safari</>)}
                {step(2, <PlusSquare size={18} />, <>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong></>)}
                {step(3, <Smartphone size={18} />, <>Open <strong>JMA UK</strong> from your Home Screen and come back to this page</>)}
            </ol>
        </div>
    );
}
