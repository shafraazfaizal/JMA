"use server";

import { revalidatePath } from "next/cache";
import {
    createNewsletterQuiz,
    updateNewsletterQuiz,
    deleteNewsletterQuiz,
    deleteNewsletterQuizSubmission,
} from "@/lib/admin/newsletter-quiz";
import type { NewsletterQuizInput } from "@/types/newsletter-quiz";

type Result = { success: boolean; error?: string; id?: string; remarked?: number };

function revalidateQuizPages(quizId?: string) {
    revalidatePath("/admin/quiz/newsletter");
    if (quizId) revalidatePath(`/admin/quiz/newsletter/${quizId}/responses`);
    revalidatePath("/community/quiz");
    revalidatePath("/"); // homepage "Read & Win" highlight + slide-in card
}

export async function createNewsletterQuizAction(input: NewsletterQuizInput): Promise<Result> {
    try {
        const id = await createNewsletterQuiz(input);
        revalidateQuizPages(id);
        return { success: true, id };
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Could not create the quiz." };
    }
}

export async function updateNewsletterQuizAction(id: string, input: NewsletterQuizInput): Promise<Result> {
    try {
        const { remarked } = await updateNewsletterQuiz(id, input);
        revalidateQuizPages(id);
        return { success: true, id, remarked };
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Could not save the quiz." };
    }
}

export async function deleteNewsletterQuizAction(id: string): Promise<Result> {
    try {
        await deleteNewsletterQuiz(id);
        revalidateQuizPages();
        return { success: true };
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Could not delete the quiz." };
    }
}

export async function deleteNewsletterQuizSubmissionAction(id: string, quizId: string): Promise<Result> {
    try {
        await deleteNewsletterQuizSubmission(id);
        revalidateQuizPages(quizId);
        return { success: true };
    } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Could not delete the response." };
    }
}
