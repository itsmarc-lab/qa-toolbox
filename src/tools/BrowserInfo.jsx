import CopyButton from "../CopyButton.jsx";
// BROWSER INFO: details about the current browser and device, ready to paste into a bug report.
import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { Output, downloadText } from "../ui.jsx";
import { icon } from "../icons.jsx";

const yes = (v) => (v ? "Yes" : "No");
const UNKNOWN = "Not reported";
const media = (q) => window.matchMedia(q).matches;
// Convert only finite positive values so unavailable or zero estimates stay explicit.
const estimate = (v, unit) => typeof v === "number" && v > 0 ? `${v} ${unit}` : UNKNOWN;

// Name and version from the user agent text. Order matters: most browsers also claim to be Chrome or Safari.
function fromAgent(ua) {
  const rules = [["Edge", /(?:Edg|EdgA|EdgiOS)\/([\d.]+)/], ["Opera", /OPR\/([\d.]+)/], ["Samsung Internet", /SamsungBrowser\/([\d.]+)/], ["Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/], ["Chrome", /(?:Chrome|CriOS)\/([\d.]+)/], ["Safari", /Version\/([\d.]+).*Safari/]];
  const [name, re] = rules.find(([, r]) => r.test(ua)) ?? ["Unknown", /$^/];
  const os = [["Android", /Android ([\d.]+)/], ["iOS / iPadOS", /(?:iPhone|CPU) OS ([\d_]+)/], ["Windows", /Windows NT ([\d.]+)/], ["macOS", /Mac OS X ([\d_.]+)/], ["ChromeOS", /CrOS \S+ ([\d.]+)/], ["Linux", /Linux()/]].find(([, r]) => r.test(ua));
  return { name, version: ua.match(re)?.[1] ?? UNKNOWN, os: os ? `${os[0]} ${(ua.match(os[1])[1] || "").replace(/_/g, ".")}`.trim() : UNKNOWN };
}

async function collect() {
  const n = navigator, ua = n.userAgent, info = fromAgent(ua);
  let { version, os } = info, arch = UNKNOWN, model = UNKNOWN;
  // Chromium browsers give more exact values than the user agent.
  try {
    const d = await n.userAgentData.getHighEntropyValues(["fullVersionList", "platformVersion", "architecture", "bitness", "model"]);
    const brands = Array.isArray(d.fullVersionList) ? d.fullVersionList : [];
    const brand = brands.find((b) => b.brand.includes(info.name)) ?? brands.find((b) => b.brand === "Chromium");
    if (brand) version = brand.version;
    const major = parseInt(d.platformVersion, 10);
    // High-entropy platform values are more precise than the user-agent string.
    os = d.platform === "Windows" && Number.isFinite(major) ? `Windows ${major >= 13 ? "11" : "10 or earlier"}`
      : d.platform && d.platformVersion ? `${d.platform} ${d.platformVersion}` : d.platform || os;
    if (d.architecture) arch = `${d.architecture} ${d.bitness}-bit`;
    model = d.model || UNKNOWN;
  } catch { /* not supported: keep user agent values */ }
  const engine = /Firefox\//.test(ua) ? "Gecko" : /Chrome\//.test(ua) ? "Blink" : /AppleWebKit/.test(ua) ? "WebKit" : UNKNOWN;
  const type = /iPad|Tablet/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "Tablet" : /Mobi|iPhone/.test(ua) ? "Mobile" : "Desktop";
  let storage = UNKNOWN;
  try {
    const s = await n.storage.estimate(), usage = Number(s.usage), quota = Number(s.quota);
    // Avoid NaN when a browser reports missing or zero quota values.
    if (Number.isFinite(usage) && Number.isFinite(quota) && quota > 0) storage = `${(usage / 1048576).toFixed(1)} MB used of ${(quota / 1073741824).toFixed(1)} GB`;
  } catch { /* not supported */ }
  let saved = false;
  try { localStorage.setItem("qa-probe", "1"); localStorage.removeItem("qa-probe"); saved = true; } catch { /* blocked */ }
  const c = n.connection;
  const vv = window.visualViewport;
  const orientation = screen.orientation;
  // WebGL can be disabled by policy or unavailable in privacy modes.
  const webgl = () => {
    try { return !!document.createElement("canvas").getContext("webgl"); } catch { return false; }
  };
  const permission = async (name) => {
    try { return (await n.permissions.query({ name })).state; } catch { return UNKNOWN; }
  };
  // Permission queries are optional and can be blocked by browser policy.
  const [clipboardPermission, notificationPermission, geolocationPermission] = n.permissions?.query
    ? await Promise.all([permission("clipboard-read"), permission("notifications"), permission("geolocation")])
    : [UNKNOWN, UNKNOWN, UNKNOWN];

  return {
    Browser: { Name: info.name, Version: version, Engine: engine, Platform: n.userAgentData?.platform || n.platform || UNKNOWN, Mobile: typeof n.userAgentData?.mobile === "boolean" ? yes(n.userAgentData.mobile) : UNKNOWN, "PDF viewer": typeof n.pdfViewerEnabled === "boolean" ? yes(n.pdfViewerEnabled) : UNKNOWN, "Automation detected": yes(n.webdriver), "Global Privacy Control": typeof n.globalPrivacyControl === "boolean" ? yes(n.globalPrivacyControl) : UNKNOWN, "Cookies enabled": yes(n.cookieEnabled), "Local storage": yes(saved), "User agent": ua },
    "Device and OS": { "Operating system": os, "Device type": type, Model: model, Architecture: arch, "CPU threads": n.hardwareConcurrency ?? UNKNOWN, "Memory (approx.)": n.deviceMemory ? `${n.deviceMemory} GB` : UNKNOWN, "Touch points": n.maxTouchPoints ?? UNKNOWN },
    Display: { "Screen size": `${screen.width} × ${screen.height}`, "Available screen size": `${screen.availWidth} × ${screen.availHeight}`, "Viewport size": `${innerWidth} × ${innerHeight}`, "Visual viewport": vv ? `${vv.width} × ${vv.height} @ ${vv.scale}x` : UNKNOWN, "Pixel ratio": devicePixelRatio, "Color depth": `${screen.colorDepth}-bit`, Orientation: orientation?.type || (innerWidth > innerHeight ? "landscape" : "portrait"), "Orientation angle": typeof orientation?.angle === "number" ? `${orientation.angle}°` : UNKNOWN, "Color scheme": media("(prefers-color-scheme: dark)") ? "Dark" : "Light", "Contrast preference": media("(prefers-contrast: more)") ? "More" : "No preference", "Forced colors": media("(forced-colors: active)") ? "Active" : "None", "Reduced motion": yes(media("(prefers-reduced-motion: reduce)")), "Hover capability": media("(hover: hover)") ? "Available" : "Not available", "Primary pointer": media("(pointer: fine)") ? "Fine" : media("(pointer: coarse)") ? "Coarse" : "None", "Input": media("(pointer: coarse)") ? "Touch" : "Mouse or trackpad" },
    "Language and time": { Language: n.language, "All languages": n.languages?.join(", ") || UNKNOWN, Locale: Intl.DateTimeFormat().resolvedOptions().locale, "Time zone": Intl.DateTimeFormat().resolvedOptions().timeZone, "UTC offset": `UTC${new Date().getTimezoneOffset() <= 0 ? "+" : "-"}${String(Math.floor(Math.abs(new Date().getTimezoneOffset()) / 60)).padStart(2, "0")}:${String(Math.abs(new Date().getTimezoneOffset()) % 60).padStart(2, "0")}`, "Local time": new Date().toLocaleString() },
    Network: { Online: yes(n.onLine), "Connection type": c?.type ?? UNKNOWN, "Connection estimate": c?.effectiveType ?? UNKNOWN, "Downlink (estimate)": estimate(c?.downlink, "Mbps"), "Round-trip time": estimate(c?.rtt, "ms"), "Data saver": c ? yes(c.saveData) : UNKNOWN },
    Support: { "Secure context": yes(isSecureContext), "Service worker": yes("serviceWorker" in n), "Service worker active": yes(n.serviceWorker?.controller), WebGL: yes(webgl()), IndexedDB: yes("indexedDB" in window), WebAssembly: yes("WebAssembly" in window), WebAuthn: yes("PublicKeyCredential" in window), "Web Share": yes("share" in n), Clipboard: yes(n.clipboard), "Clipboard permission": clipboardPermission, Geolocation: yes("geolocation" in n), "Geolocation permission": geolocationPermission, Notifications: yes("Notification" in window), "Notification permission": notificationPermission, "Touch events": yes("ontouchstart" in window), Storage: storage },
  };
}

export function BrowserInfo() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  // Refreshes when the window, orientation or connection changes.
  useEffect(() => {
    let live = true, timer;
    const read = () => {
      clearTimeout(timer);
      timer = setTimeout(() => collect().then((d) => {
        if (live) { setError(""); setData(d); }
      }).catch((e) => live && setError(e.message)), 150);
    };
    const events = ["resize", "online", "offline", "languagechange"];
    const connection = navigator.connection;
    read();
    events.forEach((e) => addEventListener(e, read));
    // Connection changes update network estimates without requiring a page reload.
    connection?.addEventListener?.("change", read);
    return () => { live = false; clearTimeout(timer); events.forEach((e) => removeEventListener(e, read)); connection?.removeEventListener?.("change", read); };
  }, []);
  if (error) return <p role="alert" className="error">Could not read browser details: {error}</p>;
  if (!data) return <p role="status">Reading browser details...</p>;

  const b = data.Browser, dev = data["Device and OS"], view = data.Display;
  const summary = [`Browser: ${b.Name} ${b.Version} (${b.Engine})`, `OS: ${dev["Operating system"]}`, `Device: ${dev["Device type"]}`, `Viewport: ${view["Viewport size"]} @${view["Pixel ratio"]}x`, `Screen: ${view["Screen size"]}`, `Language: ${data["Language and time"].Language}`, `Time zone: ${data["Language and time"]["Time zone"]}`].join("\n");
  const full = Object.entries(data).map(([title, rows]) => `[${title}]\n` + Object.entries(rows).map(([k, v]) => `${k}: ${v}`).join("\n")).join("\n\n");
  return (<>
    <div className="bar">
      <CopyButton label="Copy summary" value={summary} />
      <CopyButton label="Copy all" value={full} />
      <button className="action-download" onClick={() => downloadText("browser-info.txt", full)}>{icon("Download")}Download</button>
    </div>
    <Output text={summary} />
    <div className="cols">{Object.entries(data).map(([title, rows]) => <section key={title}><h3>{title}</h3>
      <dl className="facts">{Object.entries(rows).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>)}</div>
    <p className="browser-info-note"><Info size={16} aria-hidden="true" /><span>Some browsers hide or freeze details, especially on iPhone and Mac. Check the real OS version on the device.</span></p>
  </>);
}
