// Newsletter Quiz ("Read & Win") types.
// Kept separate from database.ts (imported by 37 files) to keep changes isolated.

export interface DBNewsletterQuiz {
    id: string;
    title: string;
    issue_label: string;
    next_issue_label: string;
    slug: string;
    intro: string | null;
    opens_at: string;   // ISO (UTC)
    closes_at: string;  // ISO (UTC)
    is_published: boolean;
    reveal_answers: boolean;
    show_homepage_promo?: boolean; // added 2026-12-18 (optional until the SQL is run)
    created_at: string;
    updated_at: string;
}

/** Full question row — ADMIN / SERVER ONLY (contains correct_index). */
export interface DBNewsletterQuizQuestion {
    id: string;
    quiz_id: string;
    position: number;
    question: string;
    options: string[];
    correct_index: number;
    explanation: string | null;
    created_at: string;
}

export interface DBNewsletterQuizSubmission {
    id: string;
    quiz_id: string;
    full_name: string;
    email: string;
    email_normalised: string;
    phone: string | null;
    answers: Record<string, number>; // question_id -> original option index
    score: number;
    total: number;
    name_consent: boolean;
    ip_hash: string | null;
    submitted_at: string;
}

export type NewsletterQuizState = "not_open" | "open" | "closed";

/** What the public form receives. NO correct answers. */
export interface PublicQuizOption {
    value: number; // original index (safe: says nothing about correctness)
    text: string;
}

export interface PublicQuizQuestion {
    id: string;
    question: string;
    options: PublicQuizOption[]; // shuffled per visitor on the server
}

/** Only sent once the quiz has CLOSED and reveal_answers is on. */
export interface RevealedQuizQuestion {
    id: string;
    question: string;
    options: string[];
    correct_index: number;
    explanation: string | null;
}

/** Public-safe quiz details (no answers). */
export interface PublicNewsletterQuiz {
    title: string;
    slug: string;
    issue_label: string;
    next_issue_label: string;
    intro: string | null;
    opens_at: string;
    closes_at: string;
}

export interface NewsletterQuizSubmitResult {
    success: boolean;
    error?: string;
    alreadyTaken?: boolean;
    score?: number;
    total?: number;
    nameConsent?: boolean;
    nextIssueLabel?: string;
}

/** Admin editor payload. */
export interface NewsletterQuizQuestionInput {
    id?: string;           // present for existing questions
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
}

export interface NewsletterQuizInput {
    title: string;
    issue_label: string;
    next_issue_label: string;
    slug: string;
    intro: string;
    opens_at_local: string;  // "YYYY-MM-DDTHH:mm" in Europe/London
    closes_at_local: string; // "YYYY-MM-DDTHH:mm" in Europe/London
    is_published: boolean;
    reveal_answers: boolean;
    show_homepage_promo: boolean;
    questions: NewsletterQuizQuestionInput[];
}
