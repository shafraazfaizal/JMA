// Browser-only helpers shared by the homepage quiz card, the quiz page and
// the PWA install banner. Every call is wrapped in try/catch because
// localStorage can throw (Safari private mode, storage disabled).

const DISMISSED = (slug: string) => `nlq-promo-dismissed:${slug}`;
const TAKEN = (slug: string) => `nlq-taken:${slug}`;

/** Event + DOM flag so only one bottom prompt shows at a time. */
export const PWA_BANNER_EVENT = "jma:pwa-banner";
export const PWA_BANNER_ATTR = "data-pwa-banner-open";

function safeGet(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return null; }
}
function safeSet(key: string, value: string) {
    try { window.localStorage.setItem(key, value); } catch { /* ignore */ }
}

export function isQuizPromoHidden(slug: string): boolean {
    return !!safeGet(DISMISSED(slug)) || !!safeGet(TAKEN(slug));
}
export function dismissQuizPromo(slug: string) {
    safeSet(DISMISSED(slug), String(Date.now()));
}
export function markQuizTaken(slug: string) {
    safeSet(TAKEN(slug), String(Date.now()));
}

export function isPwaBannerOpen(): boolean {
    try { return document.documentElement.hasAttribute(PWA_BANNER_ATTR); } catch { return false; }
}
export function setPwaBannerOpen(open: boolean) {
    try {
        if (open) document.documentElement.setAttribute(PWA_BANNER_ATTR, "1");
        else document.documentElement.removeAttribute(PWA_BANNER_ATTR);
        window.dispatchEvent(new CustomEvent(PWA_BANNER_EVENT, { detail: { open } }));
    } catch { /* ignore */ }
}

/** "2 days 5 hrs", "5 hrs 20 min", "42 min" */
export function formatTimeLeft(ms: number): string {
    const totalMin = Math.max(0, Math.floor(ms / 60000));
    const days = Math.floor(totalMin / 1440);
    const hrs = Math.floor((totalMin % 1440) / 60);
    const min = totalMin % 60;
    const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
    if (days > 0) return hrs > 0 ? `${plural(days, "day")} ${plural(hrs, "hr")}` : plural(days, "day");
    if (hrs > 0) return `${plural(hrs, "hr")} ${min} min`;
    return `${Math.max(min, 1)} min`;
}
