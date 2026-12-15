"use client";

// /community/quiz — two tabs: the existing Monthly Zoom Quiz (unchanged
// QuizClient) and the new Newsletter Quiz hub. "#newsletter" in the URL opens
// the newsletter tab directly.

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, Lock, ArrowRight, Video } from "lucide-react";
import QuizClient from "@/components/community/QuizClient";
import type { DBQuizSession } from "@/types/database";
import type { NewsletterQuizState } from "@/types/newsletter-quiz";

export interface NewsletterQuizCard {
    slug: string;
    title: string;
    issue_label: string;
    next_issue_label: string;
    intro: string | null;
    state: NewsletterQuizState;
    opensLabel: string;
    closesLabel: string;
    reveal_answers: boolean;
}

type Tab = "zoom" | "newsletter";

export default function QuizTabs({
    activeSession,
    latestWinner,
    newsletterQuizzes,
}: {
    activeSession: DBQuizSession | null;
    latestWinner: DBQuizSession | null;
    newsletterQuizzes: NewsletterQuizCard[];
}) {
    const [tab, setTab] = useState<Tab>("zoom");

    useEffect(() => {
        const fromHash = () => setTab(window.location.hash === "#newsletter" ? "newsletter" : "zoom");
        fromHash();
        window.addEventListener("hashchange", fromHash);
        return () => window.removeEventListener("hashchange", fromHash);
    }, []);

    const choose = (next: Tab) => {
        setTab(next);
        const url = next === "newsletter" ? "#newsletter" : window.location.pathname;
        window.history.replaceState(null, "", url);
    };

    const switcher = <TabSwitch tab={tab} onChange={choose} />;

    if (tab === "zoom") {
        return <QuizClient activeSession={activeSession} latestWinner={latestWinner} headerSlot={switcher} />;
    }
    return <NewsletterQuizHub quizzes={newsletterQuizzes} switcher={switcher} />;
}

function TabSwitch({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
    const item = (value: Tab, label: string, Icon: typeof Video) => {
        const active = tab === value;
        return (
            <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(value)}
                style={{
                    display: "inline-flex", alignItems: "center", gap: "0.5rem",
                    padding: "0.625rem 1.125rem", minHeight: "44px", borderRadius: "0.5rem", border: "none",
                    cursor: "pointer", whiteSpace: "nowrap",
                    fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.875rem",
                    backgroundColor: active ? "#ffffff" : "transparent",
                    color: active ? "#073D47" : "rgba(255,255,255,0.8)",
                    transition: "background-color 0.15s ease, color 0.15s ease",
                }}
            >
                <Icon size={16} aria-hidden="true" />
                {label}
            </button>
        );
    };

    return (
        <div
            role="tablist"
            aria-label="Quiz type"
            style={{
                display: "inline-flex", gap: "0.25rem", padding: "0.3rem", marginTop: "1.75rem",
                borderRadius: "0.75rem", backgroundColor: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.18)", maxWidth: "100%", overflowX: "auto",
            }}
        >
            {item("zoom", "Monthly Zoom Quiz", Video)}
            {item("newsletter", "Newsletter Quiz", BookOpen)}
        </div>
    );
}

function NewsletterQuizHub({ quizzes, switcher }: { quizzes: NewsletterQuizCard[]; switcher: React.ReactNode }) {
    const open = quizzes.filter((q) => q.state === "open");
    const upcoming = quizzes.filter((q) => q.state === "not_open").reverse();
    const past = quizzes.filter((q) => q.state === "closed");

    return (
        <main style={{ minHeight: "100vh", backgroundColor: "#F9FAFB" }}>
            <section style={{
                background: "linear-gradient(135deg, #073D47 0%, #0D5C6B 60%, #1a7a8f 100%)",
                padding: "8rem 1.5rem 4rem",
            }}>
                <div style={{ maxWidth: "56rem", margin: "0 auto", textAlign: "center" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", backgroundColor: "rgba(201,168,76,0.15)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: "9999px", padding: "0.375rem 1rem", marginBottom: "1.5rem" }}>
                        <BookOpen size={14} style={{ color: "#C9A84C" }} aria-hidden="true" />
                        <span style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", fontWeight: 600, color: "#C9A84C" }}>
                            Read &amp; Win
                        </span>
                    </div>
                    <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "clamp(2rem, 5vw, 3.25rem)", color: "#ffffff", lineHeight: 1.1, marginBottom: "1rem" }}>
                        Newsletter Quiz
                    </h1>
                    <p style={{ fontFamily: "var(--font-inter)", fontSize: "1.0625rem", color: "rgba(255,255,255,0.75)", lineHeight: 1.7, maxWidth: "520px", margin: "0 auto" }}>
                        Every JMA UK newsletter ends with a short quiz on the stories inside. Get full marks within the first three days and your name could appear in the next issue.
                    </p>
                    {switcher}
                </div>
            </section>

            <div style={{ maxWidth: "48rem", margin: "0 auto", padding: "3rem 1.5rem 4rem", display: "flex", flexDirection: "column", gap: "2rem" }}>
                {quizzes.length === 0 && (
                    <div style={{ backgroundColor: "#ffffff", borderRadius: "1rem", border: "1px solid #E5E7EB", padding: "2.5rem 1.5rem", textAlign: "center" }}>
                        <BookOpen size={28} style={{ color: "#0D5C6B", marginBottom: "0.75rem" }} aria-hidden="true" />
                        <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.125rem", color: "#111827", margin: "0 0 0.375rem" }}>
                            The first Read &amp; Win quiz is coming soon
                        </p>
                        <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#6B7280", margin: 0 }}>
                            Look out for the QR code at the end of the next JMA UK newsletter.
                        </p>
                    </div>
                )}

                {open.map((q) => (
                    <Link key={q.slug} href={`/community/quiz/newsletter/${q.slug}`} style={{ textDecoration: "none" }}>
                        <div style={{
                            background: "linear-gradient(135deg, #073D47 0%, #0D5C6B 100%)", borderRadius: "1rem",
                            padding: "1.75rem", color: "#ffffff", boxShadow: "0 8px 24px rgba(7,61,71,0.18)",
                        }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", backgroundColor: "rgba(201,168,76,0.2)", borderRadius: "9999px", padding: "0.3rem 0.875rem", marginBottom: "0.875rem", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", fontWeight: 700, color: "#C9A84C" }}>
                                <span style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: "#C9A84C" }} /> Open now
                            </span>
                            <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.375rem", margin: "0 0 0.375rem" }}>{q.title}</p>
                            <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "rgba(255,255,255,0.75)", margin: "0 0 1.25rem" }}>
                                Closes {q.closesLabel}
                            </p>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", backgroundColor: "#C9A84C", color: "#073D47", borderRadius: "0.5rem", padding: "0.75rem 1.25rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem" }}>
                                Take the quiz <ArrowRight size={16} aria-hidden="true" />
                            </span>
                        </div>
                    </Link>
                ))}

                {upcoming.length > 0 && (
                    <HubSection title="Coming up">
                        {upcoming.map((q) => (
                            <HubRow key={q.slug} href={`/community/quiz/newsletter/${q.slug}`} icon={<Clock size={18} style={{ color: "#0D5C6B" }} aria-hidden="true" />} title={q.title} sub={`Opens ${q.opensLabel}`} />
                        ))}
                    </HubSection>
                )}

                {past.length > 0 && (
                    <HubSection title="Past quizzes">
                        {past.map((q) => (
                            <HubRow
                                key={q.slug}
                                href={`/community/quiz/newsletter/${q.slug}`}
                                icon={<Lock size={18} style={{ color: "#6B7280" }} aria-hidden="true" />}
                                title={q.title}
                                sub={q.reveal_answers ? "Closed · see the answers" : `Closed · full-mark names in the ${q.next_issue_label} issue`}
                            />
                        ))}
                    </HubSection>
                )}
            </div>
        </main>
    );
}

function HubSection({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section>
            <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.125rem", color: "#111827", margin: "0 0 0.875rem" }}>{title}</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>{children}</div>
        </section>
    );
}

function HubRow({ href, icon, title, sub }: { href: string; icon: React.ReactNode; title: string; sub: string }) {
    return (
        <Link href={href} style={{
            display: "flex", alignItems: "center", gap: "0.875rem", textDecoration: "none",
            backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "0.875rem", padding: "1rem 1.125rem",
        }}>
            <span style={{ width: 40, height: 40, borderRadius: "50%", backgroundColor: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                {icon}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem", color: "#111827" }}>{title}</span>
                <span style={{ display: "block", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280", marginTop: "0.125rem" }}>{sub}</span>
            </span>
            <ArrowRight size={16} style={{ color: "#9CA3AF", flexShrink: 0 }} aria-hidden="true" />
        </Link>
    );
}
