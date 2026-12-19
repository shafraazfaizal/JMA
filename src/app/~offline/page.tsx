import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff, Clock } from "lucide-react";
import RetryButton from "./RetryButton";

// Shown by the service worker when a page can't load and isn't cached.
// Precached at install, so it always works with no signal.

export const metadata: Metadata = {
    title: "You're offline",
    robots: { index: false, follow: false },
};

export default function OfflinePage() {
    return (
        <main style={{ minHeight: "100dvh", backgroundColor: "#F5F0E1", display: "flex", alignItems: "center", justifyContent: "center", padding: "8rem 1.5rem 4rem" }}>
            <div style={{ maxWidth: "26rem", width: "100%", textAlign: "center" }}>
                {/* Plain <img>: next/image needs the network, and this page must work offline. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="Jaffna Muslim Association UK" width={96} height={96}
                    style={{ display: "block", margin: "0 auto 1.75rem", borderRadius: "1.375rem", boxShadow: "0 8px 24px rgba(7,61,71,0.15)" }} />
                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", backgroundColor: "#ffffff", border: "1px solid #E9DFC3", borderRadius: "9999px", padding: "0.375rem 0.875rem", marginBottom: "1rem" }}>
                    <WifiOff size={14} style={{ color: "#0D5C6B" }} aria-hidden="true" />
                    <span style={{ fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.8125rem", color: "#0D5C6B" }}>No internet connection</span>
                </div>
                <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.75rem", color: "#073D47", margin: "0 0 0.625rem" }}>
                    You&apos;re offline
                </h1>
                <p style={{ fontFamily: "var(--font-inter)", fontSize: "1rem", color: "#4B5563", lineHeight: 1.6, margin: "0 0 1.75rem" }}>
                    This page needs a connection. Check your signal or Wi-Fi and try again.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <RetryButton />
                    <Link href="/prayer-times" style={{
                        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
                        minHeight: "48px", borderRadius: "0.625rem", border: "1.5px solid #0D5C6B",
                        color: "#0D5C6B", textDecoration: "none", backgroundColor: "#ffffff",
                        fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem",
                    }}>
                        <Clock size={16} aria-hidden="true" /> Prayer times (works offline)
                    </Link>
                </div>
            </div>
        </main>
    );
}
