// Prayer (azan) time calculation — runs on the device, no API.
//
// METHOD: Muslim World League (Fajr 18°, Isha 17°) with Shafi'i Asr.
// Verified against slmcel.org.uk (East Ham), which states the same method:
// matches to the minute in December 2026.
//
// SUMMER (high latitude): in England the sun doesn't reach 18° below the
// horizon around midsummer, so a high-latitude rule is required. We use
// "Seventh of the Night" — the adhan library's recommendation for UK latitudes.
// If the community's spring/summer timetable differs, change HIGH_LATITUDE_RULE
// below (only this file needs to change).

import {
    CalculationMethod,
    Coordinates,
    HighLatitudeRule,
    Madhab,
    PrayerTimes,
} from "adhan";

export const METHOD_LABEL = "Muslim World League method with Shafi'i Asr";
const HIGH_LATITUDE_RULE = HighLatitudeRule.SeventhOfTheNight;
export const LONDON_TZ = "Europe/London";

export type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export const PRAYERS: { key: PrayerKey; name: string; arabic: string }[] = [
    { key: "fajr", name: "Fajr", arabic: "الفجر" },
    { key: "dhuhr", name: "Zuhr", arabic: "الظهر" },
    { key: "asr", name: "Asr", arabic: "العصر" },
    { key: "maghrib", name: "Maghrib", arabic: "المغرب" },
    { key: "isha", name: "Isha", arabic: "العشاء" },
];

export type DayTimes = Record<PrayerKey, Date>;

function params() {
    const p = CalculationMethod.MuslimWorldLeague();
    p.madhab = Madhab.Shafi;
    p.highLatitudeRule = HIGH_LATITUDE_RULE;
    return p;
}

/** The UK calendar date (y, m, d) for an instant — not the device's timezone. */
export function londonYMD(instant: Date): { y: number; m: number; d: number } {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: LONDON_TZ, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(instant);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return { y: get("year"), m: get("month"), d: get("day") };
}

/** Azan times for a UK calendar date. month is 1–12. */
export function getDayTimes(lat: number, lng: number, y: number, m: number, d: number): DayTimes {
    // adhan reads the Y/M/D of the Date it's given; noon avoids any edge cases.
    const t = new PrayerTimes(new Coordinates(lat, lng), new Date(y, m - 1, d, 12), params());
    return { fajr: t.fajr, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

export function getTodayTimes(lat: number, lng: number, now: Date = new Date()): DayTimes {
    const { y, m, d } = londonYMD(now);
    return getDayTimes(lat, lng, y, m, d);
}

/** The next azan from `now` (rolls over to tomorrow's Fajr after Isha). */
export function getNextPrayer(lat: number, lng: number, now: Date = new Date()): { key: PrayerKey; time: Date; isTomorrow: boolean } {
    const today = getTodayTimes(lat, lng, now);
    for (const p of PRAYERS) {
        if (today[p.key].getTime() > now.getTime()) return { key: p.key, time: today[p.key], isTomorrow: false };
    }
    const tomorrow = getTodayTimes(lat, lng, new Date(now.getTime() + 24 * 3600 * 1000));
    return { key: "fajr", time: tomorrow.fajr, isTomorrow: true };
}

/** "05:58" in UK time. */
export function formatTime(d: Date): string {
    return d.toLocaleTimeString("en-GB", { timeZone: LONDON_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

/** "Saturday 19 December 2026" */
export function formatLongDate(d: Date): string {
    return d.toLocaleDateString("en-GB", { timeZone: LONDON_TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** "1 hr 12 min", "42 min", "under 1 min" */
export function formatCountdown(ms: number): string {
    const totalMin = Math.floor(ms / 60000);
    if (totalMin < 1) return "under 1 min";
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h === 0) return `${m} min`;
    return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function daysInMonth(y: number, m: number): number {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
