// Homepage promo for the Newsletter Quiz (hero feed entry + slide-in card).
//
// - Uses the normal anon/session client: published quizzes are already public
//   under RLS. No service key, no questions, no answers — public fields only.
// - NEVER throws: if anything goes wrong the homepage renders exactly as before,
//   just without the promo.
// - Wrapped in React cache() so the hero feed and the card share ONE query
//   per request.

import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";

export interface QuizPromo {
    slug: string;
    title: string;
    issue_label: string;
    next_issue_label: string;
    closes_at: string;
}

export const getOpenQuizPromo = cache(async (): Promise<QuizPromo | null> => {
    try {
        const supabase = createPublicClient();
        const nowIso = new Date().toISOString();
        // select("*") on purpose: works both before and after the
        // show_homepage_promo column exists (the table holds no secrets).
        const { data, error } = await supabase
            .from("newsletter_quizzes")
            .select("*")
            .eq("is_published", true)
            .lte("opens_at", nowIso)
            .gt("closes_at", nowIso)
            .order("opens_at", { ascending: false })
            .limit(5);
        if (error || !data) return null;

        const quiz = data.find((q) => q.show_homepage_promo !== false);
        if (!quiz) return null;

        return {
            slug: String(quiz.slug),
            title: String(quiz.title),
            issue_label: String(quiz.issue_label),
            next_issue_label: String(quiz.next_issue_label),
            closes_at: String(quiz.closes_at),
        };
    } catch (err) {
        // Let Next.js's own internal signals (e.g. "this page is dynamic") through;
        // only real errors are swallowed, so the homepage still never breaks.
        unstable_rethrow(err);
        console.error("[quiz-promo]", err instanceof Error ? err.message : err);
        return null;
    }
});
