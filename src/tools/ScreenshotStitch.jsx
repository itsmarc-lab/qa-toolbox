// Screenshot stitcher: upload multiple images, reorder them, annotate, and export one comparison image.
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, PenLine, Square, Trash2, Type, Undo2, X } from "lucide-react";
import { Field, download, handleFileDragOver, handleFileDrop, handleFileSelection, useImagePaste } from "../ui.jsx";

const MAX_FILE_SIZE = 20 * 1048576;
const MAX_EXPORT_DIMENSION = 4096;
const LABEL_HEIGHT = 64;
const EXPORT_FORMATS = {
  PNG: { type: "image/png", extension: "png" },
  JPG: { type: "image/jpeg", extension: "jpg" },
  WEBP: { type: "image/webp", extension: "webp" },
};
const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

export function encodeComparison(canvas, format) {
  const selected = Object.hasOwn(EXPORT_FORMATS, format) ? EXPORT_FORMATS[format] : null;
  if (!selected) return Promise.reject(new Error("Choose a supported export format."));
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error(`Could not create ${format}.`));
      else if (blob.type !== selected.type) reject(new Error(`${format} export is not supported by this browser.`));
      else resolve(blob);
    }, selected.type, 0.92);
  });
}

// Rasterize text and its background together before any comparison scaling.
function drawTextAnnotation(ctx, annotation, imageWidth, imageHeight) {
  const { x, y, text, color } = annotation, fontSize = annotation.size || 32;
  const canvas = document.createElement("canvas"), textCtx = canvas.getContext("2d");
  const setFont = () => {
    textCtx.font = `700 ${fontSize}px system-ui, sans-serif`;
    textCtx.textAlign = "left";
    textCtx.textBaseline = "top";
  };
  setFont();
  const metrics = textCtx.measureText(text), padding = fontSize * .35;
  const left = Math.max(0, Math.floor(Math.min(x - padding, x - (metrics.actualBoundingBoxLeft ?? 0))));
  const top = Math.max(0, Math.floor(Math.min(y - padding, y - (metrics.actualBoundingBoxAscent ?? 0))));
  const right = Math.min(imageWidth, Math.ceil(Math.max(x + metrics.width + padding, x + (metrics.actualBoundingBoxRight ?? metrics.width))));
  const bottom = Math.min(imageHeight, Math.ceil(Math.max(y + fontSize + padding, y + (metrics.actualBoundingBoxDescent ?? fontSize))));
  if (right <= left || bottom <= top) return;
  canvas.width = right - left; canvas.height = bottom - top;
  setFont();
  textCtx.fillStyle = "rgba(17,24,39,.82)";
  textCtx.fillRect(x - padding - left, y - padding - top, metrics.width + padding * 2, fontSize + padding * 2);
  textCtx.fillStyle = color;
  textCtx.fillText(text, x - left, y - top);
  ctx.drawImage(canvas, left, top);
}

// Draw a single annotation in source-image coordinates.
function drawAnnotation(ctx, annotation, imageWidth, imageHeight) {
  if (annotation.type === "text") return drawTextAnnotation(ctx, annotation, imageWidth, imageHeight);
  ctx.save();
  ctx.strokeStyle = annotation.color;
  ctx.fillStyle = annotation.color;
  ctx.lineWidth = annotation.width || 1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (annotation.type === "rect") {
    const x = Math.min(annotation.x1, annotation.x2), y = Math.min(annotation.y1, annotation.y2);
    const w = Math.abs(annotation.x2 - annotation.x1), h = Math.abs(annotation.y2 - annotation.y1);
    ctx.globalAlpha = .16; ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1; ctx.strokeRect(x, y, w, h);
  } else if (annotation.type === "arrow") {
    const { x1, y1, x2, y2 } = annotation, angle = Math.atan2(y2 - y1, x2 - x1), head = Math.max(18, annotation.width * 5);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath(); ctx.fill();
  } else if (annotation.type === "pen") {
    if (annotation.points.length < 2) return ctx.restore();
    ctx.beginPath(); ctx.moveTo(annotation.points[0].x, annotation.points[0].y);
    annotation.points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y)); ctx.stroke();
  }
  ctx.restore();
}

// Calculate a shared layout and scale so all images fit in the selected comparison format.
function layoutImages(images, layout, gap, padding, labelPosition, maxDimension) {
  if (!images.length) return null;
  const items = images.map((image) => {
    const width = image.element.naturalWidth, height = image.element.naturalHeight;
    return { image, width, height };
  });
  let blocks = [], outputWidth = 0, outputHeight = 0, rowHeights = [];
  if (layout === "Side by side") {
    const commonHeight = Math.max(...items.map((item) => item.height));
    blocks = items.map((item) => {
      const scale = commonHeight / item.height;
      return { ...item, width: item.width * scale, height: commonHeight, labelHeight: item.image.label ? LABEL_HEIGHT : 0 };
    });
    outputWidth = blocks.reduce((sum, block) => sum + block.width, 0) + gap * (blocks.length - 1) + padding * 2;
    outputHeight = Math.max(...blocks.map((block) => block.height + block.labelHeight)) + padding * 2;
  } else if (layout === "Stacked") {
    const commonWidth = Math.max(...items.map((item) => item.width));
    blocks = items.map((item) => {
      const scale = commonWidth / item.width;
      return { ...item, width: commonWidth, height: item.height * scale, labelHeight: item.image.label ? LABEL_HEIGHT : 0 };
    });
    outputWidth = commonWidth + padding * 2;
    outputHeight = blocks.reduce((sum, block) => sum + block.height + block.labelHeight, 0) + gap * (blocks.length - 1) + padding * 2;
  } else {
    const columns = Math.min(2, items.length), commonWidth = Math.max(...items.map((item) => item.width));
    blocks = items.map((item) => {
      const scale = commonWidth / item.width;
      return { ...item, width: commonWidth, height: item.height * scale, labelHeight: item.image.label ? LABEL_HEIGHT : 0 };
    });
    const rows = Math.ceil(blocks.length / columns);
    rowHeights = Array.from({ length: rows }, (_, row) => Math.max(...blocks.slice(row * columns, row * columns + columns).map((block) => block.height + block.labelHeight)));
    outputWidth = columns * commonWidth + gap * (columns - 1) + padding * 2;
    outputHeight = rowHeights.reduce((sum, height) => sum + height, 0) + gap * (rows - 1) + padding * 2;
  }
  const scale = Math.min(1, maxDimension / Math.max(outputWidth, outputHeight));
  return { blocks, outputWidth: Math.round(outputWidth * scale), outputHeight: Math.round(outputHeight * scale), scale, layout, gap, padding, labelPosition, rowHeights };
}

// Build the final canvas; the same function is used for preview and PNG export.
export function composeCanvas(images, layout, gap, padding, background, labelPosition, maxDimension) {
  const plan = layoutImages(images, layout, gap, padding, labelPosition, maxDimension);
  if (!plan) return null;
  const canvas = document.createElement("canvas");
  canvas.width = plan.outputWidth; canvas.height = plan.outputHeight;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(plan.scale, plan.scale);
  let cursorX = plan.padding, cursorY = plan.padding;
  const drawBlock = (block, x, y) => {
    const label = block.image.label.trim();
    const imageY = labelPosition === "Above" && label ? y + LABEL_HEIGHT : y;
    const labelY = labelPosition === "Above" && label ? y : y + block.height;
    if (label) {
      ctx.fillStyle = "#17202e"; ctx.fillRect(x, labelY, block.width, LABEL_HEIGHT);
      ctx.fillStyle = "#ffffff"; ctx.font = "700 30px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, x + block.width / 2, labelY + LABEL_HEIGHT / 2, block.width - 24);
    }
    ctx.drawImage(block.image.element, x, imageY, block.width, block.height);
    ctx.save(); ctx.translate(x, imageY);
    ctx.scale(block.width / block.image.element.naturalWidth, block.height / block.image.element.naturalHeight);
    block.image.annotations.forEach((annotation) => drawAnnotation(ctx, annotation, block.image.element.naturalWidth, block.image.element.naturalHeight));
    ctx.restore();
  };
  if (plan.layout === "Side by side") {
    plan.blocks.forEach((block) => { drawBlock(block, cursorX, cursorY); cursorX += block.width + plan.gap; });
  } else if (plan.layout === "Stacked") {
    plan.blocks.forEach((block) => { drawBlock(block, cursorX, cursorY); cursorY += block.height + block.labelHeight + plan.gap; });
  } else {
    const columns = Math.min(2, plan.blocks.length);
    let rowY = plan.padding;
    plan.blocks.forEach((block, index) => {
      const column = index % columns, row = Math.floor(index / columns);
      if (column === 0 && row > 0) rowY += plan.rowHeights[row - 1] + plan.gap;
      const x = plan.padding + column * (plan.blocks[0].width + plan.gap);
      drawBlock(block, x, rowY);
    });
  }
  return canvas;
}

export default function ScreenshotStitch() {
  const [images, setImages] = useState([]), [selectedId, setSelectedId] = useState("");
  const [layout, setLayout] = useState("Side by side"), [labelPosition, setLabelPosition] = useState("Above");
  const [gap, setGap] = useState("24"), [padding, setPadding] = useState("24"), [background, setBackground] = useState("#f3f5f9");
  const [tool, setTool] = useState("rect"), [color, setColor] = useState("#ef4444"), [width, setWidth] = useState("5"), [text, setText] = useState("Difference");
  const [fontSize, setFontSize] = useState("32");
  const [format, setFormat] = useState("PNG");
  const [error, setError] = useState(""), [exporting, setExporting] = useState(false), [draggedId, setDraggedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const editor = useRef(null), preview = useRef(null), drawing = useRef(false), draftRef = useRef(null), uploadRequest = useRef(0);
  const uploadQueue = useRef(Promise.resolve()), imageCount = useRef(0);
  const urls = useRef([]), selected = images.find((item) => item.id === selectedId);
  const gapValue = Number.isFinite(+gap) && +gap >= 0 ? +gap : 0;
  const paddingValue = Number.isFinite(+padding) && +padding >= 0 ? +padding : 0;
  const gapError = gap.trim() !== "" && Number.isFinite(+gap) && +gap >= 0 ? "" : "Enter 0 or more.";
  const paddingError = padding.trim() !== "" && Number.isFinite(+padding) && +padding >= 0 ? "" : "Enter 0 or more.";
  const fontSizeError = fontSize.trim() !== "" && Number.isInteger(+fontSize) && +fontSize >= 8 && +fontSize <= 256 ? "" : "Enter a whole number from 8 to 256.";

  useEffect(() => () => { ++uploadRequest.current; urls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  useEffect(() => {
    const canvas = preview.current;
    if (!canvas) return;
    const output = composeCanvas(images, layout, gapValue, paddingValue, background, labelPosition, 1200);
    if (!output) { canvas.width = canvas.height = 0; return; }
    canvas.width = output.width; canvas.height = output.height;
    canvas.getContext("2d").drawImage(output, 0, 0);
  }, [images, layout, gapValue, paddingValue, background, labelPosition]);

  useEffect(() => {
    const canvas = editor.current;
    if (!canvas || !selected) return;
    canvas.width = selected.element.naturalWidth; canvas.height = selected.element.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(selected.element, 0, 0);
    selected.annotations.forEach((annotation) => drawAnnotation(ctx, annotation, canvas.width, canvas.height));
    if (draft) drawAnnotation(ctx, draft, canvas.width, canvas.height);
  }, [selected, draft]);

  const loadFile = async (file, labelIndex) => {
    if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
    if (file.size > MAX_FILE_SIZE) throw new Error(`${file.name} is over 20 MB.`);
    const url = URL.createObjectURL(file), image = new Image();
    try {
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
    } catch {
      URL.revokeObjectURL(url);
      throw new Error(`${file.name || "Image"} could not be decoded.`);
    }
    urls.current.push(url);
    return { id: newId(), name: file.name, url, element: image, label: `Build ${String.fromCharCode(65 + labelIndex)}`, annotations: [] };
  };

  const upload = (files) => {
    const batch = Array.from(files), id = uploadRequest.current;
    setError("");
    uploadQueue.current = uploadQueue.current.then(async () => {
      if (id !== uploadRequest.current) return;
      const loaded = [], errors = [];
      for (const file of batch) {
        try { loaded.push(await loadFile(file, imageCount.current + loaded.length)); }
        catch (e) { errors.push(e.message); }
      }
      if (id !== uploadRequest.current) {
        loaded.forEach((item) => URL.revokeObjectURL(item.url));
        return;
      }
      setError(errors.join(" "));
      if (loaded.length) {
        imageCount.current += loaded.length;
        setImages((old) => [...old, ...loaded]);
        setSelectedId(loaded[0].id);
      }
    }).catch((e) => { if (id === uploadRequest.current) setError(`Could not load images: ${e.message}`); });
  };
  useImagePaste(upload);

  const updateSelected = (patch) => setImages((old) => old.map((item) => item.id === selectedId ? { ...item, ...patch } : item));
  const remove = (id) => {
    const item = images.find((image) => image.id === id);
    if (item) { URL.revokeObjectURL(item.url); imageCount.current--; }
    setImages((old) => old.filter((image) => image.id !== id));
    if (selectedId === id) setSelectedId(images.find((image) => image.id !== id)?.id || "");
  };
  const move = (from, to) => setImages((old) => {
    const source = old.findIndex((item) => item.id === from), target = old.findIndex((item) => item.id === to);
    if (source < 0 || target < 0 || source === target) return old;
    const next = [...old]; next.splice(target, 0, ...next.splice(source, 1)); return next;
  });
  const moveBy = (id, direction) => {
    const index = images.findIndex((item) => item.id === id), target = images[index + direction];
    if (target) move(id, target.id);
  };

  const point = (event) => {
    const canvas = editor.current, rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  };
  const start = (event) => {
    if (!selected) return;
    const p = point(event);
    if (tool === "text") {
      if (!text.trim()) return setError("Enter annotation text first.");
      if (fontSizeError) return setError("Enter a valid annotation font size first.");
      setError("");
      updateSelected({ annotations: [...selected.annotations, { type: "text", x: p.x, y: p.y, text: text.trim(), color, size: +fontSize }] });
      return;
    }
    drawing.current = true; event.currentTarget.setPointerCapture(event.pointerId);
    const lineWidth = Math.min(20, Math.max(1, +width || 5));
    const next = tool === "pen" ? { type: "pen", points: [p], color, width: lineWidth } : { type: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, width: lineWidth };
    draftRef.current = next; setDraft(next);
  };
  const drag = (event) => {
    if (!drawing.current || !draftRef.current) return;
    const p = point(event), current = draftRef.current;
    const next = current.type === "pen" ? { ...current, points: [...current.points, p] } : { ...current, x2: p.x, y2: p.y };
    draftRef.current = next; setDraft(next);
  };
  const finish = () => {
    if (!drawing.current || !draftRef.current) return;
    updateSelected({ annotations: [...selected.annotations, draftRef.current] });
    drawing.current = false; draftRef.current = null; setDraft(null);
  };
  const undo = () => selected && updateSelected({ annotations: selected.annotations.slice(0, -1) });

  const exportImage = async () => {
    setError(""); setExporting(true);
    try {
      if (gapError || paddingError) throw new Error("Gap and padding must be 0 or more.");
      const output = composeCanvas(images, layout, gapValue, paddingValue, background, labelPosition, MAX_EXPORT_DIMENSION);
      if (!output) throw new Error("Add at least one screenshot.");
      const blob = await encodeComparison(output, format);
      const url = URL.createObjectURL(blob); download(`screenshot-comparison.${EXPORT_FORMATS[format].extension}`, url); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError(e.message); } finally { setExporting(false); }
  };

  return (<>
    <label className="drop screenshot-upload" onDragOver={handleFileDragOver} onDrop={(e) => handleFileDrop(e, upload)}>
      <input type="file" accept="image/*" multiple onChange={(e) => handleFileSelection(e, upload)} />
      <strong>Upload screenshots</strong><small>Choose, drop, or paste images, up to 20 MB each</small>
    </label>
    {error && <p role="alert" className="error">{error}</p>}
    {!!images.length && <>
      <div className="bar screenshot-layout">
        <Field label="Layout" value={layout} onChange={setLayout} options={["Side by side", "Stacked", "Grid"]} />
        <Field label="Label position" value={labelPosition} onChange={setLabelPosition} options={["Above", "Below"]} />
        <Field label="Gap (px)" type="number" min="0" value={gap} onChange={setGap} error={gapError} />
        <Field label="Padding (px)" type="number" min="0" value={padding} onChange={setPadding} error={paddingError} />
        <label className="field"><span>Background</span><input type="color" value={background} onChange={(e) => setBackground(e.target.value)} /></label>
      </div>
      <div className="screenshot-list">
        {images.map((item, index) => <div key={item.id} className={"screenshot-card" + (item.id === selectedId ? " selected" : "")} draggable onDragStart={() => setDraggedId(item.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => draggedId && move(draggedId, item.id)}>
          <button type="button" className="screenshot-select" onClick={() => setSelectedId(item.id)}><img src={item.url} alt="" /><span>{item.name}</span></button>
          <Field label="Label" value={item.label} onChange={(value) => setImages((old) => old.map((image) => image.id === item.id ? { ...image, label: value } : image))} />
          <div className="bar">
            <button type="button" aria-label={`Move ${item.label} left`} disabled={index === 0} onClick={() => moveBy(item.id, -1)}><ArrowLeft size={16} /></button>
            <button type="button" aria-label={`Move ${item.label} right`} disabled={index === images.length - 1} onClick={() => moveBy(item.id, 1)}><ArrowRight size={16} /></button>
            <button type="button" className="action-danger" aria-label={`Remove ${item.label}`} onClick={() => remove(item.id)}><Trash2 size={16} /></button>
          </div>
        </div>)}
      </div>
      {selected && <section className="screenshot-editor">
        <h3>Annotate {selected.label || selected.name}</h3>
        <div className="screenshot-tools">
          <div className="screenshot-tool-buttons">
            <button type="button" aria-label="Rectangle highlight" aria-pressed={tool === "rect"} onClick={() => setTool("rect")}><Square size={16} />Highlight</button>
            <button type="button" aria-label="Arrow" aria-pressed={tool === "arrow"} onClick={() => setTool("arrow")}><ArrowUpRight size={16} />Arrow</button>
            <button type="button" aria-label="Pen" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}><PenLine size={16} />Pen</button>
            <button type="button" aria-label="Text" aria-pressed={tool === "text"} onClick={() => setTool("text")}><Type size={16} />Text</button>
          </div>
          <div className="screenshot-tool-settings">
            <label className="field"><span>Color</span><input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
            <Field label="Line width" type="number" min="1" max="20" value={width} onChange={setWidth} />
            {tool === "text" && <Field label="Font size (px)" type="number" min="8" max="256" step="1" value={fontSize} onChange={setFontSize} error={fontSizeError} />}
          </div>
          {tool === "text" && <Field label="Text" value={text} onChange={setText} />}
          <div className="screenshot-tool-actions">
            <button type="button" disabled={!selected.annotations.length} onClick={undo}><Undo2 size={16} />Undo</button>
            <button type="button" className="action-danger" disabled={!selected.annotations.length} onClick={() => updateSelected({ annotations: [] })}><X size={16} />Clear marks</button>
          </div>
        </div>
        <div className="screenshot-canvas-wrap"><canvas ref={editor} onPointerDown={start} onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish} /></div>
      </section>}
      <section className="screenshot-preview"><h3>Comparison preview</h3><canvas ref={preview} /></section>
      <div className="screenshot-export">
        <Field label="Export format" value={format} onChange={setFormat} options={Object.keys(EXPORT_FORMATS)} />
        <button className="action-download" type="button" disabled={exporting} onClick={exportImage}><Download size={16} aria-hidden="true" />{exporting ? "Exporting..." : "Download"}</button>
      </div>
    </>}
  </>);
}
