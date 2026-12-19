import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server, encodeComparison;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ encodeComparison } = await server.ssrLoadModule("/src/tools/ScreenshotStitch.jsx"));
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
