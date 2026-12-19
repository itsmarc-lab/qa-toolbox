import Side from "../Side.jsx";
import CopyButton from "../CopyButton.jsx";
import { icon } from "../icons.jsx";
import { Eye, EyeOff, Share2 } from "lucide-react";
// QR AND DEEP LINK: builds the content for each type, then draws the QR code as SVG.
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Field, Output, download, ColorPicker, GenButton, Preview, useBusy } from "../ui.jsx";
import { Button } from "@/components/ui/button";

// Fields per type: [key, label, default, dropdown options].
const TYPES = {
  "Link / Deep link": [["url", "URL or app link", "myshop://product"], ["query", "Parameters (a=1&b=2)", "id=123"]],
  Text: [["text", "Text", "Hello"]],
  "Wi-Fi": [["ssid", "Network name", ""], ["pass", "Password", ""], ["sec", "Security", "WPA", ["WPA", "WEP", "nopass"]]],
  Email: [["to", "Email address", ""], ["subject", "Subject", ""], ["body", "Message", ""]],
  Phone: [["phone", "Phone number", ""]],
  SMS: [["phone", "Phone number", ""], ["body", "Message", ""]],
  "Contact (vCard)": [["name", "Full name", ""], ["phone", "Phone", ""], ["to", "Email", ""], ["org", "Company", ""], ["url", "Website", ""]],
  Location: [["lat", "Latitude", "14.5995"], ["lng", "Longitude", "120.9842"]],
};
const wifi = (s) => s.replace(/([\\;,:"])/g, "\\$1"); // characters Wi-Fi codes must escape
// Escape vCard delimiters and line breaks so a field cannot break the record structure.
const card = (s) => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
// HTTP(S) URLs need a host; custom app links only need a valid URI scheme.
const validUri = (s) => {
  if (/^https?:/i.test(s)) {
    try { return !!new URL(s).hostname; } catch { return false; }
  }
  return /^[a-z][a-z\d+.-]*:/i.test(s);
};
// Insert parameters before a fragment so deep-link hashes stay intact.
const appendQuery = (url, query) => {
  const hashAt = url.indexOf("#"), base = hashAt < 0 ? url : url.slice(0, hashAt), hash = hashAt < 0 ? "" : url.slice(hashAt);
  const separator = base.includes("?") ? (/[?&]$/.test(base) ? "" : "&") : "?";
  return base + separator + query + hash;
};

// Turns the form values into the text that the QR code stores.
function build(type, v) {
  if (type === "Text") return v.text;
  if (type === "Wi-Fi") return v.ssid && `WIFI:T:${v.sec};S:${wifi(v.ssid)};${v.sec === "nopass" ? "" : `P:${wifi(v.pass)};`};;`;
  if (type === "Email") return v.to && `mailto:${v.to}?subject=${encodeURIComponent(v.subject)}&body=${encodeURIComponent(v.body)}`;
  if (type === "Phone") return v.phone && `tel:${v.phone}`;
  if (type === "SMS") return v.phone && `SMSTO:${v.phone}:${v.body}`;
  if (type === "Contact (vCard)") return v.name && ["BEGIN:VCARD", "VERSION:3.0", `FN:${card(v.name)}`, `TEL:${card(v.phone)}`, `EMAIL:${card(v.to)}`, `ORG:${card(v.org)}`, `URL:${card(v.url)}`, "END:VCARD"].join("\n");
  if (type === "Location") return v.lat && v.lng && `geo:${v.lat},${v.lng}`;
  const q = new URLSearchParams(v.query).toString();
  return v.url && (q ? appendQuery(v.url, q) : v.url);
}

// Draws the QR matrix as SVG. The three corner squares stay square so phones can find them.
function toSvg(content, { level, margin, size, dots, fg, bg }) {
  const { modules } = QRCode.create(content, { errorCorrectionLevel: level });
  const n = modules.size, total = n + margin * 2;
  let shapes = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!modules.data[y * n + x]) continue;
    const corner = (x < 7 && y < 7) || (x < 7 && y >= n - 7) || (x >= n - 7 && y < 7);
    shapes += dots && !corner ? `<circle cx="${x + margin + 0.5}" cy="${y + margin + 0.5}" r="0.45"/>` : `<rect x="${x + margin}" y="${y + margin}" width="1" height="1"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}"><rect width="${total}" height="${total}" fill="${bg}"/><g fill="${fg}">${shapes}</g></svg>`;
}

export function renderQrPng(src, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not render the QR image.");
        context.drawImage(img, 0, 0, size, size);
        canvas.toBlob((blob) => blob?.type === "image/png" ? resolve(blob) : reject(new Error("Could not create PNG.")), "image/png");
      } catch (error) { reject(error); }
    };
    img.onerror = () => reject(new Error("Could not render the QR image."));
    img.src = src;
  });
}

export function copyQrPng(blob) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Image copying is unavailable. Try touching and holding the QR preview to copy it, or download the PNG. HTTPS or localhost may be required.");
  }
  return navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

export async function shareQrPng(blob) {
  if (typeof navigator.share !== "function" || typeof File === "undefined") {
    throw new Error("Sharing images is unavailable in this browser.");
  }
  const files = [new File([blob], "qr-code.png", { type: "image/png" })];
  if (typeof navigator.canShare === "function" && !navigator.canShare({ files })) {
    throw new Error("Sharing images is unavailable in this browser.");
  }
  try { await navigator.share({ files }); }
  catch (error) {
    if (error?.name !== "AbortError") throw error;
  }
}

export function QrLink() {
  const [type, setType] = useState("Link / Deep link"), [values, setValues] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [o, setO] = useState({ level: "M", margin: "4", size: "512", dots: false, fg: "#000000", bg: "#ffffff" });
  const [error, setError] = useState("");
  const [copyError, setCopyError] = useState(""), [qrPng, setQrPng] = useState(null), [offerShare, setOfferShare] = useState(false);
  const v = Object.fromEntries(TYPES[type].map(([k, , def]) => [k, values[type]?.[k] ?? def]));
  const content = build(type, v) || "";
  const [busy, run] = useBusy();
  // Inline validation per field.
  const check = (k, x) => {
    if (["url", "text", "ssid", "name"].includes(k) && type !== "Contact (vCard)" && !x.trim()) return "This field is required.";
    if (k === "name" && !x.trim()) return "This field is required.";
    if (k === "url" && type === "Link / Deep link" && x.trim() && !validUri(x.trim())) return "Enter a valid URL or app link.";
    if (k === "to" && x ? !/^\S+@\S+\.\S+$/.test(x) : k === "to" && type === "Email") return "Enter a valid email address.";
    if (k === "phone" && (x ? !/^\+?[\d ()-]{5,20}$/.test(x) : type !== "Contact (vCard)")) return "Enter a valid phone number.";
    if (k === "lat" && !(x.trim() !== "" && Math.abs(+x) <= 90)) return "Latitude is -90 to 90.";
    if (k === "lng" && !(x.trim() !== "" && Math.abs(+x) <= 180)) return "Longitude is -180 to 180.";
    return "";
  };
  const validSize = +o.size >= 128 && +o.size <= 2048;
  const validMargin = o.margin !== "" && +o.margin >= 0 && +o.margin <= 10;
  const invalid = TYPES[type].some(([k]) => check(k, v[k])) || !validSize || !validMargin || !/^#[0-9a-f]{6}$/i.test(o.fg) || !/^#[0-9a-f]{6}$/i.test(o.bg);
  const opt = (k) => (x) => setO({ ...o, [k]: x });
  const size = Math.min(2048, Math.max(128, +o.size || 512));
  let svg = "";
  try { if (content) svg = toSvg(content, { ...o, margin: Math.min(10, Math.max(0, +o.margin || 0)), size }); } catch { /* too long */ }
  const src = svg && "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  useEffect(() => {
    let active = true;
    setQrPng(null); setCopyError(""); setOfferShare(false);
    if (src && !invalid) {
      renderQrPng(src, size).then((blob) => {
        if (active) setQrPng({ src, size, blob });
      }).catch(() => {
        if (active) setCopyError("Could not prepare the QR image. Try a smaller size.");
      });
    }
    return () => { active = false; };
  }, [src, size, invalid]);
  const readyPng = qrPng?.src === src && qrPng.size === size ? qrPng.blob : null;
  const canCopyImage = typeof navigator !== "undefined" && typeof navigator.clipboard?.write === "function" && typeof ClipboardItem !== "undefined";
  const canShareImage = typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof File !== "undefined";
  const showShare = canShareImage && (!canCopyImage || offerShare);
  const png = async () => {
    setError("");
    try {
      const blob = readyPng || await renderQrPng(src, size);
      const url = URL.createObjectURL(blob);
      try { download("qr-code.png", url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch {
      setError("Could not render the QR image. Try a smaller size.");
    }
  };
  const copyImage = async () => {
    setCopyError("");
    try { await copyQrPng(readyPng); }
    catch (error) {
      setOfferShare(true);
      setCopyError(canShareImage ? "Could not copy the image. Use Share QR or download the PNG." : error?.name === "NotAllowedError" ? "Clipboard access was denied. Try touching and holding the QR preview to copy it, or download the PNG." : error?.message || "Could not copy the image. Download the PNG instead.");
      throw error;
    }
  };
  const shareImage = async () => {
    setCopyError("");
    try { await shareQrPng(readyPng); }
    catch { setCopyError("Could not share the image. Try touching and holding the QR preview to copy it, or download the PNG."); }
  };
  return (<>
    <Field label="Content type" value={type} onChange={(next) => { setType(next); setShowPassword(false); }} options={Object.keys(TYPES)} />
    {TYPES[type].map(([k, label, , options]) => {
      const field = <Field label={label} type={k === "pass" ? (showPassword ? "text" : "password") : undefined} options={options} value={v[k]} error={check(k, v[k])} onChange={(x) => setValues({ ...values, [type]: { ...values[type], [k]: x } })} />;
      return k === "pass" ? <div key={type + k} className="qr-password">{field}<button type="button" className="qr-password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}</button></div> : <div key={type + k}>{field}</div>;
    })}
    <div className="two">
      <Field label="Error correction (L 7% to H 30%)" value={o.level} onChange={opt("level")} options={["L", "M", "Q", "H"]} />
      <Field label="Quiet zone (modules)" type="number" value={o.margin} onChange={opt("margin")} error={o.margin !== "" && +o.margin >= 0 && +o.margin <= 10 ? "" : "Enter 0 to 10."} />
            <ColorPicker label="Code color" value={o.fg} onChange={opt("fg")} />
      <ColorPicker label="Background color" value={o.bg} onChange={opt("bg")} />
    </div>
    <p>PNG size presets</p>
    <div className="bar">{["256", "512", "1024", "2048"].map((n) => <button key={n} aria-pressed={o.size === n} onClick={() => opt("size")(n)}>{icon("256")}{n} px</button>)}</div>
    <Field label="Custom PNG size (128 to 2048 px)" type="number" value={o.size} onChange={opt("size")} error={+o.size >= 128 && +o.size <= 2048 ? "" : "Enter 128 to 2048."} />
    <label><input type="checkbox" checked={o.dots} onChange={() => setO({ ...o, dots: !o.dots })} /> Round dots</label>
    <p>Keep a dark code on a light background, and test-scan before use.</p>
    <Preview dep={svg}>{svg ? <img src={src} alt="QR code preview" /> : <p role="status">{content ? "Too long for a QR code." : "Fill in the fields to see the code."}</p>}</Preview>
    <Output text={content} copyLabel="Copy link or text" copyText="Copy text">
      {showShare
        ? <Button type="button" variant="outline" size="sm" className="copy" onClick={shareImage} disabled={!svg || !!invalid || !readyPng}><Share2 size={16} aria-hidden="true" />Share QR</Button>
        : <CopyButton label="Copy QR image" action={copyImage} disabled={!svg || !!invalid || !readyPng}>Copy QR</CopyButton>}
    </Output>
    {(copyError || (svg && !invalid && !readyPng)) && <Side><div>
      {svg && !invalid && !readyPng && !copyError && <p className="qr-copy-error" role="status">Preparing QR image...</p>}
      {copyError && <p className="error qr-copy-error" role="alert">{copyError}</p>}</div></Side>}
    <div className="bar"><GenButton className="action-download" label="Download PNG" busy={busy} disabled={!svg || invalid} onClick={() => run(png)} /><button className="action-download" disabled={!svg || invalid} onClick={() => download("qr-code.svg", src)}>{icon("Download SVG")}Download SVG</button></div>
    {error && <p role="alert" className="error">{error}</p>}
  </>);
}
