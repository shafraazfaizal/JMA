// Server layout for /admin.
// - Keeps EVERY admin page live (rendered per request, never cached).
// - Gives the admin area its own installable app ("JMA Admin"): its own
//   manifest, Home Screen icon and name, separate from the public JMA UK app.
// - Reads the number of donations waiting to be checked for the nav badge.
// The UI (sidebar on desktop, top bar + tabs on phones) lives in AdminShell.

import type { Metadata } from "next";
import AdminShell from "./AdminShell";
import { getPendingDonationCount } from "@/lib/admin/donations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: { absolute: "JMA Admin", template: "%s · JMA Admin" },
    manifest: "/admin.webmanifest",
    icons: {
        apple: [{ url: "/icons/admin/apple-touch-icon.png", sizes: "180x180" }],
    },
    other: { "apple-mobile-web-app-title": "JMA Admin" }, // not appleWebApp — see root layout
    robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const pendingDonations = await getPendingDonationCount();
    return <AdminShell pendingDonations={pendingDonations}>{children}</AdminShell>;
}
