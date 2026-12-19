// Donations — admin reads. Uses the logged-in admin's session (RLS only lets
// authenticated users read donations), so these must never be used on public pages.

import { createClient } from "@/lib/supabase/server";

export type { DonationStatus, DBDonation } from "./donations-shared";
export { DONATION_STATUS_LABEL } from "./donations-shared";
import type { DBDonation } from "./donations-shared";

/** All donations, newest first. Amounts come back from Postgres as numbers or strings — normalised here. */
export async function getAllDonations(): Promise<DBDonation[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("donations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5000);

    if (error) {
        console.error("[getAllDonations]", error.message);
        return [];
    }
    return (data ?? []).map((d) => ({ ...d, amount: Number(d.amount) || 0 })) as DBDonation[];
}

/** Number of donations still waiting to be checked against the bank statement. */
export async function getPendingDonationCount(): Promise<number> {
    try {
        const supabase = await createClient();
        const { count } = await supabase
            .from("donations")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending_verification");
        return count ?? 0;
    } catch {
        return 0;
    }
}
