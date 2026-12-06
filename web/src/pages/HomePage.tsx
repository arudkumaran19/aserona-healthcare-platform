import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import styles from './HomePage.module.css';
import {
  ArrowRight,
  Package,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Truck,
  Thermometer,
  Layers,
  BarChart3,
  GitBranch,
  Boxes,
  Menu,
  X,
  ChevronRight,
  FileCheck,
  Clock,
  ShieldAlert,
  Sparkles,
  Activity,
  Database,
  ArrowLeftRight,
  FileText,
  Eye,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { BRAND } from '../constants/branding';

/* ── Brand mark SVG ────────────────────────────────────────── */
function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <rect x="14" y="7" width="4" height="18" rx="2" fill="white" opacity="0.95" />
      <rect x="7" y="14" width="18" height="4" rx="2" fill="white" opacity="0.95" />
      <circle cx="23" cy="9" r="2.5" fill="white" opacity="0.85" />
    </svg>
  );
}

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const dashHref = isAuthenticated ? '/dashboard' : '/login';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className={styles.page}>
      {/* ══════════════════════════════════════════
          SECTION A: NAVIGATION
      ══════════════════════════════════════════ */}
      <header className={`${styles.nav} ${scrolled ? styles.navScrolled : ''}`} role="banner">
        <div className={styles.container}>
          <div className={styles.navRow}>
            <Link to="/" className={styles.brand} aria-label={`${BRAND.name}: ${BRAND.category}`}>
              <BrandMark size={32} />
              <span className={styles.brandName}>{BRAND.name}</span>
              <span className={styles.brandBadge}>Enterprise</span>
            </Link>

            {/* Desktop Navigation */}
            <nav className={styles.desktopNav} aria-label="Main navigation">
              <a href="#platform" className={styles.navLink}>Platform</a>
              <a href="#capabilities" className={styles.navLink}>Capabilities</a>
              <a href="#how-it-works" className={styles.navLink}>Operational Flow</a>
              <a href="#value" className={styles.navLink}>Enterprise Value</a>
              <a href="#governance" className={styles.navLink}>Security &amp; Governance</a>
            </nav>

            <div className={styles.navEnd}>
              <Link to="/login" className={styles.navSignIn}>Sign In</Link>
              <Link to={dashHref} className={styles.navCta}>
                Explore Platform <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className={styles.mobileMenuBtn}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((o) => !o)}
              >
                {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav className={styles.mobileMenu} aria-label="Mobile navigation">
            <a href="#platform" className={styles.mobileLink} onClick={() => setMobileMenuOpen(false)}>Platform</a>
            <a href="#capabilities" className={styles.mobileLink} onClick={() => setMobileMenuOpen(false)}>Capabilities</a>
            <a href="#how-it-works" className={styles.mobileLink} onClick={() => setMobileMenuOpen(false)}>Operational Flow</a>
            <a href="#value" className={styles.mobileLink} onClick={() => setMobileMenuOpen(false)}>Enterprise Value</a>
            <a href="#governance" className={styles.mobileLink} onClick={() => setMobileMenuOpen(false)}>Security &amp; Governance</a>
            <Link to="/login" className={styles.mobileLink} onClick={() => setMobileMenuOpen(false)}>Institutional Sign In</Link>
            <Link to={dashHref} className={styles.mobileCta} onClick={() => setMobileMenuOpen(false)}>
              Explore Platform
            </Link>
          </nav>
        )}
      </header>

      {/* ══════════════════════════════════════════
          SECTION B: HERO
      ══════════════════════════════════════════ */}
      <section className={styles.hero} aria-label="Platform introduction">
        <div className={styles.container}>
          <div className={styles.heroContent}>
            <div className={styles.heroEyebrowBadge}>
              <span className={styles.heroEyebrowDot} aria-hidden="true" />
              <span>Healthcare Supply Chain Intelligence</span>
            </div>

            <h1 className={styles.heroHeadline}>
              Connecting Healthcare Supply Chains. Strengthening Continuity of Care.
            </h1>

            <p className={styles.heroSupportingText}>
              Aserona connects healthcare inventory, procurement, redistribution, traceability, and
              operational intelligence through one coordinated platform designed to improve visibility
              and strengthen healthcare supply operations.
            </p>

            <div className={styles.heroActions}>
              <Link to={dashHref} className={styles.btnPrimary} id="hero-primary-cta">
                Explore the Platform <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/login" className={styles.btnSecondary} id="hero-secondary-cta">
                <Lock size={16} aria-hidden="true" /> Institutional Access
              </Link>
            </div>

            {/* Architecture Indicators */}
            <div className={styles.heroTrustIndicators} aria-label="Platform operational standards">
              <div className={styles.heroTrustItem}>
                <ShieldCheck size={16} className={styles.heroTrustIcon} aria-hidden="true" />
                <span>GxP Inventory Governance</span>
              </div>
              <div className={styles.heroTrustItem}>
                <Layers size={16} className={styles.heroTrustIcon} aria-hidden="true" />
                <span>GS1 Lot Serialization</span>
              </div>
              <div className={styles.heroTrustItem}>
                <Thermometer size={16} className={styles.heroTrustIcon} aria-hidden="true" />
                <span>Cold-Chain Corridor Safeguards</span>
              </div>
              <div className={styles.heroTrustItem}>
                <FileCheck size={16} className={styles.heroTrustIcon} aria-hidden="true" />
                <span>Role-Based Access Boundaries</span>
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════
              SECTION C: PRODUCT SHOWCASE
          ══════════════════════════════════════════ */}
          <div id="platform" className={styles.productShowcaseWrap} aria-label="Platform interface illustration">
            {/* Window Command Bar */}
            <div className={styles.showcaseTopBar}>
              <div className={styles.showcaseWindowControls} aria-hidden="true">
                <span className={styles.windowDot} />
                <span className={styles.windowDot} />
                <span className={styles.windowDot} />
              </div>
              <div className={styles.showcaseHeaderIdentity}>
                <BrandMark size={18} />
                <span>Aserona Multi-Facility Coordination Console</span>
              </div>
              <span className={styles.showcaseBadge}>
                Platform Interface Preview · Illustrative System Console
              </span>
            </div>

            {/* Sub-bar / Navigation Preview */}
            <div className={styles.showcaseSubBar}>
              <div className={styles.showcaseTabs} aria-hidden="true">
                <span className={styles.showcaseTabActive}>Formulary Inventory</span>
                <span className={styles.showcaseTab}>Redistribution Matrix</span>
                <span className={styles.showcaseTab}>Cold-Chain Corridors</span>
                <span className={styles.showcaseTab}>Batch Traceability</span>
              </div>
              <div>Context: Regional Medical Center · Central Store</div>
            </div>

            {/* Console Body Preview */}
            <div className={styles.showcaseConsoleBody}>
              {/* Left Column: Inventory Visibility & Threshold Ledger */}
              <div className={styles.consolePanel}>
                <div className={styles.consolePanelHeader}>
                  <div className={styles.panelTitle}>
                    <Boxes size={16} color="var(--teal)" aria-hidden="true" />
                    <span>Multi-Facility Stock &amp; Buffer Ledger</span>
                  </div>
                  <span className={styles.panelBadge}>Available = On Hand − Allocated − Quarantined</span>
                </div>

                <table className={styles.showcaseTable} aria-label="Sample inventory records preview">
                  <thead>
                    <tr>
                      <th scope="col">Medicine Formulation</th>
                      <th scope="col" style={{ textAlign: 'right' }}>On Hand</th>
                      <th scope="col" style={{ textAlign: 'right' }}>Buffer</th>
                      <th scope="col">Status</th>
                      <th scope="col">FEFO Schedule</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <div className={styles.medName}>Ceftriaxone Sodium 1g Vial</div>
                        <div className={styles.medCode}>MED-CEF-1000 · Injection</div>
                      </td>
                      <td className={styles.tableNumber}>1,250</td>
                      <td className={styles.tableNumber}>800</td>
                      <td>
                        <span className={styles.statusPillOptimal}>Optimal</span>
                      </td>
                      <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>18 Months Remaining</td>
                    </tr>
                    <tr>
                      <td>
                        <div className={styles.medName}>Regular Human Insulin 100 IU/mL</div>
                        <div className={styles.medCode}>MED-INS-0100 · 10mL Vial</div>
                      </td>
                      <td className={styles.tableNumber}>280</td>
                      <td className={styles.tableNumber}>400</td>
                      <td>
                        <span className={styles.statusPillWarning}>Below Buffer</span>
                      </td>
                      <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Earliest Exp: 94 Days</td>
                    </tr>
                    <tr>
                      <td>
                        <div className={styles.medName}>Normal Saline 0.9% IV 500mL</div>
                        <div className={styles.medCode}>MED-SAL-0500 · Infusion</div>
                      </td>
                      <td className={styles.tableNumber}>3,100</td>
                      <td className={styles.tableNumber}>1,500</td>
                      <td>
                        <span className={styles.statusPillSurplus}>Surplus Available</span>
                      </td>
                      <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Balanced Reserve</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Right Column: Active Transfer Coordination & Cold-Chain Safeguards */}
              <div className={styles.consolePanel}>
                <div className={styles.consolePanelHeader}>
                  <div className={styles.panelTitle}>
                    <Activity size={16} color="var(--teal)" aria-hidden="true" />
                    <span>Operational Exceptions &amp; Logistics</span>
                  </div>
                  <span className={styles.panelBadge}>Verified Custody</span>
                </div>

                {/* Sub-Card 1: Inter-Facility Transfer Coordination */}
                <div className={styles.subCard}>
                  <div className={styles.subCardHeader}>
                    <div className={styles.subCardTitle}>
                      <Truck size={14} color="var(--teal)" aria-hidden="true" />
                      <span>Transfer Protocol #TX-2024-0891</span>
                    </div>
                    <span className={styles.subCardMeta}>IN TRANSIT</span>
                  </div>
                  <div className={styles.subCardDetail}>
                    <div><strong>Payload:</strong> Normal Saline 0.9% (600 Units)</div>
                    <div><strong>Route:</strong> Metropolitan General &rarr; District Acute Hospital</div>
                    <div style={{ color: 'var(--teal-dark)', fontWeight: 600, marginTop: '2px' }}>
                      Dual-Signatory Verified · Transit Progress: 65% (ETA 35m)
                    </div>
                  </div>
                </div>

                {/* Sub-Card 2: Batch Traceability & Cold-Chain Guard */}
                <div className={styles.subCard}>
                  <div className={styles.subCardHeader}>
                    <div className={styles.subCardTitle}>
                      <Thermometer size={14} color="var(--teal)" aria-hidden="true" />
                      <span>Lot LOT-2024-C92 · Cold-Chain Monitor</span>
                    </div>
                    <span className={styles.subCardMeta}>CORRIDOR 2°C – 8°C</span>
                  </div>
                  <div className={styles.subCardDetail}>
                    <div>GS1 DataMatrix: 00300000000000 / Lot C92</div>
                    <div className={styles.telemetryGraphWrap}>
                      <div>
                        <div className={styles.tempReading}>+4.1°C</div>
                        <div className={styles.tempStatus}>Within Compliant Band</div>
                      </div>
                      <svg width="100" height="24" viewBox="0 0 100 24" fill="none" aria-hidden="true">
                        <rect x="0" y="4" width="100" height="16" fill="rgba(15, 118, 110, 0.08)" rx="3" />
                        <path d="M4 12 Q 25 7, 50 12 T 96 11" stroke="#0f766e" strokeWidth="2" strokeLinecap="round" />
                        <circle cx="96" cy="11" r="2.5" fill="#0f766e" />
                      </svg>
                    </div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Invariant: Quarantined lots are segregated and excluded from allocation.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION D: PLATFORM CAPABILITIES
      ══════════════════════════════════════════ */}
      <section id="capabilities" className={styles.secNeutral} aria-labelledby="capabilities-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.sectionEyebrow}>Platform Capabilities</span>
            <h2 id="capabilities-heading" className={styles.sectionTitle}>
              Coordinated Capabilities for Healthcare Supply Chains
            </h2>
            <p className={styles.sectionDescription}>
              Aserona unites inventory control, multi-facility redistribution, batch traceability,
              and procurement into an integrated operational ecosystem.
            </p>
          </div>

          <div className={styles.capabilitiesGrid}>
            {/* Capability 1 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <Package size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 01</div>
                <h3 className={styles.capabilityTitle}>Intelligent Inventory Management</h3>
                <p className={styles.capabilityDescription}>
                  Maintain real-time visibility over on-hand quantities, allocated reserves, and actual available
                  stock across hospital pharmacies, clinic stores, and central warehouses.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Dynamic safety-stock calculation and automated low-buffer alerts.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Mathematical invariant: Available = On Hand − Allocated − Quarantined.</span>
                  </li>
                </ul>
              </div>
              <Link to="/inventory" className={styles.capabilityLink}>
                View Inventory Operations <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 2 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <FileText size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 02</div>
                <h3 className={styles.capabilityTitle}>Healthcare Procurement Coordination</h3>
                <p className={styles.capabilityDescription}>
                  Coordinate purchase orders from clinical requisition through multi-stage approval, supplier
                  acknowledgment, and receiving verification without administrative bottlenecks.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Multi-tiered human approval workflows aligned with institutional budgets.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Line-item receiving reconciliation to prevent over-invoicing and discrepancies.</span>
                  </li>
                </ul>
              </div>
              <Link to="/procurement/orders" className={styles.capabilityLink}>
                View Procurement Lifecycles <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 3 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <ArrowLeftRight size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 03</div>
                <h3 className={styles.capabilityTitle}>Inter-Facility Redistribution</h3>
                <p className={styles.capabilityDescription}>
                  Identify regional supply imbalances and coordinate peer-to-peer transfers of surplus stock
                  between healthcare facilities to avert shortages without commercial procurement delay.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Proactive candidate matching evaluating proximity, burn rate, and minimum reserves.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Dual-signatory verification preventing accidental local stock exhaustion.</span>
                  </li>
                </ul>
              </div>
              <Link to="/transfers" className={styles.capabilityLink}>
                View Redistribution System <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 4 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <Layers size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 04</div>
                <h3 className={styles.capabilityTitle}>Pharmaceutical Batch Traceability</h3>
                <p className={styles.capabilityDescription}>
                  Track medicines at the lot and batch level with GS1 DataMatrix serialization, ensuring
                  First-Expired, First-Out (FEFO) allocation and comprehensive expiry management.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Automated FEFO dispatch priority to minimize costly inventory write-offs.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Complete batch genealogies from manufacturer receipt to clinical dispense.</span>
                  </li>
                </ul>
              </div>
              <Link to="/inventory/expiry" className={styles.capabilityLink}>
                View Expiry &amp; Lot Tracking <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 5 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <Thermometer size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 05</div>
                <h3 className={styles.capabilityTitle}>Cold-Chain Monitoring</h3>
                <p className={styles.capabilityDescription}>
                  Safeguard temperature-sensitive pharmaceuticals—such as biologics, insulins, and vaccines—with
                  continuous corridor monitoring within standard 2°C to 8°C boundaries.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Early thermal drift warnings to trigger corrective measures before spoilage occurs.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Milestone temperature logging at dispatch, in-transit checkpoints, and dock receiving.</span>
                  </li>
                </ul>
              </div>
              <Link to="/tracking" className={styles.capabilityLink}>
                View Logistics &amp; Cold-Chain <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 6 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <ShieldAlert size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 06</div>
                <h3 className={styles.capabilityTitle}>Recall &amp; Risk Coordination</h3>
                <p className={styles.capabilityDescription}>
                  Execute immediate lot-level quarantines across every connected facility upon manufacturer
                  advisory, isolating compromised medicines from clinical dispensation in seconds.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Digital lockouts automatically blocking quarantined inventory from allocation.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Auditable recall status reporting for healthcare regulatory oversight.</span>
                  </li>
                </ul>
              </div>
              <Link to="/inventory" className={styles.capabilityLink}>
                View Safety &amp; Recall Safeguards <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 7 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <Sparkles size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 07</div>
                <h3 className={styles.capabilityTitle}>AI-Assisted Supply Intelligence</h3>
                <p className={styles.capabilityDescription}>
                  Query inventory balances, consumption anomalies, and transfer feasibility using natural
                  language within strictly enforced clinical role permissions.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Context-aware assistance for inventory analysis, transfer drafting, and demand queries.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Human-in-the-loop governance: the system advises; clinicians and administrators verify.</span>
                  </li>
                </ul>
              </div>
              <Link to="/coordinator" className={styles.capabilityLink}>
                View Supply Coordinator <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {/* Capability 8 */}
            <div className={styles.capabilityCard}>
              <div className={styles.capabilityTop}>
                <div className={styles.capabilityIconWrap}>
                  <BarChart3 size={22} aria-hidden="true" />
                </div>
                <div className={styles.capabilityNumber}>Capability 08</div>
                <h3 className={styles.capabilityTitle}>Operational Reporting &amp; Visibility</h3>
                <p className={styles.capabilityDescription}>
                  Gain actionable insights with unified multi-facility dashboards, shortage vulnerability
                  indicators, supplier fulfillment metrics, and immutable audit logs.
                </p>
                <ul className={styles.capabilityFeatures}>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Multi-facility telemetry synthesizing inventory health, procurement, and transit.</span>
                  </li>
                  <li className={styles.capabilityFeatureItem}>
                    <CheckCircle2 size={15} className={styles.capabilityFeatureDot} aria-hidden="true" />
                    <span>Tamper-evident system activity ledgers recording every operational mutation.</span>
                  </li>
                </ul>
              </div>
              <Link to="/dashboard" className={styles.capabilityLink}>
                View Operational Dashboard <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION E: HOW ASERONA WORKS
      ══════════════════════════════════════════ */}
      <section id="how-it-works" className={styles.secWhite} aria-labelledby="hiw-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.sectionEyebrow}>Operational Architecture</span>
            <h2 id="hiw-heading" className={styles.sectionTitle}>
              An Integrated Healthcare Supply Continuum
            </h2>
            <p className={styles.sectionDescription}>
              Aserona connects healthcare supply processes into a continuous, coordinated workflow
              rather than treating inventory, procurement, and logistics as isolated silos.
            </p>
          </div>

          <div className={styles.workflowContainer}>
            <div className={styles.workflowGrid}>
              {/* Step 1 */}
              <div className={styles.workflowStep}>
                <div className={styles.workflowStepNum}>01</div>
                <h3 className={styles.workflowStepTitle}>Inventory Visibility</h3>
                <p className={styles.workflowStepDesc}>
                  Continuous synchronization of on-hand balances, safety stock thresholds, and batch expiry schedules across facilities.
                </p>
                <ChevronRight size={20} className={styles.workflowArrow} aria-hidden="true" />
              </div>

              {/* Step 2 */}
              <div className={styles.workflowStep}>
                <div className={styles.workflowStepNum}>02</div>
                <h3 className={styles.workflowStepTitle}>Demand Identification</h3>
                <p className={styles.workflowStepDesc}>
                  Algorithmic evaluation of consumption velocity, identifying emerging deficit vulnerabilities before stockouts impact clinical care.
                </p>
                <ChevronRight size={20} className={styles.workflowArrow} aria-hidden="true" />
              </div>

              {/* Step 3 */}
              <div className={styles.workflowStep}>
                <div className={styles.workflowStepNum}>03</div>
                <h3 className={styles.workflowStepTitle}>Procurement or Redistribution</h3>
                <p className={styles.workflowStepDesc}>
                  Evaluating whether surplus peer facilities can reallocate medicine immediately or if structured commercial procurement is required.
                </p>
                <ChevronRight size={20} className={styles.workflowArrow} aria-hidden="true" />
              </div>

              {/* Step 4 */}
              <div className={styles.workflowStep}>
                <div className={styles.workflowStepNum}>04</div>
                <h3 className={styles.workflowStepTitle}>Logistics Coordination</h3>
                <p className={styles.workflowStepDesc}>
                  Generating authorized dispatch manifests, verifying transit corridors, and monitoring cold-chain temperature compliance in transit.
                </p>
                <ChevronRight size={20} className={styles.workflowArrow} aria-hidden="true" />
              </div>

              {/* Step 5 */}
              <div className={styles.workflowStep}>
                <div className={styles.workflowStepNum}>05</div>
                <h3 className={styles.workflowStepTitle}>Receipt Verification</h3>
                <p className={styles.workflowStepDesc}>
                  Dock check-in, physical package condition inspection, digital signature confirmation, and immediate inventory reconciliation.
                </p>
                <ChevronRight size={20} className={styles.workflowArrow} aria-hidden="true" />
              </div>

              {/* Step 6 */}
              <div className={styles.workflowStep}>
                <div className={styles.workflowStepNum}>06</div>
                <h3 className={styles.workflowStepTitle}>Traceability &amp; Monitoring</h3>
                <p className={styles.workflowStepDesc}>
                  Immutable audit logging of the entire custody chain, batch genealogy archiving, and FEFO dispensation prioritization.
                </p>
              </div>
            </div>

            <div className={styles.workflowNote}>
              <strong>Clinical Governance Principle:</strong> Every transfer proposal and purchase requisition
              requires authorized human sign-off. The platform provides analytical decision support while
              preserving institutional accountability at every decision gate.
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION F: ENTERPRISE VALUE
      ══════════════════════════════════════════ */}
      <section id="value" className={styles.secNeutral} aria-labelledby="value-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.sectionEyebrow}>Enterprise Value</span>
            <h2 id="value-heading" className={styles.sectionTitle}>
              Measurable Operational Value for Healthcare Networks
            </h2>
            <p className={styles.sectionDescription}>
              Designed for hospital directors, chief pharmacists, and supply chain executives seeking
              greater operational certainty and reliable continuity of care.
            </p>
          </div>

          <div className={styles.valueGrid}>
            <div className={styles.valueCard}>
              <Eye size={24} className={styles.valueIcon} aria-hidden="true" />
              <h3 className={styles.valueTitle}>Unified Cross-Facility Visibility</h3>
              <p className={styles.valueDesc}>
                Eliminate disconnected spreadsheets and siloed hospital databases. Gain authoritative clarity
                over inventory levels and buffer reserves across your entire regional network.
              </p>
            </div>

            <div className={styles.valueCard}>
              <Clock size={24} className={styles.valueIcon} aria-hidden="true" />
              <h3 className={styles.valueTitle}>Earlier Deficit Identification</h3>
              <p className={styles.valueDesc}>
                Anticipate stock vulnerabilities based on actual consumption velocity, giving clinical teams
                sufficient runway to resolve shortages before patient treatments are delayed.
              </p>
            </div>

            <div className={styles.valueCard}>
              <ArrowLeftRight size={24} className={styles.valueIcon} aria-hidden="true" />
              <h3 className={styles.valueTitle}>Balanced Resource Utilization</h3>
              <p className={styles.valueDesc}>
                Redistribute surplus inventory from facilities with low utilization to acute care hospitals
                experiencing heightened clinical demand, optimizing existing network capital.
              </p>
            </div>

            <div className={styles.valueCard}>
              <Layers size={24} className={styles.valueIcon} aria-hidden="true" />
              <h3 className={styles.valueTitle}>FEFO Expiry Waste Reduction</h3>
              <p className={styles.valueDesc}>
                Systematically allocate earliest-expiring medicine batches first across all dispensing points,
                preventing premature expiration and reducing avoidable pharmaceutical disposal costs.
              </p>
            </div>

            <div className={styles.valueCard}>
              <ShieldCheck size={24} className={styles.valueIcon} aria-hidden="true" />
              <h3 className={styles.valueTitle}>Traceable Clinical Governance</h3>
              <p className={styles.valueDesc}>
                Enforce dual-signatory approvals and automated facility retention thresholds. Ensure that
                every redistribution decision is policy-compliant and fully documented in audit logs.
              </p>
            </div>

            <div className={styles.valueCard}>
              <FileCheck size={24} className={styles.valueIcon} aria-hidden="true" />
              <h3 className={styles.valueTitle}>Transparent Procurement Accountability</h3>
              <p className={styles.valueDesc}>
                Streamline purchase order lifecycles with structured approval milestones, line-item receipt
                verification, and clear visibility into supplier fulfillment timelines.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION G: SECURITY AND GOVERNANCE
      ══════════════════════════════════════════ */}
      <section id="governance" className={styles.secNavy} aria-labelledby="gov-heading">
        <div className={styles.container}>
          <div className={styles.governanceLayout}>
            <div className={styles.governanceIntro}>
              <span className={styles.sectionEyebrowLight}>Institutional Security</span>
              <h2 id="gov-heading" className={styles.sectionTitleLight}>
                Engineered for Institutional Governance and Data Integrity
              </h2>
              <p className={styles.sectionDescriptionLight}>
                Healthcare operations require rigorous access boundaries, verifiable auditability,
                and strict data isolation. Aserona is built from the ground up around institutional
                safety and compliance principles.
              </p>
              <div style={{ marginTop: '2rem' }}>
                <Link to="/login" className={styles.btnPrimary} style={{ background: 'var(--teal-accent)', color: '#0f172a' }}>
                  Review Security Architecture <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className={styles.governanceGrid}>
              <div className={styles.govItem}>
                <ShieldCheck size={20} className={styles.govIcon} aria-hidden="true" />
                <h3 className={styles.govTitle}>Role-Based Access Control (RBAC)</h3>
                <p className={styles.govDesc}>
                  Fine-grained operational permissions strictly isolate capabilities across Pharmacists,
                  Facility Managers, Logistics Coordinators, Procurement Officers, and Administrators.
                </p>
              </div>

              <div className={styles.govItem}>
                <Database size={20} className={styles.govIcon} aria-hidden="true" />
                <h3 className={styles.govTitle}>Tenant &amp; Facility Scoping</h3>
                <p className={styles.govDesc}>
                  Every stock balance, transaction, and transfer record is bound to verified facility
                  identifiers, preventing cross-tenant leakage and preserving facility operational autonomy.
                </p>
              </div>

              <div className={styles.govItem}>
                <FileText size={20} className={styles.govIcon} aria-hidden="true" />
                <h3 className={styles.govTitle}>Tamper-Evident System Audit Trails</h3>
                <p className={styles.govDesc}>
                  Every stock adjustment, quantity reservation, batch retirement, and transfer authorization
                  is recorded with actor identity, timestamp, and clinical rationale.
                </p>
              </div>

              <div className={styles.govItem}>
                <Lock size={20} className={styles.govIcon} aria-hidden="true" />
                <h3 className={styles.govTitle}>Dual-Signatory Approval Gates</h3>
                <p className={styles.govDesc}>
                  Sensitive inter-facility stock movements and high-value purchase requisitions require dual
                  independent authorized approvals before database records mutate.
                </p>
              </div>

              <div className={styles.govItem}>
                <ShieldAlert size={20} className={styles.govIcon} aria-hidden="true" />
                <h3 className={styles.govTitle}>Strict Quarantine Segregation</h3>
                <p className={styles.govDesc}>
                  Quarantined batches are mathematically subtracted from available balances and digitally
                  locked, making it impossible to allocate recalled or compromised lots.
                </p>
              </div>

              <div className={styles.govItem}>
                <GitBranch size={20} className={styles.govIcon} aria-hidden="true" />
                <h3 className={styles.govTitle}>Healthcare Interoperability</h3>
                <p className={styles.govDesc}>
                  Data models incorporate standard GS1 GTIN/DataMatrix identifiers, National Drug Codes (NDC),
                  and structured REST APIs designed for healthcare ecosystem integration.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION H: INSTITUTIONAL ACCESS CTA
      ══════════════════════════════════════════ */}
      <section id="access" className={styles.secWhite} aria-label="Institutional onboarding">
        <div className={styles.container}>
          <div className={styles.ctaBox}>
            <span className={styles.sectionEyebrow}>Institutional Onboarding</span>
            <h2 className={styles.ctaHeadline}>
              Strengthen Your Healthcare Supply Operations
            </h2>
            <p className={styles.ctaSupporting}>
              Coordinate inventory, prevent supply deficits, and maintain verifiable batch traceability
              across your hospital network with Aserona.
            </p>
            <div className={styles.ctaButtons}>
              <Link to={dashHref} className={styles.btnPrimary} id="cta-explore">
                Explore the Platform <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/login" className={styles.btnSecondary} id="cta-signin">
                <Lock size={16} aria-hidden="true" /> Facility Sign-In
              </Link>
              <Link to="/register" className={styles.btnSecondary} id="cta-register">
                Request Facility Account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION I: FOOTER
      ══════════════════════════════════════════ */}
      <footer className={styles.footer} role="contentinfo" aria-label="Site footer">
        <div className={styles.container}>
          <div className={styles.footerGrid}>
            <div className={styles.footerBrandCol}>
              <Link to="/" className={styles.footerBrandLink} aria-label={`${BRAND.name} homepage`}>
                <BrandMark size={28} />
                <span className={styles.footerBrandName}>{BRAND.name}</span>
              </Link>
              <p className={styles.footerTagline}>
                Enterprise healthcare supply coordination platform for hospital networks, pharmacy directors,
                and healthcare logistics operators.
              </p>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-inverse-muted)' }}>
                Strengthening continuity of care through operational visibility.
              </div>
            </div>

            <div>
              <p className={styles.footerColTitle}>Redistribution</p>
              <ul className={styles.footerLinks}>
                <li><Link to="/inventory" className={styles.footerLink}>Inventory Control</Link></li>
                <li><Link to="/transfers" className={styles.footerLink}>Transfers</Link></li>
                <li><Link to="/procurement/orders" className={styles.footerLink}>Procurement Lifecycles</Link></li>
                <li><Link to="/inventory/expiry" className={styles.footerLink}>Lot &amp; Expiry Management</Link></li>
                <li><Link to="/tracking" className={styles.footerLink}>Logistics &amp; Cold-Chain</Link></li>
              </ul>
            </div>

            <div>
              <p className={styles.footerColTitle}>Clinical Consoles</p>
              <ul className={styles.footerLinks}>
                <li><Link to="/dashboard" className={styles.footerLink}>Operational Overview</Link></li>
                <li><Link to="/demand/shortages" className={styles.footerLink}>Shortage Vulnerability</Link></li>
                <li><Link to="/demand/forecasts" className={styles.footerLink}>Demand Forecasting</Link></li>
                <li><Link to="/coordinator" className={styles.footerLink}>AI Supply Coordinator</Link></li>
                <li><Link to="/tracking" className={styles.footerLink}>Transfer Tracking</Link></li>
              </ul>
            </div>

            <div>
              <p className={styles.footerColTitle}>Access &amp; Governance</p>
              <ul className={styles.footerLinks}>
                <li><Link to="/login" className={styles.footerLink}>Facility Sign In</Link></li>
                <li><Link to="/register" className={styles.footerLink}>Request Facility Access</Link></li>
                <li><Link to="/admin/users" className={styles.footerLink}>User Administration</Link></li>
                <li><Link to="/admin/audit" className={styles.footerLink}>System Audit Ledger</Link></li>
              </ul>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <p style={{ margin: 0 }}>
              &copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved. Enterprise Healthcare Supply Coordination.
            </p>
            <div className={styles.footerStandards}>
              <span>WCAG 2.1 AA Accessible</span>
              <span>Encrypted TLS Transport</span>
              <span>Role-Based Data Scoping</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default HomePage;
