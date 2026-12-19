"use client";

// Admin on phones (≤900px) and in the installed "JMA Admin" app:
// glass top bar, floating glass tab bar (same style as the public app) and a
// "Menu" sheet with every admin section. Hidden on desktop by CSS
// (.jma-admin-mobile), where the sidebar is used instead.

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, HandCoins, Flag, Brain, LayoutGrid, ExternalLink, LogOut, X } from "lucide-react";
import { navItems, isAdminNavActive } from "./admin-nav";

const TABS = [
    { href: "/admin", label: "Home", icon: LayoutDashboard, exact: true },
    { href: "/admin/donations", label: "Donations", icon: HandCoins },
    { href: "/admin/campaigns", label: "Campaigns", icon: Flag },
    { href: "/admin/quiz", label: "Quiz", icon: Brain },
];

function sectionTitle(pathname: string): string {
    const match = [...navItems]
        .sort((a, b) => b.href.length - a.href.length)
        .find((item) => isAdminNavActive(item, pathname));
    return match?.label ?? "JMA Admin";
}

type Pending = { href: string; from: string } | null;

export default function AdminMobileChrome({ pathname, pendingDonations, onLogout }: {
    pathname: string;
    pendingDonations: number;
    onLogout: () => void;
}) {
    const reduceMotion = useReducedMotion();
    const [menuOpen, setMenuOpen] = useState(false);
    const [pending, setPending] = useState<Pending>(null);
    // Close the menu whenever the page changes ("adjust state during render" — no effect needed).
    const [menuPath, setMenuPath] = useState(pathname);
    if (menuPath !== pathname) {
        setMenuPath(pathname);
        if (menuOpen) setMenuOpen(false);
    }

    useEffect(() => {
        if (!menuOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKey);
        return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
    }, [menuOpen]);

    const pendingHref = pending && pending.from === pathname ? pending.href : null;
    const tabMatch = TABS.find((t) => isAdminNavActive(t, pathname))?.href ?? null;
    const activeKey = menuOpen ? "menu" : pendingHref ?? tabMatch ?? "menu";

    const tabStyle = (active: boolean): React.CSSProperties => ({
        position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2px",
        minHeight: "54px", border: "none", background: "transparent", cursor: "pointer", textDecoration: "none",
        color: active ? "#073D47" : "rgba(7,61,71,0.55)",
        fontFamily: "var(--font-inter)", fontWeight: active ? 700 : 600, fontSize: "0.65625rem",
        transition: "color 160ms ease", WebkitTapHighlightColor: "transparent",
    });
    const pill = (
        <motion.span layoutId="jma-admin-tab-pill" aria-hidden="true" className="jma-tab-pill"
            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38, mass: 0.8 }} />
    );
    const badge = pendingDonations > 0 && (
        <span aria-hidden="true" style={{
            position: "absolute", top: -6, right: -10, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9999,
            backgroundColor: "#C9A84C", color: "#073D47", fontSize: "0.625rem", fontWeight: 800, lineHeight: "18px", textAlign: "center",
            boxShadow: "0 0 0 2px #ffffff",
        }}>{pendingDonations > 99 ? "99+" : pendingDonations}</span>
    );

    return (
        <div className="jma-admin-mobile">
            {/* Top bar */}
            <header className="app-chrome" style={{
                position: "fixed", top: 0, left: 0, right: 0, zIndex: 60,
                paddingTop: "env(safe-area-inset-top, 0px)",
                background: "linear-gradient(180deg, rgba(7,61,71,0.94) 0%, rgba(10,74,86,0.86) 100%)",
                backdropFilter: "saturate(180%) blur(20px)", WebkitBackdropFilter: "saturate(180%) blur(20px)",
                boxShadow: "inset 0 -1px 0 rgba(201,168,76,0.30), 0 6px 24px rgba(7,61,71,0.18)",
            }}>
                <div style={{ height: 56, display: "flex", alignItems: "center", gap: "0.75rem", padding: "0 0.75rem 0 max(0.875rem, env(safe-area-inset-left, 0px))" }}>
                    <Link href="/admin" aria-label="Admin home" className="app-press" style={{ display: "flex", flexShrink: 0 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
                        <img src="/icons/admin/icon-192.png" alt="" width={32} height={32} style={{ display: "block", borderRadius: 8 }} />
                    </Link>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.625rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#C9A84C" }}>JMA Admin</p>
                        <p style={{ margin: 0, fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {sectionTitle(pathname)}
                        </p>
                    </div>
                    <a href="/" target="_blank" rel="noopener noreferrer" aria-label="View live site" className="app-press" style={{
                        width: 38, height: 38, borderRadius: "0.625rem", display: "flex", alignItems: "center", justifyContent: "center",
                        color: "#ffffff", backgroundColor: "rgba(255,255,255,0.10)", border: "1px solid rgba(255,255,255,0.14)",
                    }}>
                        <ExternalLink size={17} aria-hidden="true" />
                    </a>
                </div>
            </header>

            {/* Floating glass tab bar */}
            <nav className="app-chrome jma-tabbar" aria-label="Admin">
                <div className="jma-tabbar__glass">
                    {TABS.map((tab) => {
                        const active = activeKey === tab.href;
                        const Icon = tab.icon;
                        return (
                            <Link key={tab.href} href={tab.href} className="app-press" aria-current={active ? "page" : undefined} style={tabStyle(active)}
                                onClick={() => { setMenuOpen(false); if (tab.href !== pathname) setPending({ href: tab.href, from: pathname }); }}>
                                {active && pill}
                                <span style={{ position: "relative", display: "flex" }}>
                                    <Icon size={22} strokeWidth={active ? 2.35 : 1.9} aria-hidden="true" />
                                    {tab.href === "/admin/donations" && badge}
                                </span>
                                <span style={{ position: "relative" }}>{tab.label}</span>
                                {tab.href === "/admin/donations" && pendingDonations > 0 && <span className="sr-only">, {pendingDonations} awaiting check</span>}
                            </Link>
                        );
                    })}
                    <button type="button" onClick={() => setMenuOpen((o) => !o)} className="app-press" aria-expanded={menuOpen} aria-haspopup="dialog" style={tabStyle(activeKey === "menu")}>
                        {activeKey === "menu" && pill}
                        <LayoutGrid size={22} strokeWidth={activeKey === "menu" ? 2.35 : 1.9} aria-hidden="true" style={{ position: "relative" }} />
                        <span style={{ position: "relative" }}>Menu</span>
                    </button>
                </div>
            </nav>

            {/* Menu sheet */}
            <AnimatePresence>
                {menuOpen && (
                    <>
                        <motion.div key="admin-menu-backdrop" onClick={() => setMenuOpen(false)}
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                            style={{ position: "fixed", inset: 0, zIndex: 58, backgroundColor: "rgba(7,61,71,0.30)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }} />
                        <motion.div key="admin-menu" role="dialog" aria-modal="true" aria-label="Admin menu" className="app-chrome"
                            initial={reduceMotion ? { opacity: 0 } : { y: 40, opacity: 0, scale: 0.97 }}
                            animate={reduceMotion ? { opacity: 1 } : { y: 0, opacity: 1, scale: 1 }}
                            exit={reduceMotion ? { opacity: 0 } : { y: 40, opacity: 0, scale: 0.97 }}
                            transition={{ type: "spring", damping: 32, stiffness: 340 }}
                            style={{
                                position: "fixed", zIndex: 61, transformOrigin: "50% 100%",
                                left: "max(10px, env(safe-area-inset-left, 0px))", right: "max(10px, env(safe-area-inset-right, 0px))",
                                bottom: "calc(84px + env(safe-area-inset-bottom, 0px))",
                                maxHeight: "calc(100dvh - 84px - 72px - env(safe-area-inset-bottom, 0px) - env(safe-area-inset-top, 0px))",
                                overflowY: "auto", overscrollBehavior: "contain",
                                backgroundColor: "#F9FAFB", borderRadius: "1.5rem", border: "1px solid rgba(255,255,255,0.7)",
                                boxShadow: "0 24px 60px rgba(7,61,71,0.30), 0 2px 8px rgba(7,61,71,0.08)",
                            }}>
                            <div style={{ position: "sticky", top: 0, zIndex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1rem 1rem 0.5rem", backgroundColor: "#F9FAFB" }}>
                                <p style={{ margin: 0, fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.25rem", color: "#073D47" }}>All sections</p>
                                <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close" className="app-press" style={{
                                    width: 36, height: 36, borderRadius: "50%", border: "none", backgroundColor: "#E5E7EB", color: "#374151",
                                    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                                }}><X size={18} aria-hidden="true" /></button>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0.5rem", padding: "0.5rem 1rem 1rem" }}>
                                {navItems.map((item) => {
                                    const active = isAdminNavActive(item, pathname);
                                    const Icon = item.icon;
                                    return (
                                        <Link key={item.href} href={item.href} className="app-press" onClick={() => setMenuOpen(false)} style={{
                                            position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.45rem",
                                            padding: "0.875rem 0.375rem 0.75rem", borderRadius: "1rem", textDecoration: "none", textAlign: "center",
                                            backgroundColor: active ? "#E8F4F6" : "#ffffff", border: `1px solid ${active ? "#B9DCE2" : "#EEF0F2"}`,
                                        }}>
                                            <span style={{
                                                position: "relative", width: 40, height: 40, borderRadius: "0.75rem", display: "flex", alignItems: "center", justifyContent: "center",
                                                background: active ? "linear-gradient(135deg, #0D5C6B, #073D47)" : "#F3F6F7", color: active ? "#C9A84C" : "#0D5C6B",
                                            }}>
                                                <Icon size={19} aria-hidden="true" />
                                                {item.href === "/admin/donations" && badge}
                                            </span>
                                            <span style={{ fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.75rem", lineHeight: 1.25, color: "#1F2937" }}>{item.label}</span>
                                        </Link>
                                    );
                                })}
                            </div>

                            <div style={{ margin: "0 1rem 1rem", borderRadius: "0.875rem", backgroundColor: "#ffffff", border: "1px solid #EEF0F2", overflow: "hidden" }}>
                                <a href="/" target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.875rem 1rem", minHeight: 48, textDecoration: "none", color: "#111827", fontFamily: "var(--font-inter)", fontWeight: 500, fontSize: "0.9375rem" }}>
                                    <ExternalLink size={18} style={{ color: "#0D5C6B" }} aria-hidden="true" /> View live site
                                </a>
                                <button type="button" onClick={() => { setMenuOpen(false); onLogout(); }} style={{
                                    width: "100%", display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.875rem 1rem", minHeight: 48,
                                    border: "none", borderTop: "1px solid #F3F4F6", background: "none", cursor: "pointer", textAlign: "left",
                                    color: "#B91C1C", fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.9375rem",
                                }}>
                                    <LogOut size={18} aria-hidden="true" /> Sign out
                                </button>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
