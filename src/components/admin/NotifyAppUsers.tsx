// "Notify app users" tick box for the New campaign / event / article forms.
// Ticked by default; the server sends the notification after saving.

import { BellRing } from "lucide-react";
import { AUDIENCE_LABEL, type PushTopic } from "@/lib/push/topics";

export default function NotifyAppUsers({ topic }: { topic: PushTopic }) {
    return (
        <label style={{
            display: "flex", alignItems: "flex-start", gap: "0.75rem", padding: "0.875rem 1rem", borderRadius: "0.75rem",
            backgroundColor: "#F3FAFB", border: "1px solid #D5EBEF", cursor: "pointer", fontFamily: "var(--font-inter)",
        }}>
            <input type="checkbox" name="notify" defaultChecked style={{ width: 18, height: 18, marginTop: 2, accentColor: "#0D5C6B", flexShrink: 0 }} />
            <span style={{ flex: 1 }}>
                <span style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontWeight: 600, fontSize: "0.9375rem", color: "#073D47" }}>
                    <BellRing size={15} aria-hidden="true" /> Notify app users
                </span>
                <span style={{ display: "block", marginTop: "0.15rem", fontSize: "0.8125rem", color: "#6B7280", lineHeight: 1.5 }}>
                    Sends a push notification to {AUDIENCE_LABEL[topic].toLowerCase()} as soon as this is published. Each item is only ever announced once.
                </span>
            </span>
        </label>
    );
}
