import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server, handleImagePaste, handleFileDragOver, handleFileDrop, handleFileSelection, ScreenshotStitch;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ handleImagePaste, handleFileDragOver, handleFileDrop, handleFileSelection } = await server.ssrLoadModule("/src/ui.jsx"));
  ({ default: ScreenshotStitch } = await server.ssrLoadModule("/src/tools/ScreenshotStitch.jsx"));
});
after(async () => { if (server) await server.close(); });

function pasteEvent(clipboardData, target = {}) {
  return { clipboardData, target, prevented: false, preventDefault() { this.prevented = true; } };
}

test("pastes clipboard images, including multiple images and item-only clipboards", () => {
  const first = { name: "one.png", type: "image/png" }, second = { name: "two.jpg", type: "image/jpeg" };
  let received;
  const event = pasteEvent({ files: [{ type: "text/plain" }, first, second] });
  handleImagePaste(event, (files) => { received = files; });
  assert.equal(event.prevented, true);
  assert.deepEqual(received, [first, second]);

  const fallback = pasteEvent({ files: [], items: [{ kind: "file", type: "image/png", getAsFile: () => first }] });
  handleImagePaste(fallback, (files) => { received = files; });
  assert.equal(fallback.prevented, true);
  assert.deepEqual(received, [first]);
});

test("leaves text pastes and editable fields alone", () => {
  const image = { type: "image/png" };
  for (const event of [
    pasteEvent({ files: [], items: [{ kind: "string", type: "text/plain" }] }),
    pasteEvent({ files: [image] }, { isContentEditable: true }),
    pasteEvent({ files: [image], getData: () => "text" }, { closest: (selector) => selector.startsWith("textarea") ? {} : null }),
    { ...pasteEvent({ files: [image] }), defaultPrevented: true },
    pasteEvent(null),
  ]) {
    handleImagePaste(event, () => assert.fail("Unexpected image upload"));
    assert.equal(event.prevented, false);
  }
});

test("allows image-only paste while a text field is focused", () => {
  const image = { type: "image/png" };
  const event = pasteEvent({ files: [image], getData: () => "" }, { closest: (selector) => selector.startsWith("textarea") ? {} : null });
  let received;
  handleImagePaste(event, (files) => { received = files; });
  assert.deepEqual(received, [image]);
  assert.equal(event.prevented, true);
});

test("manual selection and file drops preserve all files and reset the input", () => {
  const files = [{ name: "one.png" }, { name: "two.png" }];
  let received;
  const selection = { target: { files, value: "selected" } };
  handleFileSelection(selection, (picked) => { received = picked; });
  assert.deepEqual(received, files);
  assert.equal(selection.target.value, "");

  const drop = { dataTransfer: { files }, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
  handleFileDrop(drop, (picked) => { received = picked; });
  assert.deepEqual(received, files);
  assert.equal(drop.prevented, true);
  assert.equal(drop.stopped, true);

  const empty = { ...drop, dataTransfer: { files: [] }, prevented: false, stopped: false };
  handleFileDrop(empty, () => assert.fail("Empty drop should not upload"));
  assert.equal(empty.prevented, false);
  assert.equal(empty.stopped, false);
});

test("accepts file drags without interfering with other drags", () => {
  for (const [types, expected] of [[["Files"], true], [["text/plain"], false]]) {
    const event = { dataTransfer: { types }, prevented: false, preventDefault() { this.prevented = true; } };
    handleFileDragOver(event);
    assert.equal(event.prevented, expected);
  }
});

test("stitcher retains multiple file selection and explains paste and drop", () => {
  const html = renderToStaticMarkup(React.createElement(ScreenshotStitch));
  assert.match(html, /type="file"[^>]*accept="image\/\*"[^>]*multiple/);
  assert.match(html, /Choose, drop, or paste images/);
});
