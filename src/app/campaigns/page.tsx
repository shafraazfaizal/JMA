import CampaignsPageClient from "@/components/campaigns/CampaignsPageClient";
import { safe } from "@/lib/safe-data";
import { getAllCampaigns } from "@/lib/admin/campaigns";

// Revalidate this page's data at most every 60 seconds, and instantly
// whenever the admin saves a campaign (via revalidatePath in actions.ts)
export const revalidate = 60;

export default async function CampaignsPage() {
    const campaigns = await safe(getAllCampaigns(), [], "campaigns");

    return <CampaignsPageClient campaigns={campaigns} />;
}