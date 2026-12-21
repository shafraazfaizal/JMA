import type { Metadata } from "next";
import NotificationsClient from "@/components/push/NotificationsClient";

export const metadata: Metadata = {
    title: "Notifications",
    description: "Get a notification when JMA UK launches a new campaign, announces an event or publishes the monthly newsletter.",
};

export default function NotificationsPage() {
    return <NotificationsClient />;
}
