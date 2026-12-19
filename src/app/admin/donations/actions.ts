"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { escapeHtml } from "@/lib/spam-guard";
import type { DBDonation, DonationStatus } from "@/lib/admin/donations-shared";

const STATUSES: DonationStatus[] = ["pending_verification", "verified", "rejected"];

type Result = { ok: true; donation: DBDonation; emailed: boolean } | { ok: false; error: string };

async function requireAdmin() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return { supabase, user };
}

/**
 * Change a donation's status (and save the notes at the same time).
 * When it becomes "verified" and notifyDonor is on, the donor gets a short
 * "your donation is confirmed" email — only on the first verification, never twice.
 */
export async function updateDonationStatusAction(
    id: string,
    status: DonationStatus,
    notes: string,
    notifyDonor: boolean,
): Promise<Result> {
    if (!STATUSES.includes(status)) return { ok: false, error: "Unknown status." };

    const { supabase, user } = await requireAdmin();
    if (!user) return { ok: false, error: "Your session has expired — please log in again." };

    const { data: before, error: readError } = await supabase.from("donations").select("*").eq("id", id).maybeSingle();
    if (readError || !before) return { ok: false, error: "Donation not found." };

    const becomingVerified = status === "verified" && before.status !== "verified";
    const update: Record<string, unknown> = {
        status,
        admin_notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
    };
    if (becomingVerified) {
        update.verified_at = new Date().toISOString();
        update.verified_by = user.email ?? "admin";
    } else if (status !== "verified") {
        update.verified_at = null;
        update.verified_by = null;
    }

    const { data: after, error } = await supabase.from("donations").update(update).eq("id", id).select("*").single();
    if (error || !after) {
        console.error("[donations] status update:", error?.message);
        return { ok: false, error: "Could not save — please try again." };
    }

    let emailed = false;
    if (becomingVerified && notifyDonor && !before.verified_at) {
        emailed = await sendVerifiedEmail(after as DBDonation);
    }

    revalidatePath("/admin/donations");
    revalidatePath("/admin");
    return { ok: true, donation: { ...(after as DBDonation), amount: Number(after.amount) || 0 }, emailed };
}

/** Save the private admin notes without changing the status. */
export async function saveDonationNotesAction(id: string, notes: string): Promise<Result> {
    const { supabase, user } = await requireAdmin();
    if (!user) return { ok: false, error: "Your session has expired — please log in again." };

    const { data, error } = await supabase
        .from("donations")
        .update({ admin_notes: notes.trim() || null, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();
    if (error || !data) return { ok: false, error: "Could not save notes — please try again." };

    revalidatePath("/admin/donations");
    return { ok: true, donation: { ...(data as DBDonation), amount: Number(data.amount) || 0 }, emailed: false };
}

async function sendVerifiedEmail(d: DBDonation): Promise<boolean> {
    if (!process.env.RESEND_API_KEY) return false;
    const amount = `£${Number(d.amount).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const giftAid = d.gift_aid ? `£${(Math.round(Number(d.amount) * 25) / 100).toFixed(2)}` : null;
    try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const { error } = await resend.emails.send({
            from: "JMA <noreply@jaffnamuslimuk.org>",
            to: d.email,
            replyTo: "info@jaffnamuslimuk.org",
            subject: `Your donation of ${amount} is confirmed — JazakAllah Khair`,
            html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <div style="background: #073D47; padding: 32px 24px; border-radius: 8px 8px 0 0;">
          <p style="color: #C9A84C; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; margin: 0 0 8px; font-weight: 700;">Donation confirmed</p>
          <h1 style="color: #ffffff; font-size: 22px; margin: 0;">JazakAllah Khair, ${escapeHtml(d.full_name)}</h1>
        </div>
        <div style="background: #ffffff; padding: 32px 24px; border: 1px solid #E5E7EB; border-top: none; border-radius: 0 0 8px 8px;">
          <p style="margin: 0 0 16px; color: #374151; line-height: 1.6;">
            We've checked our bank statement and your transfer has arrived safely. Your donation is now on its way to
            <strong>${escapeHtml(d.campaign)}</strong>.
          </p>
          <div style="background: #F9FAFB; border-radius: 8px; border: 1px solid #E5E7EB; padding: 16px; margin: 24px 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #374151;">
              <tr><td style="padding: 6px 0; color: #6B7280; width: 45%;">Amount</td><td style="padding: 6px 0; font-weight: 700; color: #0D5C6B; font-size: 18px;">${amount}</td></tr>
              <tr><td style="padding: 6px 0; color: #6B7280;">Type</td><td style="padding: 6px 0;">${escapeHtml(d.donation_type)}</td></tr>
              <tr><td style="padding: 6px 0; color: #6B7280;">Reference</td><td style="padding: 6px 0;">${escapeHtml(d.payment_ref)}</td></tr>
              ${giftAid ? `<tr><td style="padding: 6px 0; color: #6B7280;">Gift Aid</td><td style="padding: 6px 0; color: #15803D; font-weight: 600;">+${giftAid} reclaimed by JMA</td></tr>` : ""}
            </table>
          </div>
          <p style="margin: 0 0 16px; color: #374151; line-height: 1.6;">May Allah accept it from you and reward you abundantly.</p>
          <p style="margin: 0; font-size: 13px; color: #9CA3AF; line-height: 1.6;">
            Questions? Reply to this email or contact <a href="mailto:info@jaffnamuslimuk.org" style="color: #0D5C6B;">info@jaffnamuslimuk.org</a>
          </p>
        </div>
      </div>`,
        });
        if (error) {
            console.error("[donations] verified email:", error.message);
            return false;
        }
        return true;
    } catch (err) {
        console.error("[donations] verified email:", err instanceof Error ? err.message : err);
        return false;
    }
}
