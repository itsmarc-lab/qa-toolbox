import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server, composeCanvas, encodeComparison;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ composeCanvas, encodeComparison } = await server.ssrLoadModule("/src/tools/ScreenshotStitch.jsx"));
});
after(async () => { if (server) await server.close(); });

test("encodes each supported image format", async () => {
  for (const [format, type] of [["PNG", "image/png"], ["JPG", "image/jpeg"], ["WEBP", "image/webp"]]) {
    const blob = new Blob(["image"], { type });
    const canvas = { toBlob(callback, requestedType, quality) {
      assert.equal(requestedType, type);
      assert.equal(quality, 0.92);
      callback(blob);
    } };
    assert.equal(await encodeComparison(canvas, format), blob);
  }
});

test("reports unsupported formats and encoding failures", async () => {
  await assert.rejects(encodeComparison({}, "GIF"), /supported export format/);
  await assert.rejects(encodeComparison({ toBlob: (callback) => callback(null) }, "PNG"), /Could not create PNG/);
  await assert.rejects(encodeComparison({ toBlob: (callback) => callback(new Blob([], { type: "image/png" })) }, "WEBP"), /WEBP export is not supported/);
});

test("renders text and backgrounds together at source scale and clips them at image edges", () => {
  const previousDocument = globalThis.document;
  const canvases = [];
  globalThis.document = { createElement: () => {
    const calls = [], canvas = { calls };
    const ctx = {
      save() {}, restore() {}, scale() {}, translate() {},
      fillRect(...args) { calls.push({ type: "rect", args }); },
      drawImage(...args) { calls.push({ type: "image", args }); },
      measureText() { return { width: 80 }; },
      fillText(text, x, y) { calls.push({ type: "text", text, x, y, align: this.textAlign, font: this.font, baseline: this.textBaseline }); },
    };
    canvas.getContext = () => ctx;
    canvases.push(canvas);
    return canvas;
  } };
  try {
    const images = [
      { label: "Build A", element: { naturalWidth: 300, naturalHeight: 200 }, annotations: [{ type: "text", x: 150, y: 80, text: "Small", color: "#ff0000", size: 16 }] },
      { label: "", element: { naturalWidth: 150, naturalHeight: 100 }, annotations: [{ type: "text", x: 145, y: 95, text: "Large", color: "#ff0000", size: 64 }] },
    ];
    for (const layout of ["Side by side", "Stacked", "Grid"]) {
      for (const labelPosition of ["Above", "Below"]) {
        canvases.length = 0;
        const output = composeCanvas(images, layout, 24, 24, "#fff", labelPosition, 120);
        const [small, large] = canvases.slice(1);
        assert.deepEqual([small.width, small.height, large.width, large.height], [92, 28, 28, 28]);
        assert.deepEqual(small.calls.find((call) => call.type === "text"), {
          type: "text", text: "Small", x: 6, y: 6, align: "left", font: "700 16px system-ui, sans-serif", baseline: "top",
        });
        assert.deepEqual(large.calls.find((call) => call.type === "text"), {
          type: "text", text: "Large", x: 23, y: 23, align: "left", font: "700 64px system-ui, sans-serif", baseline: "top",
        });
        assert.equal(small.calls.filter((call) => call.type === "rect").length, 1);
        assert.equal(large.calls.filter((call) => call.type === "rect").length, 1);
        assert.deepEqual(output.calls.filter((call) => call.type === "image" && canvases.includes(call.args[0])).map((call) => call.args), [
          [small, 144, 74], [large, 122, 72],
        ]);
      }
    }
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test("keeps glyphs that extend beyond the text background", () => {
  const previousDocument = globalThis.document, canvases = [];
  globalThis.document = { createElement: () => {
    const calls = [], canvas = { calls };
    const ctx = {
      save() {}, restore() {}, scale() {}, translate() {}, fillRect() {}, drawImage() {},
      measureText() { return { width: 80, actualBoundingBoxLeft: 20, actualBoundingBoxRight: 100, actualBoundingBoxAscent: 25, actualBoundingBoxDescent: 55 }; },
      fillText(text, x, y) { calls.push({ text, x, y }); },
    };
    canvas.getContext = () => ctx;
    canvases.push(canvas);
    return canvas;
  } };
  try {
    const image = {
      label: "", element: { naturalWidth: 300, naturalHeight: 200 },
      annotations: [{ type: "text", x: 100, y: 100, text: "Glyphs", color: "#ff0000", size: 32 }],
    };
    composeCanvas([image], "Stacked", 0, 0, "#fff", "Above", 4096);
    const sprite = canvases[1];
    assert.deepEqual([sprite.width, sprite.height], [120, 80]);
    assert.deepEqual(sprite.calls, [{ text: "Glyphs", x: 20, y: 25 }]);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
