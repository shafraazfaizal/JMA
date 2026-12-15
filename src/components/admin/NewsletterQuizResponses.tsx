"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Copy, Check, Search, Trash2, Award, Users, BadgeCheck, QrCode } from "lucide-react";
import { deleteNewsletterQuizSubmissionAction } from "@/app/admin/quiz/newsletter/actions";
import { downloadQr } from "@/components/admin/NewsletterQuizList";

interface Row {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    score: number;
    total: number;
    name_consent: boolean;
    answers: Record<string, number>;
    submittedLabel: string;
    submitted_at: string;
}

interface Props {
    quiz: { id: string; title: string; slug: string; next_issue_label: string };
    questions: { id: string; question: string; correct_index: number }[];
    submissions: Row[];
}

const isFull = (r: Row) => r.total > 0 && r.score === r.total;

/** CSV cell: quote, escape quotes, and neutralise spreadsheet formulas. */
function csvCell(value: string): string {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
}

const stat: React.CSSProperties = {
    backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", padding: "1.125rem 1.25rem",
    display: "flex", alignItems: "center", gap: "0.875rem",
};
const btn: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.7rem 1.1rem", borderRadius: "0.5rem",
    border: "1.5px solid #E5E7EB", backgroundColor: "#ffffff", color: "#374151", cursor: "pointer",
    fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.8125rem",
};
const th: React.CSSProperties = {
    textAlign: "left", padding: "0.75rem 1rem", fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.75rem",
    textTransform: "uppercase", letterSpacing: "0.05em", color: "#6B7280", borderBottom: "1px solid #E5E7EB", whiteSpace: "nowrap",
};
const td: React.CSSProperties = {
    padding: "0.75rem 1rem", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#111827",
    borderBottom: "1px solid #F3F4F6", verticalAlign: "middle",
};

export default function NewsletterQuizResponses({ quiz, questions, submissions }: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [fullOnly, setFullOnly] = useState(false);
    const [consentOnly, setConsentOnly] = useState(false);
    const [search, setSearch] = useState("");
    const [copied, setCopied] = useState(false);
    const [message, setMessage] = useState("");

    const counts = useMemo(() => ({
        total: submissions.length,
        full: submissions.filter(isFull).length,
        fullConsent: submissions.filter((r) => isFull(r) && r.name_consent).length,
    }), [submissions]);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        return submissions.filter((r) => {
            if (fullOnly && !isFull(r)) return false;
            if (consentOnly && !r.name_consent) return false;
            if (!term) return true;
            return [r.full_name, r.email, r.phone ?? ""].some((v) => v.toLowerCase().includes(term));
        });
    }, [submissions, fullOnly, consentOnly, search]);

    const breakdown = useMemo(() => questions.map((q, i) => {
        const correct = submissions.filter((s) => s.answers?.[q.id] === q.correct_index).length;
        return { n: i + 1, question: q.question, pct: submissions.length ? Math.round((correct / submissions.length) * 100) : 0 };
    }), [questions, submissions]);

    const exportCsv = () => {
        const header = ["Name", "Email", "Phone", "Score", "Total", "Full marks", "Name consent", "Submitted (UK time)"];
        const lines = filtered.map((r) => [
            r.full_name, r.email, r.phone ?? "", String(r.score), String(r.total),
            isFull(r) ? "Yes" : "No", r.name_consent ? "Yes" : "No", r.submittedLabel,
        ].map(csvCell).join(","));
        const blob = new Blob(["﻿" + [header.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `jma-${quiz.slug}-responses.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const copyNames = async () => {
        const names = submissions
            .filter((r) => isFull(r) && r.name_consent)
            .map((r) => r.full_name.trim())
            .sort((a, b) => a.localeCompare(b, "en-GB", { sensitivity: "base" }));
        if (names.length === 0) {
            setMessage("Nobody with full marks has agreed to be named yet.");
            return;
        }
        try {
            await navigator.clipboard.writeText(names.join("\n"));
            setCopied(true);
            setMessage(`${names.length} name${names.length === 1 ? "" : "s"} copied, sorted A–Z.`);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setMessage("Could not copy to the clipboard. Use Export CSV instead.");
        }
    };

    const handleDelete = (r: Row) => {
        if (!confirm(`Delete the response from ${r.full_name} (${r.email})? They will be able to take the quiz again.`)) return;
        setMessage("");
        startTransition(async () => {
            const res = await deleteNewsletterQuizSubmissionAction(r.id, quiz.id);
            if (!res.success) setMessage(res.error ?? "Delete failed.");
            router.refresh();
        });
    };

    const checkbox = (checked: boolean, onChange: (v: boolean) => void, label: string) => (
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontFamily: "var(--font-inter)", fontWeight: 500, fontSize: "0.875rem", color: "#374151" }}>
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: "16px", height: "16px", accentColor: "#0D5C6B" }} />
            {label}
        </label>
    );

    return (
        <div style={{ opacity: isPending ? 0.7 : 1 }}>
            <Link href="/admin/quiz/newsletter" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#6B7280", textDecoration: "none", marginBottom: "1rem" }}>
                <ArrowLeft size={14} aria-hidden="true" /> All newsletter quizzes
            </Link>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
                <div>
                    <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.625rem", color: "#111827", marginBottom: "0.375rem" }}>{quiz.title}</h1>
                    <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#6B7280" }}>Responses · names go in the {quiz.next_issue_label} issue</p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button type="button" style={{ ...btn, backgroundColor: "#C9A84C", borderColor: "#C9A84C", color: "#073D47" }} onClick={copyNames}>
                        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} Copy names for newsletter
                    </button>
                    <button type="button" style={{ ...btn, backgroundColor: "#0D5C6B", borderColor: "#0D5C6B", color: "#ffffff" }} onClick={exportCsv}>
                        <Download size={15} aria-hidden="true" /> Export CSV ({filtered.length})
                    </button>
                    <button type="button" style={btn} onClick={() => downloadQr(quiz.slug)}>
                        <QrCode size={15} aria-hidden="true" /> QR
                    </button>
                </div>
            </div>

            {message && <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#0D5C6B", backgroundColor: "#E8F4F6", borderRadius: "0.5rem", padding: "0.75rem 1rem", marginBottom: "1rem" }}>{message}</p>}

            {/* Counts */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
                {[
                    { label: "Total submissions", value: counts.total, Icon: Users, colour: "#0D5C6B" },
                    { label: "Full marks", value: counts.full, Icon: Award, colour: "#C9A84C" },
                    { label: "Full marks + consent", value: counts.fullConsent, Icon: BadgeCheck, colour: "#059669" },
                ].map(({ label, value, Icon, colour }) => (
                    <div key={label} style={stat}>
                        <span style={{ width: 40, height: 40, borderRadius: "0.75rem", backgroundColor: `${colour}1A`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Icon size={18} style={{ color: colour }} aria-hidden="true" />
                        </span>
                        <span>
                            <span style={{ display: "block", fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.5rem", color: "#111827", lineHeight: 1.1 }}>{value}</span>
                            <span style={{ display: "block", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280" }}>{label}</span>
                        </span>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div style={{ display: "flex", alignItems: "center", gap: "1.25rem", flexWrap: "wrap", backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", padding: "0.875rem 1rem", marginBottom: "1rem" }}>
                <div style={{ position: "relative", flex: "1 1 240px" }}>
                    <Search size={15} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#9CA3AF" }} aria-hidden="true" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or phone"
                        style={{ width: "100%", padding: "0.625rem 0.75rem 0.625rem 2.25rem", borderRadius: "0.5rem", border: "1.5px solid #E5E7EB", fontFamily: "var(--font-inter)", fontSize: "0.875rem", outline: "none", boxSizing: "border-box" }} />
                </div>
                {checkbox(fullOnly, setFullOnly, "Full marks only")}
                {checkbox(consentOnly, setConsentOnly, "Consented only")}
            </div>

            {/* Table */}
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", overflowX: "auto", marginBottom: "2rem" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "760px" }}>
                    <thead>
                        <tr>
                            <th style={th}>Name</th><th style={th}>Email</th><th style={th}>Phone</th>
                            <th style={th}>Score</th><th style={th}>Consent</th><th style={th}>Submitted</th><th style={th} aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0 ? (
                            <tr><td colSpan={7} style={{ ...td, textAlign: "center", color: "#6B7280", padding: "2rem" }}>
                                {submissions.length === 0 ? "No responses yet." : "No responses match these filters."}
                            </td></tr>
                        ) : filtered.map((r) => (
                            <tr key={r.id}>
                                <td style={{ ...td, fontWeight: 600 }}>{r.full_name}</td>
                                <td style={td}><a href={`mailto:${r.email}`} style={{ color: "#0D5C6B", textDecoration: "none" }}>{r.email}</a></td>
                                <td style={{ ...td, color: r.phone ? "#111827" : "#D1D5DB" }}>{r.phone || "—"}</td>
                                <td style={td}>
                                    <span style={{ display: "inline-block", borderRadius: "9999px", padding: "0.2rem 0.625rem", fontWeight: 700, fontSize: "0.8125rem", backgroundColor: isFull(r) ? "#FEF3C7" : "#F3F4F6", color: isFull(r) ? "#92400E" : "#374151" }}>
                                        {r.score} / {r.total}
                                    </span>
                                </td>
                                <td style={{ ...td, color: r.name_consent ? "#065F46" : "#9CA3AF", fontWeight: 600 }}>{r.name_consent ? "Yes" : "No"}</td>
                                <td style={{ ...td, whiteSpace: "nowrap", color: "#6B7280" }}>{r.submittedLabel}</td>
                                <td style={{ ...td, textAlign: "right" }}>
                                    <button type="button" onClick={() => handleDelete(r)} aria-label={`Delete response from ${r.full_name}`}
                                        style={{ width: 32, height: 32, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "0.5rem", border: "1.5px solid #E5E7EB", backgroundColor: "#ffffff", color: "#B91C1C", cursor: "pointer" }}>
                                        <Trash2 size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Per-question breakdown */}
            {submissions.length > 0 && (
                <div style={{ backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem", padding: "1.5rem" }}>
                    <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.125rem", color: "#111827", margin: "0 0 1rem" }}>Question breakdown</h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                        {breakdown.map((b) => (
                            <div key={b.n}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", marginBottom: "0.375rem" }}>
                                    <span style={{ fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#374151" }}><strong>Q{b.n}.</strong> {b.question}</span>
                                    <span style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.875rem", color: b.pct < 50 ? "#B45309" : "#0D5C6B", whiteSpace: "nowrap" }}>{b.pct}% correct</span>
                                </div>
                                <div style={{ height: 8, backgroundColor: "#F3F4F6", borderRadius: 9999, overflow: "hidden" }}>
                                    <div style={{ width: `${b.pct}%`, height: "100%", backgroundColor: b.pct < 50 ? "#F59E0B" : "#0D5C6B", borderRadius: 9999 }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
