"use client";

// Registers the service worker and shows "A new version is ready · Refresh"
// when an update has downloaded. The new version only takes over when the
// visitor taps Refresh, so nothing changes underneath a half-filled form.

import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";

export default function PWAUpdatePrompt() {
    const [waiting, setWaiting] = useState(false);
    const [dismissed, setDismissed] = useState(false);
    const accepted = useRef(false);

    useEffect(() => {
        if (typeof window === "undefined" || !("serviceWorker" in navigator) || !window.serwist) return;
        const sw = window.serwist;

        const onWaiting = () => setWaiting(true);
        // Only reload when the visitor asked for the update (not on first install).
        const onControlling = () => { if (accepted.current) window.location.reload(); };
        // Apps stay open for days on phones — check for updates when brought back.
        const onVisible = () => { if (document.visibilityState === "visible") void sw.update(); };

        sw.addEventListener("waiting", onWaiting);
        sw.addEventListener("controlling", onControlling);
        document.addEventListener("visibilitychange", onVisible);
        void sw.register();

        return () => {
            sw.removeEventListener("waiting", onWaiting);
            sw.removeEventListener("controlling", onControlling);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, []);

    if (!waiting || dismissed) return null;

    const refresh = () => {
        accepted.current = true;
        window.serwist?.messageSkipWaiting();
    };

    return (
        <div
            role="status"
            aria-live="polite"
            style={{
                position: "fixed",
                top: "calc(env(safe-area-inset-top, 0px) + 96px)",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 9997,
                width: "min(92vw, 420px)",
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.625rem 0.625rem 0.625rem 1rem",
                borderRadius: "0.875rem",
                backgroundColor: "#073D47",
                border: "1px solid rgba(201,168,76,0.4)",
                boxShadow: "0 12px 32px rgba(7,61,71,0.35)",
                color: "#ffffff",
            }}
        >
            <RefreshCw size={16} style={{ color: "#C9A84C", flexShrink: 0 }} aria-hidden="true" />
            <span style={{ flex: 1, fontFamily: "var(--font-inter)", fontSize: "0.875rem", lineHeight: 1.4 }}>
                A new version of JMA UK is ready.
            </span>
            <button
                type="button"
                onClick={refresh}
                style={{
                    minHeight: "40px", padding: "0 0.875rem", borderRadius: "0.5rem", border: "none",
                    backgroundColor: "#C9A84C", color: "#073D47", cursor: "pointer",
                    fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.8125rem",
                }}
            >
                Refresh
            </button>
            <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label="Dismiss"
                style={{
                    width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center",
                    borderRadius: "50%", border: "none", background: "transparent", color: "rgba(255,255,255,0.7)", cursor: "pointer",
                }}
            >
                <X size={16} aria-hidden="true" />
            </button>
        </div>
    );
}
