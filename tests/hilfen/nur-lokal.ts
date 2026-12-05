// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Schutz für alle Tests (Beschluss 02.11.: nie in fremde Dienste schreiben): WebSocket und fetch dürfen nur
// 127.0.0.1/localhost erreichen. Jeder andere Versuch wirft sofort, bevor eine Verbindung entsteht. MPL-2.0
const lokal = (u: string) => {
  try {
    const h = new URL(u).hostname;
    return h === '127.0.0.1' || h === 'localhost' || h === '[::1]';
  } catch {
    return false;
  }
};

const Echt = globalThis.WebSocket;
if (Echt) {
  globalThis.WebSocket = class extends Echt {
    constructor(url: string | URL, p?: string | string[]) {
      if (!lokal(String(url))) throw new Error(`Test wollte fremden Dienst erreichen: ${String(url)}`);
      super(url, p);
    }
  } as typeof WebSocket;
}
const echtFetch = globalThis.fetch;
if (echtFetch) {
  globalThis.fetch = ((u: RequestInfo | URL, i?: RequestInit) => {
    const url = typeof u === 'string' ? u : u instanceof URL ? u.href : u.url;
    if (!lokal(url) && !url.startsWith('data:') && !url.startsWith('file:')) return Promise.reject(new Error(`Test wollte fremden Dienst erreichen: ${url}`));
    return echtFetch(u, i);
  }) as typeof fetch;
}
