/// <reference lib="webworker" />
// JMA UK service worker (built by Serwist into /public/sw.js).
//
// Caching rules, first match wins:
//   1. /admin, /api, the quiz pages and /quiz  → network only (never cached:
//      admin data, live quiz state and anything personal must always be fresh)
//   2. Supabase images (public storage)         → cached, refreshed in background
//   3. Everything else on Supabase (data, auth) → network only
//   4. Serwist defaults: JS/CSS/fonts/images cached; pages network-first
// If a page can't load and isn't cached, the branded offline page is shown.

import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { ExpirationPlugin, NetworkOnly, Serwist, StaleWhileRevalidate } from "serwist";

declare global {
    interface WorkerGlobalScope extends SerwistGlobalConfig {
        __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
    }
}

declare const self: ServiceWorkerGlobalScope;

const NEVER_CACHE_PREFIXES = ["/admin", "/api/", "/community/quiz/newsletter/"];

const jmaRules: RuntimeCaching[] = [
    {
        matcher: ({ sameOrigin, url: { pathname } }) =>
            sameOrigin &&
            (pathname === "/quiz" || NEVER_CACHE_PREFIXES.some((p) => pathname.startsWith(p))),
        handler: new NetworkOnly(),
    },
    {
        matcher: ({ url }) =>
            url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/storage/v1/object/public/"),
        handler: new StaleWhileRevalidate({
            cacheName: "supabase-images",
            plugins: [
                new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 }),
            ],
        }),
    },
    {
        matcher: ({ url }) => url.hostname.endsWith(".supabase.co"),
        handler: new NetworkOnly(),
    },
];

const serwist = new Serwist({
    precacheEntries: self.__SW_MANIFEST,
    // Wait for the visitor to tap "Refresh" instead of swapping code under an open page.
    skipWaiting: false,
    clientsClaim: true,
    navigationPreload: true,
    runtimeCaching: [...jmaRules, ...defaultCache],
    fallbacks: {
        entries: [
            {
                url: "/~offline",
                matcher: ({ request }) => request.destination === "document",
            },
        ],
    },
});

// One-off clean-up of caches left behind by the old next-pwa service worker.
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((names) =>
            Promise.all(
                names
                    .filter((name) => name.startsWith("workbox-") || name === "start-url")
                    .map((name) => caches.delete(name))
            )
        )
    );
});

// ── Push notifications ──────────────────────────────────────────────────
// Payload sent by src/lib/push/server.ts: { title, body, url, tag }

self.addEventListener("push", (event) => {
    let data: { title?: string; body?: string; url?: string; tag?: string } = {};
    try {
        data = event.data?.json() ?? {};
    } catch {
        data = { body: event.data?.text() };
    }
    event.waitUntil(
        self.registration.showNotification(data.title || "JMA UK", {
            body: data.body || "",
            icon: "/icons/icon-192.png",
            badge: "/icons/badge-96.png",
            tag: data.tag,
            lang: "en-GB",
            data: { url: data.url || "/" },
        }),
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const raw = (event.notification.data as { url?: string } | null)?.url || "/";
    let target = new URL(raw, self.location.origin);
    if (target.origin !== self.location.origin) target = new URL("/", self.location.origin);

    event.waitUntil(
        (async () => {
            const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
            const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
            if (open) {
                await open.focus();
                try {
                    await open.navigate(target.href);
                    return;
                } catch {
                    // navigate() can fail for pages this worker doesn't control — fall through.
                }
            }
            await self.clients.openWindow(target.href);
        })(),
    );
});

serwist.addEventListeners();
