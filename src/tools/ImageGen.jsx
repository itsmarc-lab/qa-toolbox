// IMAGE GENERATOR: banner-style placeholder with icon, title, description and resolution.
import { useEffect, useRef, useState } from "react";
import { ShoppingCart, ShoppingBag, Package, Tag, Gift, Truck, Store, CreditCard, User, Heart, Star, BadgePercent, LayoutGrid } from "lucide-react";
import { ColorPicker, Field, download, GenButton, Preview, useBusy } from "../ui.jsx";

// How many of each unit make one inch. Pixels do not use DPI.
const PER_INCH = { in: 1, cm: 2.54, mm: 25.4 };
const toPx = (v, unit, dpi) => Math.round(unit === "px" ? +v : (+v / PER_INCH[unit]) * dpi);
const fromPx = (px, unit, dpi) => String(unit === "px" ? Math.round(px) : +((px / dpi) * PER_INCH[unit]).toFixed(2));
const FORMATS = ["PNG", "JPG", "WEBP", "GIF", "BMP"];
const SIZES = ["1500x864 px", "1024x1024 px", "1284x2778 px", "1000x1000 px"];
const GRADIENTS = [["#3B82F6", "#8B5CF6"], ["#F97316", "#EF4444"], ["#22C55E", "#0D9488"], ["#FACC15", "#F97316"], ["#1F2937", "#6B7280"], ["#EC4899", "#8B5CF6"]];
// "Image" is the built-in drawing; the others reuse the shapes of the app's icon set.
const ICONS = { Image: null, "Shopping cart": ShoppingCart, "Shopping bag": ShoppingBag, "Product box": Package, "Price tag": Tag, "Sale / discount": BadgePercent, Gift, "Delivery truck": Truck, Store, "Payment card": CreditCard, "User profile": User, "Wishlist heart": Heart, "Rating star": Star, Category: LayoutGrid };

// Draws an icon's SVG shapes on the canvas. Icons are designed on a 24 × 24 grid.
function drawSvg(x, svg, top) {
  x.save(); x.translate(-131, top); x.scale(262 / 24, 262 / 24); x.lineWidth = 1.7;
  for (const el of svg.children) {
    const n = (name) => Number(el.getAttribute(name) ?? 0);
    const p = new Path2D(el.getAttribute("d") ?? "");
    if (el.tagName === "circle") p.arc(n("cx"), n("cy"), n("r"), 0, Math.PI * 2);
    if (el.tagName === "rect") p.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx"));
    if (el.tagName === "line") { p.moveTo(n("x1"), n("y1")); p.lineTo(n("x2"), n("y2")); }
    if (el.tagName === "polyline" || el.tagName === "polygon") {
      const v = el.getAttribute("points").trim().split(/[\s,]+/).map(Number);
      p.moveTo(v[0], v[1]); for (let i = 2; i < v.length; i += 2) p.lineTo(v[i], v[i + 1]);
      if (el.tagName === "polygon") p.closePath();
    }
    // Lucide shapes use fill="none" for outline icons. Fill them so generated previews stay solid.
    x.stroke(p);
  }
  x.restore();
}

const FONT = "system-ui, sans-serif";

// Splits text into lines that fit maxWidth. Line breaks typed by the user are kept.
function wrap(x, text, maxWidth) {
  return text.trim() ? text.trim().split("\n").flatMap((para) => {
    const lines = [""];
    for (const word of para.split(/\s+/)) {
      const last = lines[lines.length - 1], next = last ? `${last} ${word}` : word;
      if (last && x.measureText(next).width > maxWidth) lines.push(word); else lines[lines.length - 1] = next;
    }
    return lines;
  }) : [];
}

// Draws the whole banner. Layout is designed in "design units", then scaled to fit any size.
function draw(canvas, { w, h, bg, bg2, gradient, angle, title, desc, showSize, svg }) {
  canvas.width = w; canvas.height = h;
  const x = canvas.getContext("2d");
  if (gradient) {
    const g = x.createLinearGradient(0, 0, angle === "Top to bottom" ? 0 : w, angle === "Left to right" ? 0 : h);
    g.addColorStop(0, bg); g.addColorStop(1, bg2); x.fillStyle = g;
  } else x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  // Ink: pick black or white by its WORST contrast across the background colors.
  const lum = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const stops = gradient ? [bg, bg2] : [bg];
  const worst = (ink) => Math.min(...stops.map((c) => { const [hi, lo] = [lum(c), lum(ink)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); }));
  const light = worst("#111111") >= worst("#ffffff");
  const ink = light ? "#111111" : "#ffffff", soft = light ? "#111111" : "#ffffff";
  const halo = worst(ink) < 4.5; // mixed backgrounds get an outline behind the text

  x.font = `bold 76px ${FONT}`; const head = wrap(x, title, 900);
  x.font = `42px ${FONT}`; const body = wrap(x, desc, 900);
  const height = 262 + (head.length ? 50 + head.length * 86 : 0) + (body.length ? 16 + body.length * 54 : 0) + (showSize ? 110 : 0);
  let k = Math.min(w / 960, h / (height + 160));
  const tiny = k < 0.15; // text would be unreadable, so draw only the icon
  if (tiny) k = Math.min(w / 380, h / 320);
  x.translate(w / 2, h / 2); x.scale(k, k);
  let y = -(tiny ? 262 : height) / 2;

  // Icon: rounded frame, sun and two mountains
  x.strokeStyle = x.fillStyle = soft; x.lineWidth = 20; x.lineJoin = x.lineCap = "round";
  if (svg) drawSvg(x, svg, y);
  else {
    x.beginPath(); x.roundRect(-151, y + 10, 302, 242, 30); x.stroke();
    x.beginPath(); x.arc(74, y + 78, 30, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(-145, y + 210); x.lineTo(-40, y + 120); x.lineTo(32, y + 184);
    x.moveTo(0, y + 222); x.lineTo(81, y + 150); x.lineTo(145, y + 207); x.stroke();
  }
  y += 262;
  if (tiny) return;

  // Centered text; the last argument of fillText squeezes very long words to fit.
  x.textAlign = "center"; x.textBaseline = "middle";
  const write = (lines, font, step) => { x.font = font; x.fillStyle = ink; lines.forEach((t) => { if (halo) { x.lineWidth = 6; x.strokeStyle = light ? "#fff" : "#000"; x.strokeText(t, 0, y + step / 2, 920); } x.fillText(t, 0, y + step / 2, 920); y += step; }); };
  if (head.length) { y += 50; write(head, `bold 76px ${FONT}`, 86); }
  if (body.length) { y += 16; write(body, `42px ${FONT}`, 54); }

  if (showSize) { // rounded "Resolution" label
    const label = `Resolution: ${w} × ${h} px`;
    x.font = `36px ${FONT}`;
    const half = x.measureText(label).width / 2 + 50;
    x.fillStyle = light ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.14)";
    x.beginPath(); x.roundRect(-half, y + 34, half * 2, 76, 34); x.fill();
    x.fillStyle = ink; x.fillText(label, 0, y + 72);
  }
}

// Builds a 24-bit BMP file by hand, because browsers cannot export BMP.
function toBmp(c) {
  const { width: w, height: h } = c, px = c.getContext("2d").getImageData(0, 0, w, h).data;
  const row = Math.ceil((w * 3) / 4) * 4; // each row is padded to 4 bytes
  const out = new DataView(new ArrayBuffer(54 + row * h));
  out.setUint16(0, 0x424d); out.setUint32(2, out.byteLength, true); out.setUint32(10, 54, true);
  out.setUint32(14, 40, true); out.setInt32(18, w, true); out.setInt32(22, h, true);
  out.setUint16(26, 1, true); out.setUint16(28, 24, true); out.setUint32(34, row * h, true);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = ((h - 1 - y) * w + x) * 4, to = 54 + y * row + x * 3; // bottom-up, blue-green-red
    out.setUint8(to, px[from + 2]); out.setUint8(to + 1, px[from + 1]); out.setUint8(to + 2, px[from]);
  }
  return new Blob([out], { type: "image/bmp" });
}

// GIF is limited to 256 colors.
export async function toGif(c) {
  const { width: w, height: h } = c, { data } = c.getContext("2d").getImageData(0, 0, w, h);
  // GIF encoding is loaded only when selected; other formats use browser canvas APIs.
  const module = await import("gifenc");
  const { GIFEncoder, quantize, applyPalette } = module.default ?? module;
  const palette = quantize(data, 256), gif = GIFEncoder();
  gif.writeFrame(applyPalette(data, palette), w, h, { palette });
  gif.finish();
  return new Blob([gif.bytes()], { type: "image/gif" });
}

export function ImageGen() {
  const [unit, setUnit] = useState("px"), [dpi, setDpi] = useState("300");
  const [width, setWidth] = useState("1500"), [height, setHeight] = useState("864");
  const [hex, setHex] = useState("#EEEEF0"), [bg, setBg] = useState("#EEEEF0"); // typed text / last valid color
  const [title, setTitle] = useState("IMAGE TITLE");
  const [desc, setDesc] = useState("This is the image Description\nIt appears below the title.");
  const [showSize, setShowSize] = useState(true);
  const [type, setType] = useState("PNG"), [error, setError] = useState("");
  const [size, setSize] = useState(""), [sizeUnit, setSizeUnit] = useState("MB"); // empty = natural size
  const [fill, setFill] = useState("Solid"), [bg2, setBg2] = useState("#8B5CF6"), [angle, setAngle] = useState("Diagonal");
  const gradient = fill === "Gradient";
  const [preset, setPreset] = useState("1500x864 px");
  const [iconName, setIcon] = useState("Image"), iconRef = useRef(null), Chosen = ICONS[iconName];
  const ref = useRef(null);
  const [busy, run] = useBusy();
  const w = toPx(width, unit, +dpi), h = toPx(height, unit, +dpi);
  const valid = [w, h].every((n) => n >= 1 && n <= 8000);
  useEffect(() => { if (valid) draw(ref.current, { w, h, bg, bg2: /^#[0-9a-f]{6}$/i.test(bg2) ? bg2 : bg, gradient, angle, title, desc, showSize, svg: iconRef.current?.querySelector("svg") }); }, [iconName, w, h, valid, bg, bg2, gradient, angle, title, desc, showSize]);

  // Accept "#RRGGBB" with or without "#"; keep the last valid color while typing.
  const typeColor = (v) => { setHex(v); const m = v.trim().match(/^#?([0-9a-f]{6})$/i); if (m) setBg("#" + m[1].toUpperCase()); };
  // Changing unit converts the numbers so the pixel size stays the same.
  const changeUnit = (u) => { setWidth(fromPx(w, u, +dpi || 300)); setHeight(fromPx(h, u, +dpi || 300)); setUnit(u); };

  const save = async () => {
    setError("");
    const name = `${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "test"}-${w}x${h}.${type.toLowerCase()}`;
    const send = (blob) => {
      // Some browsers silently return PNG when they cannot write the chosen type.
      const want = `image/${type === "JPG" ? "jpeg" : type.toLowerCase()}`;
      if (!blob || blob.type !== want) return setError(`This browser cannot export ${type} at this size. Try PNG.`);
      // Target size: add empty bytes after the image data until the file is exactly that big.
      const target = Math.round(+size * (sizeUnit === "MB" ? 1048576 : 1024));
      if (size && !(target > 0 && target <= 100 * 1048576)) return setError("File size must be above 0 and at most 100 MB.");
      if (size && target < blob.size) return setError(`This image is already ${(blob.size / 1024).toFixed(1)} KB. Enter a larger size or reduce the dimensions.`);
      const file = size ? new Blob([blob, new Uint8Array(target - blob.size)], { type: blob.type }) : blob;
      const url = URL.createObjectURL(file);
      download(name, url); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    try {
      if (type === "BMP") send(toBmp(ref.current));
      else if (type === "GIF") send(await toGif(ref.current));
      else await new Promise((resolve) => ref.current.toBlob((blob) => { send(blob); resolve(); }, `image/${type === "JPG" ? "jpeg" : type.toLowerCase()}`, 0.92));
    } catch { setError("Export failed. Try a smaller size."); }
  };

  return (<>
    <Field label="Size preset" value={preset} options={["Custom", ...SIZES]}
      onChange={(v) => { setPreset(v); if (v === "Custom") return; const [a, b] = v.replace(" px", "").split("x"); setUnit("px"); setWidth(a); setHeight(b); }} />
    <Field label="Unit" value={unit} onChange={(v) => { setPreset("Custom"); changeUnit(v); }} options={["px", "in", "cm", "mm"]} />
    <Field label={`Width (${unit})`} type="number" value={width} onChange={(v) => { setPreset("Custom"); setWidth(v); }} error={w >= 1 && w <= 8000 ? "" : "Width must be 1 to 8000 px."} />
    <Field label={`Height (${unit})`} type="number" value={height} onChange={(v) => { setPreset("Custom"); setHeight(v); }} error={h >= 1 && h <= 8000 ? "" : "Height must be 1 to 8000 px."} />
    {unit !== "px" && <Field label="DPI (dots per inch)" type="number" value={dpi} onChange={setDpi} error={+dpi > 0 ? "" : "Enter a DPI above 0."} />}
    {!valid && <p role="alert">Each side must be 1 to 8000 px (now {w || 0} × {h || 0}).</p>}
    <Field label="Background style" value={fill} onChange={setFill} options={["Solid", "Gradient"]} />
    {gradient && <><div className="bar">{GRADIENTS.map(([a, b]) => <button key={a + b} className="grad" aria-label={`Gradient ${a} to ${b}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} onClick={() => { typeColor(a); setBg2(b); }} />)}</div>
      <Field label="Gradient direction" value={angle} onChange={setAngle} options={["Diagonal", "Top to bottom", "Left to right"]} /></>}
    <ColorPicker label={gradient ? "Start color" : "Background HEX"} value={hex} onChange={typeColor} />
    {gradient && <ColorPicker label="End color" value={bg2} onChange={setBg2} />}
    <Field label="Icon" value={iconName} onChange={setIcon} options={Object.keys(ICONS)} />
    <span ref={iconRef} hidden>{Chosen && <Chosen />}</span>
    <Field label="Title" value={title} placeholder="IMAGE PLACEHOLDER" onChange={setTitle} maxLength={60} />
    <Field label="Description" area value={desc} placeholder="This is a default image." onChange={setDesc} maxLength={240} />
    <label><input type="checkbox" checked={showSize} onChange={() => setShowSize(!showSize)} /> Show resolution</label>
    <Field label="Format" value={type} onChange={setType} options={FORMATS} />
    <div className="two"><Field label="Exact file size (optional)" type="number" min="0" value={size} onChange={setSize} error={size === "" || (+size > 0 && +size * (sizeUnit === "MB" ? 1024 : 1) <= 102400) ? "" : "Above 0, up to 100 MB."} />
      <Field label="Size unit" value={sizeUnit} onChange={setSizeUnit} options={["KB", "MB"]} /></div>
    <Preview dep={[w, h, bg, bg2, fill, angle, title, desc, showSize, iconName].join("|")}><canvas ref={ref} role="img" aria-label={`Preview: ${title}`} /></Preview>
    {error && <p role="alert">{error}</p>}
    <GenButton className="action-download" label="Download" busy={busy} disabled={!valid} onClick={() => run(save)} />
  </>);
}
