import { unstable_rethrow } from "next/navigation";

/**
 * Await a data read for a PUBLIC page; on failure, log it and use a fallback
 * instead of crashing the page. Public pages are now built ahead of time and
 * cached, so a brief Supabase hiccup must not break a build or a page —
 * the cache refreshes within 60 seconds.
 */
export async function safe<T>(promise: Promise<T>, fallback: T, label: string): Promise<T> {
    try {
        return await promise;
    } catch (err) {
        unstable_rethrow(err);
        console.error(`[public data] ${label}:`, err instanceof Error ? err.message : err);
        return fallback;
    }
}
