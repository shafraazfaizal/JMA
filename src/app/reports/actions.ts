"use server";

import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { looksLikeGibberish, getIpHash, isValidEmail, escapeHtml, MIN_FILL_MS } from "@/lib/spam-guard";

const resend = new Resend(process.env.RESEND_API_KEY);

// Created per request (not at import time) so a missing env var can't crash the module.
function db() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } }
    );
}

// Max requests per IP per hour. Real people request one report, maybe two.
const RATE_LIMIT_PER_HOUR = 5;

export async function submitReportRequest(formData: {
    name: string;
    email: string;
    organisation: string;
    reason: string;
    reportYear: string;
    website?: string;   // honeypot — hidden from people
    startedAt?: number; // when the form was opened (ms)
}): Promise<{ success: boolean; error?: string }> {
    // Bots get a fake "success" so they don't adapt; nothing is stored or emailed.
    const silentDrop = { success: true };

    const name = String(formData?.name ?? "").trim().replace(/\s+/g, " ");
    const email = String(formData?.email ?? "").trim();
    const organisation = String(formData?.organisation ?? "").trim();
    const reason = String(formData?.reason ?? "").trim();
    const reportYear = String(formData?.reportYear ?? "").trim();

    // 1) Honeypot + timing trap
    if (typeof formData?.website !== "string" || formData.website.trim() !== "") return silentDrop;
    if (typeof formData?.startedAt !== "number" || Date.now() - formData.startedAt < MIN_FILL_MS) return silentDrop;

    // 2) Gibberish filter (the random mixed-case strings the spam bot sends)
    if ([name, organisation, reason].some(looksLikeGibberish)) return silentDrop;

    // 3) Normal validation (real people see these messages)
    if (name.length < 2 || name.length > 100) return { success: false, error: "Please enter your full name." };
    if (email.length > 254 || !isValidEmail(email)) return { success: false, error: "Please enter a valid email address." };
    if (!/^\d{4}\/\d{2}$/.test(reportYear)) return { success: false, error: "Please choose a report year." };
    if (organisation.length > 150) return { success: false, error: "Organisation name is too long." };
    if (reason.length > 1000) return { success: false, error: "Please keep the reason under 1000 characters." };

    const supabase = db();

    // 4) Rate limit per IP
    const ipHash = await getIpHash("report-requests");
    if (ipHash) {
        const { count, error: countError } = await supabase
            .from("report_requests")
            .select("id", { count: "exact", head: true })
            .eq("ip_hash", ipHash)
            .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
        if (!countError && (count ?? 0) >= RATE_LIMIT_PER_HOUR) {
            return { success: false, error: "Too many requests from this connection. Please try again later." };
        }
    }

    // Store in Supabase
    const row = {
        name,
        email,
        organisation: organisation || null,
        reason: reason || null,
        report_year: reportYear,
    };
    let { error: insertError } = await supabase.from("report_requests").insert({ ...row, ip_hash: ipHash });
    if (insertError && /ip_hash/.test(insertError.message)) {
        // ip_hash column not added yet (SQL not run) — save without it rather than lose the request.
        ({ error: insertError } = await supabase.from("report_requests").insert(row));
    }
    if (insertError) {
        console.error("[reports] insert:", insertError.message);
        return { success: false, error: "Something went wrong. Please try again." };
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeOrg = escapeHtml(organisation);
    const safeReason = escapeHtml(reason);
    const safeYear = escapeHtml(reportYear);

    // Emails never undo a saved request: if Resend fails, the request is still in the admin portal.
    try {
    // Email to requester
    await resend.emails.send({
        from: "JMA UK <info@jaffnamuslimuk.org>",
        to: email,
        subject: `Your Report Request — JMA Annual Report ${safeYear}`,
        html: `
            <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto; color: #111827;">
                <div style="background: #0D5C6B; padding: 32px 40px;">
                    <p style="color: #C9A84C; font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; margin: 0 0 8px;">Jaffna Muslim Association UK</p>
                    <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0;">Report Request Received</h1>
                </div>
                <div style="padding: 32px 40px; border: 1px solid #E5E7EB; border-top: none;">
                    <p style="color: #374151; line-height: 1.7;">As-salāmu ʿalaykum ${safeName},</p>
                    <p style="color: #374151; line-height: 1.7;">Thank you for requesting the <strong>JMA Annual Report ${safeYear}</strong>. We have received your request and our team will be in touch shortly with the report.</p>
                    <div style="background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 20px; margin: 24px 0;">
                        <p style="margin: 0 0 8px; font-size: 13px; font-weight: 600; color: #6B7280; text-transform: uppercase; letter-spacing: 0.05em;">Your Request</p>
                        <p style="margin: 0; color: #111827; font-weight: 700;">Annual Report ${safeYear}</p>
                        ${organisation ? `<p style="margin: 4px 0 0; color: #6B7280; font-size: 14px;">${safeOrg}</p>` : ""}
                    </div>
                    <p style="color: #374151; line-height: 1.7;">If you have any questions in the meantime, please don't hesitate to contact us at <a href="mailto:info@jaffnamuslimuk.org" style="color: #0D5C6B;">info@jaffnamuslimuk.org</a>.</p>
                    <p style="color: #374151; line-height: 1.7;">Thank You,<br/><strong>JMA UK Team</strong></p>
                </div>
                <div style="padding: 20px 40px; background: #F9FAFB; border: 1px solid #E5E7EB; border-top: none; text-align: center;">
                    <p style="margin: 0; font-size: 12px; color: #9CA3AF;">Jaffna Muslim Association UK · <a href="https://www.jaffnamuslimuk.org" style="color: #0D5C6B;">jaffnamuslimuk.org</a></p>
                </div>
            </div>
        `,
    });

    // Email to committee
    await resend.emails.send({
        from: "JMA UK Website <info@jaffnamuslimuk.org>",
        to: "info@jaffnamuslimuk.org",
        cc: "jmauk.sec@gmail.com",
        subject: `New Report Request — Annual Report ${safeYear}`,
        html: `
            <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto; color: #111827;">
                <div style="background: #0D5C6B; padding: 32px 40px;">
                    <p style="color: #C9A84C; font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; margin: 0 0 8px;">Admin Notification</p>
                    <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0;">New Report Request</h1>
                </div>
                <div style="padding: 32px 40px; border: 1px solid #E5E7EB; border-top: none;">
                    <p style="color: #374151;">A new annual report has been requested via the website.</p>
                    <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                        <tr style="border-bottom: 1px solid #F3F4F6;">
                            <td style="padding: 10px 0; font-size: 13px; color: #6B7280; width: 140px;">Name</td>
                            <td style="padding: 10px 0; font-weight: 600; color: #111827;">${safeName}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #F3F4F6;">
                            <td style="padding: 10px 0; font-size: 13px; color: #6B7280;">Email</td>
                            <td style="padding: 10px 0; font-weight: 600; color: #111827;"><a href="mailto:${safeEmail}" style="color: #0D5C6B;">${safeEmail}</a></td>
                        </tr>
                        <tr style="border-bottom: 1px solid #F3F4F6;">
                            <td style="padding: 10px 0; font-size: 13px; color: #6B7280;">Report Year</td>
                            <td style="padding: 10px 0; font-weight: 600; color: #111827;">${safeYear}</td>
                        </tr>
                        ${organisation ? `<tr style="border-bottom: 1px solid #F3F4F6;"><td style="padding: 10px 0; font-size: 13px; color: #6B7280;">Organisation</td><td style="padding: 10px 0; color: #111827;">${safeOrg}</td></tr>` : ""}
                        ${reason ? `<tr><td style="padding: 10px 0; font-size: 13px; color: #6B7280; vertical-align: top;">Reason</td><td style="padding: 10px 0; color: #111827; line-height: 1.6;">${safeReason}</td></tr>` : ""}
                    </table>
                    <p style="color: #6B7280; font-size: 13px;">Please send the requested report to the email address above.</p>
                </div>
            </div>
        `,
    });

    } catch (err) {
        console.error("[reports] email:", err);
    }

    return { success: true };
}
