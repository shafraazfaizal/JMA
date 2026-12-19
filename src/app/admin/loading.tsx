// Instant feedback inside the admin area (sidebar stays in place).
export default function AdminLoading() {
    return (
        <div aria-busy="true" aria-label="Loading" style={{ display: "grid", gap: "1rem", padding: "0.5rem 0" }}>
            <div className="jma-skel" style={{ width: "14rem", height: "1.75rem" }} />
            <div className="jma-skel" style={{ width: "22rem", maxWidth: "90%", height: "0.875rem" }} />
            {[0, 1, 2, 3].map((i) => (
                <div key={i} className="jma-skel" style={{ width: "100%", height: "4.5rem", borderRadius: "0.875rem" }} />
            ))}
        </div>
    );
}
