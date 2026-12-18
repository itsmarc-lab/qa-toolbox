import CopyButton from "./CopyButton.jsx";
// Shared building blocks used by every tool.
import { useEffect, useState } from "react";
import { LoaderCircle, Upload, Pipette } from "lucide-react";
import { icon } from "./icons.jsx";
import Side from "./Side.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

// State remembered in this browser. An optional validator prevents malformed saved data from breaking a tool.
export function useStored(key, initial, validate = () => true) {
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return saved !== null && validate(saved) ? saved : initial;
    } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* not saved */ } }, [key, value]);
  return [value, setValue];
}

// Labelled input. "area" = multi-line, "options" = dropdown, otherwise a normal input.
export function Field({ label, value, onChange, area, options, error, ...rest }) {
  const props = { value, onChange: (e) => onChange(e.target.value), "aria-invalid": !!error, ...rest };
  return (
    <label className="field"><span>{label}</span>
      {options ? <NativeSelect className="w-full" {...props}>{options.map((o) => <NativeSelectOption key={o}>{o}</NativeSelectOption>)}</NativeSelect>
        : area ? <Textarea rows="6" spellCheck="false" {...props} /> : <Input {...props} />}
      {error && <em className="error" role="alert">{error}</em>}
    </label>
  );
}

// Result box with a copy button. aria-live lets screen readers announce changes.
export function Output({ text, copyLabel }) {
  return (<Side><div>{text && <p className="caption">Preview</p>}<pre tabIndex="0">{text}</pre>{text && <CopyButton value={text} label={copyLabel} />}</div></Side>);
}

// Save a link target (data: or blob: URL) as a file.
export function download(name, url) {
  // Append and remove the link so downloads work consistently across browsers.
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
}
export const downloadText = (name, text) => download(name, "data:text/plain;charset=utf-8," + encodeURIComponent(text));

// Shows a spinner for at least a short moment, and for longer if the work itself is slow.
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (work) => {
    setBusy(true);
    await new Promise((done) => setTimeout(done, 350));
    try { await work(); } finally { setBusy(false); }
  };
  return [busy, run];
}
export function GenButton({ busy, label, disabled, onClick }) {
  return <Button size="sm" className="primary" disabled={disabled || busy} aria-busy={busy} onClick={onClick}>
    {busy ? <LoaderCircle size={16} className="spinner" aria-hidden="true" /> : icon(label)}{label}</Button>;
}

// Centered, labelled preview. The spinner appears briefly whenever "dep" changes.
export function Preview({ dep, children }) {
  const [busy, setBusy] = useState(true);
  useEffect(() => { setBusy(true); const t = setTimeout(() => setBusy(false), 300); return () => clearTimeout(t); }, [dep]);
  return (<Side><figure className="stage"><figcaption>Preview</figcaption>
    <div className={busy ? "loading" : ""}>{children}{busy && <LoaderCircle className="spinner over" aria-label="Loading preview" />}</div></figure></Side>);
}

// Drop zone style file picker. The real input covers it, so click and drag both work.
export function FilePicker({ label, hint, accept, onFile, meta, error }) {
  const [name, setName] = useState("");
  return (<label className="drop"><Upload aria-hidden="true" /><strong>{label}</strong><small>{name || hint}</small>
    {/* Optional upload rules are shown as a secondary line under the drop hint. */}
    {meta && <small className="upload-meta">{meta}</small>}
    {/* Show validation feedback directly below the upload action. */}
    {error && <small className="upload-error" role="alert">{error}</small>}
    <input type="file" accept={accept} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) { setName(f.name); onFile(f); } }} /></label>);
}

// HEX field with eyedropper and square swatches.
const SWATCHES = ["#EEEEF0", "#000000", "#FFFFFF", "#6B7280", "#EF4444", "#F97316", "#FACC15", "#22C55E", "#3B82F6", "#8B5CF6"];
export function ColorPicker({ label, value, onChange }) {
  const ok = /^#[0-9a-f]{6}$/i.test(value);
  return (<div>
    <div className="hexfield"><Field label={label} value={value} maxLength={7} onChange={onChange} />
      <span className="pick"><Pipette size={18} aria-hidden="true" /><input type="color" aria-label={`Pick ${label}`} value={ok ? value.toLowerCase() : "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())} /></span></div>
    {!ok && <em className="error" role="alert">Use #RRGGBB.</em>}
    <div className="swatches">{SWATCHES.map((c) => <button key={c} style={{ background: c }} aria-label={`${label} ${c}`} aria-pressed={value.toUpperCase() === c} onClick={() => onChange(c)} />)}</div>
  </div>);
}
