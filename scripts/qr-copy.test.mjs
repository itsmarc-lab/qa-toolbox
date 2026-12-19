import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server, copyQrPng, renderQrPng, shareQrPng, QrLink;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ copyQrPng, renderQrPng, shareQrPng, QrLink } = await server.ssrLoadModule("/src/tools/QrTool.jsx"));
});
after(async () => { if (server) await server.close(); });

async function withGlobals(values, run) {
  const originals = Object.fromEntries(Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  try { await run(); }
  finally {
    for (const [key, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test("groups both copy actions beneath the output", () => {
  const html = renderToStaticMarkup(React.createElement(QrLink));
  const group = html.match(/<div class="bar center">[\s\S]*?<\/div>/)?.[0];
  assert.ok(group);
  assert.match(group, /aria-label="Copy link or text"/);
  assert.match(group, /aria-label="Copy QR image"/);
});

test("offers Share QR beside Copy text when image copying is unavailable", async () => {
  await withGlobals({ navigator: { share() {} }, ClipboardItem: undefined, File: class {} }, async () => {
    const html = renderToStaticMarkup(React.createElement(QrLink));
    const group = html.match(/<div class="bar center">[\s\S]*?<\/div>/)?.[0];
    assert.ok(group);
    assert.match(group, /aria-label="Copy link or text"/);
    assert.match(group, /Share QR/);
    assert.doesNotMatch(group, /Copy QR image|Copied/);
  });
});

test("writes a ready PNG immediately on the tap", async () => {
  const blob = new Blob(["png"], { type: "image/png" });
  let written = false;
  class Item { constructor(data) { assert.equal(data["image/png"], blob); } }
  await withGlobals({
    ClipboardItem: Item,
    navigator: { clipboard: { write(items) { written = true; assert.equal(items.length, 1); return Promise.resolve(); } } },
  }, async () => {
    const result = copyQrPng(blob);
    assert.equal(written, true);
    await result;
  });
});

test("reports missing clipboard support and propagates permission failures", async () => {
  const blob = new Blob([], { type: "image/png" });
  await withGlobals({ navigator: {}, ClipboardItem: undefined }, async () => {
    assert.throws(() => copyQrPng(blob), /HTTPS or localhost/);
  });
  const denied = new Error("Permission denied");
  await withGlobals({ navigator: { clipboard: { write: () => Promise.reject(denied) } }, ClipboardItem: class {} }, async () => {
    await assert.rejects(copyQrPng(blob), denied);
  });
});

test("shares a PNG file immediately on the tap", async () => {
  const blob = new Blob(["png"], { type: "image/png" });
  class FileMock extends Blob {
    constructor(parts, name, options) { super(parts, options); this.name = name; }
  }
  let shared = false;
  await withGlobals({
    File: FileMock,
    navigator: {
      canShare({ files }) { assert.equal(files[0].name, "qr-code.png"); return true; },
      share({ files }) {
        shared = true;
        assert.equal(files.length, 1);
        assert.equal(files[0].type, "image/png");
        assert.equal(files[0].size, blob.size);
        return Promise.resolve();
      },
    },
  }, async () => {
    const result = shareQrPng(blob);
    assert.equal(shared, true);
    await result;
  });
});

test("handles unsupported sharing, cancellation, and share errors", async () => {
  const blob = new Blob(["png"], { type: "image/png" });
  class FileMock extends Blob {
    constructor(parts, name, options) { super(parts, options); this.name = name; }
  }
  await withGlobals({ navigator: {}, File: FileMock }, async () => {
    await assert.rejects(shareQrPng(blob), /Sharing images is unavailable/);
  });
  await withGlobals({ navigator: { share() {} }, File: undefined }, async () => {
    await assert.rejects(shareQrPng(blob), /Sharing images is unavailable/);
  });
  await withGlobals({ navigator: { canShare: () => false, share: () => assert.fail("Cannot share files") }, File: FileMock }, async () => {
    await assert.rejects(shareQrPng(blob), /Sharing images is unavailable/);
  });
  const cancelled = Object.assign(new Error("Cancelled"), { name: "AbortError" });
  await withGlobals({ navigator: { share: () => Promise.reject(cancelled) }, File: FileMock }, async () => {
    await assert.doesNotReject(shareQrPng(blob));
  });
  const failed = new Error("Share failed");
  await withGlobals({ navigator: { share: () => Promise.reject(failed) }, File: FileMock }, async () => {
    await assert.rejects(shareQrPng(blob), failed);
  });
});

test("renders a PNG and reports canvas failures", async () => {
  const blob = new Blob(["png"], { type: "image/png" });
  class ImageMock { set src(value) { assert.equal(value, "qr-source"); queueMicrotask(() => this.onload()); } }
  let canvas;
  await withGlobals({
    Image: ImageMock,
    document: { createElement() {
      canvas = { getContext: () => ({ drawImage() {} }), toBlob: (callback, type) => { assert.equal(type, "image/png"); callback(blob); } };
      return canvas;
    } },
  }, async () => {
    assert.equal(await renderQrPng("qr-source", 512), blob);
    assert.equal(canvas.width, 512);
    assert.equal(canvas.height, 512);
  });
  await withGlobals({ Image: ImageMock, document: { createElement: () => ({ getContext: () => null }) } }, async () => {
    await assert.rejects(renderQrPng("qr-source", 512), /Could not render/);
  });
  await withGlobals({ Image: ImageMock, document: { createElement: () => ({ getContext: () => ({ drawImage() {} }), toBlob: (callback) => callback(null) }) } }, async () => {
    await assert.rejects(renderQrPng("qr-source", 512), /Could not create PNG/);
  });
});
