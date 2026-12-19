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

test("keeps text annotations left-aligned after drawing image labels", () => {
  const previousDocument = globalThis.document;
  const textCalls = [], stack = [];
  const ctx = {
    textAlign: "start",
    save() { stack.push(this.textAlign); },
    restore() { this.textAlign = stack.pop(); },
    fillRect() {}, scale() {}, translate() {}, drawImage() {},
    measureText() { return { width: 80 }; },
    fillText(text, x, y) { textCalls.push({ text, x, y, align: this.textAlign }); },
  };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    const annotation = { type: "text", x: 150, y: 80, text: "Difference", color: "#ff0000", size: 32 };
    const image = (label) => ({ label, element: { naturalWidth: 300, naturalHeight: 200 }, annotations: [annotation] });
    for (const layout of ["Side by side", "Stacked", "Grid"]) {
      for (const labelPosition of ["Above", "Below"]) {
        textCalls.length = 0;
        composeCanvas([image("Build A"), image("")], layout, 24, 24, "#fff", labelPosition, 4096);
        assert.deepEqual(textCalls.filter((call) => call.text === "Difference"), [
          { text: "Difference", x: 150, y: 80, align: "left" },
          { text: "Difference", x: 150, y: 80, align: "left" },
        ]);
      }
    }
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
