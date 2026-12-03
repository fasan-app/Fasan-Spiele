// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Dienst-Skript für Offline: legt beim Einrichten alle Dateien der Version ab (Liste sw-dateien.json aus dem Bau).
// Dateien mit Prüfsumme im Namen: aus dem Speicher; Startseite: erst Netz, sonst Speicher. Eine neue Version wartet, bis alle Tabs
// geschlossen sind oder die App auf der Startseite „Neu laden“ anbietet – nie ein Neuladen mitten in einer Partie. MPL-2.0
const PRAEFIX = 'fasan-spiele-';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const r = await fetch('sw-dateien.json', { cache: 'no-store' });
    const { version, dateien } = await r.json();
    const c = await caches.open(PRAEFIX + version);
    await c.addAll(dateien);
    await (await caches.open(PRAEFIX + 'aktuell')).put('version', new Response(version));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const v = await (await (await caches.open(PRAEFIX + 'aktuell')).match('version'))?.text();
    for (const k of await caches.keys()) if (k.startsWith(PRAEFIX) && k !== PRAEFIX + v && k !== PRAEFIX + 'aktuell') await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'jetzt-wechseln') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request, { ignoreSearch: true, ignoreVary: true })) ?? (await caches.match('./', { ignoreVary: true })) ?? Response.error()));
    return;
  }
  e.respondWith((async () => (await caches.match(e.request, { ignoreVary: true })) ?? fetch(e.request))());
});
