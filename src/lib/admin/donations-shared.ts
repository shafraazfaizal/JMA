// Donation types + labels that both server code and the admin UI (client) use.
// No database imports here, so client components can import it safely.

export type DonationStatus = "pending_verification" | "verified" | "rejected";

export interface DBDonation {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    amount: number;
    donation_type: string;
    frequency: string;
    campaign: string;
    campaign_id: string | null;
    payment_ref: string;
    receipt_url: string;
    gift_aid: boolean;
    is_dedication: boolean;
    dedication_type: string | null;
    dedication_name: string | null;
    dedication_message: string | null;
    status: DonationStatus;
    admin_notes: string | null;
    verified_at: string | null;
    verified_by: string | null;
    created_at: string;
    updated_at: string;
}

export const DONATION_STATUS_LABEL: Record<DonationStatus, string> = {
    pending_verification: "Awaiting check",
    verified: "Verified",
    rejected: "Rejected",
};
