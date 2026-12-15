import Link from "next/link";
import { Video, BookOpen } from "lucide-react";

// Tab bar for the admin "Monthly Quiz" module. Each tab is its own route, so
// the Zoom quiz admin (/admin/quiz) is completely untouched underneath.

export default function AdminQuizTabs({ active }: { active: "zoom" | "newsletter" }) {
    const tabs = [
        { key: "zoom", href: "/admin/quiz", label: "Zoom Quiz", Icon: Video },
        { key: "newsletter", href: "/admin/quiz/newsletter", label: "Newsletter Quizzes", Icon: BookOpen },
    ] as const;

    return (
        <nav
            aria-label="Quiz type"
            style={{ display: "flex", gap: "0.25rem", borderBottom: "1px solid #E5E7EB", marginBottom: "2rem" }}
        >
            {tabs.map(({ key, href, label, Icon }) => {
                const isActive = key === active;
                return (
                    <Link
                        key={key}
                        href={href}
                        aria-current={isActive ? "page" : undefined}
                        style={{
                            display: "inline-flex", alignItems: "center", gap: "0.5rem",
                            padding: "0.75rem 1rem", marginBottom: "-1px",
                            fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.875rem",
                            textDecoration: "none",
                            color: isActive ? "#0D5C6B" : "#6B7280",
                            borderBottom: `2px solid ${isActive ? "#0D5C6B" : "transparent"}`,
                        }}
                    >
                        <Icon size={16} aria-hidden="true" />
                        {label}
                    </Link>
                );
            })}
        </nav>
    );
}
