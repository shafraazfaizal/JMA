import { notFound } from "next/navigation";
import AdminQuizTabs from "@/components/admin/AdminQuizTabs";
import NewsletterQuizResponses from "@/components/admin/NewsletterQuizResponses";
import {
    getNewsletterQuizById,
    getNewsletterQuizQuestions,
    getNewsletterQuizSubmissions,
} from "@/lib/admin/newsletter-quiz";
import { formatLondonShort } from "@/lib/newsletter-quiz/utils";

export const dynamic = "force-dynamic";

export default async function NewsletterQuizResponsesPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const quiz = await getNewsletterQuizById(id);
    if (!quiz) notFound();

    const [questions, submissions] = await Promise.all([
        getNewsletterQuizQuestions(id),
        getNewsletterQuizSubmissions(id),
    ]);

    return (
        <div>
            <AdminQuizTabs active="newsletter" />
            <NewsletterQuizResponses
                quiz={{ id: quiz.id, title: quiz.title, slug: quiz.slug, next_issue_label: quiz.next_issue_label }}
                questions={questions.map((q) => ({ id: q.id, question: q.question, correct_index: q.correct_index }))}
                submissions={submissions.map((s) => ({
                    id: s.id,
                    full_name: s.full_name,
                    email: s.email,
                    phone: s.phone,
                    score: s.score,
                    total: s.total,
                    name_consent: s.name_consent,
                    answers: s.answers ?? {},
                    submittedLabel: formatLondonShort(s.submitted_at),
                    submitted_at: s.submitted_at,
                }))}
            />
        </div>
    );
}
