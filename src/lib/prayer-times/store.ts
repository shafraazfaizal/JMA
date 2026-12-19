// Browser-side state for prayer times, built on useSyncExternalStore:
// - the chosen location (a city, or "my location"), remembered in localStorage
// - a clock that ticks every 20 seconds
// On the server both return null, so the page renders a neutral placeholder and
// fills in after hydration — no hydration mismatch, no setState-in-effect.

import { useSyncExternalStore } from "react";
import { DEFAULT_CITY_ID, getCity } from "@/lib/prayer-times/cities";

// ── Location ────────────────────────────────────────────────────────────

export type PrayerLocation =
    | { type: "city"; id: string }
    | { type: "geo"; lat: number; lng: number };

export interface ResolvedLocation {
    label: string;
    lat: number;
    lng: number;
    selection: PrayerLocation;
}

const STORAGE_KEY = "jma-prayer-location";
const LOCATION_EVENT = "jma:prayer-location";
let cachedRaw: string | null | undefined;
let cachedLocation: ResolvedLocation | null = null;

function resolve(selection: PrayerLocation): ResolvedLocation {
    if (selection.type === "geo") {
        return { label: "My location", lat: selection.lat, lng: selection.lng, selection };
    }
    const city = getCity(selection.id);
    return { label: city.name, lat: city.lat, lng: city.lng, selection: { type: "city", id: city.id } };
}

function readRaw(): string | null {
    try { return window.localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

function getLocationSnapshot(): ResolvedLocation {
    const raw = readRaw();
    if (raw === cachedRaw && cachedLocation) return cachedLocation;
    cachedRaw = raw;
    let selection: PrayerLocation = { type: "city", id: DEFAULT_CITY_ID };
    try {
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.type === "geo" && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) {
            selection = { type: "geo", lat: parsed.lat, lng: parsed.lng };
        } else if (parsed?.type === "city" && typeof parsed.id === "string") {
            selection = { type: "city", id: parsed.id };
        }
    } catch { /* fall back to default */ }
    cachedLocation = resolve(selection);
    return cachedLocation;
}

function subscribeLocation(onChange: () => void) {
    const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) onChange(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCATION_EVENT, onChange);
    return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(LOCATION_EVENT, onChange);
    };
}

export function setPrayerLocation(selection: PrayerLocation) {
    // Round coordinates (~1 km): plenty for prayer times, and nothing precise is stored.
    const value = selection.type === "geo"
        ? { type: "geo", lat: Math.round(selection.lat * 100) / 100, lng: Math.round(selection.lng * 100) / 100 }
        : selection;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* ignore */ }
    window.dispatchEvent(new Event(LOCATION_EVENT));
}

/** Null on the server and during hydration; the saved location afterwards. */
export function usePrayerLocation(): ResolvedLocation | null {
    return useSyncExternalStore(subscribeLocation, getLocationSnapshot, () => null);
}

// ── Clock ───────────────────────────────────────────────────────────────

const TICK_MS = 20000;
let tick = 0;
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | undefined;

function getClockSnapshot(): number {
    const current = Math.floor(Date.now() / TICK_MS);
    if (tick === 0) tick = current;
    return tick;
}

function subscribeClock(onChange: () => void) {
    clockListeners.add(onChange);
    if (!clockTimer) {
        clockTimer = setInterval(() => {
            const current = Math.floor(Date.now() / TICK_MS);
            if (current !== tick) {
                tick = current;
                clockListeners.forEach((l) => l());
            }
        }, 1000);
    }
    return () => {
        clockListeners.delete(onChange);
        if (clockListeners.size === 0 && clockTimer) {
            clearInterval(clockTimer);
            clockTimer = undefined;
        }
    };
}

/** Current time (refreshes every 20s), or null on the server / during hydration. */
export function useNow(): Date | null {
    const t = useSyncExternalStore(subscribeClock, getClockSnapshot, () => 0);
    return t === 0 ? null : new Date();
}
