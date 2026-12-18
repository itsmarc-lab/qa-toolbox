import CopyButton from "../CopyButton.jsx";
import { icon } from "../icons.jsx";
// TIMESTAMP CONVERTER: Unix epoch <-> readable date.
import { useEffect, useState } from "react";
import { Field, Output } from "../ui.jsx";

const nowSec = () => Math.floor(Date.now() / 1000);
// The number of digits tells the unit: divide to get milliseconds.
const unit = (s) => { const n = s.replace("-", "").length; return n >= 18 ? ["nanoseconds", 1e6] : n >= 15 ? ["microseconds", 1e3] : n >= 12 ? ["milliseconds", 1] : ["seconds", 0.001]; };
function relative(ms) {
  const s = Math.round((ms - Date.now()) / 1000), f = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [name, size] of [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]])
    if (Math.abs(s) >= size) return f.format(Math.round(s / size), name);
  return f.format(s, "second");
}
function describe(d) {
  if (Number.isNaN(d.getTime())) return "Invalid value";
  return `UTC: ${d.toUTCString()}\nISO 8601: ${d.toISOString()}\nRFC 2822: ${d.toUTCString().replace("GMT", "+0000")}\nLocal: ${d.toLocaleString()}\nPhilippines: ${d.toLocaleString("en-PH", { timeZone: "Asia/Manila" })}\nRelative: ${relative(d.getTime())}\nSeconds: ${Math.floor(d / 1000)}\nMilliseconds: ${d.getTime()}`;
}

export function Timestamp() {
  const [live, setLive] = useState(nowSec), [ts, setTs] = useState(() => String(nowSec())), [human, setHuman] = useState("");
  useEffect(() => { const t = setInterval(() => setLive(nowSec()), 1000); return () => clearInterval(t); }, []);
  const valid = /^-?\d+$/.test(ts.trim()), [name, divide] = unit(ts.trim());
  const date = new Date(valid ? Number(ts) / divide : NaN);
  // Adjust buttons shift the current value and keep it in seconds.
  const shift = (sec) => valid && !Number.isNaN(date.getTime()) && setTs(String(Math.floor(date / 1000) + sec));
  return (<>
    <p>Live Unix epoch: <strong>{live}</strong></p>
    <div className="bar"><button onClick={() => setTs(String(nowSec()))}>{icon("Use current time")}Use current time</button>
      <CopyButton label="Copy ISO 8601" disabled={Number.isNaN(date.getTime())} value={() => date.toISOString()} /></div>
    <Field label={`Unix timestamp${valid ? ` (${name})` : ""}`} value={ts} onChange={setTs} error={valid ? "" : "Digits only."} inputMode="numeric" />
    <div className="bar">{[["-1 day", -86400], ["+1 hour", 3600], ["+1 day", 86400], ["+7 days", 604800]].map(([l, s]) => <button key={l} onClick={() => shift(s)}>{icon(l)}{l}</button>)}</div>
    <Output text={describe(date)} />
    <Field label="Human date or ISO string to timestamp" value={human} onChange={setHuman} error={human && Number.isNaN(new Date(human).getTime()) ? "Unrecognized date." : ""} placeholder="2026-12-16T10:00:00+08:00" />
    {human && <Output text={describe(new Date(human))} />}
  </>);
}
