"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, ArrowDown, Trash2, Plus, Lock, ArrowLeft, CheckCircle2 } from "lucide-react";
import {
    adminInputStyle, AdminFieldLabel, AdminFieldHint, onFocusBorder, onBlurBorder,
} from "@/components/admin/AdminFormFields";
import { createNewsletterQuizAction, updateNewsletterQuizAction } from "@/app/admin/quiz/newsletter/actions";
import { addHoursToLondonLocal, slugifyQuiz, DEFAULT_QUIZ_WINDOW_HOURS } from "@/lib/newsletter-quiz/utils";
import type { NewsletterQuizInput } from "@/types/newsletter-quiz";

interface EditorQuestion {
    key: string;
    id?: string;
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
}

export interface NewsletterQuizFormInitial {
    id: string;
    title: string;
    issue_label: string;
    next_issue_label: string;
    slug: string;
    intro: string;
    opens_at_local: string;
    closes_at_local: string;
    is_published: boolean;
    reveal_answers: boolean;
    show_homepage_promo: boolean;
    questions: { id: string; question: string; options: string[]; correct_index: number; explanation: string }[];
}

const card: React.CSSProperties = {
    backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", padding: "1.5rem",
};
const iconBtn: React.CSSProperties = {
    width: "34px", height: "34px", display: "inline-flex", alignItems: "center", justifyContent: "center",
    borderRadius: "0.5rem", border: "1.5px solid #E5E7EB", backgroundColor: "#ffffff", color: "#374151", cursor: "pointer",
};
const LETTERS = ["A", "B", "C", "D", "E"];

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
    return (
        <label style={{ display: "flex", gap: "0.875rem", alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
                style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#0D5C6B", flexShrink: 0 }} />
            <span>
                <span style={{ display: "block", fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.875rem", color: "#111827" }}>{label}</span>
                <span style={{ display: "block", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280", marginTop: "0.125rem" }}>{hint}</span>
            </span>
        </label>
    );
}

export default function NewsletterQuizForm({
    initial,
    hasSubmissions = false,
}: {
    initial?: NewsletterQuizFormInitial;
    hasSubmissions?: boolean;
}) {
    const router = useRouter();
    const isEdit = !!initial;
    const locked = isEdit && hasSubmissions;
    const keyCounter = useRef(0);
    const newKey = () => `new-${++keyCounter.current}`;

    const [title, setTitle] = useState(initial?.title ?? "");
    const [issueLabel, setIssueLabel] = useState(initial?.issue_label ?? "");
    const [nextIssueLabel, setNextIssueLabel] = useState(initial?.next_issue_label ?? "");
    const [slug, setSlug] = useState(initial?.slug ?? "");
    const [slugTouched, setSlugTouched] = useState(isEdit);
    const [intro, setIntro] = useState(initial?.intro ?? "");
    const [opensAt, setOpensAt] = useState(initial?.opens_at_local ?? "");
    const [closesAt, setClosesAt] = useState(initial?.closes_at_local ?? "");
    const [closesTouched, setClosesTouched] = useState(isEdit);
    const [isPublished, setIsPublished] = useState(initial?.is_published ?? false);
    const [revealAnswers, setRevealAnswers] = useState(initial?.reveal_answers ?? false);
    const [showHomepagePromo, setShowHomepagePromo] = useState(initial?.show_homepage_promo ?? true);
    const [questions, setQuestions] = useState<EditorQuestion[]>(
        initial?.questions.map((q) => ({ ...q, key: q.id })) ?? [
            { key: "new-0", question: "", options: ["", "", ""], correct_index: 0, explanation: "" },
        ]
    );
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [isPending, startTransition] = useTransition();

    const updateQ = (key: string, patch: Partial<EditorQuestion>) =>
        setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));

    const moveQ = (index: number, dir: -1 | 1) =>
        setQuestions((qs) => {
            const next = [...qs];
            const target = index + dir;
            if (target < 0 || target >= next.length) return qs;
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });

    const handleIssueLabel = (value: string) => {
        setIssueLabel(value);
        if (!slugTouched) setSlug(slugifyQuiz(value));
        if (!title || title === `${issueLabel} Newsletter Quiz`) setTitle(value ? `${value} Newsletter Quiz` : "");
    };

    const handleOpens = (value: string) => {
        setOpensAt(value);
        if (!closesTouched && value) setClosesAt(addHoursToLondonLocal(value, DEFAULT_QUIZ_WINDOW_HOURS));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setSuccess("");
        const payload: NewsletterQuizInput = {
            title, issue_label: issueLabel, next_issue_label: nextIssueLabel, slug, intro,
            opens_at_local: opensAt, closes_at_local: closesAt,
            is_published: isPublished, reveal_answers: revealAnswers, show_homepage_promo: showHomepagePromo,
            questions: questions.map((q) => ({
                id: q.id, question: q.question, options: q.options,
                correct_index: q.correct_index, explanation: q.explanation,
            })),
        };
        startTransition(async () => {
            const res = isEdit
                ? await updateNewsletterQuizAction(initial!.id, payload)
                : await createNewsletterQuizAction(payload);
            if (!res.success) {
                setError(res.error ?? "Something went wrong.");
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
            }
            if (!isEdit) {
                router.push("/admin/quiz/newsletter");
                router.refresh();
                return;
            }
            setSuccess(
                res.remarked
                    ? `Saved. ${res.remarked} response${res.remarked === 1 ? " was" : "s were"} re-marked with the new correct answers.`
                    : "Saved."
            );
            router.refresh();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    };

    const input = adminInputStyle();

    return (
        <form onSubmit={handleSubmit} style={{ maxWidth: "52rem" }}>
            <Link href="/admin/quiz/newsletter" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#6B7280", textDecoration: "none", marginBottom: "1rem" }}>
                <ArrowLeft size={14} aria-hidden="true" /> All newsletter quizzes
            </Link>
            <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.625rem", color: "#111827", marginBottom: "1.5rem" }}>
                {isEdit ? "Edit Newsletter Quiz" : "New Newsletter Quiz"}
            </h1>

            {error && <p role="alert" style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#B91C1C", backgroundColor: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "0.5rem", padding: "0.75rem 1rem", marginBottom: "1rem" }}>{error}</p>}
            {success && <p style={{ display: "flex", gap: "0.5rem", alignItems: "center", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#065F46", backgroundColor: "#ECFDF5", border: "1px solid #A7F3D0", borderRadius: "0.5rem", padding: "0.75rem 1rem", marginBottom: "1rem" }}><CheckCircle2 size={16} aria-hidden="true" /> {success}</p>}

            {locked && (
                <div style={{ display: "flex", gap: "0.625rem", alignItems: "flex-start", backgroundColor: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: "0.75rem", padding: "0.875rem 1rem", marginBottom: "1.25rem" }}>
                    <Lock size={16} style={{ color: "#92400E", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#92400E", margin: 0, lineHeight: 1.6 }}>
                        People have already answered this quiz, so questions and options can&apos;t be added or removed. You can still fix wording, reorder, and change a correct answer. If you change a correct answer, every response is re-marked automatically.
                    </p>
                </div>
            )}

            {/* Details */}
            <div style={{ ...card, marginBottom: "1.25rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1.25rem" }}>
                <div>
                    <AdminFieldLabel required>Issue label</AdminFieldLabel>
                    <input style={input} value={issueLabel} onChange={(e) => handleIssueLabel(e.target.value)} onFocus={onFocusBorder} onBlur={onBlurBorder} placeholder="December 2026" />
                </div>
                <div>
                    <AdminFieldLabel required>Next issue label</AdminFieldLabel>
                    <input style={input} value={nextIssueLabel} onChange={(e) => setNextIssueLabel(e.target.value)} onFocus={onFocusBorder} onBlur={onBlurBorder} placeholder="January 2027" />
                    <AdminFieldHint>Where full-mark names will be printed.</AdminFieldHint>
                </div>
                <div>
                    <AdminFieldLabel required>Title</AdminFieldLabel>
                    <input style={input} value={title} onChange={(e) => setTitle(e.target.value)} onFocus={onFocusBorder} onBlur={onBlurBorder} placeholder="December 2026 Newsletter Quiz" />
                </div>
                <div>
                    <AdminFieldLabel required>Slug</AdminFieldLabel>
                    <input style={input} value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} onFocus={onFocusBorder} onBlur={onBlurBorder} placeholder="december-2026" />
                    <AdminFieldHint>jaffnamuslimuk.org/community/quiz/newsletter/{slug || "december-2026"}{isEdit ? " (changing this breaks QR codes already printed)" : ""}</AdminFieldHint>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                    <AdminFieldLabel>Intro text</AdminFieldLabel>
                    <textarea style={{ ...input, minHeight: "80px", resize: "vertical" }} value={intro} onChange={(e) => setIntro(e.target.value)} onFocus={onFocusBorder} onBlur={onBlurBorder} placeholder="Read the December newsletter, then answer these questions..." />
                </div>
                <div>
                    <AdminFieldLabel required>Opens (UK time)</AdminFieldLabel>
                    <input type="datetime-local" style={input} value={opensAt} onChange={(e) => handleOpens(e.target.value)} onFocus={onFocusBorder} onBlur={onBlurBorder} />
                </div>
                <div>
                    <AdminFieldLabel required>Closes (UK time)</AdminFieldLabel>
                    <input type="datetime-local" style={input} value={closesAt} onChange={(e) => { setClosesTouched(true); setClosesAt(e.target.value); }} onFocus={onFocusBorder} onBlur={onBlurBorder} />
                    <AdminFieldHint>Defaults to 72 hours after opening.</AdminFieldHint>
                </div>
                <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: "0.875rem", paddingTop: "0.25rem" }}>
                    <Toggle checked={isPublished} onChange={setIsPublished} label="Published" hint="When off, only logged-in admins can preview the quiz page." />
                    <Toggle checked={revealAnswers} onChange={setRevealAnswers} label="Reveal answers after close" hint="Shows the correct answers and explanations on the quiz page once it has closed." />
                    <Toggle checked={showHomepagePromo} onChange={setShowHomepagePromo} label="Show on homepage" hint="While the quiz is open: pins it to the top of the hero highlights and shows the slide-in “Read & Win” card." />
                </div>
            </div>

            {/* Questions */}
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "1.75rem 0 0.875rem", flexWrap: "wrap", gap: "0.5rem" }}>
                <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.25rem", color: "#111827", margin: 0 }}>
                    Questions ({questions.length})
                </h2>
                <span style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: questions.length >= 6 && questions.length <= 8 ? "#6B7280" : "#B45309" }}>
                    6–8 recommended · options are shuffled for each visitor
                </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {questions.map((q, qi) => (
                    <div key={q.key} style={card}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.875rem" }}>
                            <span style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "0.9375rem", color: "#0D5C6B" }}>Question {qi + 1}</span>
                            <div style={{ display: "flex", gap: "0.375rem" }}>
                                <button type="button" style={iconBtn} onClick={() => moveQ(qi, -1)} disabled={qi === 0} aria-label="Move up"><ArrowUp size={15} /></button>
                                <button type="button" style={iconBtn} onClick={() => moveQ(qi, 1)} disabled={qi === questions.length - 1} aria-label="Move down"><ArrowDown size={15} /></button>
                                <button type="button" style={{ ...iconBtn, color: locked ? "#D1D5DB" : "#B91C1C", cursor: locked ? "not-allowed" : "pointer" }}
                                    disabled={locked || questions.length === 1}
                                    onClick={() => setQuestions((qs) => qs.filter((x) => x.key !== q.key))}
                                    aria-label="Delete question"><Trash2 size={15} /></button>
                            </div>
                        </div>

                        <AdminFieldLabel required>Question</AdminFieldLabel>
                        <textarea style={{ ...input, minHeight: "64px", resize: "vertical", marginBottom: "1rem" }} value={q.question}
                            onChange={(e) => updateQ(q.key, { question: e.target.value })} onFocus={onFocusBorder} onBlur={onBlurBorder} />

                        <AdminFieldLabel required>Options (tick the correct one)</AdminFieldLabel>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                            {q.options.map((opt, oi) => (
                                <div key={oi} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                    <label style={{ display: "flex", alignItems: "center", gap: "0.375rem", cursor: "pointer", flexShrink: 0 }} title="Correct answer">
                                        <input type="radio" name={`correct-${q.key}`} checked={q.correct_index === oi}
                                            onChange={() => updateQ(q.key, { correct_index: oi })}
                                            style={{ width: "18px", height: "18px", accentColor: "#059669" }} />
                                        <span style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.8125rem", color: "#6B7280", width: "14px" }}>{LETTERS[oi]}</span>
                                    </label>
                                    <input style={{ ...input, borderColor: q.correct_index === oi ? "#059669" : "#E5E7EB" }} value={opt}
                                        onChange={(e) => updateQ(q.key, { options: q.options.map((o, i) => (i === oi ? e.target.value : o)) })} />
                                    <button type="button" style={{ ...iconBtn, flexShrink: 0, color: locked || q.options.length <= 2 ? "#D1D5DB" : "#6B7280" }}
                                        disabled={locked || q.options.length <= 2}
                                        onClick={() => {
                                            const options = q.options.filter((_, i) => i !== oi);
                                            const correct = q.correct_index === oi ? 0 : q.correct_index > oi ? q.correct_index - 1 : q.correct_index;
                                            updateQ(q.key, { options, correct_index: correct });
                                        }}
                                        aria-label="Remove option"><Trash2 size={14} /></button>
                                </div>
                            ))}
                        </div>
                        {!locked && q.options.length < 5 && (
                            <button type="button" onClick={() => updateQ(q.key, { options: [...q.options, ""] })}
                                style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", marginTop: "0.625rem", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.8125rem", color: "#0D5C6B" }}>
                                <Plus size={14} aria-hidden="true" /> Add option
                            </button>
                        )}

                        <div style={{ marginTop: "1rem" }}>
                            <AdminFieldLabel>Explanation (optional)</AdminFieldLabel>
                            <input style={input} value={q.explanation} onChange={(e) => updateQ(q.key, { explanation: e.target.value })} onFocus={onFocusBorder} onBlur={onBlurBorder}
                                placeholder="e.g. See page 3 — the Annual Gathering story" />
                            <AdminFieldHint>Only shown after the quiz closes, if &ldquo;Reveal answers&rdquo; is on.</AdminFieldHint>
                        </div>
                    </div>
                ))}
            </div>

            {!locked && questions.length < 20 && (
                <button type="button"
                    onClick={() => setQuestions((qs) => [...qs, { key: newKey(), question: "", options: ["", "", ""], correct_index: 0, explanation: "" }])}
                    style={{ width: "100%", marginTop: "1rem", padding: "0.875rem", borderRadius: "0.75rem", border: "1.5px dashed #9CA3AF", backgroundColor: "transparent", cursor: "pointer", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.875rem", color: "#0D5C6B", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
                    <Plus size={16} aria-hidden="true" /> Add question
                </button>
            )}

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.75rem", position: "sticky", bottom: 0, padding: "1rem 0", backgroundColor: "#F9FAFB" }}>
                <button type="submit" disabled={isPending}
                    style={{ padding: "0.875rem 1.75rem", borderRadius: "0.5rem", border: "none", backgroundColor: isPending ? "#9CA3AF" : "#0D5C6B", color: "#ffffff", cursor: isPending ? "not-allowed" : "pointer", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem" }}>
                    {isPending ? "Saving..." : isEdit ? "Save changes" : "Create quiz"}
                </button>
                <Link href="/admin/quiz/newsletter" style={{ padding: "0.875rem 1.25rem", borderRadius: "0.5rem", border: "1.5px solid #E5E7EB", backgroundColor: "#ffffff", color: "#374151", textDecoration: "none", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem" }}>
                    Cancel
                </Link>
            </div>
        </form>
    );
}
