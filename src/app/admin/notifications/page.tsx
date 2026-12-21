import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { isPushConfigured } from "@/lib/push/server";
import { ALL_TOPICS } from "@/lib/push/topics";
import NotificationsAdminClient, { type PushStats, type PushLogRow } from "./NotificationsAdminClient";

export const metadata: Metadata = { title: "Notifications" };

async function getStats(): Promise<PushStats | null> {
    try {
        const db = createServiceRoleClient();
        const count = async (filter?: { topic?: string; platform?: string }) => {
            let q = db.from("push_subscriptions").select("id", { count: "exact", head: true });
            if (filter?.topic) q = q.contains("topics", [filter.topic]);
            if (filter?.platform) q = q.eq("platform", filter.platform);
            const { count: n, error } = await q;
            if (error) throw error;
            return n ?? 0;
        };
        const [total, campaigns, events, news, ios, android, desktop] = await Promise.all([
            count(),
            ...ALL_TOPICS.map((topic) => count({ topic })),
            ...["ios", "android", "desktop"].map((platform) => count({ platform })),
        ]);
        return { total, topics: { campaigns, events, news }, platforms: { ios, android, desktop } };
    } catch {
        return null; // table missing (migration not run) or service key not set
    }
}

export default async function AdminNotificationsPage() {
    const supabase = await createClient();
    const [stats, { data: history }] = await Promise.all([
        getStats(),
        supabase.from("push_notifications").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    return <NotificationsAdminClient configured={isPushConfigured()} stats={stats} history={(history ?? []) as PushLogRow[]} />;
}
