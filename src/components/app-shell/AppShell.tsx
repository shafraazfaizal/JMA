"use client";

// Native app shell — ONLY visible when JMA is opened from the Home Screen.
// Everything here carries the "app-only" class, which globals.css hides unless
// <html data-standalone> is set (by the inline script in layout.tsx, before
// first paint). Browser visitors never see any of it.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    House, MoonStar, CalendarDays, Trophy, LayoutGrid, ChevronLeft, ChevronRight, X, Heart,
} from "lucide-react";
import {
    APP_TABS, TAB_ROOTS, MORE_GROUPS, isTabActive, isMoreActive, appTitleFor, type AppTab,
} from "@/lib/pwa/app-nav";

const TAB_ICONS: Record<AppTab["icon"], typeof House> = {
    home: House, prayer: MoonStar, events: CalendarDays, quiz: Trophy,
};

export default function AppShell() {
    const pathname = usePathname() ?? "/";
    const [moreOpen, setMoreOpen] = useState(false);

    return (
        <>
            <AppTopBar pathname={pathname} />
            {/* Keeps page content clear of the fixed tab bar */}
            <div className="app-only" aria-hidden="true" style={{ display: "block", height: "calc(64px + env(safe-area-inset-bottom, 0px))" }} />
            <AppTabBar pathname={pathname} moreOpen={moreOpen} onMore={() => setMoreOpen((o) => !o)} />
            <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} pathname={pathname} />
        </>
    );
}

// ── Top bar ──────────────────────────────────────────────────────────────

function AppTopBar({ pathname }: { pathname: string }) {
    const router = useRouter();
    const isRoot = TAB_ROOTS.has(pathname);
    const title = appTitleFor(pathname);

    const goBack = () => {
        if (window.history.length > 1) router.back();
        else router.push("/");
    };

    return (
        <header
            className="app-only app-chrome"
            style={{
                display: "flex", position: "fixed", top: 0, left: 0, right: 0, zIndex: 60,
                paddingTop: "env(safe-area-inset-top, 0px)",
                background: "linear-gradient(180deg, #073D47 0%, #0A4A56 100%)",
                boxShadow: "0 1px 0 rgba(201,168,76,0.25), 0 4px 16px rgba(7,61,71,0.18)",
            }}
        >
            <div style={{ position: "relative", height: "52px", width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 0.5rem 0 0.75rem" }}>
                {isRoot ? (
                    <Link href="/" aria-label="JMA UK home" className="app-press" style={{ display: "flex", alignItems: "center", gap: "0.5rem", textDecoration: "none", minWidth: 0 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- tiny precached icon, works offline */}
                        <img src="/icons/icon-192.png" alt="" width={32} height={32} style={{ display: "block", borderRadius: "8px" }} />
                    </Link>
                ) : (
                    <button type="button" onClick={goBack} className="app-press" aria-label="Back"
                        style={{ display: "flex", alignItems: "center", gap: "0.125rem", minHeight: "44px", padding: "0 0.5rem 0 0", border: "none", background: "transparent", color: "#ffffff", fontFamily: "var(--font-inter)", fontSize: "1rem", cursor: "pointer" }}>
                        <ChevronLeft size={24} aria-hidden="true" style={{ color: "#C9A84C" }} /> Back
                    </button>
                )}

                <p style={{
                    position: "absolute", left: "50%", transform: "translateX(-50%)", maxWidth: "55%",
                    margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#ffffff",
                }}>
                    {title}
                </p>

                {!pathname.startsWith("/donate") ? (
                    <Link href="/donate" className="app-press" style={{
                        display: "inline-flex", alignItems: "center", gap: "0.3rem", minHeight: "34px", padding: "0 0.75rem",
                        borderRadius: "9999px", backgroundColor: "#C9A84C", color: "#073D47", textDecoration: "none",
                        fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.8125rem",
                    }}>
                        <Heart size={13} aria-hidden="true" /> Donate
                    </Link>
                ) : <span style={{ width: 44 }} />}
            </div>
        </header>
    );
}

// ── Bottom tab bar ───────────────────────────────────────────────────────

function AppTabBar({ pathname, moreOpen, onMore }: { pathname: string; moreOpen: boolean; onMore: () => void }) {
    const moreActive = moreOpen || isMoreActive(pathname);

    const tabStyle = (active: boolean): React.CSSProperties => ({
        flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px",
        minHeight: "56px", border: "none", background: "transparent", cursor: "pointer", textDecoration: "none",
        color: active ? "#0D5C6B" : "#6B7280",
        fontFamily: "var(--font-inter)", fontWeight: active ? 700 : 500, fontSize: "0.6875rem",
    });

    return (
        <nav
            className="app-only app-chrome"
            aria-label="App"
            style={{
                display: "flex", position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60,
                paddingBottom: "env(safe-area-inset-bottom, 0px)",
                backgroundColor: "rgba(255,255,255,0.94)",
                backdropFilter: "saturate(180%) blur(16px)", WebkitBackdropFilter: "saturate(180%) blur(16px)",
                borderTop: "1px solid rgba(7,61,71,0.08)",
                boxShadow: "0 -4px 20px rgba(7,61,71,0.06)",
            }}
        >
            {APP_TABS.map((tab) => {
                const active = !moreOpen && isTabActive(tab, pathname);
                const Icon = TAB_ICONS[tab.icon];
                return (
                    <Link key={tab.href} href={tab.href} className="app-press" aria-current={active ? "page" : undefined} style={tabStyle(active)}>
                        <TabIcon Icon={Icon} active={active} />
                        {tab.label}
                    </Link>
                );
            })}
            <button type="button" onClick={onMore} className="app-press" aria-expanded={moreOpen} aria-haspopup="dialog" style={tabStyle(moreActive)}>
                <TabIcon Icon={LayoutGrid} active={moreActive} />
                More
            </button>
        </nav>
    );
}

function TabIcon({ Icon, active }: { Icon: typeof House; active: boolean }) {
    return (
        <span style={{ position: "relative", display: "flex" }}>
            <Icon size={23} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
            {active && (
                <span aria-hidden="true" style={{ position: "absolute", left: "50%", bottom: "-7px", width: "4px", height: "4px", marginLeft: "-2px", borderRadius: "50%", backgroundColor: "#C9A84C" }} />
            )}
        </span>
    );
}

// ── "More" sheet ─────────────────────────────────────────────────────────

function MoreSheet({ open, onClose, pathname }: { open: boolean; onClose: () => void; pathname: string }) {
    const reduceMotion = useReducedMotion();

    // Lock page scroll while open; Esc closes.
    useEffect(() => {
        if (!open) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [open, onClose]);

    return (
        <AnimatePresence>
            {open && (
                <>
                    <motion.div
                        key="more-backdrop"
                        className="app-only"
                        onClick={onClose}
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        style={{ display: "block", position: "fixed", inset: 0, zIndex: 58, backgroundColor: "rgba(7,61,71,0.35)" }}
                    />
                    <motion.div
                        key="more-sheet"
                        className="app-only app-chrome"
                        role="dialog"
                        aria-modal="true"
                        aria-label="More"
                        initial={reduceMotion ? { opacity: 0 } : { y: "100%" }}
                        animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { y: "100%" }}
                        transition={{ type: "spring", damping: 32, stiffness: 340 }}
                        style={{
                            display: "block", position: "fixed", left: 0, right: 0,
                            bottom: "calc(56px + env(safe-area-inset-bottom, 0px))", zIndex: 59,
                            maxHeight: "calc(100dvh - 56px - env(safe-area-inset-bottom, 0px) - env(safe-area-inset-top, 0px) - 64px)",
                            overflowY: "auto", overscrollBehavior: "contain",
                            backgroundColor: "#F9FAFB", borderRadius: "1.25rem 1.25rem 0 0",
                            boxShadow: "0 -12px 40px rgba(7,61,71,0.25)",
                        }}
                    >
                        <div style={{ position: "sticky", top: 0, zIndex: 1, backgroundColor: "#F9FAFB", padding: "0.625rem 1rem 0.5rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <span aria-hidden="true" style={{ position: "absolute", top: "6px", left: "50%", marginLeft: "-18px", width: "36px", height: "4px", borderRadius: "9999px", backgroundColor: "#D1D5DB" }} />
                            <p style={{ margin: "0.75rem 0 0", fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.25rem", color: "#073D47" }}>More</p>
                            <button type="button" onClick={onClose} aria-label="Close" className="app-press"
                                style={{ marginTop: "0.5rem", width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", border: "none", backgroundColor: "#E5E7EB", color: "#374151", cursor: "pointer" }}>
                                <X size={18} aria-hidden="true" />
                            </button>
                        </div>
                        <div style={{ padding: "0.25rem 1rem 1.25rem" }}>
                            {MORE_GROUPS.map((group) => (
                                <section key={group.title} style={{ marginTop: "1rem" }}>
                                    <p style={{ margin: "0 0 0.375rem 0.25rem", fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.75rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#9CA3AF" }}>
                                        {group.title}
                                    </p>
                                    <div style={{ backgroundColor: "#ffffff", borderRadius: "0.875rem", border: "1px solid #E5E7EB", overflow: "hidden" }}>
                                        {group.links.map((link, i) => {
                                            const current = pathname === link.href || pathname.startsWith(link.href + "/");
                                            return (
                                                <Link
                                                    key={link.href}
                                                    href={link.href}
                                                    onClick={onClose}
                                                    className="app-press-row"
                                                    aria-current={current ? "page" : undefined}
                                                    style={{
                                                        display: "flex", alignItems: "center", justifyContent: "space-between",
                                                        minHeight: "50px", padding: "0 0.875rem 0 1rem", textDecoration: "none",
                                                        borderTop: i === 0 ? "none" : "1px solid #F3F4F6",
                                                        fontFamily: "var(--font-inter)", fontSize: "1rem",
                                                        fontWeight: link.highlight || current ? 700 : 500,
                                                        color: link.highlight ? "#B8860B" : current ? "#0D5C6B" : "#111827",
                                                    }}
                                                >
                                                    {link.label}
                                                    <ChevronRight size={18} aria-hidden="true" style={{ color: "#D1D5DB" }} />
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </section>
                            ))}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
