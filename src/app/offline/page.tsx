export default function OfflinePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f6f7f3", color: "#202923", fontFamily: "Arial, sans-serif" }}>
      <section style={{ maxWidth: 420, textAlign: "center" }}>
        <div style={{ width: 64, height: 64, margin: "0 auto 22px", display: "grid", placeItems: "center", background: "#1f352c", color: "#d9e7b8", borderRadius: 16, fontSize: 30 }}>E</div>
        <h1>You're offline</h1>
        <p style={{ lineHeight: 1.7, color: "#687469" }}>EstateFlow needs an internet connection to securely load your company workspace. Reconnect and try again. Your private CRM records are never stored in the offline cache.</p>
        <a href="/" style={{ display: "inline-block", marginTop: 12, padding: "12px 18px", background: "#244c3c", color: "white", textDecoration: "none", borderRadius: 5 }}>Try again</a>
      </section>
    </main>
  );
}
