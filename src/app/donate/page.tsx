// Donate page — server part. Loads the live campaign list from the database
// (cached, refreshed every 60s and whenever an admin edits a campaign) and
// hands it to the form. The form itself is DonatePageClient.

import type { Metadata } from "next";
import { getAllCampaigns } from "@/lib/admin/campaigns";
import { safe } from "@/lib/safe-data";
import DonatePageClient, { type DonateCampaign } from "./DonatePageClient";

export const revalidate = 60;

export const metadata: Metadata = {
    title: "Donate",
    description: "Give to Jaffna Muslim Association UK — Zakat, Sadaqah, Lillah and campaign donations by bank transfer.",
};

export default async function DonatePage() {
    const all = await safe(getAllCampaigns(), [], "donate campaigns");
    const campaigns: DonateCampaign[] = all.map((c) => ({ id: c.id, slug: c.slug, title: c.title, status: c.status }));
    return <DonatePageClient campaigns={campaigns} />;
}
