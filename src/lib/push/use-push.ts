"use client";

// Browser side of push notifications: works out what this device supports,
// subscribes / unsubscribes, and keeps the chosen topics in sync with the server.

import { useCallback, useEffect, useRef, useState } from "react";
import { ALL_TOPICS, type PushTopic } from "./topics";
import {
    getPushTopicsAction,
    removePushSubscriptionAction,
    savePushSubscriptionAction,
    sendTestPushAction,
} from "./actions";

export type PushState =
    | "loading"
    | "unavailable"    // site not set up for push yet (no public key)
    | "unsupported"    // this browser can't do web push
    | "needs-install"  // iPhone/iPad in Safari: must add to Home Screen first
    | "denied"         // the person blocked notifications for this site/app
    | "off"
    | "on";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function isIOS(): boolean {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
    return document.documentElement.hasAttribute("data-standalone") ||
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function devicePlatform(): "ios" | "android" | "desktop" {
    if (isIOS()) return "ios";
    return /Android/i.test(navigator.userAgent) ? "android" : "desktop";
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
    const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(padded);
    const out = new Uint8Array(new ArrayBuffer(raw.length));
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
}

async function getRegistration(timeoutMs = 8000): Promise<ServiceWorkerRegistration | null> {
    if (!("serviceWorker" in navigator)) return null;
    return Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
}

export function usePush() {
    const [state, setState] = useState<PushState>("loading");
    const [topics, setTopicsState] = useState<PushTopic[]>(ALL_TOPICS);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const reg = useRef<ServiceWorkerRegistration | null>(null);

    const refresh = useCallback(async () => {
        if (!VAPID_PUBLIC_KEY) return setState("unavailable");
        const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
        if (isIOS() && !isStandalone()) return setState("needs-install");
        if (!supported) return setState("unsupported");
        if (Notification.permission === "denied") return setState("denied");

        reg.current = await getRegistration();
        if (!reg.current) return setState("unsupported");
        const sub = await reg.current.pushManager.getSubscription();
        if (!sub || Notification.permission !== "granted") return setState("off");

        const serverTopics = await getPushTopicsAction(sub.endpoint);
        if (serverTopics === null || serverTopics.length === 0) {
            // Browser still subscribed but we've forgotten it (e.g. cleaned up) — treat as off.
            return setState("off");
        }
        setTopicsState(serverTopics);
        setState("on");
    }, []);

    useEffect(() => {
        let cancelled = false;
        (async () => { try { if (!cancelled) await refresh(); } catch { if (!cancelled) setState("unsupported"); } })();
        return () => { cancelled = true; };
    }, [refresh]);

    /** Must be called straight from a tap — iOS only shows the permission prompt then. */
    const enable = useCallback(async (wanted: PushTopic[] = ALL_TOPICS) => {
        setError(""); setBusy(true);
        try {
            // The registration is looked up when the page loads, so subscribe() is the
            // very first thing after the tap — iOS only shows the permission prompt then.
            // (subscribe() returns the existing subscription if there already is one.)
            const registration = reg.current ?? (await getRegistration());
            if (!registration) throw new Error("Notifications need the installed app — please try again in a moment.");
            const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
            const res = await savePushSubscriptionAction(sub.toJSON(), wanted, devicePlatform());
            if (!res.ok) { await sub.unsubscribe().catch(() => {}); throw new Error(res.error); }
            setTopicsState(res.topics);
            setState(res.topics.length ? "on" : "off");
            return true;
        } catch (err) {
            if (typeof Notification !== "undefined" && Notification.permission === "denied") setState("denied");
            else setError(err instanceof Error && err.message && !/^(NotAllowedError|AbortError)/.test(err.name) ? err.message : "Notifications weren't turned on.");
            return false;
        } finally {
            setBusy(false);
        }
    }, []);

    const disable = useCallback(async () => {
        setError(""); setBusy(true);
        try {
            const sub = await (reg.current ?? (await getRegistration()))?.pushManager.getSubscription();
            if (sub) {
                await removePushSubscriptionAction(sub.endpoint);
                await sub.unsubscribe().catch(() => {});
            }
            setState("off");
        } finally {
            setBusy(false);
        }
    }, []);

    const setTopics = useCallback(async (next: PushTopic[]) => {
        if (next.length === 0) return disable();
        setError(""); setBusy(true);
        const previous = topics;
        setTopicsState(next);
        try {
            const sub = await (reg.current ?? (await getRegistration()))?.pushManager.getSubscription();
            if (!sub) { setState("off"); return; }
            const res = await savePushSubscriptionAction(sub.toJSON(), next, devicePlatform());
            if (!res.ok) { setTopicsState(previous); setError(res.error); }
        } finally {
            setBusy(false);
        }
    }, [topics, disable]);

    const sendTest = useCallback(async () => {
        setError(""); setBusy(true);
        try {
            const sub = await (reg.current ?? (await getRegistration()))?.pushManager.getSubscription();
            if (!sub) { setError("Turn notifications on first."); return false; }
            const res = await sendTestPushAction(sub.endpoint);
            if (!res.ok) setError(res.error ?? "The test couldn't be sent.");
            return res.ok;
        } finally {
            setBusy(false);
        }
    }, []);

    return { state, topics, busy, error, enable, disable, setTopics, sendTest };
}
