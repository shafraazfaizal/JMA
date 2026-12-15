"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { Pencil, Users, QrCode, ExternalLink, Trash2, Link2, Check } from "lucide-react";
import { deleteNewsletterQuizAction } from "@/app/admin/quiz/newsletter/actions";
import type { NewsletterQuizState } from "@/types/newsletter-quiz";

const SITE = "https://jaffnamuslimuk.org";

export interface NewsletterQuizListItem {
    id: string;
    title: string;
    slug: string;
    issue_label: string;
    is_published: boolean;
    reveal_answers: boolean;
    state: NewsletterQuizState;
    opensLabel: string;
    closesLabel: string;
    question_count: number;
    submission_count: number;
    full_marks_count: number;
}

export function quizUrl(slug: string) {
    return `${SITE}/community/quiz/newsletter/${slug}`;
}

/** Downloads a high-resolution QR PNG pointing at the quiz's permanent URL. */
export async function downloadQr(slug: string) {
    const dataUrl = await QRCode.toDataURL(quizUrl(slug), {
        width: 1200,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#073D47", light: "#FFFFFF" },
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `jma-quiz-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function StatusPill({ item }: { item: NewsletterQuizListItem }) {
    const [bg, fg, label] = !item.is_published
        ? ["#F3F4F6", "#4B5563", "Draft"]
        : item.state === "open"
            ? ["#D1FAE5", "#065F46", "Open"]
            : item.state === "not_open"
                ? ["#E0F2FE", "#075985", "Scheduled"]
                : ["#FEF3C7", "#92400E", "Closed"];
    return (
        <span style={{ display: "inline-block", backgroundColor: bg, color: fg, borderRadius: "9999px", padding: "0.2rem 0.75rem", fontFamily: "var(--font-inter)", fontSize: "0.75rem", fontWeight: 700 }}>
            {label}
        </span>
    );
}

const btn: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: "0.375rem",
    padding: "0.5rem 0.75rem", borderRadius: "0.5rem", border: "1.5px solid #E5E7EB",
    backgroundColor: "#ffffff", color: "#374151", cursor: "pointer", textDecoration: "none",
    fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.8125rem",
};

export default function NewsletterQuizList({ quizzes }: { quizzes: NewsletterQuizListItem[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState("");
    const [copied, setCopied] = useState<string | null>(null);

    if (quizzes.length === 0) {
        return (
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", padding: "3rem 1.5rem", textAlign: "center" }}>
                <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "1.0625rem", color: "#111827", marginBottom: "0.375rem" }}>No newsletter quizzes yet</p>
                <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#6B7280" }}>Create the first one for the next issue.</p>
            </div>
        );
    }

    const handleDelete = (item: NewsletterQuizListItem) => {
        const warning = item.submission_count > 0
            ? `Delete "${item.title}" and its ${item.submission_count} responses? This cannot be undone.`
            : `Delete "${item.title}"? This cannot be undone.`;
        if (!confirm(warning)) return;
        setError("");
        startTransition(async () => {
            const res = await deleteNewsletterQuizAction(item.id);
            if (!res.success) setError(res.error ?? "Delete failed.");
            router.refresh();
        });
    };

    const copyLink = async (slug: string) => {
        try {
            await navigator.clipboard.writeText(quizUrl(slug));
            setCopied(slug);
            setTimeout(() => setCopied(null), 1800);
        } catch {
            setError("Could not copy — please copy the link manually.");
        }
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem", opacity: isPending ? 0.6 : 1 }}>
            {error && (
                <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#B91C1C", backgroundColor: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "0.5rem", padding: "0.75rem 1rem" }}>{error}</p>
            )}
            {quizzes.map((item) => (
                <div key={item.id} style={{ backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", padding: "1.25rem 1.5rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
                        <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", flexWrap: "wrap", marginBottom: "0.375rem" }}>
                                <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.0625rem", color: "#111827", margin: 0 }}>{item.title}</p>
                                <StatusPill item={item} />
                                {item.reveal_answers && (
                                    <span style={{ fontFamily: "var(--font-inter)", fontSize: "0.75rem", color: "#6B7280" }}>· answers revealed after close</span>
                                )}
                            </div>
                            <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280", margin: 0 }}>
                                {item.opensLabel} → {item.closesLabel} · /{item.slug} · {item.question_count} questions
                            </p>
                            <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#374151", margin: "0.375rem 0 0" }}>
                                <strong>{item.submission_count}</strong> responses · <strong>{item.full_marks_count}</strong> full marks
                            </p>
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                            <Link href={`/admin/quiz/newsletter/${item.id}/responses`} style={{ ...btn, backgroundColor: "#0D5C6B", borderColor: "#0D5C6B", color: "#ffffff" }}>
                                <Users size={14} aria-hidden="true" /> Responses
                            </Link>
                            <Link href={`/admin/quiz/newsletter/${item.id}/edit`} style={btn}>
                                <Pencil size={14} aria-hidden="true" /> Edit
                            </Link>
                            <button type="button" style={btn} onClick={() => downloadQr(item.slug)}>
                                <QrCode size={14} aria-hidden="true" /> QR
                            </button>
                            <button type="button" style={btn} onClick={() => copyLink(item.slug)}>
                                {copied === item.slug ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
                                {copied === item.slug ? "Copied" : "Link"}
                            </button>
                            <a href={`/community/quiz/newsletter/${item.slug}`} target="_blank" rel="noopener noreferrer" style={btn}>
                                <ExternalLink size={14} aria-hidden="true" /> View
                            </a>
                            <button type="button" style={{ ...btn, color: "#B91C1C" }} onClick={() => handleDelete(item)} aria-label={`Delete ${item.title}`}>
                                <Trash2 size={14} aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
