"use client";

import { useMemo } from "react";
import { Clock, Info } from "lucide-react";
import PrayerLocationPicker from "@/components/prayer/PrayerLocationPicker";
import { usePrayerLocation, useNow } from "@/lib/prayer-times/store";
import {
    PRAYERS, METHOD_LABEL,
    getTodayTimes, getNextPrayer, getDayTimes, londonYMD, daysInMonth,
    formatTime, formatLongDate, formatCountdown,
} from "@/lib/prayer-times/calc";

const card: React.CSSProperties = {
    backgroundColor: "#ffffff", border: "1px solid #E5E7EB", borderRadius: "1rem",
    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
};

export default function PrayerTimesClient() {
    const location = usePrayerLocation();
    const now = useNow();
    const ready = !!location && !!now;

    const today = ready ? getTodayTimes(location.lat, location.lng, now) : null;
    const next = ready ? getNextPrayer(location.lat, location.lng, now) : null;

    // This month's timetable (recomputed only when the location or month changes)
    const ymd = now ? londonYMD(now) : null;
    const year = ymd?.y;
    const monthNum = ymd?.m;
    const month = useMemo(() => {
        if (!location || !year || !monthNum) return null;
        const n = daysInMonth(year, monthNum);
        return Array.from({ length: n }, (_, i) => {
            const d = i + 1;
            const t = getDayTimes(location.lat, location.lng, year, monthNum, d);
            const date = new Date(Date.UTC(year, monthNum - 1, d, 12));
            return {
                d,
                label: date.toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric" }),
                isFriday: date.getUTCDay() === 5,
                times: t,
            };
        });
    }, [location, year, monthNum]);

    const monthName = now ? now.toLocaleDateString("en-GB", { timeZone: "Europe/London", month: "long", year: "numeric" }) : "";
    const nextName = next ? PRAYERS.find((p) => p.key === next.key)!.name : "";

    return (
        <main style={{ minHeight: "100vh", backgroundColor: "#F9FAFB" }}>
            <style>{`
                .pt-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.75rem; }
                .pt-table td, .pt-table th { padding: 0.55rem 0.75rem; text-align: center; white-space: nowrap; }
                @media (max-width: 720px) {
                    .pt-grid { grid-template-columns: 1fr; gap: 0.5rem; }
                    .pt-card { display: flex !important; align-items: center; justify-content: space-between; text-align: left !important; padding: 0.875rem 1.125rem !important; }
                    .pt-card-time { font-size: 1.375rem !important; margin: 0 !important; }
                    .pt-hero { padding: 7.5rem 1.25rem 2.5rem !important; }
                    .pt-table td, .pt-table th { padding: 0.5rem 0.4rem; font-size: 0.8125rem; }
                }
            `}</style>

            {/* Hero */}
            <section className="pt-hero" style={{ background: "linear-gradient(135deg, #073D47 0%, #0D5C6B 60%, #1a7a8f 100%)", padding: "8.5rem 1.5rem 3rem" }}>
                <div style={{ maxWidth: "56rem", margin: "0 auto", textAlign: "center" }}>
                    <p style={{ fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.8125rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "#C9A84C", margin: "0 0 0.75rem" }}>
                        Azan times
                    </p>
                    <h1 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "clamp(2rem, 5vw, 3rem)", color: "#ffffff", lineHeight: 1.1, margin: "0 0 0.625rem" }}>
                        Prayer Times
                    </h1>
                    <p style={{ fontFamily: "var(--font-inter)", fontSize: "1rem", color: "rgba(255,255,255,0.75)", margin: "0 0 1.5rem", minHeight: "1.5em" }}>
                        {now ? formatLongDate(now) : "\u00A0"}
                    </p>
                    <div style={{ display: "flex", justifyContent: "center" }}>
                        <PrayerLocationPicker location={location} tone="dark" />
                    </div>

                    {/* Next prayer */}
                    <div style={{
                        display: "inline-flex", alignItems: "center", gap: "0.625rem", marginTop: "1.5rem",
                        backgroundColor: "rgba(201,168,76,0.15)", border: "1px solid rgba(201,168,76,0.4)",
                        borderRadius: "9999px", padding: "0.5rem 1.125rem", minHeight: "2.5rem",
                    }}>
                        <Clock size={16} style={{ color: "#C9A84C" }} aria-hidden="true" />
                        <span aria-live="polite" style={{ fontFamily: "var(--font-inter)", fontSize: "0.9375rem", color: "#ffffff" }}>
                            {next && now
                                ? <>Next: <strong>{nextName}</strong> at {formatTime(next.time)}{next.isTomorrow ? " (tomorrow)" : ""} · in {formatCountdown(next.time.getTime() - now.getTime())}</>
                                : "Calculating…"}
                        </span>
                    </div>
                </div>
            </section>

            <div style={{ maxWidth: "56rem", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
                {/* Today */}
                <div className="pt-grid" style={{ marginBottom: "1rem" }}>
                    {PRAYERS.map((p) => {
                        const isNext = !!next && !next.isTomorrow && next.key === p.key;
                        return (
                            <div
                                key={p.key}
                                className="pt-card"
                                style={{
                                    ...card, textAlign: "center", padding: "1.25rem 0.75rem",
                                    ...(isNext ? { backgroundColor: "#0D5C6B", borderColor: "#0D5C6B", boxShadow: "0 8px 20px rgba(13,92,107,0.25)" } : {}),
                                }}
                            >
                                <div>
                                    <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.9375rem", color: isNext ? "#ffffff" : "#111827", margin: 0 }}>
                                        {p.name}
                                        {isNext && <span style={{ marginLeft: "0.5rem", fontFamily: "var(--font-inter)", fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#C9A84C" }}>Next</span>}
                                    </p>
                                    <p lang="ar" dir="rtl" style={{ fontSize: "0.875rem", color: isNext ? "rgba(255,255,255,0.7)" : "#9CA3AF", margin: "0.125rem 0 0" }}>{p.arabic}</p>
                                </div>
                                <p className="pt-card-time" style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.625rem", color: isNext ? "#ffffff" : "#0D5C6B", margin: "0.625rem 0 0", fontVariantNumeric: "tabular-nums" }}>
                                    {today ? formatTime(today[p.key]) : "--:--"}
                                </p>
                            </div>
                        );
                    })}
                </div>

                <p style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#6B7280", lineHeight: 1.6, margin: "0 0 2.5rem" }}>
                    <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <span>
                        {`Azan (beginning) times for ${location?.label ?? "your city"}, calculated using the ${METHOD_LABEL}. `}
                        Please follow your local masjid for jama&apos;ah times.
                    </span>
                </p>

                {/* This month */}
                <h2 style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.25rem", color: "#111827", margin: "0 0 1rem" }}>
                    {monthName ? `${monthName} timetable` : "Monthly timetable"}{location ? ` · ${location.label}` : ""}
                </h2>
                <div style={{ ...card, overflowX: "auto" }}>
                    <table className="pt-table" style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-inter)", fontSize: "0.875rem", fontVariantNumeric: "tabular-nums" }}>
                        <thead>
                            <tr style={{ backgroundColor: "#F5F0E1" }}>
                                <th style={{ textAlign: "left", fontWeight: 700, color: "#073D47" }}>Date</th>
                                {PRAYERS.map((p) => <th key={p.key} style={{ fontWeight: 700, color: "#073D47" }}>{p.name}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {month ? month.map((row) => {
                                const isToday = ymd?.d === row.d;
                                return (
                                    <tr key={row.d} style={{ backgroundColor: isToday ? "#E8F4F6" : row.isFriday ? "#FFFBEB" : undefined, borderTop: "1px solid #F3F4F6" }}>
                                        <td style={{ textAlign: "left", fontWeight: isToday ? 800 : 600, color: isToday ? "#0D5C6B" : "#374151" }}>
                                            {row.label}{isToday ? " · Today" : ""}
                                        </td>
                                        {PRAYERS.map((p) => (
                                            <td key={p.key} style={{ color: isToday ? "#073D47" : "#111827", fontWeight: isToday ? 700 : 400 }}>
                                                {formatTime(row.times[p.key])}
                                            </td>
                                        ))}
                                    </tr>
                                );
                            }) : (
                                <tr><td colSpan={6} style={{ padding: "2rem", color: "#9CA3AF" }}>Loading timetable…</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.75rem", color: "#9CA3AF", margin: "0.75rem 0 0" }}>
                    Fridays are highlighted. Times are shown in UK time.
                </p>
            </div>
        </main>
    );
}
