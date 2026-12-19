// JSON FORMATTER: the chosen action and indent decide the output, and export saves exactly that.
import { useRef, useState } from "react";
import { Field, Output, FilePicker, download } from "../ui.jsx";
import { icon } from "../icons.jsx";
import CopyButton from "../CopyButton.jsx";

const SAMPLE = '{"order":1001,"items":[{"sku":"A1","qty":2,"price":99.5}],"paid":true}';
const sortKeys = (v) => Array.isArray(v) ? v.map(sortKeys)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v;
const bytes = (s) => { const n = new Blob([s]).size; return n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`; };
const parse = (s) => { try { return { data: JSON.parse(s) }; } catch (e) { return { error: e.message }; } };

export function Json() {
  const [text, setText] = useState(""), [action, setAction] = useState("Format"), [indent, setIndent] = useState("2 spaces"), [note, setNote] = useState("");
  const uploadRequest = useRef(0);
  const result = parse(text), space = { "2 spaces": 2, "4 spaces": 4, Tab: "\t" }[indent];
  // Escape accepts raw text, while every other action requires valid JSON.
  const invalid = action !== "Escape" && !!result.error;
  const needsString = action === "Unescape" && !!text && !result.error && typeof result.data !== "string";
  const RUN = {
    Format: () => JSON.stringify(result.data, null, space),
    Minify: () => JSON.stringify(result.data),
    "Sort keys": () => JSON.stringify(sortKeys(result.data), null, space),
    Escape: () => JSON.stringify(text),
    Unescape: () => (typeof result.data === "string" ? result.data : ""),
  };
  // Worked out on every change, so the preview never goes stale.
  const out = !text ? "" : action === "Escape" ? RUN.Escape() : result.error ? "" : RUN[action]();
  const change = (v) => { setText(v); setNote(""); };
  const upload = async (file) => {
    const id = ++uploadRequest.current;
    setNote("");
    // Validate file rules before reading, because the input accept attribute can be bypassed.
    if (!/\.json$/i.test(file.name)) return setNote("Invalid file format. Choose a valid .json file.");
    // MIME is checked too, because an image or other file can be renamed with a .json extension.
    if (file.type && file.type !== "application/json" && file.type !== "text/json") return setNote("Invalid file format. Choose a valid .json file.");
    if (file.size > 5 * 1048576) return setNote("File is over 5 MB.");
    try {
      const content = await file.text();
      if (id !== uploadRequest.current) return;
      // Parse the actual content before loading it, preventing renamed image files from entering the editor.
      if (parse(content).error) return setNote("Invalid file format. Choose a valid .json file.");
      change(content);
    } catch {
      if (id === uploadRequest.current) setNote("Could not read the selected file.");
    }
  };
  const save = () => { const url = URL.createObjectURL(new Blob([out], { type: "application/json" })); download(`${action.toLowerCase().replace(" ", "-")}.json`, url); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  return (<>
    <FilePicker label="Upload JSON file" hint="Click or drag a .json file, up to 5 MB" accept=".json,application/json" onFile={upload} error={note} />
    <Field area label="JSON input" value={text} onChange={change} error={text && invalid ? result.error : ""} />
    <p role="status" className="bar">
      <span className={"badge " + (!text ? "" : invalid || needsString ? "bad" : "good")}>{!text ? "Waiting for input" : action === "Escape" ? "Raw text ready" : invalid ? "Invalid JSON" : needsString ? "Needs a quoted JSON string" : "Valid JSON"}</span>
      <span className="badge">Size: {bytes(text)}</span>{out && <span className="badge">Output: {bytes(out)}</span>}
    </p>
    <Field label="Indent" value={indent} onChange={setIndent} options={["2 spaces", "4 spaces", "Tab"]} />
    <div className="bar">{Object.keys(RUN).map((name) => <button key={name} aria-pressed={action === name} onClick={() => setAction(name)}>{icon(name)}{name}</button>)}</div>
    <div className="bar">
      <CopyButton label="Copy result" value={out} disabled={!out} />
      <button className="action-download" disabled={!out} onClick={save}>{icon("Export .json")}Export .json</button>
      <button onClick={() => change(SAMPLE)}>{icon("Sample")}Sample</button>
      <button className="action-danger" onClick={() => change("")}>{icon("Clear")}Clear</button>
    </div>
    {needsString && <p role="alert">Unescape needs a quoted JSON string.</p>}
    <Output text={out} />
  </>);
}
