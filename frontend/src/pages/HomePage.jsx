import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Snowflake } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import IslandDiorama from '../components/IslandDiorama';
import './HomePage.css';

const heroVideo = new URL('../../../Home page.mp4', import.meta.url).href;

const navItems = [
  { label: 'Home', href: '/home' },
  { label: 'About', href: '/about' },
  { label: 'Technology', href: '/home#technology' },
  { label: 'Contact', href: '/home#contact' },
  { label: 'Login', href: '/login' },
];

const stats = [
  { value: '40%', label: 'perishable loss in transit', detail: 'Illustrative system framing from cold-chain research.', tone: 'warm' },
  { value: '0.70', label: 'alert threshold', detail: 'Prototype risk trigger for at-risk shipments.', tone: 'red' },
  { value: '1,500', label: 'simulated shipments', detail: 'Used to fit the model in the prototype.', tone: 'dark' },
  { value: 'SHA-256', label: 'custody integrity', detail: 'Hash chaining for tamper-evident handoff records.', tone: 'light' },
];

const problemPoints = [
  {
    id: '01',
    title: 'Temperature excursions can stay invisible until it is too late.',
    body: 'A few hours outside a safe band may consume days of shelf life without obvious visible damage. By the time a shipment arrives, quality loss is often already baked in.'
  },
  {
    id: '02',
    title: 'Custody records are often fragmented and easy to dispute.',
    body: 'Handoffs are logged across different teams and systems, so responsibility can be unclear when a shipment drifts outside tolerance or a document is altered.'
  },
];

const technologyPaths = [
  {
    label: 'Environmental intelligence',
    summary: 'Temperature, humidity, location, and exposure history are fused into a live condition profile.',
    bullets: [
      'Continuous monitoring of environmental conditions',
      'Exposure-based assessment instead of single-point checks',
      'Spoilage risk and remaining shelf-life estimates',
    ],
    accent: 'red',
  },
  {
    label: 'Verified custody',
    summary: 'Every handoff is cryptographically linked so the trail can be checked after the fact.',
    bullets: [
      'Authenticated handoff events at each transfer point',
      'SHA-256 hash chaining across custody events',
      'QR-based verification of a public trail',
    ],
    accent: 'dark',
  },
];

const processSteps = [
  { step: '01', name: 'Monitor', text: 'Collect temperature, humidity, and location data across the journey.' },
  { step: '02', name: 'Predict', text: 'Estimate spoilage risk and remaining shelf life from the live exposure profile.' },
  { step: '03', name: 'Verify', text: 'Confirm each custody transfer with a signed, hash-linked record.' },
  { step: '04', name: 'Act', text: 'Escalate, reroute, or intervene while the shipment still has time to recover.' },
];

const capabilityCards = [
  { title: 'Exposure-aware analytics', text: 'The model looks at cumulative thermal stress, excursion duration, and severity rather than a single threshold crossing.' },
  { title: 'Three-tier escalation', text: 'Alerts can move from operator to manager to senior approval so urgent issues are not missed.' },
  { title: 'QR trail verification', text: 'A shipment can be checked publicly against its custody history without relying on a single party to present it.' },
  { title: 'Offline-tolerant workflow', text: 'The prototype is designed to keep operating during transient connectivity loss and record events for later review.' },
];

const researchHighlights = [
  { tag: 'Simulated', title: 'Training data', text: 'The model is fit to simulated shipments and does not claim real-world validation.' },
  { tag: 'Prototype', title: 'Risk estimates', text: 'Risk scoring and remaining shelf-life outputs are prototype-level signals, not field-validated metrics.' },
  { tag: 'Prototype', title: 'Alerting', text: 'Email alerts are rendered as a dry run in the current prototype and are not actively sent.' },
  { tag: 'Not validated', title: 'Physical deployment', text: 'Sensors, GPS hardware, Firebase auth, and MongoDB deployment have not been validated in the prototype.' },
];

const missionPoints = [
  {
    label: 'Mission',
    title: 'To reduce avoidable losses in perishable logistics through better evidence and earlier action.',
    body: 'CryoSync brings monitoring, prediction, and verification into one workflow so teams can act before a shipment is lost to quality drift.'
  },
  {
    label: 'Vision',
    title: 'A cold chain where every handoff is accountable and every condition change is understandable.',
    body: 'The goal is not to replace judgment, but to provide the evidence needed to decide quickly, explain clearly, and improve trust across the chain.'
  },
];

export default function HomePage() {
  const { user } = useAuth();

  const handleAnchorClick = (e, href) => {
    if (href.includes('#')) {
      const hash = href.split('#')[1];
      const target = document.getElementById(hash);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
        window.history.pushState(null, '', href);
      }
    } else if (href === '/home' || href === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  useEffect(() => {
    const previousBody = document.body.style.background;
    const previousHtml = document.documentElement.style.background;
    document.body.style.background = '#f4efe9';
    document.documentElement.style.background = '#f4efe9';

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
      { threshold: 0.18 }
    );

        revealItems.forEach((item) => observer.observe(item));

    if (window.location.hash) {
      const id = window.location.hash.slice(1);
      const timer = setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 200);
      return () => {
        observer.disconnect();
        clearTimeout(timer);
      };
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div className="hp-shell">
      <header className="hp-header">
        <Link to="/" className="hp-logo" aria-label="CryoSync home">
          <span className="hp-logo-mark"><Snowflake size={15} strokeWidth={2.5} color="#fff" /></span>
          <span className="hp-logo-word">Cryo<span>Sync</span></span>
        </Link>

        <nav className="hp-nav" aria-label="Main navigation">
          <Link to="/home" className="hp-nav-link" onClick={(e) => handleAnchorClick(e, '/home')}>Home</Link>
          <Link to="/about" className="hp-nav-link">About</Link>
          <a href="/home#technology" className="hp-nav-link" onClick={(e) => handleAnchorClick(e, '/home#technology')}>Technology</a>
          <a href="/home#contact" className="hp-nav-link" onClick={(e) => handleAnchorClick(e, '/home#contact')}>Contact</a>
          {user ? (
            <Link to={(user.role === 'consumer' || user.role === 'customer') ? '/search' : '/dashboard'} className="hp-nav-link">
              Dashboard
            </Link>
          ) : (
            <Link to="/login" className="hp-nav-link">
              Login
            </Link>
          )}
        </nav>

        <div className="hp-header-actions">
          <Link to="/track" className="hp-btn hp-btn-secondary">
            Search
          </Link>
          {user ? (
            <Link to={(user.role === 'consumer' || user.role === 'customer') ? '/search' : '/dashboard'} className="hp-btn hp-btn-primary">
              Dashboard
            </Link>
          ) : (
            <Link to="/login" className="hp-btn hp-btn-primary">
              Login
            </Link>
          )}
        </div>
      </header>

      <main>
        <section className="hp-hero">
          <div className="hp-hero-copy" data-reveal>
            <div className="hp-kicker">
              <span className="hp-kicker-dot" />
              Smart cold-chain tracking and quality assurance
            </div>

            <h1 className="hp-hero-title">
              Every Degree.<br />
              Every Handoff.<br />
              <span className="hp-highlight">Every Truth.</span>
            </h1>

            <p className="hp-hero-text">
              CryoSync helps teams monitor temperature-sensitive shipments, assess spoilage risk before it becomes loss,
              and verify every custody transfer with a tamper-evident chain of evidence.
            </p>

            <div className="hp-hero-actions">
              <Link to={user ? ((user.role === 'consumer' || user.role === 'customer') ? '/search' : '/dashboard') : '/login'} className="hp-btn hp-btn-primary hp-btn-cta">
                Access the platform
              </Link>
              <Link to="/track" className="hp-btn hp-btn-secondary hp-btn-cta">
                Track a shipment
              </Link>
            </div>

            <div className="hp-badges" aria-label="Key product attributes">
              <span><i className="hp-badge-dot dot-red" /> Environmental intelligence</span>
              <span><i className="hp-badge-dot dot-ink" /> Risk prediction</span>
              <span><i className="hp-badge-dot dot-stone" /> Custody verification</span>
            </div>
          </div>

          <div className="hp-hero-visual" data-reveal>
            <div className="hp-dashboard-grid">
              <article className="hp-dashboard-card">
                <span className="hp-panel-pill hp-pill-live">Illustrative view</span>
                <p className="hp-panel-label">Live temperature monitoring</p>
                <strong className="hp-panel-value hp-value-green">Shipment readings</strong>
                <small>Current values are available in an authorized shipment record.</small>
              </article>
              <article className="hp-dashboard-card">
                <span className="hp-panel-label">Shipment route</span>
                <strong>Origin <span aria-hidden="true">&rarr;</span> Destination</strong>
                <small>View the shipment record for its current route.</small>
              </article>
              <article className="hp-dashboard-card">
                <span className="hp-panel-label">Spoilage risk</span>
                <strong>Model assessment</strong>
                <small>Risk estimates are calculated from available sensor history.</small>
              </article>
              <article className="hp-dashboard-card">
                <span className="hp-panel-label">Remaining shelf life</span>
                <strong>Shipment estimate</strong>
                <small>Estimate shown when supported by shipment readings.</small>
              </article>
              <article className="hp-dashboard-card">
                <span className="hp-panel-label">Custody verification</span>
                <strong>Verified handoff trail</strong>
                <small>Check record integrity before relying on a custody status.</small>
              </article>
              <article className="hp-dashboard-card">
                <span className="hp-panel-label">Tamper evidence</span>
                <strong>SHA-256 hash chain</strong>
                <small>Each recorded event is linked to the prior custody event.</small>
              </article>
            </div>
          </div>
        </section>

        <section className="hp-stats" aria-label="CryoSync prototype indicators">
          {stats.map((stat) => (
            <div key={stat.label} className={`hp-stat-card hp-stat-${stat.tone}`} data-reveal>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
              <small>{stat.detail}</small>
            </div>
          ))}
        </section>

        <section className="hp-video-section" aria-label="CryoSync cold-chain video">
          <div className="hp-video-frame">
            <video autoPlay muted loop playsInline preload="metadata" aria-label="CryoSync cold-chain overview video">
              <source src="/home-bg.mp4" type="video/mp4" />
              <source src={heroVideo} type="video/mp4" />
            </video>
          </div>
        </section>

        <section className="hp-model-section" aria-labelledby="hp-model-title">
          <div className="hp-model-heading" data-reveal>
            <span className="hp-section-kicker">Cold-chain simulation</span>
            <h2 id="hp-model-title">Every handoff, in context.</h2>
            <p>Explore the interactive supply-chain model. Drag to orbit, scroll to zoom, and select a numbered waypoint.</p>
          </div>
          <div className="hp-model-frame">
            <IslandDiorama height={640} bg="#f4efe9" />
          </div>
        </section>

        <section className="hp-section hp-problem-section" id="about">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Problem</span>
            <h2>
              A cold chain is only as reliable as the evidence behind it.
            </h2>
          </div>

          <div className="hp-problem-grid">
            {problemPoints.map((item) => (
              <article key={item.id} className="hp-problem-card" data-reveal>
                <div className="hp-problem-index">{item.id}</div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="hp-section hp-tech-section" id="technology">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Technology</span>
            <h2>
              Two connected paths for safer handling.
            </h2>
          </div>

          <div className="hp-tech-grid">
            {technologyPaths.map((item) => (
              <article key={item.label} className={`hp-tech-card hp-tech-${item.accent}`} data-reveal>
                <span className="hp-tech-label">{item.label}</span>
                <p>{item.summary}</p>
                <ul>
                  {item.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="hp-section hp-process-section">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Process</span>
            <h2>Monitor ? Predict ? Verify ? Act.</h2>
          </div>

          <div className="hp-process-grid">
            {processSteps.map((step) => (
              <article key={step.step} className="hp-process-card" data-reveal>
                <div className="hp-process-topline">
                  <span className="hp-process-step">{step.step}</span>
                  <span className="hp-process-arrow">?</span>
                </div>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="hp-section hp-capability-section">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Capabilities</span>
            <h2>Designed for clarity in a complex supply chain.</h2>
          </div>

          <div className="hp-capability-grid">
            {capabilityCards.map((card) => (
              <article key={card.title} className="hp-capability-card" data-reveal>
                <span className="hp-capability-index">0{capabilityCards.indexOf(card) + 1}</span>
                <h3>{card.title}</h3>
                <p>{card.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="hp-section hp-research-section">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Research highlights</span>
            <h2>Prototype signals, reported honestly.</h2>
          </div>

          <div className="hp-research-grid">
            {researchHighlights.map((item) => (
              <article key={item.title} className="hp-research-card" data-reveal>
                <span className="hp-research-tag">{item.tag}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="hp-section hp-mission-section">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Mission</span>
            <h2>Transparency for teams moving perishable goods.</h2>
          </div>

          <div className="hp-mission-grid">
            {missionPoints.map((point) => (
              <article key={point.label} className="hp-mission-card" data-reveal>
                <span className="hp-mission-label">{point.label}</span>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="hp-contact-section" id="contact">
          <div className="hp-section-heading" data-reveal>
            <span className="hp-section-kicker">Contact</span>
            <h2>Talk with the CryoSync team.</h2>
            <p>Contact us for project enquiries, technical support, academic collaboration, and research discussions.</p>
          </div>
          <div className="hp-contact-grid">
            <article className="hp-contact-card"><strong>General project enquiries</strong><span>Questions about CryoSync and the project</span></article>
            <article className="hp-contact-card"><strong>Technical support</strong><span>Help with the platform and its workflows</span></article>
            <article className="hp-contact-card"><strong>Academic collaboration</strong><span>Discuss teaching and research partnerships</span></article>
            <article className="hp-contact-card"><strong>Research discussions</strong><span>Research and project-related conversations</span></article>
          </div>
          <div className="hp-contact-numbers">
            {['73052 26566', '93422 93961', '80151 72288'].map((number) => (
              <a className="hp-contact-number" href={`tel:${number.replace(/\s/g, '')}`} key={number}>
                <Phone size={17} aria-hidden="true" /> {number}
              </a>
            ))}
          </div>
        </section>

        <section className="hp-cta-section">
          <div className="hp-cta-shell" data-reveal>
            <div><span className="hp-section-kicker hp-cta-kicker">Start with evidence</span><h2>Bring clarity to every handoff.</h2></div>
            <Link to="/login" className="hp-btn hp-btn-primary hp-btn-large">Explore the platform</Link>
          </div>
        </section>
      </main>

      <footer className="hp-footer">
        <div className="hp-footer-brand">
          <span className="hp-logo-mark"><Snowflake size={15} strokeWidth={2.5} color="#fff" /></span>
          <span className="hp-logo-word">Cryo<span>Sync</span></span>
        </div>

        <div className="hp-footer-links">
          <Link to="/home" onClick={(e) => handleAnchorClick(e, '/home')}>Home</Link>
          <Link to="/about">About</Link>
          <a href="/home#technology" onClick={(e) => handleAnchorClick(e, '/home#technology')}>Technology</a>
          <a href="/home#contact" onClick={(e) => handleAnchorClick(e, '/home#contact')}>Contact</a>
          {user ? (
            <Link to={(user.role === 'consumer' || user.role === 'customer') ? '/search' : '/dashboard'}>Dashboard</Link>
          ) : (
            <Link to="/login">Login</Link>
          )}
        </div>

        <div className="hp-footer-meta">
          Built for research-driven cold-chain visibility.
        </div>
      </footer>
    </div>
  );
}

