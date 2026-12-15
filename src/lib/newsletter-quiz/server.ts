import "server-only";
// Public-side data access for the Newsletter Quiz.
// Uses the service role, so EVERY query here selects explicit columns.
// correct_index is only ever selected in two places:
//   - getQuestionsForMarking()  -> used inside the submit action, never returned
//   - getRevealedQuestions()    -> only called when closed AND reveal_answers
// "server-only" makes the build FAIL if a client component ever imports this.

import { createServiceRoleClient } from "@/lib/supabase/service";
import { shuffle } from "@/lib/newsletter-quiz/utils";
import type {
    PublicQuizQuestion,
    RevealedQuizQuestion,
} from "@/types/newsletter-quiz";

const QUIZ_PUBLIC_COLUMNS =
    "id, title, slug, issue_label, next_issue_label, intro, opens_at, closes_at, is_published, reveal_answers";

export interface ServerQuizRow {
    id: string;
    title: string;
    slug: string;
    issue_label: string;
    next_issue_label: string;
    intro: string | null;
    opens_at: string;
    closes_at: string;
    is_published: boolean;
    reveal_answers: boolean;
}

export async function getQuizBySlug(slug: string): Promise<ServerQuizRow | null> {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
        .from("newsletter_quizzes")
        .select(QUIZ_PUBLIC_COLUMNS)
        .eq("slug", slug)
        .maybeSingle();
    if (error) {
        console.error("[newsletter-quiz] getQuizBySlug:", error.message);
        return null;
    }
    return (data as ServerQuizRow | null) ?? null;
}

/** Published quizzes for the /community/quiz hub, newest first. */
// Never throws: the /community/quiz hub (and the Zoom quiz tab on it) must
// keep working even if the newsletter quiz data can't be loaded.
export async function getPublishedQuizzes(limit = 12): Promise<ServerQuizRow[]> {
    try {
        const supabase = createServiceRoleClient();
        const { data, error } = await supabase
            .from("newsletter_quizzes")
            .select(QUIZ_PUBLIC_COLUMNS)
            .eq("is_published", true)
            .order("opens_at", { ascending: false })
            .limit(limit);
        if (error) {
            console.error("[newsletter-quiz] getPublishedQuizzes:", error.message);
            return [];
        }
        return (data as ServerQuizRow[]) ?? [];
    } catch (err) {
        console.error("[newsletter-quiz] getPublishedQuizzes:", err instanceof Error ? err.message : err);
        return [];
    }
}

/**
 * Slug for the /quiz short link: the quiz open right now, else the most
 * recently opened one, else the next upcoming one. Null if none published.
 */
export async function getShortLinkSlug(now: Date = new Date()): Promise<string | null> {
    const supabase = createServiceRoleClient();
    const nowIso = now.toISOString();

    const { data: open } = await supabase
        .from("newsletter_quizzes")
        .select("slug")
        .eq("is_published", true)
        .lte("opens_at", nowIso)
        .gt("closes_at", nowIso)
        .order("opens_at", { ascending: false })
        .limit(1);
    if (open && open.length > 0) return open[0].slug as string;

    const { data: latest } = await supabase
        .from("newsletter_quizzes")
        .select("slug")
        .eq("is_published", true)
        .lte("opens_at", nowIso)
        .order("opens_at", { ascending: false })
        .limit(1);
    if (latest && latest.length > 0) return latest[0].slug as string;

    const { data: upcoming } = await supabase
        .from("newsletter_quizzes")
        .select("slug")
        .eq("is_published", true)
        .order("opens_at", { ascending: true })
        .limit(1);
    if (upcoming && upcoming.length > 0) return upcoming[0].slug as string;

    return null;
}

/** Questions for the public form — id, text, options ONLY, options shuffled. */
export async function getPublicQuestions(quizId: string): Promise<PublicQuizQuestion[]> {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
        .from("newsletter_quiz_questions")
        .select("id, question, options, position")
        .eq("quiz_id", quizId)
        .order("position", { ascending: true });
    if (error) {
        console.error("[newsletter-quiz] getPublicQuestions:", error.message);
        return [];
    }
    return (data ?? []).map((q) => ({
        id: q.id as string,
        question: q.question as string,
        options: shuffle(
            (q.options as string[]).map((text, value) => ({ value, text }))
        ),
    }));
}

/** ONLY call when the quiz is closed AND reveal_answers is on. */
export async function getRevealedQuestions(quizId: string): Promise<RevealedQuizQuestion[]> {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
        .from("newsletter_quiz_questions")
        .select("id, question, options, correct_index, explanation, position")
        .eq("quiz_id", quizId)
        .order("position", { ascending: true });
    if (error) {
        console.error("[newsletter-quiz] getRevealedQuestions:", error.message);
        return [];
    }
    return (data ?? []).map((q) => ({
        id: q.id as string,
        question: q.question as string,
        options: q.options as string[],
        correct_index: q.correct_index as number,
        explanation: (q.explanation as string | null) ?? null,
    }));
}

/** For server-side marking only. Never return this to the client. */
export async function getQuestionsForMarking(
    quizId: string
): Promise<{ id: string; optionCount: number; correct_index: number }[]> {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
        .from("newsletter_quiz_questions")
        .select("id, options, correct_index")
        .eq("quiz_id", quizId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((q) => ({
        id: q.id as string,
        optionCount: (q.options as string[]).length,
        correct_index: q.correct_index as number,
    }));
}

/** Rate limiting: successful submissions from this IP hash since `since`. */
export async function countRecentSubmissionsByIp(ipHash: string, since: Date): Promise<number> {
    const supabase = createServiceRoleClient();
    const { count, error } = await supabase
        .from("newsletter_quiz_submissions")
        .select("id", { count: "exact", head: true })
        .eq("ip_hash", ipHash)
        .gte("submitted_at", since.toISOString());
    if (error) {
        console.error("[newsletter-quiz] rate count:", error.message);
        return 0; // fail open — the unique email rule still protects the quiz
    }
    return count ?? 0;
}

export async function insertSubmission(row: {
    quiz_id: string;
    full_name: string;
    email: string;
    phone: string | null;
    answers: Record<string, number>;
    score: number;
    total: number;
    name_consent: boolean;
    ip_hash: string | null;
}): Promise<{ ok: true } | { ok: false; duplicate: boolean; message: string }> {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("newsletter_quiz_submissions").insert(row);
    if (!error) return { ok: true };
    return { ok: false, duplicate: error.code === "23505", message: error.message };
}

export async function emailAlreadyUsed(quizId: string, emailNormalised: string): Promise<boolean> {
    const supabase = createServiceRoleClient();
    const { count } = await supabase
        .from("newsletter_quiz_submissions")
        .select("id", { count: "exact", head: true })
        .eq("quiz_id", quizId)
        .eq("email_normalised", emailNormalised);
    return (count ?? 0) > 0;
}
