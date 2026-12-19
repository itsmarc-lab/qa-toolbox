import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server, DataGen, TYPES;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ DataGen, TYPES } = await server.ssrLoadModule("/src/tools/generate.jsx"));
});
after(async () => { if (server) await server.close(); });

test("offers decimal and float examples as a separate input type", () => {
  const html = renderToStaticMarkup(React.createElement(DataGen));
  const options = Array.from(html.matchAll(/<option\b[^>]*>(.*?)<\/option>/g), (match) => match[1]);
  assert.ok(options.includes("Decimal / Float"));
  assert.ok(options.includes("Number"));
});

test("provides fractional, negative and exponent cases and malformed inputs", () => {
  const { valid, invalid } = TYPES["Decimal / Float"];
  const values = valid.map(([, value]) => value);
  assert.ok(values.some((value) => Number(value) < 0));
  assert.ok(values.some((value) => Number(value) > 0 && Number(value) < 1));
  assert.ok(values.some((value) => /e/i.test(value) && Number.isFinite(Number(value))));
  assert.ok(values.every((value) => value !== "" && Number.isFinite(Number(value))));
  const edgeCases = invalid.map(([, value]) => value);
  assert.ok(edgeCases.includes("1.2.3"));
  assert.ok(edgeCases.includes("1.2e"));
  assert.ok(edgeCases.includes("1e309"));
});

test("labels valid and invalid result groups", () => {
  const html = renderToStaticMarkup(React.createElement(DataGen));
  assert.match(html, /class="generator-heading valid"[\s\S]*?<span>Valid<\/span>/);
  assert.match(html, /class="generator-heading invalid"[\s\S]*?<span>Invalid and edge cases<\/span>/);
});
