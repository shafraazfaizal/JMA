"use client";

// Safety net for app mode. The inline script in layout.tsx sets
// <html data-standalone> before first paint; this re-checks once the page is
// running and puts the attribute back if anything removed it (e.g. React
// re-applying <html> attributes), so the app bars can never silently vanish.

import { useEffect } from "react";

function isStandalone(): boolean {
    try {
        return (
            window.matchMedia("(display-mode: standalone)").matches ||
            (navigator as Navigator & { standalone?: boolean }).standalone === true ||
            (navigator.maxTouchPoints > 0 && window.sessionStorage.getItem("jma-app") === "1")
            // Deliberately not "display-mode: fullscreen": desktop browsers in
            // full-screen mode report it, and must keep the website layout.
        );
    } catch {
        return false;
    }
}

export default function StandaloneSync() {
    useEffect(() => {
        const html = document.documentElement;
        const apply = () => {
            if (isStandalone() && !html.hasAttribute("data-standalone")) html.setAttribute("data-standalone", "");
        };
        apply();
        const observer = new MutationObserver(apply);
        observer.observe(html, { attributes: true, attributeFilter: ["data-standalone"] });
        const mq = window.matchMedia("(display-mode: standalone)");
        mq.addEventListener?.("change", apply);
        return () => { observer.disconnect(); mq.removeEventListener?.("change", apply); };
    }, []);
    return null;
}
