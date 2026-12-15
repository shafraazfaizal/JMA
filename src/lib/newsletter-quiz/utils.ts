// Pure helpers for the Newsletter Quiz. No server-only imports — safe in
// client components (used by the admin form for London time conversion).

import type { NewsletterQuizState } from "@/types/newsletter-quiz";

export const LONDON_TZ = "Europe/London";
export const DEFAULT_QUIZ_WINDOW_HOURS = 72;

/** Lower-case and strip ALL whitespace (matches the DB's generated column). */
export function normaliseEmail(email: string): string {
    return email.replace(/\s/g, "").toLowerCase();
}

export function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Decided on the server clock. Window is [opens_at, closes_at). */
export function getQuizState(opensAt: string, closesAt: string, now: Date = new Date()): NewsletterQuizState {
    const t = now.getTime();
    if (t < new Date(opensAt).getTime()) return "not_open";
    if (t >= new Date(closesAt).getTime()) return "closed";
    return "open";
}

export function slugifyQuiz(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: readonly T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ── London time <-> UTC ────────────────────────────────────────────────
// The server runs in UTC on Vercel, so "8pm" typed by an admin must be
// converted explicitly or it would be out by an hour during BST.

/** Offset (minutes) of Europe/London from UTC at a given instant. */
function londonOffsetMinutes(utcMs: number): number {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: LONDON_TZ,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(new Date(utcMs));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    return Math.round((asUtc - utcMs) / 60000);
}

/** "2026-12-20T19:00" (London wall-clock) -> ISO UTC string. Returns null if invalid. */
export function londonLocalToUtcISO(local: string): string | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
    if (!m) return null;
    const naiveUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    // Two passes handle the BST/GMT changeover correctly.
    let utc = naiveUtc - londonOffsetMinutes(naiveUtc) * 60000;
    utc = naiveUtc - londonOffsetMinutes(utc) * 60000;
    return new Date(utc).toISOString();
}

/** ISO UTC -> "YYYY-MM-DDTHH:mm" London wall-clock (for datetime-local inputs). */
export function utcISOToLondonLocal(iso: string): string {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: LONDON_TZ,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(iso));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Add hours to a London wall-clock string (real elapsed hours). */
export function addHoursToLondonLocal(local: string, hours: number): string {
    const iso = londonLocalToUtcISO(local);
    if (!iso) return "";
    return utcISOToLondonLocal(new Date(new Date(iso).getTime() + hours * 3600000).toISOString());
}

/** e.g. "Sunday 20 December 2026 at 7:00pm" (London time). */
export function formatLondonDateTime(iso: string): string {
    const d = new Date(iso);
    const date = d.toLocaleDateString("en-GB", {
        timeZone: LONDON_TZ, weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
    const time = d
        .toLocaleTimeString("en-GB", { timeZone: LONDON_TZ, hour: "numeric", minute: "2-digit", hour12: true })
        .replace(" ", "")
        .toLowerCase();
    return `${date} at ${time}`;
}

/** Short form for tables: "20 Dec 2026, 19:00". */
export function formatLondonShort(iso: string): string {
    return new Date(iso).toLocaleString("en-GB", {
        timeZone: LONDON_TZ, day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
}

export function escapeHtml(input: string): string {
    return input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
