import CopyButton from "../CopyButton.jsx";
import { icon } from "../icons.jsx";
// TEXT COMPARE: two editors with line numbers, then a highlighted result (diff-checker style).
import { useMemo, useRef, useState } from "react";
import { GenButton, downloadText, useBusy } from "../ui.jsx";
import { buttonVariants } from "@/components/ui/button";
import { FolderOpen } from "lucide-react";

const MAX_FILE_SIZE = 5 * 1048576;
const TEXT_TYPES = new Set(["application/json", "application/xml", "application/javascript", "application/x-yaml", "application/octet-stream"]);
const SEGMENTER = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
const normalize = (s) => s.replace(/\r\n?/g, "\n");

// Longest Common Subsequence of two lists. Returns [mark, leftItem, rightItem]; mark is " ", "-" or "+".
export function lcs(x, y, key = (s) => s) {
  const a = x.map(key), b = y.map(key);
  // Store lengths as 32-bit integers; the full table is needed to reconstruct the same diff.
  const t = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
    t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = [];
  for (let i = 0, j = 0; i < x.length || j < y.length;) {
    if (i < x.length && j < y.length && a[i] === b[j]) out.push([" ", x[i++], y[j++]]);
    else if (i < x.length && (j >= y.length || t[i + 1][j] >= t[i][j + 1])) out.push(["-", x[i++]]);
    else out.push(["+", undefined, y[j++]]);
  }
  return out;
}

// Pairs removed and added lines so an edited line sits on one row.
function toRows(x, y, key) {
  const rows = [];
  let dels = [], adds = [], l = 0, r = 0;
  const flush = () => {
    for (let i = 0; i < Math.max(dels.length, adds.length); i++)
      rows.push({ changed: true, left: dels[i] !== undefined ? [++l, dels[i]] : null, right: adds[i] !== undefined ? [++r, adds[i]] : null });
    dels = []; adds = [];
  };
  for (const [m, a, b] of lcs(x, y, key)) {
    if (m === "-") dels.push(a); else if (m === "+") adds.push(b);
    else { flush(); rows.push({ left: [++l, a], right: [++r, b] }); }
  }
  flush();
  return rows;
}

// Highlights the exact words or characters that differ inside a changed line.
function Parts({ text, other, side, level }) {
  // Cache per-line highlighting so unchanged options do not rerun the character/word LCS.
  const rendered = useMemo(() => {
    if (other === undefined) return text;
    // Unicode segmentation keeps accented characters, CJK, emoji and combining marks intact.
    const split = (s) => level === "Character" ? [...s]
      : SEGMENTER ? [...SEGMENTER.segment(s)].map(({ segment }) => segment)
        : s.split(/(\s+|[^\w\s])/).filter(Boolean);
    const a = split(side === "left" ? text : other), b = split(side === "left" ? other : text);
    if (a.length * b.length > 250000) return text; // very long line: keep line highlight only
    const own = side === "left" ? "-" : "+";
    return lcs(a, b).filter(([m]) => m === " " || m === own).map(([m, l, r], i) => {
      const piece = side === "left" ? l : r;
      return m === own ? <mark key={i}>{piece}</mark> : <span key={i}>{piece}</span>;
    });
  }, [text, other, side, level]);
  return rendered;
}

// Textarea with a line-number gutter that scrolls with it.
function Editor({ label, value, onChange }) {
  const gutter = useRef(null);
  const request = useRef(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Validate, read and guard file loads so stale asynchronous reads cannot overwrite newer selections.
  const load = async (file) => {
    if (!file) return;
    const id = ++request.current;
    setError("");
    setLoading(false);
    if (file.size > MAX_FILE_SIZE) {
      setError("File is over 5 MB.");
      return;
    }
    if (file.type && !file.type.startsWith("text/") && !TEXT_TYPES.has(file.type)) {
      setError("Choose a text file.");
      return;
    }
    setLoading(true);
    try {
      const text = await file.text();
      if (id !== request.current) return;
      if (text.includes("\0")) {
        setError("This file appears to be binary.");
        return;
      }
      onChange(normalize(text));
    } catch {
      if (id === request.current) setError("Could not read this file.");
    } finally {
      if (id === request.current) setLoading(false);
    }
  };
  return (<div className="pane">
    <div className="bar"><strong>{label}</strong>
      <label className={`filebtn ${buttonVariants({ variant: "outline", size: "sm" })}`}><FolderOpen size={16} aria-hidden="true" />Open file<input type="file" accept="text/*,.txt,.csv,.json,.xml,.md,.log,.yaml,.yml,.html,.css,.js,.jsx,.ts,.tsx" onChange={(e) => { load(e.target.files[0]); e.target.value = ""; }} /></label>
      <CopyButton value={value} /></div>
    {loading && <p role="status">Reading file...</p>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="code" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); load(e.dataTransfer.files[0]); } }}>
      <pre ref={gutter} aria-hidden="true">{normalize(value).split("\n").map((_, i) => i + 1).join("\n")}</pre>
      <textarea aria-label={label} wrap="off" spellCheck="false" value={value} onChange={(e) => onChange(e.target.value)} onScroll={(e) => (gutter.current.scrollTop = e.target.scrollTop)} />
    </div>
  </div>);
}

export function Compare() {
  const [a, setA] = useState(""), [b, setB] = useState("");
  const [busy, run] = useBusy();
  const [shown, setShown] = useState(false); // results appear after "Find difference", then stay live
  const [o, setO] = useState({ view: "Split", level: "Word", space: false, caps: false, hide: false });
  const flip = (k) => setO({ ...o, [k]: !o[k] });
  const x = useMemo(() => a ? normalize(a).split("\n") : [], [a]);
  const y = useMemo(() => b ? normalize(b).split("\n") : [], [b]);
  const tooBig = x.length * y.length > 4e6;
  const key = useMemo(() => (s) => { const k = o.space ? s.replace(/\s+/g, "") : s; return o.caps ? k.toLowerCase() : k; }, [o.space, o.caps]);
  // Cache the expensive line comparison and only recompute when inputs or options change.
  const rows = useMemo(() => shown && !tooBig ? toRows(x, y, key) : [], [shown, tooBig, x, y, key]);
  const removed = rows.filter((r) => r.changed && r.left).length, added = rows.filter((r) => r.changed && r.right).length;
  const both = (fn) => { setA(fn(normalize(a))); setB(fn(normalize(b))); }; // text tools act on both sides
  // One side of a row: line number and text.
  const cells = (row, side) => {
    const line = row[side], other = row[side === "left" ? "right" : "left"];
    const tone = row.changed && line ? (side === "left" ? "del" : "add") : "";
    return <><td className={"num " + tone}>{line?.[0]}</td><td className={tone}>{line && <Parts text={line[1]} other={row.changed ? other?.[1] : undefined} side={side} level={o.level} />}</td></>;
  };
  const visible = useMemo(() => o.hide ? rows.filter((r) => r.changed) : rows, [o.hide, rows]);
  // Export a readable unified diff, independent of the currently selected view.
  const diffText = useMemo(() => rows.flatMap((r) => r.changed
    ? [r.left && `- ${r.left[1]}`, r.right && `+ ${r.right[1]}`].filter(Boolean)
    : [`  ${r.left[1]}`]).join("\n"), [rows]);
  return (<>
    <div className="panes"><Editor label="Original text" value={a} onChange={setA} /><Editor label="Changed text" value={b} onChange={setB} /></div>
    <div className="bar">
      <GenButton label="Find difference" busy={busy} disabled={!a && !b} onClick={() => run(() => setShown(true))} />
      <button onClick={() => { setA(b); setB(a); }}>{icon("Swap")}Swap</button>
      <button onClick={() => both((s) => s.toLowerCase())}>{icon("To lowercase")}To lowercase</button>
      <button onClick={() => both((s) => s.split("\n").sort().join("\n"))}>{icon("Sort lines")}Sort lines</button>
      <button onClick={() => both((s) => s.split("\n").map((l) => l.trim()).join("\n"))}>{icon("Trim whitespace")}Trim whitespace</button>
      <button className="action-danger" onClick={() => { setA(""); setB(""); setShown(false); }}>{icon("Clear")}Clear</button>
    </div>
    {tooBig && <p role="alert">Too large: this comparison exceeds 4 million line pairs ({x.length} × {y.length}).</p>}
    {shown && !tooBig && <>
      <div className="bar">
        {["Split", "Unified"].map((v) => <button key={v} aria-pressed={o.view === v} onClick={() => setO({ ...o, view: v })}>{icon(v)}{v}</button>)}
        {["Word", "Character"].map((v) => <button key={v} aria-pressed={o.level === v} onClick={() => setO({ ...o, level: v })}>{icon(v)}{v}</button>)}
        <button aria-pressed={o.space} onClick={() => flip("space")}>{icon("Ignore whitespace")}Ignore whitespace</button>
        <button aria-pressed={o.caps} onClick={() => flip("caps")}>{icon("Ignore case")}Ignore case</button>
        <button aria-pressed={o.hide} onClick={() => flip("hide")}>{icon("Hide unchanged")}Hide unchanged</button>
      </div>
      <p role="status">{removed || added ? <><span className="bad">− {removed} removals</span> · <span className="good">+ {added} additions</span></> : "The two texts match."}</p>
      <p className="caption">Preview</p>
      <div className="bar">
        <CopyButton label="Copy diff" value={diffText} disabled={!diffText} />
        <button className="action-download" disabled={!diffText} onClick={() => downloadText("text-diff.txt", diffText)}>{icon("Download")}Download diff</button>
      </div>
      <div className="scroll"><table className={"diff " + o.view}>
        <caption className="sr-only">Text comparison results</caption>
        <thead><tr>{o.view === "Split" ? <><th>Original line</th><th>Original text</th><th>Changed line</th><th>Changed text</th></> : <><th>Line</th><th>Text</th></>}</tr></thead>
        <tbody>{visible.map((row, i) => o.view === "Split"
        ? <tr key={i}>{cells(row, "left")}{cells(row, "right")}</tr>
        : row.changed
          ? [row.left && <tr key={i + "l"}>{cells(row, "left")}</tr>, row.right && <tr key={i + "r"}>{cells(row, "right")}</tr>]
          : <tr key={i}>{cells(row, "right")}</tr>)}</tbody></table></div>
    </>}
  </>);
}
