// Server layout for /admin. Its only job: keep EVERY admin page live
// (rendered on each request, never cached), even though some admin pages read
// data through the cached public client. The UI is unchanged — it lives in
// AdminShell (client component: sidebar, navigation, sign-out).

import AdminShell from "./AdminShell";

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return <AdminShell>{children}</AdminShell>;
}
