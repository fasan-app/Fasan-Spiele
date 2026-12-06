// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – WebSocket mit nachgebildeter Laufzeit, nur für Tests: jede Nachricht in beide Richtungen kommt um eine feste Zeit
// später an (je Gerät und Relay verschieden). Die Reihenfolge bleibt erhalten. Verbindet nur dorthin, wohin der Schutz in
// nur-lokal.ts lässt (127.0.0.1). MPL-2.0
import type { SocketArt } from '../../src/netz/nostr';

/// verz(url) = Einweg-Laufzeit in ms zwischen diesem Gerät und dem Relay unter url.
export function verzoegerterSocket(verz: (url: string) => number): SocketArt {
  return class {
    onopen: ((ev: unknown) => void) | null = null;
    onclose: ((ev: unknown) => void) | null = null;
    onerror: ((ev: unknown) => void) | null = null;
    onmessage: ((ev: { data: unknown }) => void) | null = null;
    private readonly ws: WebSocket;
    private readonly d: number;
    constructor(url: string) {
      this.d = Math.max(0, verz(url));
      this.ws = new globalThis.WebSocket(url);
      this.ws.onopen = (ev) => this.onopen?.(ev);
      this.ws.onclose = (ev) => setTimeout(() => this.onclose?.(ev), this.d);
      this.ws.onerror = (ev) => this.onerror?.(ev);
      this.ws.onmessage = (ev) => { const data = ev.data; setTimeout(() => this.onmessage?.({ data }), this.d); };
    }
    get readyState(): number { return this.ws.readyState; }
    send(d: string): void { setTimeout(() => { if (this.ws.readyState === 1) this.ws.send(d); }, this.d); }
    close(): void { this.ws.close(); }
  };
}
