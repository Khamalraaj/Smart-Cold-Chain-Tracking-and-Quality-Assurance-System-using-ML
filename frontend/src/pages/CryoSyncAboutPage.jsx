import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Snowflake } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './CryoSyncAboutPage.css';

const approachSections = [
  {
    number: '01',
    title: 'Continuous monitoring',
    text: 'CryoSync tracks temperature, humidity, and location as shipments move through the chain. It looks at cumulative exposure rather than only whether a single reading crossed a threshold.'
  },
  {
    number: '02',
    title: 'Predictive risk assessment',
    text: 'Exposure data is converted into spoilage-risk and remaining shelf-life estimates to help teams decide whether to intervene while the shipment is still recoverable.'
  },
  {
    number: '03',
    title: 'Tamper-evident custody',
    text: 'Each handoff is recorded as a custody event and linked to the previous one using a SHA-256 hash chain. Any edit or insertion would break the trail and be visible during verification.'
  },
  {
    number: '04',
    title: 'Operational clarity',
    text: 'The prototype emphasizes simple signals, decision support, and auditability so operators can understand what changed and who handled a shipment.'
  },
];

const whyItMatters = [
  'Less avoidable waste when signs of deterioration are visible early.',
  'Clearer accountability when different handlers sign off on the same shipment.',
  'Faster decisions by combining exposure history with shelf-life estimates.',
  'A lighter operational model designed for smaller and mid-sized logistics teams.',
];

export default function CryoSyncAboutPage() {
  const { user } = useAuth();
  const dashboardPath = (user?.role === 'consumer' || user?.role === 'customer') ? '/search' : '/dashboard';
  useEffect(() => {
    const previousBody = document.body.style.background;
    const previousHtml = document.documentElement.style.background;
    document.body.style.background = '#f1eee9';
    document.documentElement.style.background = '#f1eee9';

    return () => {
      document.body.style.background = previousBody;
      document.documentElement.style.background = previousHtml;
    };
  }, []);

  useEffect(() => {
    const revealItems = document.querySelectorAll('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.15 }
    );

    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="csap-shell">
      <header className="csap-header">
        <Link to="/home" className="csap-logo" aria-label="CryoSync home">
          <span className="csap-logo-mark"><Snowflake size={15} strokeWidth={2.5} color="#fff" /></span>
          <span className="csap-logo-word">Cryo<span>Sync</span></span>
        </Link>

        <nav className="csap-nav" aria-label="Main navigation">
          <Link to="/home" className="csap-nav-link">Home</Link>
          <Link to="/about" className="csap-nav-link active">About</Link>
          <Link to="/home#technology" className="csap-nav-link">Technology</Link>
          <Link to="/home#contact" className="csap-nav-link">Contact</Link>
          <Link to="/track" className="csap-nav-link">Search</Link>
          {user ? <Link to={dashboardPath} className="csap-nav-link csap-nav-login">Dashboard</Link> : <Link to="/login" className="csap-nav-link csap-nav-login">Login</Link>}
        </nav>
      </header>

      <main>
        <section className="csap-hero">
          <div className="csap-hero-copy" data-reveal>
            <span className="csap-kicker">
              <span className="csap-kicker-dot" />
              About CryoSync
            </span>
            <h1>
              Cold chains need evidence,<br />
              not assumptions.
            </h1>
            <p>
              CryoSync is a research prototype for smart cold-chain tracking and quality assurance. It brings together
              environmental monitoring, spoilage-risk prediction, and tamper-evident custody verification to help teams
              understand how a shipment moved, what it experienced, and whether its chain of custody remained intact.
            </p>
          </div>

          <div className="csap-hero-panel" data-reveal>
            <div className="csap-panel-box">
              <span className="csap-panel-label">Prototype scope</span>
              <strong>Monitoring + prediction + custody verification</strong>
            </div>
            <div className="csap-panel-list">
              <span>Temperature and humidity tracking</span>
              <span>Exposure-risk estimation</span>
              <span>Hash-chained handoff records</span>
              <span>QR-based verification</span>
            </div>
          </div>
        </section>

        <section className="csap-section">
          <div className="csap-section-heading" data-reveal>
            <span className="csap-section-kicker">The cold-chain problem</span>
            <h2>Hidden quality loss is hard to detect until it is already expensive.</h2>
          </div>

          <div className="csap-problem-grid">
            <article className="csap-problem-card" data-reveal>
              <span className="csap-card-index">01</span>
              <h3>Product quality degrades silently.</h3>
              <p>
                Fresh food and other temperature-sensitive goods can drift outside a safe range for hours before a problem
                becomes visible. That means a shipment may arrive with reduced shelf life, even when it still looks normal.
              </p>
            </article>

            <article className="csap-problem-card" data-reveal>
              <span className="csap-card-index">02</span>
              <h3>Custody records are easy to contest.</h3>
              <p>
                Handoffs are often recorded in isolated systems or managed by one party in the chain. When a claim is disputed,
                the evidence is not always shared in a way that every participant can independently check.
              </p>
            </article>
          </div>
        </section>

        <section className="csap-section csap-section-soft">
          <div className="csap-section-heading" data-reveal>
            <span className="csap-section-kicker">Our approach</span>
            <h2>One connected system for monitoring and accountability.</h2>
          </div>

          <div className="csap-approach-grid">
            {approachSections.map((item) => (
              <article key={item.number} className="csap-approach-card" data-reveal>
                <span className="csap-card-index">{item.number}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="csap-dual-section">
          <article className="csap-article-card csap-article-ink" data-reveal>
            <span className="csap-section-kicker">Environmental intelligence</span>
            <h3>Track the conditions a shipment actually experienced.</h3>
            <p>
              CryoSync focuses on measured conditions throughout transit: temperature, humidity, location, and the amount of
              thermal stress applied over time. This gives a more realistic picture of risk than checking only whether a single
              reading crossed a cut-off value.
            </p>
            <p>
              Ready-made estimates can support spoilage-risk analysis and remaining shelf-life forecasting, but these results are
              prototype-level outputs developed from simulated data rather than real-world field validation.
            </p>
          </article>

          <article className="csap-article-card csap-article-light" data-reveal>
            <span className="csap-section-kicker">Tamper-evident custody verification</span>
            <h3>Seal every handoff in a verifiable trail.</h3>
            <p>
              Each custody event is linked to the previous one by hashing the prior hash together with the new event data. The
              result is a SHA-256 hash chain: if someone edits, inserts, or removes a record, the chain no longer matches and the
              break is detectable during verification.
            </p>
            <p>
              In this prototype, the trail is checked against a stored head hash and is exposed through a QR-based public truth
              trail for independent review. This is a provenance mechanism, not a blockchain-based system.
            </p>
          </article>
        </section>

        <section className="csap-section">
          <div className="csap-section-heading" data-reveal>
            <span className="csap-section-kicker">Mission</span>
            <h2>Make cold‑chain decisions based on evidence.</h2>
          </div>

          <div className="csap-mission-grid">
            <article className="csap-mission-card" data-reveal>
              <span className="csap-mission-label">Mission</span>
              <h3>Reduce avoidable losses and build trust across every handoff.</h3>
              <p>
                The system is designed to surface risk earlier, help teams intervene sooner, and provide a clear record of what
                happened to a shipment while it was in motion.
              </p>
            </article>

            <article className="csap-mission-card" data-reveal>
              <span className="csap-mission-label">Vision</span>
              <h3>A cold chain where accountability is visible and quality loss becomes explainable.</h3>
              <p>
                CryoSync aims to make risk, custody, and quality data understandable to the people who need to act — whether they
                are producers, handlers, retailers, or consumers.
              </p>
            </article>
          </div>
        </section>

        <section className="csap-section csap-section-soft">
          <div className="csap-section-heading" data-reveal>
            <span className="csap-section-kicker">Why CryoSync matters</span>
            <h2>It gives cold-chain teams the information they need before damage becomes unavoidable.</h2>
          </div>

          <ul className="csap-benefits-list" data-reveal>
            {whyItMatters.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="csap-closing" data-reveal>
          <h2>Evidence should make the chain more transparent, not more opaque.</h2>
          <p>
            CryoSync is a research-oriented system that promotes stronger monitoring, clearer accountability, and more informed
            responses in cold-chain logistics. It is designed to support better decisions and a more trustworthy record — not to
            claim deployment or field validation beyond the current prototype.
          </p>
        </section>
      </main>

      <footer className="csap-footer">
        <div className="csap-footer-brand">
          <span className="csap-logo-mark"><Snowflake size={15} strokeWidth={2.5} color="#fff" /></span>
          <span className="csap-logo-word">Cryo<span>Sync</span></span>
        </div>

        <div className="csap-footer-links">
          <Link to="/home">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/track">Search</Link>
          {user ? <Link to={dashboardPath}>Dashboard</Link> : <Link to="/login">Login</Link>}
        </div>
      </footer>
    </div>
  );
}
