import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server, Price, editPriceKeypad;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ Price, editPriceKeypad } = await server.ssrLoadModule("/src/tools/Price.jsx"));
});
after(async () => { if (server) await server.close(); });

test("provides one shared keypad and keeps the existing number fields", () => {
  const html = renderToStaticMarkup(React.createElement(Price));
  assert.equal((html.match(/aria-label="Number keypad"/g) || []).length, 1);
  assert.equal((html.match(/type="number"/g) || []).length, 6);
  assert.match(html, /Editing: Price/);
  assert.match(html, /aria-label="Backspace"/);
  assert.match(html, />Clear<\/button>/);
  assert.match(html, /class="price-output"[\s\S]*Preview[\s\S]*Subtotal:/);
});

test("enters and edits decimal values without losing the trailing decimal", () => {
  let value = "";
  for (const key of ["1", "2", ".", "5"]) value = editPriceKeypad(value, key, false);
  assert.equal(value, "12.5");
  assert.equal(editPriceKeypad("12", ".", false), "12.");
  assert.equal(editPriceKeypad("12.", ".", false), "12.");
  assert.equal(editPriceKeypad("12.", "backspace", false), "12");
  assert.equal(editPriceKeypad("0", "7", false), "7");
  assert.equal(editPriceKeypad("12.5", "clear", false), "");
});

test("keeps quantity whole and does not silently erase unsupported values", () => {
  assert.equal(editPriceKeypad("1", ".", true), "1");
  assert.equal(editPriceKeypad("1e3", "7", false), "1e3");
  assert.equal(editPriceKeypad("-2", "backspace", false), "-2");
  assert.equal(editPriceKeypad("1e3", "clear", false), "");
});
