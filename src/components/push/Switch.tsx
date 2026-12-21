"use client";

/** iOS-style on/off switch. */
export default function Switch({ checked, onChange, disabled, label }: {
    checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            style={{
                position: "relative", flexShrink: 0, width: 51, height: 31, borderRadius: 9999, border: "none", padding: 0,
                backgroundColor: checked ? "#0D5C6B" : "#D1D5DB", cursor: disabled ? "wait" : "pointer",
                transition: "background-color 200ms ease", opacity: disabled ? 0.7 : 1,
            }}
        >
            <span aria-hidden="true" style={{
                position: "absolute", top: 2, left: checked ? 22 : 2, width: 27, height: 27, borderRadius: "50%",
                backgroundColor: "#ffffff", boxShadow: "0 2px 6px rgba(0,0,0,0.2)", transition: "left 200ms cubic-bezier(0.34, 1.3, 0.64, 1)",
            }} />
        </button>
    );
}
