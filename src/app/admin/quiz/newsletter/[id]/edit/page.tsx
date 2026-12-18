import { notFound } from "next/navigation";
import AdminQuizTabs from "@/components/admin/AdminQuizTabs";
import NewsletterQuizForm from "@/components/admin/NewsletterQuizForm";
import {
    getNewsletterQuizById,
    getNewsletterQuizQuestions,
    getNewsletterQuizSubmissions,
} from "@/lib/admin/newsletter-quiz";
import { utcISOToLondonLocal } from "@/lib/newsletter-quiz/utils";

export const dynamic = "force-dynamic";

export default async function EditNewsletterQuizPage({ params }: { params: Promise<{ id: string }> }) {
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
            <NewsletterQuizForm
                hasSubmissions={submissions.length > 0}
                initial={{
                    id: quiz.id,
                    title: quiz.title,
                    issue_label: quiz.issue_label,
                    next_issue_label: quiz.next_issue_label,
                    slug: quiz.slug,
                    intro: quiz.intro ?? "",
                    opens_at_local: utcISOToLondonLocal(quiz.opens_at),
                    closes_at_local: utcISOToLondonLocal(quiz.closes_at),
                    is_published: quiz.is_published,
                    reveal_answers: quiz.reveal_answers,
                    show_homepage_promo: quiz.show_homepage_promo !== false,
                    questions: questions.map((q) => ({
                        id: q.id,
                        question: q.question,
                        options: q.options,
                        correct_index: q.correct_index,
                        explanation: q.explanation ?? "",
                    })),
                }}
            />
        </div>
    );
}
