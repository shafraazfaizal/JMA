import { getAllEvents } from "@/lib/admin/events";
import { safe } from "@/lib/safe-data";
import EventsPageClient from "@/components/events/EventsPageClient";

export const revalidate = 60;

export default async function EventsPage() {
    const events = await safe(getAllEvents(), [], "events");

    return <EventsPageClient events={events} />;
}