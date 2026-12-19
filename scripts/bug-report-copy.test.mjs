import assert from "node:assert/strict";
import { test } from "node:test";
import { copyText } from "../src/copy.js";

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

function documentMock(copy) {
  let listener;
  return {
    activeElement: { focus() {} },
    body: { appendChild() {} },
    querySelector: () => null,
    createElement: () => ({ style: {}, focus() {}, select() {}, setSelectionRange() {}, remove() {} }),
    addEventListener: (type, fn) => { if (type === "copy") listener = fn; },
    removeEventListener: () => { listener = null; },
    execCommand: () => copy(listener),
  };
}

test("copies rich and plain formats together through the copy event", async () => {
  const data = {};
  const document = documentMock((listener) => {
    listener({ preventDefault() {}, clipboardData: { setData: (type, value) => { data[type] = value; } } });
    return true;
  });
  await withGlobals({ document, navigator: {} }, async () => {
    await copyText("Plain text", "<ul><li>Formatted</li></ul>");
  });
  assert.equal(data["text/plain"], "Plain text");
  assert.equal(data["text/html"], "<ul><li>Formatted</li></ul>");
});

test("uses a rich clipboard item when the copy event fails", async () => {
  let item;
  class ClipboardItemMock { constructor(formats) { this.formats = formats; } }
  await withGlobals({
    document: documentMock(() => false),
    navigator: { clipboard: { write: async ([value]) => { item = value; } } },
    ClipboardItem: ClipboardItemMock,
  }, async () => {
    await copyText("Plain text", "<b>Formatted</b>");
  });
  assert.equal(await item.formats["text/plain"].text(), "Plain text");
  assert.equal(await item.formats["text/html"].text(), "<b>Formatted</b>");
});

test("does not report success when only plain-text copying is available", async () => {
  let copied = false;
  await withGlobals({
    document: documentMock(() => false),
    navigator: { clipboard: { writeText: async () => { copied = true; } } },
    ClipboardItem: undefined,
  }, async () => {
    await assert.rejects(copyText("Plain text", "<b>Formatted</b>"), /Rich-text copying is unavailable/);
  });
  assert.equal(copied, false);
});
