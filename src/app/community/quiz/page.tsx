// src/app/community/quiz/page.tsx
import { getActiveQuizSession, getLatestPublishedQuizSession } from "@/lib/admin/quiz";
import { safe } from "@/lib/safe-data";
import { getPublishedQuizzes } from "@/lib/newsletter-quiz/server";
import { getQuizState, formatLondonDateTime } from "@/lib/newsletter-quiz/utils";
import QuizTabs, { type NewsletterQuizCard } from "@/components/community/QuizTabs";

export const revalidate = 60;

export default async function QuizPage() {
    const [activeSession, latestWinner, newsletterRows] = await Promise.all([
        safe(getActiveQuizSession(), null, "active quiz session"),
        safe(getLatestPublishedQuizSession(), null, "latest quiz winner"),
        getPublishedQuizzes(),
    ]);

    // Labels are a guide only (page refreshes every 60s); the quiz page itself
    // always decides open/closed live on the server.
    const newsletterQuizzes: NewsletterQuizCard[] = newsletterRows.map((q) => ({
        slug: q.slug,
        title: q.title,
        issue_label: q.issue_label,
        next_issue_label: q.next_issue_label,
        intro: q.intro,
        state: getQuizState(q.opens_at, q.closes_at),
        opensLabel: formatLondonDateTime(q.opens_at),
        closesLabel: formatLondonDateTime(q.closes_at),
        reveal_answers: q.reveal_answers,
    }));

    return (
        <QuizTabs
            activeSession={activeSession}
            latestWinner={latestWinner}
            newsletterQuizzes={newsletterQuizzes}
        />
    );
}
