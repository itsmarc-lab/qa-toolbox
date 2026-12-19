// App shell: header, home grid, tool pages, settings and footer.
import { lazy, useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { Blocks, MonitorSmartphone, Globe, Braces, Database, Image, Bug, QrCode, FileDiff, FileCheck as FileIcon, Clock, Regex as RegexIcon, Palette, Binary, ListChecks, Calculator, Images, Moon, Sun, Settings, Search, Pipette, LayoutGrid, List, Star, ArrowLeft } from "lucide-react";
import { useStored } from "./ui.jsx";
import Info from "./Info.jsx";
import { describe } from "./help.js";
import Footer from "./Footer.jsx";
import { Slot } from "./Side.jsx";
import Loader from "./Skeleton.jsx";
import Panel, { DEFAULTS } from "./Settings.jsx";
import Offline from "./Offline.jsx";
import { Button } from "@/components/ui/button";
const DataGen = lazy(() => import("./tools/generate.jsx").then((m) => ({ default: m.DataGen })));
const Json = lazy(() => import("./tools/JsonTool.jsx").then((m) => ({ default: m.Json })));
const BugReport = lazy(() => import("./tools/BugReport.jsx").then((m) => ({ default: m.BugReport })));
const QrLink = lazy(() => import("./tools/QrTool.jsx").then((m) => ({ default: m.QrLink })));
const ImageGen = lazy(() => import("./tools/ImageGen.jsx").then((m) => ({ default: m.ImageGen })));
const FileCheck = lazy(() => import("./tools/FileCheck.jsx").then((m) => ({ default: m.FileCheck })));
const Regex = lazy(() => import("./tools/Regex.jsx").then((m) => ({ default: m.Regex })));
const Compare = lazy(() => import("./tools/TextDiff.jsx").then((m) => ({ default: m.Compare })));
const Contrast = lazy(() => import("./tools/Contrast.jsx").then((m) => ({ default: m.Contrast })));
const Timestamp = lazy(() => import("./tools/Timestamp.jsx").then((m) => ({ default: m.Timestamp })));
const Encoder = lazy(() => import("./tools/Encoder.jsx").then((m) => ({ default: m.Encoder })));
const BrowserInfo = lazy(() => import("./tools/BrowserInfo.jsx").then((m) => ({ default: m.BrowserInfo })));
const ColorPick = lazy(() => import("./tools/ColorPickPage.jsx").then((m) => ({ default: m.ColorPick })));
const TimeZone = lazy(() => import("./tools/TimeZone.jsx").then((m) => ({ default: m.TimeZone })));
const Checklist = lazy(() => import("./tools/Checklist.jsx").then((m) => ({ default: m.Checklist })));
const Price = lazy(() => import("./tools/Price.jsx").then((m) => ({ default: m.Price })));
const ScreenshotStitch = lazy(() => import("./tools/ScreenshotStitch.jsx").then((m) => ({ default: m.default })));

const validPins = (value) => Array.isArray(value) && value.every((id) => typeof id === "string");
const validView = (value) => value === "grid" || value === "list";
const validTheme = (value) => value === "" || value === "light" || value === "dark";
const validSettings = (value) => value && typeof value === "object" && !Array.isArray(value)
  && (value.size === undefined || [100, 115, 130].includes(value.size))
  && (value.accent === undefined || ["indigo", "blue", "cyan", "teal", "emerald", "green", "orange", "red", "pink", "purple", "violet", "rose"].includes(value.accent))
  && ["contrast", "font", "links", "motion"].every((key) => value[key] === undefined || typeof value[key] === "boolean");

// Tool list, in the order of the design: [url, name, icon, icon color, component].
const TOOLS = [
  ["stitch", "Screenshot Stitcher", Images, "#f59e0b", ScreenshotStitch],
  ["image", "Image Generator", Image, "#f5bd3f", ImageGen],
  ["picker", "Image Color Picker", Pipette, "#e879f9", ColorPick],
  ["contrast", "Color Contrast", Palette, "#f17ab4", Contrast],
  ["data", "Data Generator", Database, "#4fd69c", DataGen],
  ["timezone", "Time Zone Converter", Globe, "#4fd69c", TimeZone],
  ["browser", "Browser Info", MonitorSmartphone, "#ff8a65", BrowserInfo],
  ["bug", "Bug Report", Bug, "#f4707f", BugReport],
  ["qr", "QR and Deep Link", QrCode, "#55b8f5", QrLink],
  ["checklist", "Test Checklist", ListChecks, "#68d97f", Checklist],
  ["compare", "Text Compare", FileDiff, "#b98af7", Compare],
  ["file", "File Validator", FileIcon, "#52d3bd", FileCheck],
  ["time", "Timestamp", Clock, "#f59a45", Timestamp],
  ["regex", "Regex Tester", RegexIcon, "#a9b4ff", Regex],
  ["encoder", "Encoder / Decoder", Binary, "#6ea8ff", Encoder],
  ["json", "JSON Formatter", Braces, "#8b93ff", Json],
  ["price", "Price Calculator", Calculator, "#d8b25a", Price],
];

// A tool page: title, controls, and a side column for previews.
function ToolPage({ id, name, Icon, color, Tool }) {
  const [slot, setSlot] = useState(null);
  return (<div className="tool"><Link to="/" className="back"><ArrowLeft aria-hidden="true" size={16} />Back</Link><section className="box">
    <div className="titlebar"><h2 className="title"><Icon aria-hidden="true" color={color} />{name}</h2><Info id={id} name={name} /></div>
    <Slot.Provider value={slot}><div className="split"><div className="controls"><Loader><Tool /></Loader></div><div className="side" ref={setSlot} /></div></Slot.Provider>
  </section></div>);
}

// Home: search (Ctrl K) and one grid of cards. Pinned tools move to the front.
function Home() {
  const [q, setQ] = useState(""), [pins, setPins] = useStored("qa-pins", [], validPins);
  const search = useRef(null);
  const [view, setView] = useStored("qa-view", "grid", validView);
  const [tapped, setTapped] = useState(""); // star that was just tapped, so only it animates
  useEffect(() => {
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); search.current.focus(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const shown = TOOLS.filter((t) => t[1].toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => pins.includes(y[0]) - pins.includes(x[0]));
  return (<>
    <div className="intro">
      <p className="tagline">Your everyday <span className="tagline-highlight">software testing</span> companion.</p>
      {/* One button: the icon shows the current view, tapping switches to the other. */}
      <Button variant="ghost" size="icon" className="viewtoggle" aria-label={view === "grid" ? "Switch to list view" : "Switch to grid view"} title={view === "grid" ? "Switch to list view" : "Switch to grid view"}
        onClick={() => setView(view === "grid" ? "list" : "grid")}><span className="swap" key={view}>{view === "grid" ? <LayoutGrid size={20} /> : <List size={20} />}</span></Button>
    </div>
    <div className="search"><Search aria-hidden="true" />
      <input ref={search} type="search" aria-label="Search for a tool" placeholder="Search for a tool..." value={q} onChange={(e) => setQ(e.target.value)} /><kbd>Ctrl K</kbd></div>
    {shown.length === 0 && <p>No tool matches "{q}". Try a shorter word.</p>}
    <p className="sr" role="status">{q && `${shown.length} tools found`}</p>
    <div className={"grid " + view} key={q + view}>{shown.map(([id, label, Icon, color], index) => {
      const pinned = pins.includes(id);
      return (<div className={q ? "card found" : "card"} style={{ animationDelay: `${index * 50}ms` }} key={id}>
        <Link to={`/${id}`}><Icon aria-hidden="true" color={color} />{label}</Link>
        <Button variant="ghost" size="icon-sm" aria-label={`Pin ${label}`} aria-pressed={pinned} onClick={() => { setTapped(id); setPins(pinned ? pins.filter((p) => p !== id) : [...pins, id]); }}><Star key={String(pinned)} className={tapped === id ? "pop" : ""} size={16} fill={pinned ? "currentColor" : "none"} /></Button>
      </div>);
    })}</div>
  </>);
}

export default function App() {
  // Saved settings merged over the defaults, so older or partial data still works.
  const [saved, setS] = useStored("qa-a11y", DEFAULTS, validSettings);
  const s = { ...DEFAULTS, ...saved };
  // Theme follows the device until the person picks Light or Dark.
  const [theme, setTheme] = useStored("qa-theme", "", validTheme);
  const [systemDark, setSystemDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const dark = theme ? theme === "dark" : systemDark;
  // Write the settings onto <html> as data- attributes; index.css reads them.
  useEffect(() => {
    const d = document.documentElement.dataset;
    d.theme = dark ? "dark" : "light"; d.accent = s.accent;
    for (const k of ["contrast", "font", "links", "motion"]) d[k] = s[k] ? "on" : "off";
    document.getElementById("root").style.zoom = s.size / 100; // text size scales the whole page
  }, [dark, s.accent, s.contrast, s.font, s.links, s.motion, s.size]);
  const [panel, setPanel] = useState(false);
  const [spins, setSpins] = useState(0); // counts gear taps; a new key replays the spin
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && setPanel(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);
  // Adds a hover tooltip to any button, the first time it is pointed at or focused.
  useEffect(() => {
    const tip = (e) => { const b = e.target.closest?.("button"); const text = b && describe(b); if (text) b.title = text; };
    addEventListener("pointerover", tip); addEventListener("focusin", tip);
    return () => { removeEventListener("pointerover", tip); removeEventListener("focusin", tip); };
  }, []);
  const { pathname } = useLocation();
  useEffect(() => { setPanel(false); scrollTo(0, 0); document.title = (TOOLS.find(([id]) => "/" + id === pathname)?.[1] ?? "Home") + " | QA Toolbox"; }, [pathname]);
  return (<>
    <header><Link to="/" className="brand"><Blocks aria-hidden="true" /><h1>QA Toolbox</h1></Link>
      <div className="actions">
        <Button variant="ghost" size="icon" aria-label={dark ? "Use light mode" : "Use dark mode"} onClick={() => setTheme(dark ? "light" : "dark")}><span className="swap" key={String(dark)}>{dark ? <Sun /> : <Moon />}</span></Button>
        <Offline />
        <Button variant="ghost" size="icon" aria-label="Settings" aria-expanded={panel} aria-controls="settings" onClick={() => { setPanel(!panel); setSpins(spins + 1); }}><span key={spins} className={spins ? "spin" : ""}><Settings /></span></Button>
      </div>
      <Panel open={panel} s={s} setS={setS} dark={dark} setTheme={setTheme} onClose={() => setPanel(false)} onReset={() => { setS(DEFAULTS); setTheme(""); }} />
    </header>
    {/* key re-mounts the page on every route change, which replays the slide animation */}
    <main key={pathname} className={pathname === "/" ? "slide-back" : "slide-in"}>
      <Routes>
        <Route path="/" element={<Home />} />
        {TOOLS.map(([id, name, Icon, color, Tool]) => <Route key={id} path={id} element={<ToolPage key={id} id={id} name={name} Icon={Icon} color={color} Tool={Tool} />} />)}
        <Route path="*" element={<p>Page not found. <Link to="/">Go home</Link></p>} />
      </Routes>
    </main>
    <Footer count={TOOLS.length} />
  </>);
}
