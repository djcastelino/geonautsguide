import { useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Printer,
} from "lucide-react";
import { trackUmami } from "../utils/analytics";
import "./TeacherPartnerKit.css";
import { GOOGLE_PLAY_URL } from "../constants/links";

const WEEKLY_ROUTINE = [
  {
    day: "Monday",
    duration: "5 min",
    title: "Why Cities Exist",
    summary:
      "Students predict why a real city thrived at a river bend, mountain pass, or trade strait before revealing the geographic logic.",
    standards: "C3 D2.Geo.4 · APHG Unit 6",
    actionLabel: "Open Bell-Ringer",
    target: "classroom",
  },
  {
    day: "Tuesday",
    duration: "5 min",
    title: "365 Footsteps 3D Mystery",
    summary:
      "Follow 4 real stops across a spinning 3D Earth to guess the explorer, scientist, or cartographer before launching their trail.",
    standards: "C3 D2.Geo.2 · APHG Unit 3",
    actionLabel: "Open 3D Footsteps",
    target: "footsteps",
  },
  {
    day: "Wednesday",
    duration: "5 min",
    title: "Borders & Oddities",
    summary:
      "Investigate real enclaves, split towns, and time-zone quirks like Baarle-Nassau and Point Roberts on an interactive 3D globe.",
    standards: "C3 D2.Geo.5 · APHG Unit 4",
    actionLabel: "Open Borders Globe",
    target: "borders",
  },
  {
    day: "Thursday",
    duration: "5 min",
    title: "How Cities Work",
    summary:
      "Compare climate adaptations, urban transit, water systems, and human-environment design across 100 world cities.",
    standards: "C3 D2.Geo.6 · APHG Unit 6",
    actionLabel: "Open Urban Prompts",
    target: "classroom",
  },
  {
    day: "Friday",
    duration: "5 min",
    title: "Full Mix & Exit Ticket",
    summary:
      "Run a rapid-fire class vote across all 700+ mysteries and print a 1-page spoiler-free Student Warm-Up & Exit Ticket.",
    standards: "C3 D2.Geo.1–7 · APHG Units 1–7",
    actionLabel: "Open Friday Mix",
    target: "classroom",
  },
];

const STANDARDS_ROWS = [
  {
    framework: "C3",
    code: "D2.Geo.1–2.6-12",
    topic: "Geographic Representations & Spatial Thinking",
    module: "365 Footsteps of History (3D Globe)",
    sample: "Trace Ibn Battuta’s 4-stop route across North Africa, Mecca, Delhi, and Mali.",
    target: "footsteps",
  },
  {
    framework: "C3",
    code: "D2.Geo.4–5.6-12",
    topic: "Human-Environment Interaction & Political Boundaries",
    module: "Borders & Geographic Oddities (40 Map Quirks)",
    sample: "Why do residents of Point Roberts, Washington cross two international borders to attend school?",
    target: "borders",
  },
  {
    framework: "C3",
    code: "D2.Geo.6–7.6-12",
    topic: "Settlement Patterns & Global Interconnections",
    module: "Why Was This City Built Here? + Planet Connections",
    sample: "How does Saharan dust nourish the Amazon rainforest—and why did Venice rise in a lagoon?",
    target: "whyhere",
  },
  {
    framework: "APHG",
    code: "Unit 1 · 1.1–1.4",
    topic: "Thinking Geographically & Scale of Analysis",
    module: "5-Minute Classroom Bell-Ringer + On This Day",
    sample: "Compare local vs. regional scale using daily historical map dispatches and coordinates.",
    target: "today",
  },
  {
    framework: "APHG",
    code: "Unit 3 · 3.1–3.5",
    topic: "Cultural Patterns, Diffusion & Historical Routes",
    module: "365 Footsteps of History + Follow the Journey",
    sample: "Track relocation and expansion diffusion across ancient silk, spice, and maritime routes.",
    target: "footsteps",
  },
  {
    framework: "APHG",
    code: "Unit 4 · 4.1–4.5",
    topic: "Political Patterns, Enclaves, Exclaves & Sovereignty",
    module: "Borders & Geographic Oddities",
    sample: "Classify real-world exclaves (Llívia, Kaliningrad, Baarle-Hertog) and maritime boundaries.",
    target: "borders",
  },
  {
    framework: "APHG",
    code: "Unit 6 · 6.1–6.8",
    topic: "Cities, Site & Situation, and Urban Land-Use",
    module: "Why Cities Exist + Cities Through Time",
    sample: "Evaluate site and situation factors for Istanbul, Singapore, Cusco, and Cairo.",
    target: "whyhere",
  },
  {
    framework: "NCGE",
    code: "Standards 1, 3, 9, 13",
    topic: "Maps, Spatial Organization, Human Systems & Cooperation",
    module: "Full Classroom Bell-Ringer Bank (700+ Prompts)",
    sample: "Zero-login projected voting prompts with 1-page printable student evidence worksheets.",
    target: "classroom",
  },
];

export default function TeacherPartnerKit({
  onHome,
  onClassroom,
  onFootsteps,
  onBorders,
  onToday,
  onWhyHere,
}) {
  const [frameworkFilter, setFrameworkFilter] = useState("ALL");
  const [outreachTab, setOutreachTab] = useState("partner");
  const [schoolName, setSchoolName] = useState("");
  const [gradeBand, setGradeBand] = useState("Grades 6–8 Middle School");
  const [teacherCount, setTeacherCount] = useState("2–5 teachers");
  const [copied, setCopied] = useState(false);

  const visibleStandards = useMemo(() => {
    if (frameworkFilter === "ALL") return STANDARDS_ROWS;
    return STANDARDS_ROWS.filter((row) => row.framework === frameworkFilter);
  }, [frameworkFilter]);

  const launchModule = (target) => {
    trackUmami("teacher_kit_launch", { target });
    if (target === "classroom") onClassroom?.();
    else if (target === "footsteps") onFootsteps?.("");
    else if (target === "borders") onBorders?.("");
    else if (target === "today") onToday?.();
    else if (target === "whyhere") onWhyHere?.("");
    else onHome?.();
  };

  const handlePrintBrief = () => {
    trackUmami("teacher_kit_print_brief");
    window.print();
  };

  const emailDraft = useMemo(() => {
    const school = schoolName.trim() || "[School / District Name]";
    if (outreachTab === "chair") {
      return {
        subject: `Free Zero-Login 5-Minute Geography Bell-Ringer for ${school}`,
        to: "",
        body: `Hi [Department Chair / Principal Name],

I wanted to share a free geography warm-up tool I found for our ${gradeBand} social studies classes: https://www.geonautsguide.com/explore/teachers/

Why it works well for our classrooms:
• 700+ ready-to-project 5-minute bell-ringers (Mon–Fri routine, built-in countdown timer, printable 1-page exit tickets).
• Interactive 3D Earth trails (365 Footsteps of History + 40 real-world Borders & Oddities).
• Aligned to C3 Social Studies (D2.Geo.1–7) and AP Human Geography (Units 1, 3, 4, 6).
• Zero student logins, zero PII collected, zero paywalls—works right in the browser on Chromebooks and projectors.

You can try a live 5-minute prompt right here: https://www.geonautsguide.com/?view=classroom

Best,
[Your Name]`,
      };
    }

    return {
      subject: `School Partnership Inquiry — ${school} (${gradeBand})`,
      to: "geonautsguide@gmail.com",
      body: `Hello Geonauts Guide Team,

I am reaching out from ${school} regarding a free school/classroom partnership for our geography & social studies program.

• Grade Level / Course: ${gradeBand}
• Estimated Geography / Social Studies Teachers: ${teacherCount}
• Interest: Classroom Bell-Ringer adoption, curriculum alignment feedback, and optional custom regional/state geography spotlights.

Let’s connect to coordinate a free pilot or quick teacher walkthrough.

Best regards,
[Your Name & Role]
${school}`,
    };
  }, [outreachTab, schoolName, gradeBand, teacherCount]);

  const handleCopyEmail = async () => {
    const fullText = `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      trackUmami("teacher_kit_copy_email", { tab: outreachTab });
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const mailtoHref = `mailto:${encodeURIComponent(
    emailDraft.to
  )}?subject=${encodeURIComponent(emailDraft.subject)}&body=${encodeURIComponent(
    emailDraft.body
  )}`;

  return (
    <div className="tpk-shell">
      <header className="tpk-topbar">
        <div className="tpk-topbar-inner">
          <button
            type="button"
            className="tpk-brand-btn"
            onClick={onHome}
            aria-label="Return to Geonauts Guide Home"
          >
            <ArrowLeft size={16} />
            <span>Geonauts Guide</span>
          </button>

          <nav className="tpk-nav" aria-label="Teacher Kit sections">
            <a href="#routine">Weekly Routine</a>
            <a href="#standards">Standards</a>
            <a href="#privacy">Privacy &amp; IT</a>
            <a href="#partner">School Pilot</a>
          </nav>

          <button
            type="button"
            className="tpk-primary-btn"
            onClick={() => launchModule("classroom")}
          >
            Launch Bell-Ringer
          </button>
        </div>
      </header>

      <main className="tpk-main">
        {/* Print-only 1-page header */}
        <div className="tpk-print-banner">
          <div>
            <strong>GEONAUTS GUIDE · School &amp; District Adoption Brief</strong>
            <div style={{ fontSize: "10.5px", color: "#444" }}>
              https://www.geonautsguide.com/explore/teachers/ · Contact: geonautsguide@gmail.com
            </div>
          </div>
          <div style={{ fontSize: "10.5px", color: "#1d4d35", fontWeight: 700 }}>
            100% Free · Zero Student Login · Zero PII
          </div>
        </div>

        {/* Hero */}
        <section className="tpk-hero">
          <div>
            <p className="tpk-kicker">
              Teacher &amp; School Partnership Kit · Grades 6–12 &amp; AP Human Geography · Free &amp; Zero Login
            </p>
            <h1>Ready-to-Project Geography for Every Class Period</h1>
            <p className="tpk-hero-lead">
              Start any World Geography, Social Studies, or AP Human Geography period with a
              5-minute visual mystery—complete with a built-in projector timer, interactive 3D Earth
              trails, C3 and APHG alignment, and 1-page printable student exit tickets. No student
              accounts, no paywalls, and zero IT setup.
            </p>
            <div className="tpk-hero-actions">
              <button
                type="button"
                className="tpk-primary-btn"
                onClick={() => launchModule("classroom")}
              >
                Launch 5-Minute Bell-Ringer
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="tpk-secondary-btn"
                onClick={handlePrintBrief}
              >
                <Printer size={16} />
                Print 1-Page Principal Brief
              </button>
            </div>
          </div>

          <aside className="tpk-hero-card" aria-label="Classroom readiness summary">
            <div>
              <h2 className="tpk-hero-card-title">Approved-Ready for School IT</h2>
              <p className="tpk-hero-card-sub">
                Built so teachers can project on Day 1 without waiting on district software procurement.
              </p>
            </div>
            <ul className="tpk-checklist">
              <li>
                <CheckCircle2 size={17} />
                <span>Zero student logins, zero PII collected, FERPA &amp; COPPA friendly</span>
              </li>
              <li>
                <CheckCircle2 size={17} />
                <span>Projector Fullscreen mode + built-in 5-minute countdown timer</span>
              </li>
              <li>
                <CheckCircle2 size={17} />
                <span>1-click printable spoiler-free Student Warm-Up &amp; Exit Tickets</span>
              </li>
              <li>
                <CheckCircle2 size={17} />
                <span>
                  Works on Chromebooks, SmartBoards, iPads &amp;{" "}
                  <a
                    href={GOOGLE_PLAY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "inherit", textDecoration: "underline" }}
                  >
                    Google Play Android
                  </a>
                </span>
              </li>
            </ul>
          </aside>
        </section>

        {/* Evidence Metrics Strip */}
        <section className="tpk-metrics" aria-label="Curriculum library scale">
          <div className="tpk-metric">
            <span className="tpk-metric-num">700+</span>
            <span className="tpk-metric-label">Verified Bell-Ringer Prompts</span>
            <span className="tpk-metric-note">Enough for 3+ full school years with zero repeats</span>
          </div>
          <div className="tpk-metric">
            <span className="tpk-metric-num">365</span>
            <span className="tpk-metric-label">3D Earth Historical Trails</span>
            <span className="tpk-metric-note">One explorer, scientist, or cartographer for every calendar day</span>
          </div>
          <div className="tpk-metric">
            <span className="tpk-metric-num">40</span>
            <span className="tpk-metric-label">Borders &amp; Map Oddities</span>
            <span className="tpk-metric-note">Real enclaves, split towns, and time-zone quirks on a 3D globe</span>
          </div>
          <div className="tpk-metric">
            <span className="tpk-metric-num">$0</span>
            <span className="tpk-metric-label">Free for Public &amp; Private Schools</span>
            <span className="tpk-metric-note">Zero student accounts, zero subscriptions, zero ads</span>
          </div>
        </section>

        {/* Section 1: Mon-Fri Classroom Routine */}
        <section id="routine" className="tpk-section">
          <div className="tpk-section-head">
            <div>
              <h2>01. The Mon–Fri 5-Minute Classroom Routine</h2>
              <p>
                A repeatable weekly cadence that builds spatial reasoning in the first five minutes
                of class—zero Sunday-night prep required.
              </p>
            </div>
          </div>

          <div className="tpk-routine-grid">
            {WEEKLY_ROUTINE.map((item) => (
              <article key={item.day} className="tpk-day-card">
                <div>
                  <div className="tpk-day-meta">
                    {item.day} · {item.duration}
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                </div>
                <div>
                  <div className="tpk-day-standards">{item.standards}</div>
                  <div style={{ marginTop: "10px" }}>
                    <button
                      type="button"
                      className="tpk-text-action"
                      onClick={() => launchModule(item.target)}
                    >
                      {item.actionLabel}
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Section 2: Curriculum Standards Matrix */}
        <section id="standards" className="tpk-section">
          <div className="tpk-section-head">
            <div>
              <h2>02. Curriculum Standards Alignment</h2>
              <p>
                Directly mapped to the C3 Framework for Social Studies, AP Human Geography (CED),
                and NCGE National Geography Standards for grades 6–12.
              </p>
            </div>
            <div className="tpk-filter-bar" role="tablist" aria-label="Filter curriculum standards">
              {[
                { id: "ALL", label: "All Frameworks" },
                { id: "C3", label: "C3 Social Studies" },
                { id: "APHG", label: "AP Human Geography" },
                { id: "NCGE", label: "NCGE 6–12" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={frameworkFilter === tab.id}
                  className={`tpk-filter-btn ${frameworkFilter === tab.id ? "active" : ""}`}
                  onClick={() => setFrameworkFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="tpk-table-wrap">
            <table className="tpk-table">
              <thead>
                <tr>
                  <th>Standard</th>
                  <th>Focus Area</th>
                  <th>Geonauts Module &amp; Sample Classroom Prompt</th>
                  <th className="tpk-no-print">Preview</th>
                </tr>
              </thead>
              <tbody>
                {visibleStandards.map((row) => (
                  <tr key={`${row.framework}-${row.code}`}>
                    <td>
                      <div className="tpk-code">{row.code}</div>
                      <div className="tpk-subcell">{row.framework}</div>
                    </td>
                    <td>{row.topic}</td>
                    <td>
                      <strong>{row.module}</strong>
                      <div className="tpk-subcell">{row.sample}</div>
                    </td>
                    <td className="tpk-no-print">
                      <button
                        type="button"
                        className="tpk-text-action"
                        onClick={() => launchModule(row.target)}
                      >
                        Open
                        <ArrowRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 3: Privacy & IT Readiness */}
        <section id="privacy" className="tpk-section">
          <div className="tpk-section-head">
            <div>
              <h2>03. Privacy, Student Safety &amp; Classroom Tech</h2>
              <p>
                Designed from the ground up to pass district privacy reviews on the first read.
              </p>
            </div>
          </div>

          <div className="tpk-it-grid">
            <article className="tpk-it-card">
              <h3>Zero Student Data (FERPA &amp; COPPA Ready)</h3>
              <p>
                Geonauts Guide requires no student accounts, logins, emails, or names. Nothing is
                uploaded, tracked across websites, or sold—making it immediately safe for K–12
                classroom projection and student research.
              </p>
            </article>
            <article className="tpk-it-card">
              <h3>Single-Click Classroom Projection &amp; Print</h3>
              <p>
                Switch to full-screen projector typography with high-contrast legibility from the
                back row, run the 5-minute countdown timer, or print a 1-page spoiler-free student
                exit ticket directly from any browser.
              </p>
            </article>
            <article className="tpk-it-card">
              <h3>Fast on School Chromebooks &amp; Tablets</h3>
              <p>
                Lightweight progressive web app with on-demand 3D Earth loading so older school
                Chromebooks stay responsive. Also available free on{" "}
                <a
                  href={GOOGLE_PLAY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "inherit", textDecoration: "underline" }}
                >
                  Google Play
                </a>{" "}
                for Android school
                tablets.
              </p>
            </article>
          </div>
        </section>

        {/* Section 4: School & District Partnerships */}
        <section id="partner" className="tpk-section">
          <div className="tpk-section-head">
            <div>
              <h2>04. Partner With Geonauts Guide for Your School</h2>
              <p>
                Looking to pilot Geonauts Guide across a department, school, or district? Reach out
                directly or copy a ready-to-send overview for your department chair.
              </p>
            </div>
          </div>

          <div className="tpk-partner-split">
            <div className="tpk-partner-list">
              <article className="tpk-partner-item">
                <h3>Custom Regional &amp; State Spotlights</h3>
                <p>
                  Partner schools can request custom geography mysteries, local border stories, or
                  historical figure trails aligned to their state social studies pacing guide.
                </p>
              </article>
              <article className="tpk-partner-item">
                <h3>Free 15-Minute Teacher Walkthrough</h3>
                <p>
                  We offer a live 15-minute department PD demo showing teachers how to run the
                  Mon–Fri routine, 3D Earth mystery trails, and printable exit tickets.
                </p>
              </article>
              <article className="tpk-partner-item">
                <h3>Founding Partner School Co-Design</h3>
                <p>
                  Help shape upcoming classroom features—like teacher-curated unit playlists and
                  printable unit packets—while keeping 100% free access for your teachers.
                </p>
              </article>
            </div>

            <div className="tpk-composer">
              <div className="tpk-filter-bar" role="tablist" aria-label="Outreach email template">
                <button
                  type="button"
                  role="tab"
                  aria-selected={outreachTab === "partner"}
                  className={`tpk-filter-btn ${outreachTab === "partner" ? "active" : ""}`}
                  onClick={() => setOutreachTab("partner")}
                >
                  Request School Pilot
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={outreachTab === "chair"}
                  className={`tpk-filter-btn ${outreachTab === "chair" ? "active" : ""}`}
                  onClick={() => setOutreachTab("chair")}
                >
                  Share With Department Chair
                </button>
              </div>

              <div className="tpk-composer-fields">
                <div className="tpk-field">
                  <label htmlFor="tpk-school">School or District</label>
                  <input
                    id="tpk-school"
                    type="text"
                    placeholder="e.g. Lincoln High School"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                  />
                </div>
                <div className="tpk-field">
                  <label htmlFor="tpk-grades">Grade Band</label>
                  <select
                    id="tpk-grades"
                    value={gradeBand}
                    onChange={(e) => setGradeBand(e.target.value)}
                  >
                    <option value="Grades 6–8 Middle School">Grades 6–8 Middle School</option>
                    <option value="Grades 9–12 World Geography">Grades 9–12 World Geography</option>
                    <option value="AP Human Geography">AP Human Geography</option>
                    <option value="District K–12 Social Studies">District K–12 Social Studies</option>
                  </select>
                </div>
                <div className="tpk-field">
                  <label htmlFor="tpk-count">Team Size</label>
                  <select
                    id="tpk-count"
                    value={teacherCount}
                    onChange={(e) => setTeacherCount(e.target.value)}
                  >
                    <option value="1 teacher">1 teacher</option>
                    <option value="2–5 teachers">2–5 teachers</option>
                    <option value="6–15 teachers">6–15 teachers</option>
                    <option value="District-wide (15+ teachers)">District-wide (15+)</option>
                  </select>
                </div>
              </div>

              <div className="tpk-email-preview" aria-label="Generated email preview">
                <strong>Subject:</strong> {emailDraft.subject}
                {"\n\n"}
                {emailDraft.body}
              </div>

              <div className="tpk-composer-actions">
                <a
                  href={mailtoHref}
                  className="tpk-primary-btn"
                  onClick={() => trackUmami("teacher_kit_mailto", { tab: outreachTab })}
                >
                  <Mail size={16} />
                  {outreachTab === "partner" ? "Send Partnership Inquiry" : "Open in Email App"}
                </a>
                <button
                  type="button"
                  className="tpk-secondary-btn"
                  onClick={handleCopyEmail}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied to Clipboard" : "Copy Email Text"}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="tpk-footer">
        <span>© {new Date().getFullYear()} Geonauts Guide · Free World Geography for Classrooms</span>
        <span>
          <a href="/explore/classroom/">5-Min Bell-Ringer</a> ·{" "}
          <a href="/explore/footsteps/">365 Footsteps</a> ·{" "}
          <a href="/explore/borders/">Borders &amp; Oddities</a> ·{" "}
          <a href="/privacy-policy.html">Privacy Policy</a>
        </span>
      </footer>
    </div>
  );
}
