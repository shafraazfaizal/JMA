"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
    BookOpen, Clock, Lock, CheckCircle2, AlertCircle, Award, Eye, ArrowRight,
} from "lucide-react";
import { submitNewsletterQuizAction } from "@/app/community/quiz/newsletter/actions";
import { markQuizTaken } from "@/lib/newsletter-quiz/promo-storage";
import type {
    NewsletterQuizState,
    NewsletterQuizSubmitResult,
    PublicNewsletterQuiz,
    PublicQuizQuestion,
    RevealedQuizQuestion,
} from "@/types/newsletter-quiz";

interface Props {
    quiz: PublicNewsletterQuiz;
    state: NewsletterQuizState;
    questions: PublicQuizQuestion[] | null;
    revealed: RevealedQuizQuestion[] | null;
    preview: boolean;
    opensLabel: string;
    closesLabel: string;
}

const LETTERS = ["A", "B", "C", "D", "E"];

const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "0.8rem 1rem",
    borderRadius: "0.625rem",
    border: "1.5px solid #E5E7EB",
    backgroundColor: "#ffffff",
    fontFamily: "var(--font-inter)",
    fontSize: "16px", // 16px stops iOS Safari zooming into the field
    color: "#111827",
    outline: "none",
    boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = {
    display: "block",
    fontFamily: "var(--font-inter)",
    fontWeight: 600,
    fontSize: "0.875rem",
    color: "#374151",
    marginBottom: "0.4rem",
};

const cardStyle: React.CSSProperties = {
    backgroundColor: "#ffffff",
    borderRadius: "1rem",
    border: "1px solid #E5E7EB",
    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
    padding: "1.5rem",
};

export default function NewsletterQuizClient({
    quiz, state, questions, revealed, preview, opensLabel, closesLabel,
}: Props) {
    const [form, setForm] = useState({ full_name: "", email: "", phone: "", website: "" });
    const [consent, setConsent] = useState(false);
    const [answers, setAnswers] = useState<Record<string, number>>({});
    const [error, setError] = useState("");
    const [alreadyTaken, setAlreadyTaken] = useState(false);
    const [result, setResult] = useState<NewsletterQuizSubmitResult | null>(null);
    const [isPending, startTransition] = useTransition();

    const total = questions?.length ?? 0;
    const answered = useMemo(
        () => (questions ?? []).filter((q) => answers[q.id] !== undefined).length,
        [questions, answers]
    );
    const canSubmit =
        !preview &&
        state === "open" &&
        total > 0 &&
        answered === total &&
        form.full_name.trim().length >= 2 &&
        form.email.trim().length > 3 &&
        !isPending;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        if (answered < total) {
            setError("Please answer every question.");
            return;
        }
        startTransition(async () => {
            const res = await submitNewsletterQuizAction({
                slug: quiz.slug,
                full_name: form.full_name,
                email: form.email,
                phone: form.phone,
                name_consent: consent,
                answers,
                website: form.website,
            });
            if (res.success) {
                markQuizTaken(quiz.slug);
                setResult(res);
                window.scrollTo({ top: 0, behavior: "smooth" });
            } else if (res.alreadyTaken) {
                markQuizTaken(quiz.slug);
                setAlreadyTaken(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
                setError(res.error ?? "Something went wrong. Please try again.");
            }
        });
    };

    return (
        <main style={{ minHeight: "100dvh", backgroundColor: "#F5F0E1" }}>
            <style>{`
                .nlq-option { transition: border-color 0.15s ease, background-color 0.15s ease; }
                .nlq-option:hover { border-color: #0D5C6B; }
                .nlq-input:focus { border-color: #0D5C6B !important; box-shadow: 0 0 0 3px rgba(13,92,107,0.12); }
                @media (max-width: 640px) {
                    .nlq-hero { padding: 8.25rem 1.25rem 2.5rem !important; }
                    .nlq-body { padding: 1.5rem 1rem 3rem !important; }
                }
            `}</style>

            {/* Hero */}
            <section
                className="nlq-hero"
                style={{
                    background: "linear-gradient(135deg, #073D47 0%, #0D5C6B 60%, #1a7a8f 100%)",
                    padding: "8rem 1.5rem 3.5rem",
                }}
            >
                <div style={{ maxWidth: "42rem", margin: "0 auto", textAlign: "center" }}>
                    <div style={{
                        display: "inline-flex", alignItems: "center", gap: "0.5rem",
                        backgroundColor: "rgba(201,168,76,0.15)", border: "1px solid rgba(201,168,76,0.4)",
                        borderRadius: "9999px", padding: "0.375rem 1rem", marginBottom: "1.25rem",
                    }}>
                        <BookOpen size={14} style={{ color: "#C9A84C" }} aria-hidden="true" />
                        <span style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", fontWeight: 600, color: "#C9A84C" }}>
                            Read &amp; Win · {quiz.issue_label} Newsletter
                        </span>
                    </div>
                    <h1 style={{
                        fontFamily: "var(--font-jakarta)", fontWeight: 800,
                        fontSize: "clamp(1.75rem, 6vw, 2.75rem)", color: "#ffffff", lineHeight: 1.15, margin: "0 0 0.875rem",
                    }}>
                        {quiz.title}
                    </h1>
                    {quiz.intro && (
                        <p style={{
                            fontFamily: "var(--font-inter)", fontSize: "1rem", color: "rgba(255,255,255,0.8)",
                            lineHeight: 1.7, margin: "0 auto", maxWidth: "34rem", whiteSpace: "pre-line",
                        }}>
                            {quiz.intro}
                        </p>
                    )}
                </div>
            </section>

            <div className="nlq-body" style={{ maxWidth: "42rem", margin: "0 auto", padding: "2.5rem 1.5rem 4rem" }}>

                {preview && (
                    <div style={{
                        ...cardStyle, backgroundColor: "#FFFBEB", borderColor: "#FDE68A",
                        display: "flex", gap: "0.75rem", alignItems: "flex-start", marginBottom: "1.25rem", padding: "1rem 1.25rem",
                    }}>
                        <Eye size={18} style={{ color: "#92400E", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                        <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#92400E", margin: 0, lineHeight: 1.6 }}>
                            <strong>Admin preview.</strong> This quiz is not published, so only logged-in admins can see it.
                            Submitting is disabled until it is published and open.
                        </p>
                    </div>
                )}

                {/* ── Result screen ── */}
                {result ? (
                    <ResultCard result={result} closesLabel={closesLabel} />
                ) : alreadyTaken ? (
                    <StatusCard
                        icon={<CheckCircle2 size={26} style={{ color: "#0D5C6B" }} aria-hidden="true" />}
                        title="You've already taken this quiz"
                        body={`Only one entry per email address. Full-mark names will appear in the ${quiz.next_issue_label} issue, insha'Allah.`}
                    />
                ) : state === "not_open" && !preview ? (
                    <StatusCard
                        icon={<Clock size={26} style={{ color: "#0D5C6B" }} aria-hidden="true" />}
                        title="Not open yet"
                        body={`This quiz opens on ${opensLabel}.`}
                    />
                ) : state === "closed" && !preview ? (
                    <>
                        <StatusCard
                            icon={<Lock size={26} style={{ color: "#0D5C6B" }} aria-hidden="true" />}
                            title="This quiz has closed"
                            body={`Full-mark names will appear in the ${quiz.next_issue_label} issue.`}
                        />
                        {revealed && revealed.length > 0 && <RevealedAnswers questions={revealed} />}
                    </>
                ) : (
                    /* ── The form ── */
                    <form onSubmit={handleSubmit} noValidate>
                        {state === "open" && (
                            <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#6B7280", textAlign: "center", margin: "0 0 1.25rem" }}>
                                Closes {closesLabel}
                            </p>
                        )}

                        {/* Honeypot — hidden from people, bots fill it in */}
                        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                            <label htmlFor="nlq-website">Website</label>
                            <input
                                id="nlq-website"
                                name="website"
                                type="text"
                                tabIndex={-1}
                                autoComplete="off"
                                value={form.website}
                                onChange={(e) => setForm({ ...form, website: e.target.value })}
                            />
                        </div>

                        {/* Questions */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "1.25rem" }}>
                            {(questions ?? []).map((q, qi) => (
                                <div
                                    key={q.id}
                                    role="radiogroup"
                                    aria-labelledby={`q-label-${q.id}`}
                                    style={{ ...cardStyle, margin: 0, minWidth: 0 }}
                                >
                                    <div id={`q-label-${q.id}`} style={{ marginBottom: "1rem" }}>
                                        <span style={{
                                            display: "block", fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.75rem",
                                            letterSpacing: "0.08em", textTransform: "uppercase", color: "#C9A84C", marginBottom: "0.375rem",
                                        }}>
                                            Question {qi + 1} of {total}
                                        </span>
                                        <span style={{
                                            display: "block", fontFamily: "var(--font-jakarta)", fontWeight: 700,
                                            fontSize: "1.0625rem", color: "#111827", lineHeight: 1.45,
                                        }}>
                                            {q.question}
                                        </span>
                                    </div>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                                        {q.options.map((opt, oi) => {
                                            const selected = answers[q.id] === opt.value;
                                            const id = `q-${q.id}-${opt.value}`;
                                            return (
                                                <label
                                                    key={opt.value}
                                                    htmlFor={id}
                                                    className="nlq-option"
                                                    style={{
                                                        display: "flex", alignItems: "center", gap: "0.75rem",
                                                        minHeight: "52px", padding: "0.75rem 0.875rem",
                                                        borderRadius: "0.75rem", cursor: "pointer",
                                                        border: `1.5px solid ${selected ? "#0D5C6B" : "#E5E7EB"}`,
                                                        backgroundColor: selected ? "#E8F4F6" : "#ffffff",
                                                    }}
                                                >
                                                    <input
                                                        id={id}
                                                        type="radio"
                                                        name={`q-${q.id}`}
                                                        value={opt.value}
                                                        checked={selected}
                                                        onChange={() => setAnswers({ ...answers, [q.id]: opt.value })}
                                                        style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
                                                    />
                                                    <span style={{
                                                        width: "30px", height: "30px", borderRadius: "50%", flexShrink: 0,
                                                        display: "flex", alignItems: "center", justifyContent: "center",
                                                        fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.8125rem",
                                                        backgroundColor: selected ? "#0D5C6B" : "#F3F4F6",
                                                        color: selected ? "#ffffff" : "#6B7280",
                                                    }}>
                                                        {LETTERS[oi]}
                                                    </span>
                                                    <span style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#111827", lineHeight: 1.45 }}>
                                                        {opt.text}
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Details */}
                        <div style={{ ...cardStyle, marginBottom: "1.25rem" }}>
                            <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#111827", margin: "0 0 1rem" }}>
                                Your details
                            </h2>
                            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                                <div>
                                    <label htmlFor="nlq-name" style={labelStyle}>Name as you&apos;d like it printed *</label>
                                    <input
                                        id="nlq-name" className="nlq-input" type="text" required maxLength={80}
                                        autoComplete="name" style={inputStyle}
                                        value={form.full_name}
                                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="nlq-email" style={labelStyle}>Email *</label>
                                    <input
                                        id="nlq-email" className="nlq-input" type="email" required maxLength={254}
                                        autoComplete="email" inputMode="email" style={inputStyle}
                                        value={form.email}
                                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="nlq-phone" style={labelStyle}>
                                        Phone number <span style={{ fontWeight: 400, color: "#9CA3AF" }}>(optional)</span>
                                    </label>
                                    <input
                                        id="nlq-phone" className="nlq-input" type="tel" maxLength={30}
                                        autoComplete="tel" inputMode="tel" style={inputStyle}
                                        value={form.phone}
                                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                    />
                                </div>

                                <label htmlFor="nlq-consent" style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start", cursor: "pointer", paddingTop: "0.25rem" }}>
                                    <input
                                        id="nlq-consent" type="checkbox" checked={consent}
                                        onChange={(e) => setConsent(e.target.checked)}
                                        style={{ width: "20px", height: "20px", marginTop: "2px", accentColor: "#0D5C6B", flexShrink: 0 }}
                                    />
                                    <span>
                                        <span style={{ display: "block", fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#111827", lineHeight: 1.5 }}>
                                            I&apos;m happy for my name to appear in the next JMA UK newsletter if I get full marks.
                                        </span>
                                        <span style={{ display: "block", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280", marginTop: "0.25rem" }}>
                                            If you&apos;re under 18, please ask a parent first.
                                        </span>
                                    </span>
                                </label>
                            </div>
                        </div>

                        {error && (
                            <div role="alert" style={{
                                display: "flex", gap: "0.5rem", alignItems: "flex-start",
                                backgroundColor: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "0.75rem",
                                padding: "0.875rem 1rem", marginBottom: "1rem",
                            }}>
                                <AlertCircle size={18} style={{ color: "#B91C1C", flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                                <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#B91C1C", margin: 0 }}>{error}</p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={!canSubmit}
                            style={{
                                width: "100%", minHeight: "54px", borderRadius: "0.5rem", border: "none",
                                backgroundColor: canSubmit ? "#0D5C6B" : "#9CA3AF",
                                color: "#ffffff", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1rem",
                                cursor: canSubmit ? "pointer" : "not-allowed",
                                display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
                            }}
                        >
                            {isPending ? "Marking your answers..." : preview ? "Submitting disabled in preview" : "Submit answers"}
                            {!isPending && !preview && <ArrowRight size={18} aria-hidden="true" />}
                        </button>
                        <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280", textAlign: "center", margin: "0.75rem 0 0" }}>
                            {answered} of {total} questions answered
                        </p>
                    </form>
                )}
            </div>
        </main>
    );
}

function StatusCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
    return (
        <div style={{ ...cardStyle, textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <div style={{
                width: "56px", height: "56px", borderRadius: "50%", backgroundColor: "#E8F4F6",
                display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem",
            }}>
                {icon}
            </div>
            <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.375rem", color: "#111827", margin: "0 0 0.5rem" }}>
                {title}
            </h2>
            <p style={{ fontFamily: "var(--font-inter)", fontSize: "1rem", color: "#4B5563", lineHeight: 1.6, margin: 0 }}>{body}</p>
        </div>
    );
}

function ResultCard({ result, closesLabel }: { result: NewsletterQuizSubmitResult; closesLabel: string }) {
    const score = result.score ?? 0;
    const total = result.total ?? 0;
    const fullMarks = total > 0 && score === total;
    const friendly = fullMarks
        ? "Brilliant reading!"
        : score / Math.max(total, 1) >= 0.5
            ? "Well done, great effort!"
            : "JazakAllah Khair for taking part!";

    return (
        <div style={{ ...cardStyle, textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <div style={{
                width: "64px", height: "64px", borderRadius: "50%",
                backgroundColor: fullMarks ? "#C9A84C" : "#E8F4F6",
                display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem",
            }}>
                <Award size={30} style={{ color: fullMarks ? "#ffffff" : "#0D5C6B" }} aria-hidden="true" />
            </div>
            <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#6B7280", margin: "0 0 0.25rem" }}>You scored</p>
            <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "3rem", color: "#0D5C6B", lineHeight: 1.1, margin: "0 0 0.75rem" }}>
                {score} / {total}
            </p>
            <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.125rem", color: "#111827", margin: "0 0 0.75rem" }}>
                {friendly}
            </p>
            <p style={{ fontFamily: "var(--font-inter)", fontSize: "1rem", color: "#4B5563", lineHeight: 1.6, margin: "0 auto", maxWidth: "28rem" }}>
                {fullMarks
                    ? result.nameConsent
                        ? `Masha'Allah, full marks! Your name will appear in the ${result.nextIssueLabel} issue.`
                        : "Masha'Allah, full marks! You chose not to have your name printed, so it won't appear in the newsletter."
                    : `Answers revealed after the quiz closes (${closesLabel}).`}
            </p>
            <Link
                href="/community/quiz#newsletter"
                style={{
                    display: "inline-flex", alignItems: "center", gap: "0.375rem", marginTop: "1.75rem",
                    fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.9375rem", color: "#0D5C6B", textDecoration: "none",
                }}
            >
                More community quizzes <ArrowRight size={16} aria-hidden="true" />
            </Link>
        </div>
    );
}

function RevealedAnswers({ questions }: { questions: RevealedQuizQuestion[] }) {
    return (
        <div style={{ marginTop: "1.5rem" }}>
            <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.25rem", color: "#111827", margin: "0 0 1rem" }}>
                The answers
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {questions.map((q, qi) => (
                    <div key={q.id} style={cardStyle}>
                        <p style={{
                            fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.75rem", letterSpacing: "0.08em",
                            textTransform: "uppercase", color: "#C9A84C", margin: "0 0 0.375rem",
                        }}>
                            Question {qi + 1}
                        </p>
                        <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#111827", margin: "0 0 0.875rem", lineHeight: 1.45 }}>
                            {q.question}
                        </p>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                            {q.options.map((opt, oi) => {
                                const correct = oi === q.correct_index;
                                return (
                                    <div key={oi} style={{
                                        display: "flex", alignItems: "center", gap: "0.625rem",
                                        padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
                                        border: `1.5px solid ${correct ? "#059669" : "#F3F4F6"}`,
                                        backgroundColor: correct ? "#ECFDF5" : "#ffffff",
                                    }}>
                                        {correct
                                            ? <CheckCircle2 size={18} style={{ color: "#059669", flexShrink: 0 }} aria-hidden="true" />
                                            : <span style={{ width: 18, flexShrink: 0 }} />}
                                        <span style={{
                                            fontFamily: "var(--font-inter)", fontSize: "0.9375rem",
                                            color: correct ? "#065F46" : "#6B7280", fontWeight: correct ? 600 : 400,
                                        }}>
                                            {opt}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        {q.explanation && (
                            <p style={{
                                fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#374151", lineHeight: 1.6,
                                margin: "0.875rem 0 0", padding: "0.75rem 0.875rem", backgroundColor: "#F5F0E1",
                                borderLeft: "3px solid #C9A84C", borderRadius: "0.375rem",
                            }}>
                                {q.explanation}
                            </p>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
