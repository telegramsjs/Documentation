// Weak or lost connection: pages that were opened once stay readable.
const PAGES = "tsd-pages-v1";
const ASSETS = "tsd-assets-v1";
const LIMIT = { [PAGES]: 60, [ASSETS]: 200 };
const SLOW_MS = 4000;
// The 3D emoji of src/lib/emoji.ts: a pinned version, so a saved copy never goes stale
const EMOJI = "https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("tsd-") && !(name in LIMIT)) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);

async function save(name, request, response) {
  if (!response.ok || response.redirected || !["basic", "cors"].includes(response.type)) return;
  const cache = await caches.open(name);
  // Deleted first, so that the order of the keys is the order of use
  await cache.delete(request);
  await cache.put(request, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT[name])).map((key) => cache.delete(key)));
}

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

async function offlinePage() {
  const keys = await (await caches.open(PAGES)).keys();
  const links = keys
    .reverse()
    .map((key) => escapeHtml(new URL(key.url).pathname))
    .map((path) => `<li><a href="${path}">${path}</a></li>`)
    .join("");
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Offline | Telegramsjs</title>
<style>body{max-width:40rem;margin:auto;padding:2rem 1rem;font:1rem/1.7 system-ui,sans-serif;background:#0b0f17;color:#d5dbe6}a{color:#5cbcf7;overflow-wrap:anywhere}button{font:inherit;padding:.5rem 1.2rem;border:0;border-radius:99px;background:#2aa3ef;color:#001}</style>
<h1>🦜 No connection</h1><p>This page has not been opened before, so there is no saved copy.</p><button onclick="location.reload()">Try again</button>
${links ? `<h2>Saved pages</h2><ul>${links}</ul>` : ""}</html>`;
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function page(e) {
  const url = new URL(e.request.url);
  const key = url.origin + url.pathname;
  const network = fetch(e.request).then((response) => {
    e.waitUntil(save(PAGES, key, response.clone()));
    return response;
  });
  const saved = await (await caches.open(PAGES)).match(key);
  if (!saved) return network.catch(offlinePage);
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, saved));
  return Promise.race([network.catch(() => saved), slow]);
}

async function asset(e) {
  // CSS backgrounds ask without CORS, <img crossorigin> with it: one CORS request serves and saves both
  const request = e.request.url.startsWith(EMOJI) ? new Request(e.request.url, { mode: "cors", credentials: "omit" }) : e.request;
  const saved = await caches.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  e.waitUntil(save(ASSETS, request.url, response.clone()));
  return response;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (e.request.url.startsWith(EMOJI)) return e.respondWith(asset(e));
  if (url.origin !== location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(page(e));
  else if (/^\/(_astro|hats)\/|^\/(logo|favicon)/.test(url.pathname)) e.respondWith(asset(e));
});
