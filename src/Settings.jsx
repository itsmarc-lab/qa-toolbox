import { icon } from "./icons.jsx";
// "Accessibility & display" panel, same options as the portfolio.
// It only edits settings; App.jsx applies them to the page and saves them.
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const DEFAULTS = { size: 100, accent: "indigo", contrast: false, font: false, links: false, motion: false };
const ACCENTS = [
  ["indigo", "Indigo", "#6366f1"], ["blue", "Blue", "#2563eb"], ["cyan", "Cyan", "#0891b2"],
  ["teal", "Teal", "#0d9488"], ["emerald", "Emerald", "#059669"], ["green", "Green", "#16a34a"],
  ["orange", "Orange", "#ea580c"], ["red", "Red", "#dc2626"], ["pink", "Pink", "#db2777"],
  ["purple", "Purple", "#9333ea"], ["violet", "Violet", "#7c3aed"], ["rose", "Rose", "#e11d48"],
];
const SWITCHES = [["contrast", "High contrast"], ["font", "Readable font & spacing"], ["links", "Underline all links"], ["motion", "Reduce motion"]];

export default function Settings({ open, s, setS, dark, setTheme, onClose, onReset }) {
  const update = (patch) => setS({ ...s, ...patch }); // change some settings, keep the rest
  // One row of choice buttons; aria-pressed tells screen readers which one is selected.
  const choice = (label, on, onClick, text) => <Button key={label} variant="outline" size="sm" className="opt" aria-label={label} aria-pressed={on} onClick={onClick}>{typeof text === "string" && icon(text)}{text}</Button>;
  return (
    <div className={"panel" + (open ? " open" : "")} id="settings" role="region" aria-label="Accessibility and display">
      <div className="row between"><strong>Accessibility &amp; display</strong><Button variant="ghost" size="icon-sm" aria-label="Close settings" onClick={onClose}><X /></Button></div>
      <p>Text size</p>
      <div className="settings-options">{[100, 115, 130].map((n, i) => choice(`Text size ${n} percent`, s.size === n, () => update({ size: n }), ["A", "A+", "A++"][i]))}</div>
      <p>Color mode</p>
      <div className="settings-options">{choice("Light", !dark, () => setTheme("light"), "Light")}{choice("Dark", dark, () => setTheme("dark"), "Dark")}</div>
      <p>Accent color</p>
      <div className="settings-options accent-options">{ACCENTS.map(([id, name, color]) => <Button key={id} variant="outline" className="swatch" style={{ background: color }} aria-label={name} aria-pressed={s.accent === id} onClick={() => update({ accent: id })} />)}</div>
      <p>Reading &amp; vision</p>
      {SWITCHES.map(([key, label]) => choice(label, s[key], () => update({ [key]: !s[key] }), <><span className="lead">{icon(label)}{label}</span><span className="sw" aria-hidden="true" /></>))}
      <Button variant="outline" size="sm" className="opt" onClick={onReset}>{icon("Reset to defaults")}Reset to defaults</Button>
    </div>
  );
}
