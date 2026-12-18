"use client";

// Homepage slide-in card for an open Newsletter Quiz.
// - Non-blocking: bottom-right on desktop, bottom sheet on phones.
// - Appears once the visitor scrolls past the hero (or after 10s), never on load.
// - Dismissed once = hidden for that quiz. Taken the quiz = never shown again.
// - Waits while the PWA install banner is open (one prompt at a time).
// - Steps aside while the donation form is on screen (never covers Donate).
// - Everything is decided after mount, so there's no hydration mismatch.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Clock, ArrowRight, X } from "lucide-react";
import type { QuizPromo } from "@/lib/newsletter-quiz/promo";
import {
    isQuizPromoHidden,
    dismissQuizPromo,
    isPwaBannerOpen,
    PWA_BANNER_EVENT,
    formatTimeLeft,
} from "@/lib/newsletter-quiz/promo-storage";

// The hero highlight already shows the quiz at the top of the page, so the
// card waits until the visitor scrolls past most of the hero (or 10 seconds).
const SHOW_AFTER_MS = 10000;
const SHOW_AFTER_SCROLL_RATIO = 0.6; // of the viewport height

export default function QuizPromoCard({ quiz }: { quiz: QuizPromo }) {
    const reduceMotion = useReducedMotion();
    const [triggered, setTriggered] = useState(false); // timer or scroll fired (and eligible)
    const [pwaOpen, setPwaOpen] = useState(false);
    const [closed, setClosed] = useState(false);
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [avoiding, setAvoiding] = useState(false); // a [data-promo-avoid] section (donation form) is on screen

    const closesAt = new Date(quiz.closes_at).getTime();

    // Eligibility is checked in the browser, then the card is triggered after
    // a few seconds or on first scroll, whichever comes first.
    useEffect(() => {
        if (isQuizPromoHidden(quiz.slug)) return;
        if (Date.now() >= closesAt) return;

        let done = false;
        const fire = () => {
            if (done) return;
            done = true;
            const left = closesAt - Date.now();
            if (left <= 0) return;
            setPwaOpen(isPwaBannerOpen());
            setTimeLeft(left);
            setTriggered(true);
        };
        const timer = window.setTimeout(fire, SHOW_AFTER_MS);
        const onScroll = () => { if (window.scrollY > window.innerHeight * SHOW_AFTER_SCROLL_RATIO) fire(); };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("scroll", onScroll);
        };
    }, [quiz.slug, closesAt]);

    // One prompt at a time: follow the PWA install banner
    useEffect(() => {
        const onPwa = (e: Event) => {
            const open = !!(e as CustomEvent<{ open: boolean }>).detail?.open;
            if (open) setPwaOpen(true);
            else window.setTimeout(() => setPwaOpen(false), 800);
        };
        window.addEventListener(PWA_BANNER_EVENT, onPwa);
        return () => window.removeEventListener(PWA_BANNER_EVENT, onPwa);
    }, []);

    // Step aside while the donation form (any [data-promo-avoid] section) is on
    // screen, so the card never covers a Donate button. Comes back afterwards.
    useEffect(() => {
        if (!triggered || typeof IntersectionObserver === "undefined") return;
        const targets = Array.from(document.querySelectorAll("[data-promo-avoid]"));
        if (targets.length === 0) return;
        const onScreen = new Set<Element>();
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) onScreen.add(entry.target);
                else onScreen.delete(entry.target);
            }
            setAvoiding(onScreen.size > 0);
        }, { threshold: 0.15 });
        targets.forEach((t) => observer.observe(t));
        return () => observer.disconnect();
    }, [triggered]);

    // Live countdown; hides itself when the quiz closes
    useEffect(() => {
        if (!triggered) return;
        const id = window.setInterval(() => {
            const left = closesAt - Date.now();
            if (left <= 0) setClosed(true);
            else setTimeLeft(left);
        }, 30000);
        return () => window.clearInterval(id);
    }, [triggered, closesAt]);

    const close = useCallback(() => {
        dismissQuizPromo(quiz.slug);
        setClosed(true);
    }, [quiz.slug]);

    const visible = triggered && !pwaOpen && !closed && !avoiding && timeLeft !== null;

    // Esc closes it (only while visible)
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [visible, close]);

    return (
        <AnimatePresence>
            {visible && (
                <motion.aside
                    key="quiz-promo"
                    className="jma-quiz-promo"
                    role="complementary"
                    aria-label={`${quiz.issue_label} newsletter quiz`}
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 32 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
                    transition={{ duration: reduceMotion ? 0.15 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                    <style>{`
                        .jma-quiz-promo {
                            position: fixed;
                            right: 24px;
                            bottom: 24px;
                            width: 344px;
                            z-index: 45; /* under the navbar (50) and its mobile menu, above content */
                            border-radius: 1rem;
                            background: #FFFDF8;
                            border: 1px solid #E9DFC3;
                            box-shadow: 0 20px 50px rgba(7,61,71,0.28), 0 3px 10px rgba(7,61,71,0.10);
                            padding: 1rem 1.125rem 1.125rem;
                            color: #111827;
                            overflow: hidden;
                        }
                        .jma-quiz-promo::before {
                            content: "";
                            position: absolute; left: 0; top: 0; right: 0; height: 4px;
                            background: linear-gradient(90deg, #0D5C6B 0%, #C9A84C 100%);
                        }
                        .jma-quiz-promo__cta { width: auto; }
                        @media (max-width: 640px) {
                            .jma-quiz-promo {
                                left: 12px;
                                right: 12px;
                                width: auto;
                                bottom: calc(12px + env(safe-area-inset-bottom, 0px));
                                padding: 0.875rem 1rem 1rem;
                            }
                            .jma-quiz-promo__cta { width: 100%; justify-content: center; }
                            .jma-quiz-promo__body { font-size: 0.8125rem !important; margin-bottom: 0.75rem !important; }
                        }
                        .jma-quiz-promo__cta:hover { filter: brightness(1.05); }
                        .jma-quiz-promo__close:hover { background: #F3EEDF !important; }
                        .jma-quiz-promo__cta:focus-visible,
                        .jma-quiz-promo__close:focus-visible { outline: 2px solid #0D5C6B; outline-offset: 2px; }
                    `}</style>

                    <button
                        type="button"
                        onClick={close}
                        aria-label="Close"
                        className="jma-quiz-promo__close"
                        style={{
                            position: "absolute", top: "8px", right: "6px", width: "40px", height: "40px",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            borderRadius: "50%", border: "none", background: "transparent",
                            color: "#6B7280", cursor: "pointer",
                        }}
                    >
                        <X size={18} aria-hidden="true" />
                    </button>

                    {/* Badge + countdown on one row */}
                    <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", flexWrap: "wrap", margin: "0.25rem 2.5rem 0.625rem 0" }}>
                        <span style={{
                            display: "inline-flex", alignItems: "center", gap: "0.375rem",
                            backgroundColor: "#E8F4F6", border: "1px solid #CDE5EA",
                            borderRadius: "9999px", padding: "0.2rem 0.625rem",
                        }}>
                            <BookOpen size={12} style={{ color: "#0D5C6B" }} aria-hidden="true" />
                            <span style={{ fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.6875rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#0D5C6B" }}>
                                Read &amp; Win
                            </span>
                        </span>
                        {timeLeft !== null && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontFamily: "var(--font-inter)", fontSize: "0.75rem", fontWeight: 500, color: "#92400E" }}>
                                <Clock size={13} aria-hidden="true" />
                                Closes in {formatTimeLeft(timeLeft)}
                            </span>
                        )}
                    </div>

                    <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.0625rem", lineHeight: 1.3, color: "#073D47", margin: "0 0 0.25rem" }}>
                        The {quiz.issue_label} quiz is open
                    </p>
                    <p className="jma-quiz-promo__body" style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", lineHeight: 1.5, color: "#4B5563", margin: "0 0 0.875rem" }}>
                        Get full marks and your name goes in the {quiz.next_issue_label} newsletter.
                    </p>

                    <Link
                        href={`/community/quiz/newsletter/${quiz.slug}`}
                        onClick={() => dismissQuizPromo(quiz.slug)}
                        className="jma-quiz-promo__cta"
                        style={{
                            display: "inline-flex", alignItems: "center", gap: "0.5rem",
                            minHeight: "44px", padding: "0 1.125rem", borderRadius: "0.5rem",
                            backgroundColor: "#0D5C6B", color: "#ffffff", textDecoration: "none",
                            fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem",
                            boxSizing: "border-box",
                        }}
                    >
                        Take the quiz · 2 min <ArrowRight size={16} style={{ color: "#C9A84C" }} aria-hidden="true" />
                    </Link>
                </motion.aside>
            )}
        </AnimatePresence>
    );
}
