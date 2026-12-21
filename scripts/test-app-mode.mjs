#!/usr/bin/env node
// App-mode layout test — runs in CI on every pull request.
//
// The site has two layouts: the normal WEBSITE (navbar + footer) and the
// installed APP (top bar + glass tab bar). Getting the switch wrong breaks the
// live site for everyone (Dec 2026: desktop full-screen showed the app layout).
// This checks every real-world case against a production build.
//
// Usage (after `npm run build`):
//   npm run test:app-mode
// First time on a computer, also run: npx playwright install chromium

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { chromium, devices } from "playwright";

const PORT = Number(process.env.APP_MODE_TEST_PORT || 3123);
const BASE = `http://localhost:${PORT}`;
const PAGES = ["/", "/events"];

// ── Simulated environments ────────────────────────────────────────────────
const desktop = { viewport: { width: 1440, height: 900 } };
const iphone = devices["iPhone 14 Pro"];
const ipad = devices["iPad Pro 11"];
const androidPhone = devices["Pixel 7"];

/** Make the page believe the browser is in full-screen mode (e.g. macOS green button, F11). */
const fullScreen = () => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (q) => {
        const r = original(q);
        if (!q.includes("display-mode: fullscreen")) return r;
        return { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false };
    };
};
/** Installed iPhone/iPad app (iOS sets navigator.standalone). */
const iosInstalled = () => Object.defineProperty(navigator, "standalone", { get: () => true });
/** Installed Android/desktop app (display-mode: standalone). */
const standaloneDisplay = () => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (q) => {
        const r = original(q);
        if (!q.includes("display-mode: standalone")) return r;
        return { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false };
    };
};

const CASES = [
    // [name, browser context, { init, query }, expected layout]
    ["Desktop browser, normal window", desktop, {}, "website"],
    ["Desktop browser, FULL-SCREEN mode", desktop, { init: fullScreen }, "website"],
    ["Desktop browser opening the app link (?source=pwa)", desktop, { query: "?source=pwa" }, "website"],
    ["iPhone Safari", iphone, {}, "website"],
    ["iPhone Safari, full-screen", iphone, { init: fullScreen }, "website"],
    ["iPad Safari", ipad, {}, "website"],
    ["Android Chrome", androidPhone, {}, "website"],
    ["Installed iPhone app (navigator.standalone)", iphone, { init: iosInstalled }, "app"],
    ["Installed iPhone app (start link ?source=pwa)", iphone, { query: "?source=pwa" }, "app"],
    ["Installed Android app (display-mode: standalone)", androidPhone, { init: standaloneDisplay }, "app"],
    ["Installed desktop app (display-mode: standalone)", desktop, { init: standaloneDisplay }, "app"],
];

// ── Server ────────────────────────────────────────────────────────────────
function startServer() {
    // Run Next directly (not through npx) in its own process group, so the
    // whole server can be stopped at the end and the test never hangs.
    const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
    const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
        stdio: ["ignore", "pipe", "pipe"], env: process.env, detached: true,
    });
    let log = "";
    server.stdout.on("data", (d) => { log += d; });
    server.stderr.on("data", (d) => { log += d; });
    server.getLog = () => log;
    return server;
}

function stopServer(server) {
    try { process.kill(-server.pid, "SIGTERM"); } catch { /* already gone */ }
    setTimeout(() => { try { process.kill(-server.pid, "SIGKILL"); } catch { /* gone */ } }, 3000).unref();
}

async function waitForServer(timeoutMs = 60_000) {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
        try {
            const res = await fetch(BASE + "/");
            if (res.status < 500) return;
        } catch { /* not up yet */ }
        await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error(`Server did not start on ${BASE} within ${timeoutMs / 1000}s`);
}

// ── Checks ────────────────────────────────────────────────────────────────
async function layoutOf(page) {
    return page.evaluate(() => {
        const html = document.documentElement;
        const visible = (el) => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
        return {
            standaloneAttr: html.hasAttribute("data-standalone"),
            appTabBar: visible(document.querySelector('nav[aria-label="App"] .jma-tabbar__glass')),
            websiteNav: [...document.querySelectorAll(".web-only")].some((el) => getComputedStyle(el).display !== "none"),
        };
    });
}

async function main() {
    const server = startServer();
    let browser;
    let failures = 0;
    try {
        await waitForServer().catch((err) => { console.error(server.getLog()); throw err; });
        browser = await chromium.launch();
        for (const [name, contextOptions, { init, query = "" }, expected] of CASES) {
            for (const path of PAGES) {
                const context = await browser.newContext(contextOptions);
                if (init) await context.addInitScript(init);
                const page = await context.newPage();
                await page.goto(BASE + path + query, { waitUntil: "load" });
                await page.waitForTimeout(400); // let StandaloneSync run after hydration
                const got = await layoutOf(page);
                const actual = got.standaloneAttr && got.appTabBar && !got.websiteNav ? "app"
                    : !got.standaloneAttr && !got.appTabBar && got.websiteNav ? "website"
                    : "MIXED";
                const ok = actual === expected;
                if (!ok) failures += 1;
                console.log(`${ok ? "✓" : "✗"} ${name} ${path} → ${actual}${ok ? "" : ` (expected ${expected}) ${JSON.stringify(got)}`}`);
                await context.close();
            }
        }
    } finally {
        await browser?.close();
        stopServer(server);
    }
    if (failures) {
        console.error(`\n${failures} layout check(s) failed — the website/app switch is broken. Do not merge.`);
        process.exit(1);
    }
    console.log(`\nAll ${CASES.length * PAGES.length} layout checks passed.`);
    process.exit(0);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
