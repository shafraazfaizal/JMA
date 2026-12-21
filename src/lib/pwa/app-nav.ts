// Navigation for the installed app (Home Screen) only.
// The website keeps its normal Navbar + Footer; this drives the app's
// bottom tabs, the "More" sheet and the top bar titles.

export interface AppTab {
    href: string;
    label: string;
    icon: "home" | "prayer" | "events" | "quiz";
    /** Paths that count as this tab being active (prefix match). */
    match: string[];
}

export const APP_TABS: AppTab[] = [
    { href: "/", label: "Home", icon: "home", match: [] },
    { href: "/prayer-times", label: "Prayer", icon: "prayer", match: ["/prayer-times"] },
    { href: "/events", label: "Events", icon: "events", match: ["/events"] },
    { href: "/community/quiz", label: "Quiz", icon: "quiz", match: ["/community/quiz", "/quiz"] },
];

/** Root screens of each tab — these show the logo instead of a Back button. */
export const TAB_ROOTS = new Set(APP_TABS.map((t) => t.href));

export interface MoreLink { href: string; label: string; highlight?: boolean }
export interface MoreGroup { title: string; links: MoreLink[] }

export const MORE_GROUPS: MoreGroup[] = [
    {
        title: "Give",
        links: [
            { href: "/donate", label: "Donate", highlight: true },
            { href: "/campaigns", label: "Campaigns" },
            { href: "/zakat", label: "Zakat" },
            { href: "/qurbani", label: "Qurbani" },
            { href: "/khardal-hasana", label: "Khardal Hasana" },
        ],
    },
    {
        title: "Community",
        links: [
            { href: "/membership", label: "Membership" },
            { href: "/community/showcase", label: "Student Showcase" },
            { href: "/gallery", label: "Gallery" },
            { href: "/impact", label: "Our Impact" },
        ],
    },
    {
        title: "Updates",
        links: [
            { href: "/news", label: "News & Newsletter" },
            { href: "/blog", label: "Blog" },
            { href: "/newsletter", label: "Subscribe" },
            { href: "/notifications", label: "Notifications" },
        ],
    },
    {
        title: "Projects",
        links: [
            { href: "/projects/history", label: "Project History" },
            { href: "/projects/submit", label: "Submit a Request" },
        ],
    },
    {
        title: "About JMA",
        links: [
            { href: "/about", label: "About Us" },
            { href: "/history", label: "Our History" },
            { href: "/reports", label: "Annual Reports" },
            { href: "/contact", label: "Contact" },
        ],
    },
];

const MORE_PATHS = MORE_GROUPS.flatMap((g) => g.links.map((l) => l.href));

export function isTabActive(tab: AppTab, pathname: string): boolean {
    if (tab.href === "/") return pathname === "/";
    return tab.match.some((m) => pathname === m || pathname.startsWith(m + "/"));
}

/** True when the current page lives under the "More" tab. */
export function isMoreActive(pathname: string): boolean {
    return MORE_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Short title for the app's top bar. */
export function appTitleFor(pathname: string): string {
    if (pathname === "/") return "JMA UK";
    const tab = APP_TABS.find((t) => t.href !== "/" && isTabActive(t, pathname));
    if (tab) return tab.href === "/community/quiz" ? "Quizzes" : tab.href === "/prayer-times" ? "Prayer Times" : tab.label;
    // Longest matching "More" link wins (e.g. /projects/submit over /projects)
    const match = MORE_GROUPS.flatMap((g) => g.links)
        .filter((l) => pathname === l.href || pathname.startsWith(l.href + "/"))
        .sort((a, b) => b.href.length - a.href.length)[0];
    if (match) return match.label;
    if (pathname.startsWith("/~offline")) return "Offline";
    return "JMA UK";
}
