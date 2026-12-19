import "server-only";
// Shared anti-spam helpers for public forms.

import { createHash } from "crypto";
import { headers } from "next/headers";
import { createServiceRoleClient } from "@/lib/supabase/service";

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

/**
 * Per-IP rate limit for forms that don't store their own rows (e.g. contact).
 * Uses the form_rate_limits table (service role only). Fails OPEN: if the
 * table is missing or Supabase errors, the submission is allowed — the other
 * spam checks still apply.
 * Returns true when the visitor is OVER the limit.
 */
export async function isRateLimited(form: string, ipHash: string | null, max: number, windowMs: number): Promise<boolean> {
    if (!ipHash) return false;
    try {
        const db = createServiceRoleClient();
        const since = new Date(Date.now() - windowMs).toISOString();
        const { count, error } = await db
            .from("form_rate_limits")
            .select("id", { count: "exact", head: true })
            .eq("form", form)
            .eq("ip_hash", ipHash)
            .gte("created_at", since);
        if (error) return false;
        if ((count ?? 0) >= max) return true;
        await db.from("form_rate_limits").insert({ form, ip_hash: ipHash });
        // Housekeeping: drop this visitor's rows older than a day.
        await db.from("form_rate_limits").delete().eq("ip_hash", ipHash)
            .lt("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
        return false;
    } catch {
        return false;
    }
}
