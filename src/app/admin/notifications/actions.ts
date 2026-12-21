"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendPushNotification, type PushResult } from "@/lib/push/server";
import { safeNotificationPath, type PushAudience } from "@/lib/push/topics";

const AUDIENCES: PushAudience[] = ["everyone", "campaigns", "events", "news"];

export async function sendManualPushAction(input: { title: string; body: string; url: string; audience: PushAudience }):
    Promise<{ ok: true; result: PushResult } | { ok: false; error: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Your session has expired — please log in again." };

    const title = (input.title ?? "").trim();
    const body = (input.body ?? "").trim();
    if (!title || title.length > 60) return { ok: false, error: "Title is required (max 60 characters)." };
    if (!body || body.length > 180) return { ok: false, error: "Message is required (max 180 characters)." };
    if (!AUDIENCES.includes(input.audience)) return { ok: false, error: "Choose who to send it to." };

    const result = await sendPushNotification({
        title, body, url: safeNotificationPath(input.url), audience: input.audience,
        sourceType: "manual", createdBy: user.email ?? "admin",
    });
    revalidatePath("/admin/notifications");
    if (result.status === "skipped" || result.status === "failed" && result.sent === 0 && result.failed === 0) {
        return { ok: false, error: result.reason ?? "Nothing was sent." };
    }
    return { ok: true, result };
}
