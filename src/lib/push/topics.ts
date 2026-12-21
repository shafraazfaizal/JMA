// What people can choose to be notified about. Shared by the public
// opt-in page, the admin and the server (no server-only imports here).

export const PUSH_TOPICS = [
    { id: "campaigns", label: "Campaigns & appeals", description: "When a new campaign or urgent appeal is launched." },
    { id: "events", label: "Events", description: "When a new event is announced." },
    { id: "news", label: "News & newsletter", description: "When news or the monthly newsletter is published." },
] as const;

export type PushTopic = (typeof PUSH_TOPICS)[number]["id"];
/** Who a notification goes to: followers of one topic, or every opted-in device. */
export type PushAudience = PushTopic | "everyone";

export const ALL_TOPICS: PushTopic[] = PUSH_TOPICS.map((t) => t.id);

export function isPushTopic(value: unknown): value is PushTopic {
    return typeof value === "string" && (ALL_TOPICS as string[]).includes(value);
}

export const AUDIENCE_LABEL: Record<PushAudience, string> = {
    everyone: "Everyone",
    campaigns: "Campaigns followers",
    events: "Events followers",
    news: "News followers",
};

/** Only links to pages on this site are allowed in a notification. */
export function safeNotificationPath(input: string): string {
    const value = (input || "").trim();
    if (!value) return "/";
    try {
        const url = new URL(value, "https://jaffnamuslimuk.org");
        if (!/(^|\.)jaffnamuslimuk\.org$/.test(url.hostname)) return "/";
        return (url.pathname + url.search + url.hash) || "/";
    } catch {
        return "/";
    }
}
