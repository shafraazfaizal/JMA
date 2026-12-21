// Sending push notifications (server only). Uses the service role, because the
// subscriptions table is closed to everyone else.
//
// Needs these environment variables (set in Vercel — never committed):
//   NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (optional)
// Without them nothing is sent and the admin page shows set-up steps.

import webpush, { type PushSubscription as WebPushSubscription } from "web-push";
import { createServiceRoleClient } from "@/lib/supabase/service";
import type { PushAudience } from "./topics";

/** Real push services only — we POST to the endpoint, so never let it point anywhere else. */
const PUSH_HOSTS = [
    /^fcm\.googleapis\.com$/,
    /^android\.googleapis\.com$/,
    /^web\.push\.apple\.com$/,
    /(^|\.)push\.apple\.com$/,
    /(^|\.)push\.services\.mozilla\.com$/,
    /(^|\.)notify\.windows\.com$/,
];

export function isAllowedPushEndpoint(endpoint: string): boolean {
    try {
        const url = new URL(endpoint);
        return url.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(url.hostname));
    } catch {
        return false;
    }
}

export function isPushConfigured(): boolean {
    return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let vapidSet = false;
function setVapid() {
    if (vapidSet) return;
    webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || "mailto:info@jaffnamuslimuk.org",
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
        process.env.VAPID_PRIVATE_KEY!,
    );
    vapidSet = true;
}

export interface PushMessage {
    title: string;
    body: string;
    url: string;
    audience: PushAudience;
    sourceType?: "campaign" | "event" | "news" | "manual" | "test";
    sourceId?: string;
    createdBy?: string;
}

export interface PushResult {
    status: "sent" | "skipped" | "duplicate" | "failed";
    sent: number;
    failed: number;
    removed: number;
    reason?: string;
}

type SubRow = { id: string; endpoint: string; p256dh: string; auth: string; failure_count: number };

const PAGE = 1000;
const CONCURRENCY = 10;
const MAX_FAILURES = 5;

function payloadFor(msg: PushMessage, tag: string): string {
    return JSON.stringify({ title: msg.title, body: msg.body, url: msg.url, tag });
}

async function deliver(sub: SubRow, payload: string): Promise<"ok" | "gone" | "error"> {
    const target: WebPushSubscription = { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } };
    try {
        await webpush.sendNotification(target, payload, { TTL: 60 * 60 * 24 * 3, urgency: "normal", timeout: 10_000 });
        return "ok";
    } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        // 404/410: the person turned notifications off or removed the app — forget the device.
        return code === 404 || code === 410 ? "gone" : "error";
    }
}

/**
 * Send one notification to everyone in the audience. Logs it in
 * push_notifications; an item (sourceType + sourceId) is only ever sent once.
 */
export async function sendPushNotification(msg: PushMessage): Promise<PushResult> {
    const empty = { sent: 0, failed: 0, removed: 0 };
    if (!isPushConfigured()) return { status: "skipped", ...empty, reason: "Push notifications are not set up yet (VAPID keys missing)." };

    setVapid();
    const db = createServiceRoleClient();

    const { data: log, error: logError } = await db
        .from("push_notifications")
        .insert({
            title: msg.title, body: msg.body, url: msg.url, topic: msg.audience,
            source_type: msg.sourceType ?? "manual", source_id: msg.sourceId ?? null,
            created_by: msg.createdBy ?? null, status: "sending",
        })
        .select("id")
        .single();
    if (logError) {
        if (logError.code === "23505") return { status: "duplicate", ...empty, reason: "This item was already announced." };
        console.error("[push] log insert:", logError.message);
        return { status: "failed", ...empty, reason: "Could not start sending." };
    }

    const payload = payloadFor(msg, msg.sourceId ? `${msg.sourceType}-${msg.sourceId}` : `jma-${log.id}`);
    const ok: string[] = [];
    const gone: string[] = [];
    const failed: SubRow[] = [];

    for (let from = 0; ; from += PAGE) {
        let query = db.from("push_subscriptions").select("id, endpoint, p256dh, auth, failure_count").order("created_at").range(from, from + PAGE - 1);
        if (msg.audience !== "everyone") query = query.contains("topics", [msg.audience]);
        const { data: subs, error } = await query;
        if (error) { console.error("[push] read subscriptions:", error.message); break; }
        const rows = (subs ?? []) as SubRow[];

        for (let i = 0; i < rows.length; i += CONCURRENCY) {
            const batch = rows.slice(i, i + CONCURRENCY);
            const results = await Promise.all(batch.map((s) => deliver(s, payload)));
            results.forEach((r, j) => {
                if (r === "ok") ok.push(batch[j].id);
                else if (r === "gone") gone.push(batch[j].id);
                else failed.push(batch[j]);
            });
        }
        if (rows.length < PAGE) break;
    }

    // Housekeeping
    const now = new Date().toISOString();
    for (let i = 0; i < ok.length; i += 500) {
        await db.from("push_subscriptions").update({ last_sent_at: now, failure_count: 0 }).in("id", ok.slice(i, i + 500));
    }
    const dead = [...gone, ...failed.filter((f) => f.failure_count + 1 >= MAX_FAILURES).map((f) => f.id)];
    for (let i = 0; i < dead.length; i += 500) {
        await db.from("push_subscriptions").delete().in("id", dead.slice(i, i + 500));
    }
    for (const f of failed.filter((f) => f.failure_count + 1 < MAX_FAILURES)) {
        await db.from("push_subscriptions").update({ failure_count: f.failure_count + 1 }).eq("id", f.id);
    }

    const result: PushResult = {
        status: ok.length === 0 && failed.length > 0 ? "failed" : "sent",
        sent: ok.length, failed: failed.length, removed: dead.length,
    };
    await db.from("push_notifications").update({
        status: result.status, sent_count: result.sent, failed_count: result.failed, removed_count: result.removed,
    }).eq("id", log.id);
    return result;
}

/** Send to a single device (the "Send me a test" button). Not logged. */
export async function sendPushToEndpoint(endpoint: string, title: string, body: string, url: string): Promise<boolean> {
    if (!isPushConfigured()) return false;
    setVapid();
    const db = createServiceRoleClient();
    const { data } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth, failure_count").eq("endpoint", endpoint).maybeSingle();
    if (!data) return false;
    const r = await deliver(data as SubRow, JSON.stringify({ title, body, url, tag: "jma-test" }));
    if (r === "gone") await db.from("push_subscriptions").delete().eq("id", data.id);
    return r === "ok";
}
