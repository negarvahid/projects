import React, { useState } from "react";

const HOME = "https://thepathintegral.org";

/** Same menu and topics as thepathintegral.org (src/data/sections.ts and topics.ts there). */
const MENU = [
  { label: "AI", href: "https://ai.thepathintegral.org/" },
  { label: "Intuition", href: "https://intuition.thepathintegral.org/" },
  { label: "Essays", href: "https://essays.thepathintegral.org/" },
  { label: "Projects", href: "/", current: true },
  { label: "About", href: `${HOME}/about/` },
];
const TOPICS = [
  {
    name: "AI/ML Engineering",
    subtopics: [
      { id: "ai-engineering", label: "AI engineering" },
      { id: "deep-learning", label: "Deep learning" },
      { id: "machine-learning", label: "Machine learning" },
      { id: "explainable-ai", label: "Explainable AI" },
    ],
  },
  { name: "Deep Tech", subtopics: [{ id: "quantum-computing", label: "Quantum computing" }] },
];

/** Topics open Home with that topic selected. */
const openTopics = (ids: string[]) => location.assign(`${HOME}/?topics=${ids.join(",")}`);

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <a href={`${HOME}/`} className="wordmark">The Path Integral</a>
      <nav aria-label="Main" className="site-menu">
        {MENU.map(({ label, href, current }) => (
          <a key={label} href={href} aria-current={current ? "true" : undefined}>{label}</a>
        ))}
        <button type="button" aria-expanded={open} aria-controls="topics" onClick={() => setOpen((v) => !v)}>
          Topics
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" fill="none" className={open ? "rotate-180" : ""}>
            <path d="M2 4l4 4l4-4" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        </button>
      </nav>
      <div id="topics" role="group" aria-label="Topics" className="topics" hidden={!open}>
        {TOPICS.map(({ name, subtopics }) => (
          <div key={name} className="flex flex-wrap gap-x-5">
            <label className="toggle major">
              <input type="checkbox" checked={false} onChange={() => openTopics(subtopics.map((s) => s.id))} /> {name}
            </label>
            {subtopics.map(({ id, label }) => (
              <label key={id} className="toggle">
                <input type="checkbox" checked={false} onChange={() => openTopics([id])} /> {label}
              </label>
            ))}
          </div>
        ))}
      </div>
    </header>
  );
}
