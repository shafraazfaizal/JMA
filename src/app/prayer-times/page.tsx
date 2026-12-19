import type { Metadata } from "next";
import PrayerTimesClient from "@/components/prayer/PrayerTimesClient";

export const metadata: Metadata = {
    title: "Prayer Times",
    description: "Daily azan times for London, Leicester, Birmingham and cities across England — Muslim World League method with Shafi'i Asr.",
};

// Static shell: times are calculated on the visitor's device for their chosen
// city, so the page never goes stale and works offline once cached.
export default function PrayerTimesPage() {
    return <PrayerTimesClient />;
}
