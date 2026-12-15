import "server-only";
// Shared anti-spam helpers for public forms.

import { createHash } from "crypto";
import { headers } from "next/headers";

/**
 * Flags the random strings spam bots put in free-text fields, e.g.
 * "XjeYcbaXIVQTXXbWbHY" or "lpqDcxPSMEHtrwOYozafEbv": one long token,
 * no spaces, with lower→UPPER case flips in the middle of the word.
 * Real text ("PricewaterhouseCoopers", "McDonald's", "HMRC") has at most one
 * or two such flips, so it passes.
 */
export function looksLikeGibberish(value: string): boolean {
    const v = value.trim();
    if (!v) return false;
    return v.split(/\s+/).some((token) => {
        if (token.length < 10) return false;
        const flips = (token.match(/[a-z][A-Z]/g) ?? []).length;
        return flips >= 3;
    });
}

/** Salted hash of the visitor's IP (we never store raw IPs). */
export async function getIpHash(namespace: string): Promise<string | null> {
    const h = await headers();
    const ip =
        h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        h.get("x-real-ip")?.trim() ||
        "";
    if (!ip) return null;
    const salt = process.env.IP_HASH_SALT || "jma-forms-v1";
    return createHash("sha256").update(`${salt}:${namespace}:${ip}`).digest("hex");
}

export function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function escapeHtml(input: string): string {
    return input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/** Humans take more than a few seconds to fill in a form; bots don't. */
export const MIN_FILL_MS = 3000;
