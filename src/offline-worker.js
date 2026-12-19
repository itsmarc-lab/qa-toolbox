const FILES = __OFFLINE_FILES__;
const PREFIX = `qa-toolbox-offline:${self.registration.scope}:`;
const CACHE = `${PREFIX}__OFFLINE_VERSION__`;
const home = self.registration.scope;
const urls = FILES.map((file) => file === "index.html" ? home : new URL(file, home).href);
const files = new Set(urls);
const index = new URL("index.html", home).pathname;

async function save() {
  const existed = await caches.has(CACHE);
  const cache = await caches.open(CACHE);
  try { await cache.addAll(urls.map((url) => new Request(url, { cache: "reload" }))); }
  catch (error) { if (!existed) await caches.delete(CACHE); throw error; }
}

async function ready() {
  if (!await caches.has(CACHE)) return false;
  const cache = await caches.open(CACHE);
  const responses = await Promise.all(urls.map((url) => cache.match(url, { ignoreVary: true })));
  return responses.every(Boolean);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).some((key) => key.startsWith(PREFIX) && key !== CACHE);
    if (previous) {
      try { await save(); }
      catch (error) { await caches.delete(CACHE); throw error; }
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if (await ready()) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  const port = event.ports[0];
  if (!port || !["OFFLINE_STATUS", "SAVE_OFFLINE"].includes(event.data?.type)) return;
  event.waitUntil((async () => {
    try {
      if (event.data.type === "SAVE_OFFLINE") await save();
      port.postMessage({ ready: await ready() });
    } catch (error) {
      port.postMessage({ error: error.message || "Offline files could not be saved." });
    }
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  const isHome = event.request.mode === "navigate" && url.origin === scope.origin
    && (url.pathname === scope.pathname || url.pathname === index);
  if (!isHome && !files.has(url.href)) return;
  event.respondWith((async () => {
    if (!await caches.has(CACHE)) return fetch(event.request);
    const cache = await caches.open(CACHE);
    return (await cache.match(isHome ? home : url.href, { ignoreVary: true })) || fetch(event.request);
  })());
});
