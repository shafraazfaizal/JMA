// GET /admin/donations/export?status=verified&from=2026-01-01&to=2026-12-31
// Downloads donations as a CSV that opens cleanly in Excel / Google Sheets.
// Login required (proxy.ts guards /admin/*, and we check again here).

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DONATION_STATUS_LABEL, type DonationStatus } from "@/lib/admin/donations-shared";

export const dynamic = "force-dynamic";

const STATUSES = Object.keys(DONATION_STATUS_LABEL) as DonationStatus[];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Quote a CSV cell, and stop spreadsheet apps treating text as a formula. */
function cell(value: unknown): string {
    let s = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL("/admin/login", request.url));

    const params = request.nextUrl.searchParams;
    const status = params.get("status") as DonationStatus | null;
    const from = params.get("from");
    const to = params.get("to");

    let query = supabase.from("donations").select("*").order("created_at", { ascending: true });
    if (status && STATUSES.includes(status)) query = query.eq("status", status);
    if (from && DATE_RE.test(from)) query = query.gte("created_at", `${from}T00:00:00Z`);
    if (to && DATE_RE.test(to)) query = query.lte("created_at", `${to}T23:59:59.999Z`);

    const { data, error } = await query;
    if (error) return new NextResponse("Could not export donations.", { status: 500 });

    const header = [
        "Date", "Donor", "Email", "Phone", "Amount (GBP)", "Type", "Frequency", "Campaign",
        "Payment reference", "Gift Aid", "Gift Aid value (GBP)", "Dedication", "Status",
        "Verified at", "Verified by", "Admin notes",
    ];
    const rows = (data ?? []).map((d) => {
        const amount = Number(d.amount) || 0;
        return [
            new Date(d.created_at).toLocaleString("en-GB", { timeZone: "Europe/London" }),
            d.full_name, d.email, d.phone, amount.toFixed(2), d.donation_type, d.frequency, d.campaign,
            d.payment_ref, d.gift_aid ? "Yes" : "No", d.gift_aid ? (amount * 0.25).toFixed(2) : "",
            d.is_dedication ? [d.dedication_type, d.dedication_name].filter(Boolean).join(": ") : "",
            DONATION_STATUS_LABEL[d.status as DonationStatus] ?? d.status,
            d.verified_at ? new Date(d.verified_at).toLocaleString("en-GB", { timeZone: "Europe/London" }) : "",
            d.verified_by, d.admin_notes,
        ].map(cell).join(",");
    });

    // Leading BOM so Excel reads the £ sign and names with accents correctly.
    const csv = "\uFEFF" + [header.map(cell).join(","), ...rows].join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `jma-donations-${status && STATUSES.includes(status) ? status.replace("_verification", "") + "-" : ""}${stamp}.csv`;

    return new NextResponse(csv, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${name}"`,
            "Cache-Control": "no-store",
        },
    });
}
