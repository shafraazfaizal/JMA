// Shown instantly while a page that isn't cached yet is loading, so a tap
// always gets an immediate response. Shape mirrors a typical page: hero + cards.

export default function Loading() {
    return (
        <main aria-busy="true" aria-label="Loading" style={{ minHeight: "100vh", backgroundColor: "#F9FAFB" }}>
            <section style={{ background: "linear-gradient(135deg, #073D47 0%, #0D5C6B 60%, #1a7a8f 100%)", padding: "8rem 1.5rem 3.5rem" }}>
                <div style={{ maxWidth: "56rem", margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.875rem" }}>
                    <div className="jma-skel jma-skel--dark" style={{ width: "7rem", height: "0.875rem" }} />
                    <div className="jma-skel jma-skel--dark" style={{ width: "min(80%, 22rem)", height: "2.25rem" }} />
                    <div className="jma-skel jma-skel--dark" style={{ width: "min(90%, 28rem)", height: "1rem" }} />
                </div>
            </section>
            <div style={{ maxWidth: "56rem", margin: "0 auto", padding: "2rem 1.25rem", display: "grid", gap: "1rem" }}>
                {[0, 1, 2].map((i) => (
                    <div key={i} style={{ backgroundColor: "#ffffff", border: "1px solid #F3F4F6", borderRadius: "1rem", padding: "1.25rem", display: "grid", gap: "0.625rem" }}>
                        <div className="jma-skel" style={{ width: "40%", height: "1rem" }} />
                        <div className="jma-skel" style={{ width: "90%", height: "0.75rem" }} />
                        <div className="jma-skel" style={{ width: "70%", height: "0.75rem" }} />
                    </div>
                ))}
            </div>
        </main>
    );
}
