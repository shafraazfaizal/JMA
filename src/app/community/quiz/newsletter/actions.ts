"use server";

// Public submit action for the Newsletter Quiz.
// Everything is decided here on the server: open/closed (server clock),
// one entry per email, marking against the DB, rate limiting.
// Only the score and total are returned — never which answers were right.

import { createHash } from "crypto";
import { headers } from "next/headers";
import { Resend } from "resend";
import {
    getQuizBySlug,
    getQuestionsForMarking,
    countRecentSubmissionsByIp,
    insertSubmission,
    emailAlreadyUsed,
} from "@/lib/newsletter-quiz/server";
import {
    getQuizState,
    normaliseEmail,
    isValidEmail,
    escapeHtml,
    formatLondonDateTime,
} from "@/lib/newsletter-quiz/utils";
import type { NewsletterQuizSubmitResult } from "@/types/newsletter-quiz";

const resend = new Resend(process.env.RESEND_API_KEY);

// Generous on purpose: whole families / a masjid WiFi share one IP.
const RATE_LIMIT_MAX = 15;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export interface NewsletterQuizSubmitInput {
    slug: string;
    full_name: string;
    email: string;
    phone: string;
    name_consent: boolean;
    answers: Record<string, number>;
    website: string; // honeypot — real people never see or fill this
}

async function getIpHash(): Promise<string | null> {
    const h = await headers();
    const ip =
        h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        h.get("x-real-ip")?.trim() ||
        "";
    if (!ip) return null;
    const salt = process.env.IP_HASH_SALT || "jma-newsletter-quiz-v1";
    return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export async function submitNewsletterQuizAction(
    input: NewsletterQuizSubmitInput
): Promise<NewsletterQuizSubmitResult> {
    try {
        const slug = String(input?.slug ?? "");
        const quiz = await getQuizBySlug(slug);
        if (!quiz || !quiz.is_published) {
            return { success: false, error: "This quiz could not be found." };
        }

        // Honeypot: pretend it worked, store nothing.
        if (typeof input.website === "string" && input.website.trim() !== "") {
            return { success: true, score: 0, total: 0, nameConsent: false, nextIssueLabel: quiz.next_issue_label };
        }

        // Server clock decides — a direct POST outside the window is refused.
        const state = getQuizState(quiz.opens_at, quiz.closes_at);
        if (state === "not_open") {
            return { success: false, error: `This quiz opens on ${formatLondonDateTime(quiz.opens_at)}.` };
        }
        if (state === "closed") {
            return { success: false, error: "This quiz has closed." };
        }

        // Validate fields
        const full_name = String(input.full_name ?? "").trim().replace(/\s+/g, " ");
        const email = String(input.email ?? "").trim();
        const phone = String(input.phone ?? "").trim();
        if (full_name.length < 2 || full_name.length > 80) {
            return { success: false, error: "Please enter your name (2–80 characters)." };
        }
        if (email.length > 254 || !isValidEmail(email)) {
            return { success: false, error: "Please enter a valid email address." };
        }
        if (phone.length > 30) {
            return { success: false, error: "Please check your phone number." };
        }

        // Validate answers: every question answered with an in-range option.
        const questions = await getQuestionsForMarking(quiz.id);
        if (questions.length === 0) {
            return { success: false, error: "This quiz isn't ready yet. Please try again later." };
        }
        const raw = input.answers && typeof input.answers === "object" ? input.answers : {};
        const answers: Record<string, number> = {};
        for (const q of questions) {
            const value = raw[q.id];
            if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= q.optionCount) {
                return { success: false, error: "Please answer every question." };
            }
            answers[q.id] = value;
        }

        const emailNormalised = normaliseEmail(email);
        if (await emailAlreadyUsed(quiz.id, emailNormalised)) {
            return { success: false, alreadyTaken: true, error: "You've already taken this quiz." };
        }

        // Rate limit per IP
        const ipHash = await getIpHash();
        if (ipHash) {
            const recent = await countRecentSubmissionsByIp(ipHash, new Date(Date.now() - RATE_LIMIT_WINDOW_MS));
            if (recent >= RATE_LIMIT_MAX) {
                return { success: false, error: "Too many submissions from this connection. Please try again in an hour." };
            }
        }

        // Mark
        const total = questions.length;
        const score = questions.reduce((sum, q) => sum + (answers[q.id] === q.correct_index ? 1 : 0), 0);
        const name_consent = input.name_consent === true;

        const saved = await insertSubmission({
            quiz_id: quiz.id,
            full_name,
            email,
            phone: phone || null,
            answers,
            score,
            total,
            name_consent,
            ip_hash: ipHash,
        });
        if (!saved.ok) {
            if (saved.duplicate) {
                return { success: false, alreadyTaken: true, error: "You've already taken this quiz." };
            }
            console.error("[newsletter-quiz] insert:", saved.message);
            return { success: false, error: "Something went wrong saving your answers. Please try again." };
        }

        // Confirmation email — score only. Never blocks the result.
        try {
            const fullMarks = score === total;
            const name = escapeHtml(full_name);
            const line = fullMarks
                ? name_consent
                    ? `Masha'Allah, full marks! Your name will appear in the <strong>${escapeHtml(quiz.next_issue_label)}</strong> issue of the JMA UK newsletter.`
                    : `Masha'Allah, full marks! You chose not to have your name printed, so it won't appear in the newsletter.`
                : `The correct answers will be revealed after the quiz closes on ${escapeHtml(formatLondonDateTime(quiz.closes_at))}.`;
            await resend.emails.send({
                from: "JMA <noreply@jaffnamuslimuk.org>",
                to: email,
                subject: `Your score: ${score}/${total} — ${quiz.title}`,
                html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <div style="background: #073D47; padding: 32px 24px; border-radius: 8px 8px 0 0;">
          <p style="color: #C9A84C; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0 0 8px;">Read &amp; Win</p>
          <h1 style="color: #ffffff; font-size: 22px; margin: 0;">${escapeHtml(quiz.title)}</h1>
        </div>
        <div style="background: #ffffff; padding: 32px 24px; border: 1px solid #E5E7EB; border-top: none; border-radius: 0 0 8px 8px;">
          <p style="margin: 0 0 16px; color: #374151; line-height: 1.6;">Assalamu Alaikum ${name},</p>
          <p style="margin: 0 0 16px; color: #374151; line-height: 1.6;">JazakAllah Khair for reading the ${escapeHtml(quiz.issue_label)} newsletter and taking part.</p>
          <div style="background: #F5F0E1; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0;">
            <p style="margin: 0 0 4px; font-size: 13px; color: #6B7280;">You scored</p>
            <p style="margin: 0; font-size: 32px; font-weight: 800; color: #0D5C6B;">${score} / ${total}</p>
          </div>
          <p style="margin: 0 0 16px; color: #374151; line-height: 1.6;">${line}</p>
          <p style="margin: 0; font-size: 13px; color: #9CA3AF;">Jaffna Muslim Association UK · <a href="https://jaffnamuslimuk.org" style="color: #0D5C6B;">jaffnamuslimuk.org</a></p>
        </div>
      </div>`,
            });
        } catch (err) {
            console.error("[newsletter-quiz] email:", err);
        }

        return {
            success: true,
            score,
            total,
            nameConsent: name_consent,
            nextIssueLabel: quiz.next_issue_label,
        };
    } catch (err) {
        console.error("[newsletter-quiz] submit:", err);
        return { success: false, error: "Something went wrong. Please try again." };
    }
}
