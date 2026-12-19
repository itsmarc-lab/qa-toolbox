// Regex tester: JavaScript rules, bounded worker execution, replace preview and match details.
import { useEffect, useState } from "react";
import { Field, Output } from "../ui.jsx";
import CopyButton from "../CopyButton.jsx";
import { icon } from "../icons.jsx";

// Presets carry a recommended pattern, flags and sample text for quick testing.
const PRESETS = {
  Custom: { pattern: "", flags: "g", sample: "" },
  Email: { pattern: "[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}", flags: "gi", sample: "QA: qa.user+1@example.com" },
  URL: { pattern: "https?:\\/\\/[^\\s<>\"'`]+", flags: "gi", sample: "Visit https://example.com/docs?q=1." },
  UUID: { pattern: "[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", flags: "gi", sample: "ID: 123e4567-e89b-12d3-a456-426614174000" },
  Phone: { pattern: "\\+?[0-9][0-9 ()-]{7,}[0-9]", flags: "g", sample: "Call +1 (555) 123-4567" },
  IPv4: { pattern: "(?<!\\d)(?:25[0-5]|2[0-4]\\d|1?\\d{1,2})(?:\\.(?:25[0-5]|2[0-4]\\d|1?\\d{1,2})){3}(?!\\d)", flags: "g", sample: "IPs: 192.168.1.1 and 999.999.999.999" },
};
const MAX_REGEX_TEXT = 250000;
const MAX_REGEX_MATCHES = 1000;

export function validateRegex(pattern, flags) {
  if (!/^(?!.*(.).*\1)[dgimsuvy]*$/.test(flags)) return { flagError: "Use d g i m s u v y, each once.", patternError: "" };
  try { new RegExp("", flags); } catch (e) { return { flagError: e.message, patternError: "" }; }
  try { new RegExp(pattern, flags); } catch (e) { return { flagError: "", patternError: e.message }; }
  return { flagError: "", patternError: "" };
}

export function runRegex({ p, f, t, r, replaceMode, max }) {
  const re = new RegExp(p, f), matches = [], ranges = [];
  let m;
  while (matches.length < max && (m = re.exec(t))) {
    matches.push(m); ranges.push([m.index, m.index + m[0].length]);
    if (!re.global) break;
    if (m[0].length === 0) {
      const i = re.lastIndex, first = t.charCodeAt(i), second = t.charCodeAt(i + 1);
      re.lastIndex += (re.unicode || re.unicodeSets) && first >= 0xd800 && first <= 0xdbff && second >= 0xdc00 && second <= 0xdfff ? 2 : 1;
    }
  }
  const truncated = re.global && matches.length === max && re.exec(t) !== null;
  const lineColumn = (index) => { const lines = t.slice(0, index).split("\n"); return [lines.length, lines.at(-1).length + 1]; };
  const report = matches.map((match, i) => {
    const pos = lineColumn(match.index);
    const captures = match.slice(1).map((v, n) => "  Capture " + (n + 1) + ": " + (v ?? "undefined")).join("\n");
    const named = match.groups ? "\n" + Object.entries(match.groups).map(([k, v]) => "  Named " + k + ": " + (v ?? "undefined")).join("\n") : "";
    const indices = match.indices ? "\n" + match.indices.slice(1).map((range, n) => "  Capture " + (n + 1) + " indices: " + (range ? range.join("-") : "undefined")).join("\n") : "";
    const namedIndices = match.indices?.groups ? "\n" + Object.entries(match.indices.groups).map(([k, range]) => "  Named " + k + " indices: " + (range ? range.join("-") : "undefined")).join("\n") : "";
    return "Match " + (i + 1) + " at " + match.index + " (line " + pos[0] + ", column " + pos[1] + "), length " + match[0].length + ": " + match[0] + (captures ? "\n" + captures : "") + named + indices + namedIndices;
  }).join("\n");
  let out = matches.length + " match(es)" + (truncated ? " (limited)" : "") + "\n" + report;
  if (replaceMode) out += "\n\nReplacement preview:\n" + t.replace(new RegExp(p, f), r);
  const highlighted = ranges.reduceRight((value, [a, b]) => value.slice(0, a) + "⟦" + value.slice(a, b) + "⟧" + value.slice(b), t);
  return { out, highlighted, count: matches.length };
}

export function regexWorkerSource() {
  return `const runRegex = ${runRegex.toString()}; self.onmessage = ({ data }) => {
    try { self.postMessage(runRegex(data)); }
    catch (e) { self.postMessage({ out: e.message, highlighted: data.t, count: 0 }); }
  };`;
}

export function Regex() {
  const [p, setP] = useState("\\d+"), [flags, setFlags] = useState("g"), [text, setText] = useState("Order 123, qty 4");
  const [preset, setPreset] = useState("Custom"), [replace, setReplace] = useState(""), [replaceMode, setReplaceMode] = useState(false);
  const [out, setOut] = useState(""), [highlighted, setHighlighted] = useState(text), [matchCount, setMatchCount] = useState(0);
  const { patternError, flagError } = validateRegex(p, flags);

  // Worker execution keeps catastrophic regex patterns from freezing the page.
  useEffect(() => {
    if (patternError || flagError) {
      setOut(patternError || flagError); setHighlighted(text); setMatchCount(0); return;
    }
    if (text.length > MAX_REGEX_TEXT) {
      setOut(`Test text exceeds ${MAX_REGEX_TEXT.toLocaleString()} characters.`); setHighlighted(text); setMatchCount(0); return;
    }
    const source = regexWorkerSource();
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    const worker = new Worker(url);
    const timer = setTimeout(() => {
      worker.terminate(); URL.revokeObjectURL(url);
      setOut("Regex timed out. Try a simpler pattern."); setHighlighted(text); setMatchCount(0);
    }, 1500);
    worker.onmessage = ({ data }) => {
      clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url);
      setOut(data.out); setHighlighted(data.highlighted); setMatchCount(data.count);
    };
    worker.onerror = () => {
      clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url);
      setOut("Could not run this regex."); setHighlighted(text); setMatchCount(0);
    };
    worker.postMessage({ p, f: flags, t: text, r: replace, replaceMode, max: MAX_REGEX_MATCHES });
    return () => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); };
  }, [p, flags, text, replace, replaceMode, patternError, flagError]);

  const selectPreset = (value) => {
    setPreset(value);
    if (value !== "Custom") {
      setP(PRESETS[value].pattern); setFlags(PRESETS[value].flags); setText(PRESETS[value].sample);
    }
  };
  return (<>
    <Field label="Preset" value={preset} onChange={selectPreset} options={Object.keys(PRESETS)} />
    <Field label="Pattern" value={p} onChange={(value) => { setPreset("Custom"); setP(value); }} error={patternError} />
    <Field label="Flags (d g i m s u v y)" value={flags} onChange={setFlags} error={flagError} />
    <Field area label="Test text" value={text} onChange={setText} />
    <label><input type="checkbox" checked={replaceMode} onChange={() => setReplaceMode(!replaceMode)} /> Replacement preview</label>
    {replaceMode && <Field label="Replacement (supports $1, $&, and named captures)" value={replace} onChange={setReplace} />}
    <p><small>Matches: {matchCount} highlighted · Text limit: {MAX_REGEX_TEXT.toLocaleString()} characters · Match limit: {MAX_REGEX_MATCHES.toLocaleString()}</small></p>
    <pre aria-label="Highlighted test text">{highlighted}</pre>
    <div className="bar"><CopyButton label="Copy result" value={out} /><button className="action-danger" onClick={() => { setP(""); setFlags("g"); setText(""); setReplace(""); setPreset("Custom"); }}>{icon("Clear")}Clear</button></div>
    <Output text={out} />
  </>);
}
