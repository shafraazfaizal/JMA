// Automatic notifications when admins publish something new.
// Called with next/server's after(), so the admin's save is never slowed down
// or broken by sending — if anything fails it's only logged.

import { sendPushNotification, type PushMessage } from "./server";

const clip = (text: string | null | undefined, max = 140) => {
    const t = (text ?? "").replace(/\s+/g, " ").trim();
    return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
};

async function announce(msg: PushMessage) {
    try {
        const r = await sendPushNotification(msg);
        console.log(`[push] ${msg.sourceType} ${msg.sourceId}: ${r.status} (sent ${r.sent}, failed ${r.failed}, removed ${r.removed})`);
    } catch (err) {
        console.error("[push] announce failed:", err instanceof Error ? err.message : err);
    }
}

export function announceCampaign(c: { id: string; slug: string; title: string; short_description?: string | null; status?: string | null }, createdBy?: string) {
    return announce({
        title: c.status === "urgent" ? `Urgent appeal: ${c.title}` : `New campaign: ${c.title}`,
        body: clip(c.short_description) || "Tap to read more and support this campaign.",
        url: `/campaigns/${c.slug}`,
        audience: "campaigns", sourceType: "campaign", sourceId: c.id, createdBy,
    });
}

export function announceEvent(e: { id: string; slug: string; title: string; event_date?: string | null; event_time?: string | null; location?: string | null }, createdBy?: string) {
    let when = "";
    if (e.event_date) {
        const d = new Date(`${e.event_date.slice(0, 10)}T12:00:00Z`);
        if (!Number.isNaN(d.getTime())) when = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/London" });
    }
    const parts = [when && e.event_time ? `${when}, ${e.event_time}` : when || e.event_time, e.location].filter(Boolean);
    return announce({
        title: `New event: ${e.title}`,
        body: parts.length ? clip(parts.join(" · ")) : "Tap for details and to RSVP.",
        url: `/events/${e.slug}`,
        audience: "events", sourceType: "event", sourceId: e.id, createdBy,
    });
}

export function announceArticle(a: { id: string; slug: string; title: string; excerpt?: string | null; category?: string | null }, createdBy?: string) {
    const isNewsletter = a.category === "Newsletter";
    return announce({
        title: isNewsletter ? `📰 New newsletter: ${a.title}` : a.title,
        body: clip(a.excerpt) || (isNewsletter ? "This month's JMA UK newsletter is out — tap to read." : "Tap to read the latest from JMA UK."),
        url: `/news/${a.slug}`,
        audience: "news", sourceType: "news", sourceId: a.id, createdBy,
    });
}
