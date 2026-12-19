import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const source = (await readFile(new URL("../src/offline-worker.js", import.meta.url), "utf8"))
  .replace("__OFFLINE_FILES__", JSON.stringify(["index.html", "assets/tool.js"]))
  .replace("__OFFLINE_VERSION__", "current");
const scope = "https://example.test/toolbox/";
const prefix = `qa-toolbox-offline:${scope}:`;

function worker() {
  const handlers = {}, stores = new Map();
  let fail = false, network = true;
  const caches = {
    keys: async () => [...stores.keys()],
    has: async (name) => stores.has(name),
    delete: async (name) => stores.delete(name),
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        addAll: async (requests) => {
          if (fail) throw new Error("Download failed");
          for (const request of requests) entries.set(request.url, `cached ${request.url}`);
        },
        match: async (request, options) => {
          if (!options?.ignoreVary && typeof request !== "string" && request.headers?.get("Origin")) return undefined;
          return entries.get(typeof request === "string" ? request : request.url);
        },
      };
    },
  };
  const self = { registration: { scope }, clients: { claim: async () => {} }, addEventListener: (type, handler) => { handlers[type] = handler; } };
  vm.runInNewContext(source, { self, caches, Request, URL, Set, Promise, fetch: async () => {
    if (!network) throw new Error("Network unavailable");
    return "network";
  } });
  const lifecycle = async (type) => { let task; handlers[type]({ waitUntil: (value) => { task = value; } }); return task; };
  const message = async (type) => {
    let task, result;
    handlers.message({ data: { type }, ports: [{ postMessage: (value) => { result = value; } }], waitUntil: (value) => { task = value; } });
    await task;
    return result;
  };
  const request = async (url, mode = "navigate", method = "GET", headers = new Headers()) => {
    let response;
    handlers.fetch({ request: { url, mode, method, headers }, respondWith: (value) => { response = value; } });
    return response;
  };
  return { stores, lifecycle, message, request, setFail: (value) => { fail = value; }, setNetwork: (value) => { network = value; } };
}

test("offline files are not saved before the user opts in", async () => {
  const w = worker();
  await w.lifecycle("install"); await w.lifecycle("activate");
  assert.equal((await w.message("OFFLINE_STATUS")).ready, false);
  assert.equal(w.stores.size, 0);
  assert.equal(await w.request(scope), "network");
  assert.equal(await w.request("https://other.test/file"), undefined);
});

test("saving caches the home page and lazy-loaded tools for offline use", async () => {
  const w = worker();
  assert.equal((await w.message("SAVE_OFFLINE")).ready, true);
  w.setNetwork(false);
  assert.equal(await w.request(`${scope}?test=1`), `cached ${scope}`);
  assert.equal(await w.request(`${scope}index.html`), `cached ${scope}`);
  assert.equal(await w.request(`${scope}assets/tool.js`, "cors", "GET", new Headers({ Origin: "https://example.test" })), `cached ${scope}assets/tool.js`);
  assert.equal(await w.request(scope, "navigate", "POST"), undefined);
});

test("failed downloads report an error without keeping an incomplete cache", async () => {
  const w = worker(); w.setFail(true);
  assert.equal((await w.message("SAVE_OFFLINE")).error, "Download failed");
  assert.equal(w.stores.size, 0);
});

test("updates retain the old cache if downloading the new version fails", async () => {
  const w = worker();
  w.stores.set(`${prefix}old`, new Map([["old", "saved"]]));
  w.setFail(true);
  await assert.rejects(w.lifecycle("install"), /Download failed/);
  assert.deepEqual([...w.stores.keys()], [`${prefix}old`]);
});

test("a successful update replaces only this toolbox's old cache", async () => {
  const w = worker();
  w.stores.set(`${prefix}old`, new Map([[`${scope}index.html`, "old home"]]));
  w.stores.set("unrelated", new Map());
  await w.lifecycle("install"); await w.lifecycle("activate");
  assert.equal((await w.message("OFFLINE_STATUS")).ready, true);
  assert.equal(w.stores.has(`${prefix}old`), false);
  assert.equal(w.stores.has("unrelated"), true);
  w.setNetwork(false);
  assert.equal(await w.request(scope), `cached ${scope}`);
});
