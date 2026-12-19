"use client";

import { RefreshCw } from "lucide-react";

export default function RetryButton() {
    return (
        <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
                minHeight: "48px", borderRadius: "0.625rem", border: "none", cursor: "pointer",
                backgroundColor: "#0D5C6B", color: "#ffffff",
                fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem",
            }}
        >
            <RefreshCw size={16} aria-hidden="true" /> Try again
        </button>
    );
}
