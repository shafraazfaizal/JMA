// The admin menu — shared by the desktop sidebar and the phone/app menu.
import {
    LayoutDashboard, HandCoins, BellRing, Megaphone, Flag, Newspaper, PenSquare, Calendar, TrendingUp,
    Image as ImageIcon, ClipboardList, Mail, FileText, Star, Brain,
} from "lucide-react";

export const navItems: { href: string; label: string; icon: typeof LayoutDashboard; exact?: boolean }[] = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/donations", label: "Donations", icon: HandCoins },
    { href: "/admin/notifications", label: "Notifications", icon: BellRing },
    { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { href: "/admin/campaigns", label: "Campaigns", icon: Flag },
    { href: "/admin/news", label: "News & Newsletter", icon: Newspaper },
    { href: "/admin/blog", label: "Blog", icon: PenSquare },
    { href: "/admin/events", label: "Events", icon: Calendar },
    { href: "/admin/impact", label: "Impact Page", icon: TrendingUp },
    { href: "/admin/gallery", label: "Gallery", icon: ImageIcon },
    { href: "/admin/project-requests", label: "Project Requests", icon: ClipboardList },
    { href: "/admin/newsletter", label: "Subscribers", icon: Mail },
    { href: "/admin/report-requests", label: "Report Requests", icon: FileText },
    { href: "/admin/showcase", label: "Student Showcase", icon: Star },
    { href: "/admin/quiz", label: "Monthly Quiz", icon: Brain },
];

export function isAdminNavActive(item: { href: string; exact?: boolean }, pathname: string): boolean {
    return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
}
