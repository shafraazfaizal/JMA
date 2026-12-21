"use server";

// Opt-in / opt-out for push notifications, called from the browser.
// A device is identified only by its push endpoint (no account, no personal data).

import { createServiceRoleClient } from "@/lib/supabase/service";
import { getIpHash, isRateLimited } from "@/lib/spam-guard";
import { isAllowedPushEndpoint, isPushConfigured, sendPushToEndpoint } from "./server";
import { isPushTopic, type PushTopic } from "./topics";

type SubscriptionJSON = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
type Result = { ok: true; topics: PushTopic[] } | { ok: false; error: string };

const KEY_RE = /^[A-Za-z0-9_-]{16,200}={0,2}$/;
const PLATFORMS = ["ios", "android", "desktop"];

export async function savePushSubscriptionAction(sub: SubscriptionJSON, topics: string[], platform: string): Promise<Result> {
    if (!isPushConfigured()) return { ok: false, error: "Notifications aren't available yet." };

    const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint : "";
    const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh : "";
    const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth : "";
    if (endpoint.length > 1000 || !isAllowedPushEndpoint(endpoint) || !KEY_RE.test(p256dh) || !KEY_RE.test(auth)) {
        return { ok: false, error: "This browser returned an invalid subscription." };
    }

    const chosen = Array.from(new Set((topics ?? []).filter(isPushTopic)));
    const db = createServiceRoleClient();

    if (chosen.length === 0) {
        await db.from("push_subscriptions").delete().eq("endpoint", endpoint);
        return { ok: true, topics: [] };
    }

    if (await isRateLimited("push-subscribe", await getIpHash("push"), 30, 60 * 60 * 1000)) {
        return { ok: false, error: "Too many changes — please try again later." };
    }

    const { error } = await db.from("push_subscriptions").upsert(
        {
            endpoint, p256dh, auth, topics: chosen,
            platform: PLATFORMS.includes(platform) ? platform : null,
            failure_count: 0, updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" },
    );
    if (error) {
        console.error("[push] save subscription:", error.message);
        return { ok: false, error: "Couldn't save your choice — please try again." };
    }
    return { ok: true, topics: chosen };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<{ ok: boolean }> {
    if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) return { ok: false };
    const { error } = await createServiceRoleClient().from("push_subscriptions").delete().eq("endpoint", endpoint);
    return { ok: !error };
}

/** Which topics this device follows (null = not subscribed on our side). */
export async function getPushTopicsAction(endpoint: string): Promise<PushTopic[] | null> {
    if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) return null;
    const { data } = await createServiceRoleClient().from("push_subscriptions").select("topics").eq("endpoint", endpoint).maybeSingle();
    return data ? (data.topics as string[]).filter(isPushTopic) : null;
}

export async function sendTestPushAction(endpoint: string): Promise<{ ok: boolean; error?: string }> {
    if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) return { ok: false, error: "Turn notifications on first." };
    if (await isRateLimited("push-test", await getIpHash("push-test"), 5, 60 * 60 * 1000)) {
        return { ok: false, error: "You've sent a few tests already — try again in a while." };
    }
    const ok = await sendPushToEndpoint(
        endpoint,
        "You're all set ✓",
        "JazakAllah Khair — you'll now hear about new campaigns, events and news from JMA UK.",
        "/notifications",
    );
    return ok ? { ok: true } : { ok: false, error: "The test couldn't be delivered. Try turning notifications off and on again." };
}
