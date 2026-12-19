"use client";

import { useState } from "react";
import { MapPin, ChevronDown } from "lucide-react";
import { PRAYER_CITIES } from "@/lib/prayer-times/cities";
import { setPrayerLocation, type ResolvedLocation } from "@/lib/prayer-times/store";

const GEO_VALUE = "__geo__";

/** Native <select> (best on iPhone) with every city plus "Use my location". */
export default function PrayerLocationPicker({
    location,
    tone = "light",
    id = "prayer-location",
}: {
    location: ResolvedLocation | null;
    tone?: "light" | "dark";
    id?: string;
}) {
    const [status, setStatus] = useState<"idle" | "locating" | "error">("idle");
    const value = !location ? "" : location.selection.type === "geo" ? GEO_VALUE : location.selection.id;
    const dark = tone === "dark";

    const onChange = (next: string) => {
        if (next !== GEO_VALUE) {
            setStatus("idle");
            setPrayerLocation({ type: "city", id: next });
            return;
        }
        if (!("geolocation" in navigator)) {
            setStatus("error");
            return;
        }
        setStatus("locating");
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setPrayerLocation({ type: "geo", lat: pos.coords.latitude, lng: pos.coords.longitude });
                setStatus("idle");
            },
            () => setStatus("error"),
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 6 * 3600 * 1000 }
        );
    };

    return (
        <div>
            <label htmlFor={id} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                Choose your city
            </label>
            <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                <MapPin size={16} aria-hidden="true" style={{ position: "absolute", left: "0.75rem", color: dark ? "#C9A84C" : "#0D5C6B", pointerEvents: "none" }} />
                <select
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    disabled={!location || status === "locating"}
                    style={{
                        appearance: "none", WebkitAppearance: "none",
                        minHeight: "44px", padding: "0 2.25rem 0 2.25rem", borderRadius: "0.625rem",
                        border: dark ? "1px solid rgba(255,255,255,0.25)" : "1.5px solid #E5E7EB",
                        backgroundColor: dark ? "rgba(255,255,255,0.1)" : "#ffffff",
                        color: dark ? "#ffffff" : "#111827",
                        fontFamily: "var(--font-jakarta)", fontWeight: 700, fontSize: "16px", // 16px: no iOS zoom
                        cursor: "pointer",
                    }}
                >
                    {!location && <option value="">Loading…</option>}
                    {PRAYER_CITIES.map((c) => (
                        <option key={c.id} value={c.id} style={{ color: "#111827" }}>{c.name}</option>
                    ))}
                    <option value={GEO_VALUE} style={{ color: "#111827" }}>
                        {location?.selection.type === "geo" ? "My location" : "Use my location"}
                    </option>
                </select>
                <ChevronDown size={16} aria-hidden="true" style={{ position: "absolute", right: "0.75rem", color: dark ? "rgba(255,255,255,0.8)" : "#6B7280", pointerEvents: "none" }} />
            </div>
            {status === "locating" && (
                <p style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: dark ? "rgba(255,255,255,0.75)" : "#6B7280", margin: "0.5rem 0 0" }}>
                    Finding your location…
                </p>
            )}
            {status === "error" && (
                <p role="alert" style={{ fontFamily: "var(--font-inter)", fontSize: "0.8125rem", color: dark ? "#FCD34D" : "#B45309", margin: "0.5rem 0 0" }}>
                    Couldn&apos;t get your location. Please allow location access, or choose a city.
                </p>
            )}
        </div>
    );
}
