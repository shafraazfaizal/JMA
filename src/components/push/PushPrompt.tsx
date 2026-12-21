"use client";

// A gentle "turn on notifications?" card inside the installed app.
// Shown only when: running as the app, the person hasn't decided yet, they've
// already opened a couple of pages, and they haven't said "Not now" in the last
// 14 days. Never on the home screen (the quiz card lives there) or on /notifications.

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { BellRing, Check, Loader2 } from "lucide-react";
import { usePush } from "@/lib/push/use-push";

const DISMISS_KEY = "jma-push-prompt-dismissed";
const QUIET_DAYS = 14;

const subscribeNoop = () => () => {};
function useIsApp(): boolean {
    return useSyncExternalStore(subscribeNoop, () => document.documentElement.hasAttribute("data-standalone"), () => false);
}

function dismissedRecently(): boolean {
    try {
        const at = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
        return Date.now() - at < QUIET_DAYS * 24 * 60 * 60 * 1000;
    } catch {
        return false;
    }
}

export default function PushPrompt({ pathname }: { pathname: string }) {
    const isApp = useIsApp();
    // Count pages opened in this session ("adjust state during render", no effect).
    const [seen, setSeen] = useState<{ path: string; views: number }>({ path: pathname, views: 1 });
    if (seen.path !== pathname) setSeen({ path: pathname, views: seen.views + 1 });

    if (!isApp || seen.views < 2) return null;
    return <PromptCard pathname={pathname} />;
}

function PromptCard({ pathname }: { pathname: string }) {
    const push = usePush();
    const reduceMotion = useReducedMotion();
    const [visible, setVisible] = useState(false);
    const [done, setDone] = useState(false);

    const undecided = push.state === "off" && typeof Notification !== "undefined" && Notification.permission === "default";
    const rightPage = pathname !== "/" && pathname !== "/notifications";

    useEffect(() => {
        if (!undecided || !rightPage) return;
        const t = window.setTimeout(() => { if (!dismissedRecently()) setVisible(true); }, 1200);
        return () => window.clearTimeout(t);
    }, [undecided, rightPage]);

    const close = (remember: boolean) => {
        if (remember) { try { window.localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* storage blocked */ } }
        setVisible(false);
    };

    const turnOn = async () => {
        const ok = await push.enable();
        if (ok) { setDone(true); window.setTimeout(() => setVisible(false), 2200); }
        else close(true);
    };

    const show = visible && (rightPage || done);

    return (
        <AnimatePresence>
            {show && (
                <motion.div
                    role="dialog" aria-label="Turn on notifications" className="app-only app-chrome"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
                    transition={{ type: "spring", damping: 30, stiffness: 340 }}
                    style={{
                        display: "block", position: "fixed", zIndex: 56,
                        left: "max(12px, env(safe-area-inset-left, 0px))", right: "max(12px, env(safe-area-inset-right, 0px))",
                        bottom: "calc(92px + env(safe-area-inset-bottom, 0px))",
                        maxWidth: 440, margin: "0 auto", padding: "1rem",
                        backgroundColor: "#ffffff", borderRadius: "1.25rem", border: "1px solid #E5E7EB",
                        boxShadow: "0 18px 48px rgba(7,61,71,0.22), 0 2px 6px rgba(7,61,71,0.06)",
                        fontFamily: "var(--font-inter)",
                    }}
                >
                    {done ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                            <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: "0.75rem", backgroundColor: "#ECFDF3", color: "#15803D", display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={20} aria-hidden="true" /></span>
                            <p style={{ margin: 0, fontWeight: 600, color: "#111827", fontSize: "0.9375rem" }}>
                                You&apos;re in. <Link href="/notifications" style={{ color: "#0D5C6B" }}>Choose topics</Link>
                            </p>
                        </div>
                    ) : (
                        <>
                            <div style={{ display: "flex", gap: "0.75rem" }}>
                                <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: "0.75rem", background: "linear-gradient(135deg, #0D5C6B, #073D47)", color: "#C9A84C", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    <BellRing size={20} aria-hidden="true" />
                                </span>
                                <div style={{ minWidth: 0 }}>
                                    <p style={{ margin: 0, fontFamily: "var(--font-jakarta)", fontWeight: 700, color: "#111827", fontSize: "1rem" }}>Stay in the loop?</p>
                                    <p style={{ margin: "0.2rem 0 0", color: "#6B7280", fontSize: "0.875rem", lineHeight: 1.5 }}>
                                        Get a notification for new campaigns, events and the monthly newsletter.
                                    </p>
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.875rem" }}>
                                <button type="button" onClick={() => close(true)} style={{ flex: 1, minHeight: 44, borderRadius: "0.5rem", border: "1px solid #E5E7EB", backgroundColor: "#ffffff", color: "#374151", fontWeight: 600, fontSize: "0.9375rem", cursor: "pointer" }}>
                                    Not now
                                </button>
                                <button type="button" onClick={turnOn} disabled={push.busy} style={{ flex: 1.4, minHeight: 44, borderRadius: "0.5rem", border: "none", backgroundColor: "#0D5C6B", color: "#ffffff", fontWeight: 700, fontSize: "0.9375rem", cursor: push.busy ? "wait" : "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}>
                                    {push.busy ? <Loader2 size={16} className="jma-spin" aria-hidden="true" /> : <BellRing size={16} aria-hidden="true" />} Turn on
                                </button>
                            </div>
                        </>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
