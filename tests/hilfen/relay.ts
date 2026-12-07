// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – kleines Nostr-Relay nur für Tests (NIP-01), lauscht ausschließlich auf 127.0.0.1. Prüft id und Signatur, speichert
// normale Ereignisse, ersetzt ersetzbare/adressierbare, speichert ephemere nicht. Mit Schaltern für Fehlerfälle: Verbindungen
// kappen, Ereignisse vergessen („Relay liefert alten Stand“), Neustart auf demselben Port. Nie gegen Relays im Internet. MPL-2.0
import { WebSocketServer, type WebSocket } from 'ws';
import { gueltig, passtEiner, tagWert, type Ereignis, type Filter } from '../../src/netz/nostr';

export class TestRelay {
  gespeichert: Ereignis[] = [];
  /// alles, was je ankam (auch ephemere) – „was sieht der Betreiber?“
  gesehen: Ereignis[] = [];
  private wss: WebSocketServer | null = null;
  private subs = new Map<WebSocket, Map<string, Filter[]>>();
  port = 0;
  /// nimmt Ereignisse an, antwortet aber nie mit OK (ein hängendes Relay)
  stumm = false;

  get url(): string { return `ws://127.0.0.1:${this.port}`; }

  async starten(port = 0): Promise<this> {
    const wss = new WebSocketServer({ host: '127.0.0.1', port });
    await new Promise<void>((r, f) => { wss.once('listening', () => r()); wss.once('error', f); });
    this.wss = wss;
    this.port = (wss.address() as { port: number }).port;
    wss.on('connection', (ws) => {
      this.subs.set(ws, new Map());
      ws.on('message', (d) => this.nachricht(ws, String(d)));
      ws.on('close', () => this.subs.delete(ws));
    });
    return this;
  }

  private nachricht(ws: WebSocket, roh: string): void {
    let m: unknown[];
    try { m = JSON.parse(roh); } catch { ws.send(JSON.stringify(['NOTICE', 'invalid: json'])); return; }
    if (m[0] === 'EVENT') {
      const e = m[1] as Ereignis;
      if (!gueltig(e)) { ws.send(JSON.stringify(['OK', (e as Ereignis)?.id ?? '', false, 'invalid: signature'])); return; }
      this.gesehen.push(e);
      const neu = this.annehmen(e);
      if (!this.stumm) ws.send(JSON.stringify(['OK', e.id, true, neu ? '' : 'duplicate: already have this event']));
      if (neu) for (const [s, subs] of this.subs) for (const [id, f] of subs) if (passtEiner(f, e)) s.send(JSON.stringify(['EVENT', id, e]));
    } else if (m[0] === 'REQ' && typeof m[1] === 'string') {
      const f = m.slice(2) as Filter[];
      this.subs.get(ws)?.set(m[1], f);
      for (const e of this.gespeichert) if (passtEiner(f, e)) ws.send(JSON.stringify(['EVENT', m[1], e]));
      ws.send(JSON.stringify(['EOSE', m[1]]));
    } else if (m[0] === 'CLOSE' && typeof m[1] === 'string') {
      this.subs.get(ws)?.delete(m[1]);
    }
  }

  /// true = neu (wird verteilt)
  private annehmen(e: Ereignis): boolean {
    const k = e.kind;
    if (k >= 20000 && k < 30000) return true; // ephemer: verteilen, nicht speichern
    if (this.gespeichert.some((x) => x.id === e.id)) return false;
    const ersetzbar = (k >= 10000 && k < 20000) || k === 0 || k === 3;
    const adressierbar = k >= 30000 && k < 40000;
    if (ersetzbar || adressierbar) {
      const i = this.gespeichert.findIndex((x) => x.kind === k && x.pubkey === e.pubkey && (!adressierbar || tagWert(x, 'd') === tagWert(e, 'd')));
      if (i >= 0) {
        const alt = this.gespeichert[i]!;
        if (alt.created_at > e.created_at || (alt.created_at === e.created_at && alt.id < e.id)) return false;
        this.gespeichert[i] = e;
        return true;
      }
    }
    this.gespeichert.push(e);
    return true;
  }

  /// alle Verbindungen hart trennen (Funkloch); Relay bleibt erreichbar
  kappen(): void { for (const ws of this.subs.keys()) ws.terminate(); }

  /// Relay vergisst Ereignisse (alter Stand, Bereinigung)
  vergessen(welche: (e: Ereignis) => boolean): void { this.gespeichert = this.gespeichert.filter((e) => !welche(e)); }

  async stoppen(): Promise<void> {
    const w = this.wss;
    this.wss = null;
    if (!w) return;
    for (const ws of this.subs.keys()) ws.terminate();
    await new Promise<void>((r) => w.close(() => r()));
  }
}

export const warte = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/// Wartet, bis bed() wahr ist (oder wirft nach frist ms).
export async function bis(bed: () => boolean, frist = 5000, was = 'Bedingung'): Promise<void> {
  const ende = Date.now() + frist;
  while (!bed()) {
    if (Date.now() > ende) throw new Error(`Zeit abgelaufen: ${was}`);
    await warte(5);
  }
}
