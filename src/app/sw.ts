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

serwist.addEventListeners();
