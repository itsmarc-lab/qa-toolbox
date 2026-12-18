// Upload, drop or paste an image, then click it to pick colors. Used by two pages.
import { useEffect, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { FilePicker } from "../ui.jsx";
import { icon } from "../icons.jsx";

export const toHex = (c) => "#" + [...c].slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
// Limit uploads to formats the picker can decode and keep browser memory use reasonable.
const MAX_IMAGE_SIZE = 10 * 1048576;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp";
const validImageFile = (file) => IMAGE_TYPES.has(file.type)
  || ((!file.type || file.type === "application/octet-stream") && /\.(?:jpe?g|png|gif|webp)$/i.test(file.name));

// "keep" (optional) lists the colors still saved, so removed colors also lose their marker.
export default function ImagePick({ onPick, keep }) {
  const canvas = useRef(null), loupe = useRef(null);
  const request = useRef(0);
  // Remember the last sampled point for the fixed-size loupe.
  const lastPoint = useRef(null);
  const [marks, setMarks] = useState([]); // tapped points: position in % and color
  const [loaded, setLoaded] = useState(false), [hover, setHover] = useState(""), [main, setMain] = useState([]), [error, setError] = useState("");
  const [cursor, setCursor] = useState(null);
  const [zoom, setZoom] = useState(1);
  // Track pointer movement so a zoomed image can be dragged around its fixed viewport.
  const pan = useRef(null);
  const didPan = useRef(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const load = async (file) => {
    const id = ++request.current;
    setError("");
    // Reject unsupported MIME types before decoding so the error is immediate and clear.
    if (!validImageFile(file)) {
      setError("Choose a JPG, PNG, GIF, or WEBP image.");
      return;
    }
    // Enforce the displayed 10 MB limit for file-picker, drop, and paste uploads.
    if (file.size > MAX_IMAGE_SIZE) {
      setError("Image must be 10 MB or smaller.");
      return;
    }
    try {
      const img = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(img.width, img.height));
      if (id !== request.current) { img.close?.(); return; }
      const c = canvas.current;
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, c.width, c.height);
      img.close?.();
      // Main colors: group similar pixels and keep the six biggest groups.
      const { data } = x.getImageData(0, 0, c.width, c.height), groups = new Map();
      for (let i = 0; i < data.length; i += 4 * 23) {
        if (data[i + 3] < 128) continue;
        const key = [0, 1, 2].map((n) => data[i + n] >> 4).join();
        const g = groups.get(key) ?? { n: 0, color: [data[i], data[i + 1], data[i + 2]] };
        g.n++; groups.set(key, g);
      }
      if (id !== request.current) return;
      setMain([...groups.values()].sort((a, b) => b.n - a.n).slice(0, 6).map((g) => toHex(g.color)));
      // Reset every image-specific interaction so a new upload starts at the default view.
      setLoaded(true); setError(""); setMarks([]); setCursor(null); lastPoint.current = null; setZoom(1); setOffset({ x: 0, y: 0 });
    } catch {
      if (id === request.current) setError("That file is not a readable image.");
    }
  };
  // Ctrl + V pastes an image from the clipboard.
  useEffect(() => {
    const paste = (e) => { const f = [...e.clipboardData.files].find(validImageFile); if (f) load(f); };
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  }, []);
  // Converts the pointer position to the pixel in the full image.
  const point = (e) => { const c = canvas.current, r = c.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * c.width), Math.floor(((e.clientY - r.top) / r.height) * c.height)]; };
  const at = ([x, y]) => toHex(canvas.current.getContext("2d").getImageData(x, y, 1, 1).data);
  // Keep the loupe size fixed while sampling the same source area.
  const drawLoupe = ([x, y]) => {
    const z = loupe.current.getContext("2d"), sample = 11;
    z.imageSmoothingEnabled = false; z.clearRect(0, 0, 110, 110);
    z.drawImage(canvas.current, x - sample / 2, y - sample / 2, sample, sample, 0, 0, 110, 110);
    z.strokeStyle = "#f00"; z.strokeRect(50, 50, 10, 10);
  };
  const tap = (e) => {
    // A completed drag should not also select a color at its release position.
    if (didPan.current) { didPan.current = false; return; }
    const [x, y] = point(e), c = canvas.current, hex = at([x, y]);
    setMarks((old) => [...old, { id: Date.now(), x: (x / c.width) * 100, y: (y / c.height) * 100, hex }].slice(-20));
    onPick(hex);
  };
  const move = (e) => { // magnifier: 11 × 11 pixels around the pointer
    const [x, y] = point(e), stage = canvas.current.parentElement.getBoundingClientRect();
    lastPoint.current = [x, y];
    drawLoupe([x, y]);
    setHover(at([x, y]));
    // Convert the pointer to the unscaled image stage so the circle stays aligned.
    setCursor({ x: (e.clientX - stage.left) / zoom, y: (e.clientY - stage.top) / zoom });
  };
  // Pan only after a drag starts, leaving normal pointer movement for sampling.
  const startPan = (e) => {
    if (zoom === 1) return;
    pan.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    didPan.current = false;
    setPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e) => {
    if (!pan.current) return;
    // Mark this gesture as a drag so the following click event is ignored.
    didPan.current = true;
    const viewport = canvas.current.parentElement.parentElement.getBoundingClientRect();
    const stage = canvas.current.parentElement.getBoundingClientRect();
    const maxX = Math.max(0, (stage.width - viewport.width) / 2), maxY = Math.max(0, (stage.height - viewport.height) / 2);
    setOffset({
      x: Math.max(-maxX, Math.min(maxX, e.clientX - pan.current.x)),
      y: Math.max(-maxY, Math.min(maxY, e.clientY - pan.current.y)),
    });
  };
  const stopPan = () => { pan.current = null; setPanning(false); };
  const cancelPan = () => { pan.current = null; didPan.current = false; setPanning(false); };
  // Clear the current preview and all image-specific interaction state.
  const removeImage = () => {
    ++request.current;
    // Stop any active pointer gesture before clearing the canvas.
    pan.current = null; didPan.current = false; setPanning(false);
    setLoaded(false); setError(""); setMarks([]); setCursor(null); setHover(""); setMain([]);
    setZoom(1); setOffset({ x: 0, y: 0 }); lastPoint.current = null;
    const c = canvas.current;
    c.getContext("2d").clearRect(0, 0, c.width, c.height);
    c.width = c.height = 0;
  };
  const changeZoom = (level) => {
    setZoom(level);
    // Return the image to its centered default position at 1x.
    if (level === 1) setOffset({ x: 0, y: 0 });
  };
  const system = async () => { try { onPick((await new window.EyeDropper().open()).sRGBHex.toUpperCase()); } catch { /* cancelled */ } };
  return (<div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(f); }}>
    {/* Display the accepted formats and size limit directly under the upload action. */}
    <FilePicker label="Add an image" hint="Click, drag and drop, or paste with Ctrl + V" accept={IMAGE_ACCEPT} meta="JPG, PNG, GIF, or WEBP · Max 10 MB" onFile={load} />
    {error && <p role="alert" className="error">{error}</p>}
    <div className="markwrap image-viewport" hidden={!loaded}>
      <button type="button" className="remove-image" aria-label="Remove current image" onClick={removeImage}><X size={16} aria-hidden="true" /></button>
      {/* The stage is zoomed and panned inside its fixed viewport. */}
      <div className={`image-stage${panning ? " panning" : ""}`} style={{ "--zoom": zoom, "--pan-x": `${offset.x}px`, "--pan-y": `${offset.y}px` }}>
        <canvas ref={canvas} className="pickcanvas" aria-label="Image to pick colors from" onPointerMove={move} onPointerLeave={() => setCursor(null)} onPointerDown={startPan} onPointerMoveCapture={drag} onPointerUp={stopPan} onPointerCancel={cancelPan} onClick={tap} />
        {/* Inverse scaling keeps the sampled-color circle the same visible size at every zoom level. */}
        {cursor && <span className="pick-cursor" aria-hidden="true" style={{ left: cursor.x, top: cursor.y, background: hover, "--cursor-scale": 1 / zoom }} />}
        {marks.filter((m) => !keep || keep.includes(m.hex)).map((m) => <button key={m.id} className={"mark" + (m.x > 65 ? " flip" : "")} style={{ left: `${m.x}%`, top: `${m.y}%` }}
          aria-label={`Remove marker ${m.hex}`} onClick={() => setMarks((old) => old.filter((o) => o.id !== m.id))}><i style={{ background: m.hex }} /><span>{m.hex}</span></button>)}
      </div>
    </div>
    {/* Controls are hidden until an image is loaded and capped at 1x-4x. */}
    <div className="zoom-controls" aria-label="Image zoom" hidden={!loaded}>
      <button aria-label="Zoom out" disabled={zoom === 1} onClick={() => changeZoom(Math.max(1, zoom - 1))}><Minus size={16} /></button>
      <span aria-live="polite">{zoom}×</span>
      <button aria-label="Zoom in" disabled={zoom === 4} onClick={() => changeZoom(Math.min(4, zoom + 1))}><Plus size={16} /></button>
    </div>
    <div className="bar zoom-row" hidden={!loaded}><canvas ref={loupe} width="110" height="110" className="loupe" /><span className="badge">{hover || "Point at the image"}</span></div>
    {window.EyeDropper && <button onClick={system}>{icon("Pick from screen")}Pick from screen</button>}
    {main.length > 0 && <><p>Main colors</p><div className="bar">{main.map((c, i) => <button key={c + i} className="chip" onClick={() => onPick(c)}><i style={{ background: c }} />{c}</button>)}</div></>}
  </div>);
}
