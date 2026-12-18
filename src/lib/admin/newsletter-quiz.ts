// Admin data access for the Newsletter Quiz.
// Uses the session client (createClient) so RLS applies: only logged-in
// admins (authenticated) can read/write. Never the service role here.

import { createClient } from "@/lib/supabase/server";
import {
    londonLocalToUtcISO,
    SLUG_PATTERN,
} from "@/lib/newsletter-quiz/utils";
import type {
    DBNewsletterQuiz,
    DBNewsletterQuizQuestion,
    DBNewsletterQuizSubmission,
    NewsletterQuizInput,
} from "@/types/newsletter-quiz";

export interface QuizListItem extends DBNewsletterQuiz {
    question_count: number;
    submission_count: number;
    full_marks_count: number;
}

export async function getAllNewsletterQuizzes(): Promise<QuizListItem[]> {
    const supabase = await createClient();
    const [{ data: quizzes, error }, { data: questions }, { data: subs }] = await Promise.all([
        supabase.from("newsletter_quizzes").select("*").order("opens_at", { ascending: false }),
        supabase.from("newsletter_quiz_questions").select("quiz_id"),
        supabase.from("newsletter_quiz_submissions").select("quiz_id, score, total"),
    ]);
    if (error) throw new Error(error.message);

    return ((quizzes ?? []) as DBNewsletterQuiz[]).map((q) => {
        const qs = (subs ?? []).filter((s) => s.quiz_id === q.id);
        return {
            ...q,
            question_count: (questions ?? []).filter((x) => x.quiz_id === q.id).length,
            submission_count: qs.length,
            full_marks_count: qs.filter((s) => s.score === s.total).length,
        };
    });
}

export async function getNewsletterQuizById(id: string): Promise<DBNewsletterQuiz | null> {
    const supabase = await createClient();
    const { data, error } = await supabase.from("newsletter_quizzes").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as DBNewsletterQuiz | null) ?? null;
}

export async function getNewsletterQuizQuestions(quizId: string): Promise<DBNewsletterQuizQuestion[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("newsletter_quiz_questions")
        .select("*")
        .eq("quiz_id", quizId)
        .order("position", { ascending: true });
    if (error) throw new Error(error.message);
    return (data as DBNewsletterQuizQuestion[]) ?? [];
}

export async function getNewsletterQuizSubmissions(quizId: string): Promise<DBNewsletterQuizSubmission[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("newsletter_quiz_submissions")
        .select("*")
        .eq("quiz_id", quizId)
        .order("submitted_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data as DBNewsletterQuizSubmission[]) ?? [];
}

async function countSubmissions(quizId: string): Promise<number> {
    const supabase = await createClient();
    const { count, error } = await supabase
        .from("newsletter_quiz_submissions")
        .select("id", { count: "exact", head: true })
        .eq("quiz_id", quizId);
    if (error) throw new Error(error.message);
    return count ?? 0;
}

// ── Validation ─────────────────────────────────────────────────────────

interface CleanQuiz {
    row: {
        title: string;
        issue_label: string;
        next_issue_label: string;
        slug: string;
        intro: string | null;
        opens_at: string;
        closes_at: string;
        is_published: boolean;
        reveal_answers: boolean;
        show_homepage_promo: boolean;
    };
    questions: { id?: string; question: string; options: string[]; correct_index: number; explanation: string | null }[];
}

function validate(input: NewsletterQuizInput): CleanQuiz {
    const title = input.title?.trim() ?? "";
    const issue_label = input.issue_label?.trim() ?? "";
    const next_issue_label = input.next_issue_label?.trim() ?? "";
    const slug = input.slug?.trim() ?? "";

    if (!title) throw new Error("Title is required.");
    if (!issue_label) throw new Error("Issue label is required.");
    if (!next_issue_label) throw new Error("Next issue label is required.");
    if (!SLUG_PATTERN.test(slug)) throw new Error("Slug can only use lowercase letters, numbers and single hyphens (e.g. december-2026).");

    const opens_at = londonLocalToUtcISO(input.opens_at_local ?? "");
    const closes_at = londonLocalToUtcISO(input.closes_at_local ?? "");
    if (!opens_at) throw new Error("Please set when the quiz opens.");
    if (!closes_at) throw new Error("Please set when the quiz closes.");
    if (new Date(closes_at) <= new Date(opens_at)) throw new Error("The closing time must be after the opening time.");

    const qs = input.questions ?? [];
    if (qs.length === 0) throw new Error("Add at least one question.");
    if (qs.length > 20) throw new Error("A quiz can have at most 20 questions.");

    const questions = qs.map((q, i) => {
        const question = q.question?.trim() ?? "";
        const options = (q.options ?? []).map((o) => o.trim());
        if (!question) throw new Error(`Question ${i + 1} needs some text.`);
        if (options.length < 2 || options.length > 5) throw new Error(`Question ${i + 1} needs between 2 and 5 options.`);
        if (options.some((o) => !o)) throw new Error(`Question ${i + 1} has an empty option.`);
        if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
            throw new Error(`Question ${i + 1} has two identical options.`);
        }
        if (!Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index >= options.length) {
            throw new Error(`Pick the correct answer for question ${i + 1}.`);
        }
        return {
            id: q.id,
            question,
            options,
            correct_index: q.correct_index,
            explanation: q.explanation?.trim() || null,
        };
    });

    return {
        row: {
            title, issue_label, next_issue_label, slug,
            intro: input.intro?.trim() || null,
            opens_at, closes_at,
            is_published: !!input.is_published,
            reveal_answers: !!input.reveal_answers,
            show_homepage_promo: input.show_homepage_promo !== false,
        },
        questions,
    };
}

function friendlyDbError(message: string): string {
    if (message.includes("newsletter_quizzes_slug_key") || (message.includes("duplicate key") && message.includes("slug"))) {
        return "That slug is already used by another quiz. Please choose a different one.";
    }
    return message;
}

// ── Create / update ────────────────────────────────────────────────────

export async function createNewsletterQuiz(input: NewsletterQuizInput): Promise<string> {
    const clean = validate(input);
    const supabase = await createClient();

    const { data: quiz, error } = await supabase
        .from("newsletter_quizzes")
        .insert(clean.row)
        .select("id")
        .single();
    if (error) throw new Error(friendlyDbError(error.message));

    const { error: qErr } = await supabase.from("newsletter_quiz_questions").insert(
        clean.questions.map((q, i) => ({
            quiz_id: quiz.id,
            position: i,
            question: q.question,
            options: q.options,
            correct_index: q.correct_index,
            explanation: q.explanation,
        }))
    );
    if (qErr) {
        // Roll back so we never leave a quiz without questions.
        await supabase.from("newsletter_quizzes").delete().eq("id", quiz.id);
        throw new Error(qErr.message);
    }
    return quiz.id as string;
}

/**
 * Update a quiz. Once people have answered:
 *  - questions can't be added or deleted, and option counts can't change
 *    (that would corrupt stored answers and totals);
 *  - text edits and reordering are fine;
 *  - changing a correct answer re-marks every submission automatically.
 */
export async function updateNewsletterQuiz(
    id: string,
    input: NewsletterQuizInput
): Promise<{ remarked: number }> {
    const clean = validate(input);
    const supabase = await createClient();

    const existing = await getNewsletterQuizQuestions(id);
    const existingById = new Map(existing.map((q) => [q.id, q]));
    const submissionCount = await countSubmissions(id);

    if (submissionCount > 0) {
        const incomingIds = clean.questions.map((q) => q.id).filter(Boolean) as string[];
        if (clean.questions.some((q) => !q.id || !existingById.has(q.id))) {
            throw new Error("People have already answered this quiz, so questions can't be added. You can still edit wording and correct answers.");
        }
        if (incomingIds.length !== existing.length) {
            throw new Error("People have already answered this quiz, so questions can't be deleted.");
        }
        for (const q of clean.questions) {
            if (existingById.get(q.id!)!.options.length !== q.options.length) {
                throw new Error("People have already answered this quiz, so the number of options on a question can't change.");
            }
        }
    }

    const { error: quizErr } = await supabase
        .from("newsletter_quizzes")
        .update({ ...clean.row, updated_at: new Date().toISOString() })
        .eq("id", id);
    if (quizErr) throw new Error(friendlyDbError(quizErr.message));

    // Delete removed questions (only possible when nobody has answered yet).
    const keepIds = new Set(clean.questions.map((q) => q.id).filter(Boolean) as string[]);
    const toDelete = existing.filter((q) => !keepIds.has(q.id)).map((q) => q.id);
    if (toDelete.length > 0) {
        const { error } = await supabase.from("newsletter_quiz_questions").delete().in("id", toDelete);
        if (error) throw new Error(error.message);
    }

    let correctChanged = false;
    for (let i = 0; i < clean.questions.length; i++) {
        const q = clean.questions[i];
        const values = {
            position: i,
            question: q.question,
            options: q.options,
            correct_index: q.correct_index,
            explanation: q.explanation,
        };
        if (q.id && existingById.has(q.id)) {
            if (existingById.get(q.id)!.correct_index !== q.correct_index) correctChanged = true;
            const { error } = await supabase.from("newsletter_quiz_questions").update(values).eq("id", q.id);
            if (error) throw new Error(error.message);
        } else {
            const { error } = await supabase.from("newsletter_quiz_questions").insert({ ...values, quiz_id: id });
            if (error) throw new Error(error.message);
        }
    }

    const remarked = submissionCount > 0 && correctChanged ? await remarkSubmissions(id) : 0;
    return { remarked };
}

/** Recompute every submission's score from its stored answers. Returns rows changed. */
export async function remarkSubmissions(quizId: string): Promise<number> {
    const supabase = await createClient();
    const questions = await getNewsletterQuizQuestions(quizId);
    const subs = await getNewsletterQuizSubmissions(quizId);
    const total = questions.length;
    let changed = 0;

    for (const s of subs) {
        const score = questions.reduce((sum, q) => sum + (s.answers?.[q.id] === q.correct_index ? 1 : 0), 0);
        if (score !== s.score || total !== s.total) {
            const { error } = await supabase
                .from("newsletter_quiz_submissions")
                .update({ score, total })
                .eq("id", s.id);
            if (error) throw new Error(error.message);
            changed++;
        }
    }
    return changed;
}

export async function deleteNewsletterQuiz(id: string): Promise<void> {
    const supabase = await createClient();
    // Questions and submissions are removed by ON DELETE CASCADE.
    const { error } = await supabase.from("newsletter_quizzes").delete().eq("id", id);
    if (error) throw new Error(error.message);
}

export async function deleteNewsletterQuizSubmission(id: string): Promise<void> {
    const supabase = await createClient();
    const { error, count } = await supabase
        .from("newsletter_quiz_submissions")
        .delete({ count: "exact" })
        .eq("id", id);
    if (error) throw new Error(error.message);
    if (count === 0) throw new Error("Nothing was deleted — please refresh and sign in again.");
}
