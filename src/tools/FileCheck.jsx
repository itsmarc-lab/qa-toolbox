// File validator: checks magic bytes, browser MIME, expected type, metadata and SHA-256.
import { useRef, useState } from "react";
import { Field, Output, FilePicker } from "../ui.jsx";

const SIGNS = [
  ["89504e47", "PNG"], ["ffd8ff", "JPEG"], ["47494638", "GIF"], ["25504446", "PDF"],
  ["504b0304", "ZIP / Office"], ["377abcaf271c", "7-Zip"], ["52617221", "RAR"],
  ["1f8b", "GZIP"], ["424d", "BMP"], ["49492a00", "TIFF"], ["4d4d002a", "TIFF"],
  ["0000000c6a5020200d0a870a", "JPEG 2000"], ["0000001866747970", "MP4"],
  ["52494646", "WAV"], ["494433", "MP3"], ["fffb", "MP3"], ["fff3", "MP3"], ["fff2", "MP3"],
];
const MIME = {
  PNG: "image/png", JPEG: "image/jpeg", GIF: "image/gif", WebP: "image/webp", PDF: "application/pdf",
  "ZIP / Office": "application/zip", "7-Zip": "application/x-7z-compressed",
  RAR: "application/vnd.rar", GZIP: "application/gzip", BMP: "image/bmp",
  TIFF: "image/tiff", "JPEG 2000": "image/jp2", MP4: "video/mp4",
  WAV: "audio/wav", MP3: "audio/mpeg", JSON: "application/json", XML: "application/xml", SVG: "image/svg+xml",
};
const TYPES = ["Any", ...Object.keys(MIME), "Unknown"];
const bytes = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;
const extension = (name) => name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "none";
const hex = (buffer) => [...new Uint8Array(buffer)].map((n) => n.toString(16).padStart(2, "0")).join("");

export function FileCheck() {
  const [max, setMax] = useState("5"), [expected, setExpected] = useState("Any"), [out, setOut] = useState("");
  const request = useRef(0);
  const check = async (file) => {
    const id = ++request.current;
    const limit = Number(max);
    if (!Number.isFinite(limit) || limit <= 0) return setOut("Enter a size limit above 0.");
    setOut("Reading file...");
    try {
      // Read enough bytes for long signatures and a text sample for JSON/XML/SVG detection.
      const [head, sample] = await Promise.all([file.slice(0, 12).arrayBuffer(), file.slice(0, 65536).text()]);
      if (id !== request.current) return;
      const signature = hex(head);
      let real = signature.startsWith("52494646") && signature.slice(16, 24) === "57454250"
        ? "WebP"
        : SIGNS.find(([sign]) => signature.startsWith(sign))?.[1] ?? "Unknown";
      const trimmed = sample.trimStart();
      if (real === "Unknown") {
        if (/^(?:\{|\[)/.test(trimmed)) {
          try { JSON.parse(trimmed); real = "JSON"; } catch { /* invalid JSON remains unknown */ }
        } else if (/^(?:<\?xml|<svg\b)/i.test(trimmed)) real = /^<svg\b/i.test(trimmed) ? "SVG" : "XML";
        else if (/^<[^!][\s\S]*>/i.test(trimmed)) real = "XML";
      }
      const expectedMime = MIME[real];
      const typeMatch = expectedMime && file.type
        ? expectedMime === file.type || (real === "ZIP / Office" && file.type.startsWith("application/vnd.openxmlformats"))
        : null;
      const expectedMatch = expected === "Any" || expected === real;
      let dimensions = "";
      if (["PNG", "JPEG", "GIF", "WebP", "BMP", "TIFF", "JPEG 2000"].includes(real)) {
        try {
          const image = await createImageBitmap(file);
          const orientation = image.width === image.height ? "Square" : image.width > image.height ? "Landscape" : "Portrait";
          dimensions = `\nDimensions: ${image.width} × ${image.height}\nOrientation: ${orientation}`;
          image.close?.();
        } catch { dimensions = "\nImage is damaged or unsupported"; }
      }
      // SHA-256 gives a stable verification value without uploading the file.
      let hash = "Not available";
      try {
        const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        hash = [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2, "0")).join("");
      } catch { /* unavailable on non-secure contexts */ }
      if (id !== request.current) return;
      const within = file.size <= limit * 1048576;
      setOut(`Name: ${file.name}\nExtension: .${extension(file.name)}\nLast modified: ${new Date(file.lastModified).toLocaleString()}\nDetected type: ${real}\nBrowser type: ${file.type || "none"}\nType match: ${typeMatch === null ? "Not checked" : typeMatch ? "PASS" : "FAIL"}\nExpected type: ${expectedMatch ? "PASS" : `FAIL (expected ${expected})`}\nExact size: ${file.size} bytes (${bytes(file.size)})\nSize limit: ${within ? "PASS, within" : "FAIL, over"} ${max} MB\nSHA-256: ${hash}${dimensions}`);
    } catch (e) {
      if (id === request.current) setOut(`Could not read file: ${e.message}`);
    }
  };
  return (<>
    <Field label="Size limit (MB), set before choosing" type="number" min="0" step="0.1" value={max} onChange={setMax} error={+max > 0 ? "" : "Enter a size above 0."} />
    <Field label="Expected type" value={expected} onChange={setExpected} options={TYPES} />
    <FilePicker label="Choose a file" hint="Click or drag a file here, or paste an image" onFile={check} pasteImages />
    <Output text={out} />
  </>);
}
