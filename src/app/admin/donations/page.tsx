import type { Metadata } from "next";
import { getAllDonations } from "@/lib/admin/donations";
import DonationsClient from "./DonationsClient";

export const metadata: Metadata = { title: "Donations" };

export default async function AdminDonationsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
    const [{ id }, donations] = await Promise.all([searchParams, getAllDonations()]);
    return <DonationsClient donations={donations} initialId={typeof id === "string" ? id : null} />;
}
