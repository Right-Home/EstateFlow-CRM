import { PLATFORM_ADMIN_PHONE, PLATFORM_ADMIN_WHATSAPP_URL } from "@/lib/platform-contact";

const modules = [
  { name: "Property inventory", detail: "Track available, reserved, sold and rented units.", count: "01" },
  { name: "Customers & leads", detail: "Organize buyer and tenant requirements in one place.", count: "02" },
  { name: "Property matching", detail: "Match customer budgets and preferences to inventory.", count: "03" },
  { name: "Transactions", detail: "Follow each deal from first lead to completion.", count: "04" },
  { name: "WhatsApp workspace", detail: "Connect and manage multiple business numbers.", count: "05" },
];

export default function HomePage() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand-mark">E</div>
        <div className="brand-name">EstateFlow<span>CRM</span></div>
        <div className="side-label">WORKSPACE</div>
        <a className="nav-item active" href="#overview">Overview</a>
        <a className="nav-item" href="#modules">Properties</a>
        <a className="nav-item" href="#modules">Customers</a>
        <a className="nav-item" href="#modules">Transactions</a>
        <a className="nav-item" href="#modules">WhatsApp</a>
        <div className="sidebar-footer">REAL ESTATE OPERATIONS<br />Built for teams</div>
      </aside>
      <section className="main-content" id="overview">
        <header className="topbar"><span>Workspace / Overview</span><span className="status"><i /> Foundation setup</span></header>
        <div className="hero">
          <p className="eyebrow">REAL ESTATE MANAGEMENT PLATFORM</p>
          <h1>Every deal.<br /><em>In one place.</em></h1>
          <p className="intro">A unified workspace for property inventory, customer relationships, deal progress and WhatsApp communication.</p>
          <div className="hero-meta"><span>ESTATEFLOW CRM</span><span>PROJECT FOUNDATION · 01</span></div>
        </div>
        <div className="section-heading" id="modules"><div><p className="eyebrow">CORE WORKSPACE</p><h2>Platform modules</h2></div><span className="module-count">05 MODULES</span></div>
        <div className="module-grid">
          {modules.map((module) => (
            <article className="module-card" key={module.count}>
              <span className="module-number">{module.count}</span>
              <h3>{module.name}</h3>
              <p>{module.detail}</p>
              <span className="card-arrow">↗</span>
            </article>
          ))}
        </div>
        <section className="support-card" aria-label="Platform administrator contact">
          <div><p className="eyebrow">NEED HELP?</p><h2>Contact platform admin</h2><p>For account setup, subscriptions or technical support.</p></div>
          <div className="support-actions">
            <span className="support-phone" dir="ltr">{PLATFORM_ADMIN_PHONE}</span>
            <a className="support-link" href={PLATFORM_ADMIN_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Chat with admin on WhatsApp ↗</a>
          </div>
        </section>
        <footer>ESTATEFLOW CRM <span>·</span> A WORK IN PROGRESS</footer>
      </section>
    </main>
  );
}
