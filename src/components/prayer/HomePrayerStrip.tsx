"use client";

// Compact prayer times band for the homepage (sits right under the hero).

import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import PrayerLocationPicker from "@/components/prayer/PrayerLocationPicker";
import { usePrayerLocation, useNow } from "@/lib/prayer-times/store";
import { PRAYERS, getTodayTimes, getNextPrayer, formatTime, formatCountdown } from "@/lib/prayer-times/calc";

export default function HomePrayerStrip() {
    const location = usePrayerLocation();
    const now = useNow();
    const ready = !!location && !!now;
    const today = ready ? getTodayTimes(location.lat, location.lng, now) : null;
    const next = ready ? getNextPrayer(location.lat, location.lng, now) : null;
    const nextName = next ? PRAYERS.find((p) => p.key === next.key)!.name : "";

    return (
        <section aria-label="Today's prayer times" data-promo-avoid="" style={{ backgroundColor: "#ffffff", borderBottom: "1px solid #E5E7EB", padding: "1.5rem 1.5rem" }}>
            <style>{`
                .hps-wrap { max-width: 80rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr auto; gap: 1.5rem; align-items: center; }
                .hps-times { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; }
                .hps-link:hover { text-decoration: underline; }
                @media (max-width: 1024px) {
                    .hps-wrap { grid-template-columns: 1fr; gap: 1rem; }
                    .hps-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
                    .hps-link-mobile { min-height: 44px; }
                    .hps-link-desktop { display: none !important; }
                }
                @media (min-width: 1025px) {
                    .hps-link-mobile { display: none !important; }
                    /* Line the label + city picker up exactly with the row of time cards:
                       label (18px) + gap (6px) + picker (44px) = 68px = card height. */
                    .hps-wrap { align-items: start; }
                    .hps-label { line-height: 18px; margin-bottom: 6px !important; }
                    .hps-item { height: 68px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; }
                    .hps-link-desktop { height: 68px; }
                }
                @media (max-width: 480px) {
                    .hps-times { gap: 0.3rem; }
                    .hps-item { padding: 0.5rem 0.15rem !important; }
                    .hps-time { font-size: 0.9375rem !important; }
                    .hps-name { font-size: 0.6875rem !important; }
                }
            `}</style>
            <div className="hps-wrap">
                <div className="hps-head">
                    <div>
                        <p className="hps-label" style={{ fontFamily: "var(--font-inter)", fontWeight: 700, fontSize: "0.75rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "#C9A84C", margin: "0 0 0.375rem" }}>
                            Prayer times today
                        </p>
                        <PrayerLocationPicker location={location} id="home-prayer-location" />
                    </div>
                    <Link href="/prayer-times" className="hps-link hps-link-mobile" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.875rem", color: "#0D5C6B", textDecoration: "none" }}>
                        Full timetable <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                </div>

                <div>
                    <div className="hps-times">
                        {PRAYERS.map((p) => {
                            const isNext = !!next && !next.isTomorrow && next.key === p.key;
                            return (
                                <div key={p.key} className="hps-item" style={{
                                    textAlign: "center", borderRadius: "0.75rem", padding: "0.625rem 0.25rem",
                                    backgroundColor: isNext ? "#0D5C6B" : "#F9FAFB",
                                    border: `1px solid ${isNext ? "#0D5C6B" : "#F3F4F6"}`,
                                }}>
                                    <p className="hps-name" style={{ fontFamily: "var(--font-inter)", fontWeight: 600, fontSize: "0.75rem", color: isNext ? "rgba(255,255,255,0.85)" : "#6B7280", margin: 0 }}>
                                        {p.name}
                                    </p>
                                    <p className="hps-time" style={{ fontFamily: "var(--font-jakarta)", fontWeight: 800, fontSize: "1.125rem", color: isNext ? "#ffffff" : "#073D47", margin: "0.125rem 0 0", fontVariantNumeric: "tabular-nums" }}>
                                        {today ? formatTime(today[p.key]) : "--:--"}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                    <p aria-live="polite" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.375rem", fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: "#4B5563", margin: "0.625rem 0 0", minHeight: "1.25rem" }}>
                        {next && now && (
                            <>
                                <Clock size={13} style={{ color: "#0D5C6B" }} aria-hidden="true" />
                                <span>
                                    Next: <strong style={{ color: "#073D47" }}>{nextName}</strong> {next.isTomorrow ? "tomorrow at" : "at"} {formatTime(next.time)} · in {formatCountdown(next.time.getTime() - now.getTime())}
                                </span>
                            </>
                        )}
                    </p>
                </div>

                <Link href="/prayer-times" className="hps-link hps-link-desktop" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "0.875rem", color: "#0D5C6B", textDecoration: "none", whiteSpace: "nowrap" }}>
                    Full timetable <ArrowRight size={15} aria-hidden="true" />
                </Link>
            </div>
        </section>
    );
}
