// /community/quiz/newsletter/[slug] — one page per newsletter issue (QR target).
// Fully dynamic: the open/closed state comes from the server clock on every
// request, and options are shuffled per visitor on the server (no hydration
// mismatch, no shared cached shuffle).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
    getQuizBySlug,
    getPublicQuestions,
    getRevealedQuestions,
} from "@/lib/newsletter-quiz/server";
import { getQuizState, formatLondonDateTime } from "@/lib/newsletter-quiz/utils";
import NewsletterQuizClient from "@/components/community/NewsletterQuizClient";
import type { PublicNewsletterQuiz } from "@/types/newsletter-quiz";

export const dynamic = "force-dynamic";

async function isAdmin(): Promise<boolean> {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        return !!user;
    } catch {
        return false;
    }
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const quiz = await getQuizBySlug(slug);
    if (!quiz || !quiz.is_published) return { title: "Newsletter Quiz" };
    return {
        title: quiz.title,
        description: `Read & Win — answer the questions from the ${quiz.issue_label} JMA UK newsletter.`,
    };
}

export default async function NewsletterQuizPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const quiz = await getQuizBySlug(slug);
    if (!quiz) notFound();

    // Unpublished quizzes are invisible to the public; logged-in admins get a preview.
    const admin = !quiz.is_published ? await isAdmin() : false;
    if (!quiz.is_published && !admin) notFound();
    const preview = !quiz.is_published;

    const state = getQuizState(quiz.opens_at, quiz.closes_at);

    // Questions (no answers) only when the form can be shown.
    const questions = state === "open" || preview ? await getPublicQuestions(quiz.id) : null;

    // Correct answers ONLY when closed AND the admin switched reveal on.
    const revealed = state === "closed" && quiz.reveal_answers ? await getRevealedQuestions(quiz.id) : null;

    const publicQuiz: PublicNewsletterQuiz = {
        title: quiz.title,
        slug: quiz.slug,
        issue_label: quiz.issue_label,
        next_issue_label: quiz.next_issue_label,
        intro: quiz.intro,
        opens_at: quiz.opens_at,
        closes_at: quiz.closes_at,
    };

    return (
        <NewsletterQuizClient
            quiz={publicQuiz}
            state={state}
            questions={questions}
            revealed={revealed}
            preview={preview}
            opensLabel={formatLondonDateTime(quiz.opens_at)}
            closesLabel={formatLondonDateTime(quiz.closes_at)}
        />
    );
}
