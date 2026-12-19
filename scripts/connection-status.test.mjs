import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server, Offline, subscribeConnection;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
const originalMatchMedia = Object.getOwnPropertyDescriptor(globalThis, "matchMedia");
const browser = new EventTarget();
const navigator = { onLine: true, userAgent: "test" };

before(async () => {
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  Object.defineProperty(globalThis, "navigator", { value: navigator, configurable: true });
  Object.defineProperty(globalThis, "matchMedia", { value: () => ({ matches: false }), configurable: true });
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ default: Offline, subscribeConnection } = await server.ssrLoadModule("/src/Offline.jsx"));
});

after(async () => {
  if (server) await server.close();
  for (const [name, descriptor] of [["window", originalWindow], ["navigator", originalNavigator], ["matchMedia", originalMatchMedia]]) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

test("shows the browser connection status", () => {
  navigator.onLine = true;
  assert.match(renderToStaticMarkup(React.createElement(Offline)), /connection-status online[^>]*>.*Connection: online/);
  navigator.onLine = false;
  assert.match(renderToStaticMarkup(React.createElement(Offline)), /connection-status offline[^>]*>.*Connection: offline/);
});

test("listens for both connection changes and unsubscribes", () => {
  let changes = 0;
  const unsubscribe = subscribeConnection(() => { changes++; });
  browser.dispatchEvent(new Event("offline"));
  browser.dispatchEvent(new Event("online"));
  assert.equal(changes, 2);
  unsubscribe();
  browser.dispatchEvent(new Event("offline"));
  browser.dispatchEvent(new Event("online"));
  assert.equal(changes, 2);
});
