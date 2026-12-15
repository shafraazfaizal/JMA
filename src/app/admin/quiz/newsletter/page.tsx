import Link from "next/link";
import { Plus } from "lucide-react";
import AdminQuizTabs from "@/components/admin/AdminQuizTabs";
import NewsletterQuizList from "@/components/admin/NewsletterQuizList";
import { getAllNewsletterQuizzes } from "@/lib/admin/newsletter-quiz";
import { getQuizState, formatLondonShort } from "@/lib/newsletter-quiz/utils";

export const dynamic = "force-dynamic";

export default async function AdminNewsletterQuizzesPage() {
    let loadError = "";
    let quizzes: Awaited<ReturnType<typeof getAllNewsletterQuizzes>> = [];
    try {
        quizzes = await getAllNewsletterQuizzes();
    } catch (err) {
        loadError = err instanceof Error ? err.message : "Could not load quizzes.";
    }

    const items = quizzes.map((q) => ({
        id: q.id,
        title: q.title,
        slug: q.slug,
        issue_label: q.issue_label,
        is_published: q.is_published,
        reveal_answers: q.reveal_answers,
        state: getQuizState(q.opens_at, q.closes_at),
        opensLabel: formatLondonShort(q.opens_at),
        closesLabel: formatLondonShort(q.closes_at),
        question_count: q.question_count,
        submission_count: q.submission_count,
        full_marks_count: q.full_marks_count,
    }));

    return (
        <div>
            <AdminQuizTabs active="newsletter" />

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "2rem" }}>
                <div>
                    <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.625rem", color: "#111827", marginBottom: "0.375rem" }}>
                        Newsletter Quizzes
                    </h1>
                    <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#6B7280" }}>
                        &ldquo;Read &amp; Win&rdquo; quizzes at the end of each newsletter. Short link for the PDF: <strong style={{ color: "#0D5C6B" }}>jaffnamuslimuk.org/quiz</strong>
                    </p>
                </div>
                <Link
                    href="/admin/quiz/newsletter/new"
                    style={{
                        display: "inline-flex", alignItems: "center", gap: "0.5rem",
                        padding: "0.75rem 1.25rem", borderRadius: "0.5rem",
                        backgroundColor: "#0D5C6B", color: "#ffffff", textDecoration: "none",
                        fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.875rem",
                    }}
                >
                    <Plus size={16} aria-hidden="true" /> New Quiz
                </Link>
            </div>

            {loadError ? (
                <div style={{ backgroundColor: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "0.75rem", padding: "1rem 1.25rem", fontFamily: "var(--font-inter)", fontSize: "0.875rem", color: "#B91C1C" }}>
                    {loadError}. If this is the first time, make sure the newsletter quiz SQL migration has been run in Supabase.
                </div>
            ) : (
                <NewsletterQuizList quizzes={items} />
            )}
        </div>
    );
}
