import { icon } from "../icons.jsx";
// COLOR CONTRAST: WCAG 2.1 checks plus color conversion, harmonies, tints and palette.
import { useState } from "react";
import ImagePick from "./ImagePick.jsx";
import Side from "../Side.jsx";
import { ColorPicker, Field, Output, GenButton, useBusy } from "../ui.jsx";

const valid = (h) => /^#[0-9a-f]{6}$/i.test(h);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
const lum = (h) => rgb(h).map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
// Returns hue (degrees), HSL saturation and lightness, HSV saturation and value (0 to 1).
function hsl(h) {
  const [r, g, b] = rgb(h).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const hue = !d ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  const l = (max + min) / 2;
  return { hue, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l, sv: max ? d / max : 0, v: max };
}
function fromHsl(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return toHex([f(0), f(8), f(4)]);
}
const random = () => toHex([0, 0, 0].map(() => Math.random() * 255));
const pct = (n) => `${Math.round(n * 100)}%`;

const Chips = ({ list, onPick }) => <div className="bar">{list.map((c, i) => <button key={c + i} className="chip" onClick={() => onPick(c)}><i style={{ background: c }} />{c}</button>)}</div>;

export function Contrast() {
  const [fg, setFg] = useState("#7B9CFF"), [bg, setBg] = useState("#12141C"), [tab, setTab] = useState("Contrast");
  const [palette, setPalette] = useState(() => [0, 1, 2, 3, 4].map(random));
  const [busy, run] = useBusy();
  const [target, setTarget] = useState("Foreground"); // which color the next image click sets
  const ok = valid(fg) && valid(bg);
  const [hi, lo] = ok ? [lum(fg), lum(bg)].sort((a, b) => b - a) : [0, 0];
  const ratio = (hi + 0.05) / (lo + 0.05);
  const c = valid(fg) ? hsl(fg) : null;
  const near = [3, 4.5, 7].some((t) => Math.abs(ratio - t) < 0.05); // show more decimals near a pass line
  return (<>
    <div className="bar">{["Contrast", "From image", "Convert", "Harmonies", "Tints & Shades", "Palette"].map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{icon(t)}{t}</button>)}</div>
    <div className="two"><ColorPicker label="Foreground" value={fg} onChange={setFg} /><ColorPicker label="Background" value={bg} onChange={setBg} /></div>
    <div className="bar"><button onClick={() => { setFg(bg); setBg(fg); }}>{icon("Swap colors")}Swap colors</button><button onClick={() => { setFg(random()); setBg(random()); }}>{icon("Random")}Random</button></div>
    {!ok && <p role="alert">Enter colors as #RRGGBB.</p>}
    {tab === "From image" && <>
      <Field label="Next click sets" value={target} onChange={setTarget} options={["Foreground", "Background"]} />
      <ImagePick onPick={(c) => { if (target === "Foreground") { setFg(c); setTarget("Background"); } else { setBg(c); setTarget("Foreground"); } }} />
      <p><small>Click the text, then the area behind it. Zoomed or blurry text edges give lighter values, so click the middle of a letter.</small></p></>}
    {(tab === "Contrast" || tab === "From image") && ok && <Side><div>
      <p className="caption">Preview</p><div className="preview" style={{ color: fg, background: bg }}><strong style={{ fontSize: 24 }}>Large Heading Preview</strong><p style={{ fontSize: 15 }}>Normal body text sample. Add to cart and checkout.</p></div>
      <p role="status">Ratio <strong>{ratio.toFixed(near ? 3 : 2)}:1</strong></p>
      <div className="bar">{[["AA normal", 4.5], ["AA large", 3], ["AAA normal", 7], ["AAA large", 4.5]].map(([l, min]) => <span key={l} className={"badge " + (ratio >= min ? "good" : "bad")}>{l}: {ratio >= min ? "PASS" : "FAIL"} ({min}:1)</span>)}</div>
      <p><small>Standard: W3C WCAG 2.1, <a href="https://www.w3.org/TR/WCAG21/#contrast-minimum" target="_blank" rel="noreferrer">1.4.3 Contrast (Minimum), AA</a> and <a href="https://www.w3.org/TR/WCAG21/#contrast-enhanced" target="_blank" rel="noreferrer">1.4.6 Contrast (Enhanced), AAA</a>.</small></p>
    </div></Side>}
    {tab === "Convert" && c && <Output text={`HEX: ${fg.toUpperCase()}\nRGB: rgb(${rgb(fg).join(", ")})\nHSL: hsl(${Math.round(c.hue)}, ${pct(c.s)}, ${pct(c.l)})\nHSV: hsv(${Math.round(c.hue)}, ${pct(c.sv)}, ${pct(c.v)})`} />}
    {tab === "Harmonies" && c && [["Complementary", [180]], ["Analogous", [-30, 30]], ["Triadic", [120, 240]], ["Split complementary", [150, 210]]].map(([name, turns]) =>
      <div key={name}><p>{name}</p><Chips list={[fg.toUpperCase(), ...turns.map((t) => fromHsl((c.hue + t + 360) % 360, c.s, c.l))]} onPick={setFg} /></div>)}
    {tab === "Tints & Shades" && c && <>{[["Tints", 255], ["Shades", 0]].map(([name, to]) => <div key={name}><p>{name}</p><Chips list={[0.2, 0.4, 0.6, 0.8].map((m) => toHex(rgb(fg).map((v) => v + (to - v) * m)))} onPick={setFg} /></div>)}</>}
    {tab === "Palette" && <><GenButton label="Generate palette" busy={busy} onClick={() => run(() => setPalette(palette.map(random)))} /><Chips list={palette} onPick={setFg} /></>}
  </>);
}
