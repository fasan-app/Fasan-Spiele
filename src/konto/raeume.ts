// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Raumliste des Kontos: beigetretene Räume mit Spiel, Kennung, Schlüssel, Relays, Mitspieler-Namen und letztem Stand.
// Liegt verschlüsselt im Tresor (konto.ts, IdbTresor „raeume“), nie lesbar im Gerät. Abgleich mit anderen Geräten über das
// Konto-Ereignis (konto.ts): Räume und verlassene Räume reisen mit, Namen und Stand bleiben nur auf dem Gerät. MPL-2.0
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { einladungLesen, raumAusSchluessel, type EinladungsProblem, type Raum } from '../netz/raum';
import type { KontoInhalt, Tresor } from './konto';

export interface LetzterStand { laenge: number; vorbei: boolean; amZugIch: boolean }

export interface RaumEintrag {
  tag: string;
  schluessel: string; // hex, geheim
  spiel: string;
  relays: string[];
  optionen: Record<string, unknown>;
  mitspieler: string[]; // Namen, wie zuletzt gesehen
  stand: LetzterStand | null;
  /// Zähler der Reihenfolge, in der Räume dazukamen (für die Liste; nie die Uhr)
  nr: number;
}

interface Daten { v: 1; raeume: RaumEintrag[]; entfernt: string[]; kontoStand: number; kontoVorig: number }

const leer = (): Daten => ({ v: 1, raeume: [], entfernt: [], kontoStand: 0, kontoVorig: 0 });

export class Raumliste {
  private d: Daten = leer();
  private geladen: Promise<void>;

  constructor(private readonly tresor: Tresor) {
    this.geladen = tresor.lesen().then((s) => { if (s) this.d = { ...leer(), ...(JSON.parse(s) as Daten) }; });
  }

  private async sichern(): Promise<void> { await this.tresor.schreiben(JSON.stringify(this.d)); }

  async auflisten(): Promise<RaumEintrag[]> {
    await this.geladen;
    return [...this.d.raeume].sort((a, b) => b.nr - a.nr).map((r) => structuredClone(r));
  }

  async finden(tag: string): Promise<RaumEintrag | undefined> {
    await this.geladen;
    const r = this.d.raeume.find((x) => x.tag === tag);
    return r ? structuredClone(r) : undefined;
  }

  static raum(e: RaumEintrag): Raum { return raumAusSchluessel(hexToBytes(e.schluessel), e.spiel, e.relays); }

  async hinzufuegen(r: Raum, optionen: Record<string, unknown> = {}): Promise<RaumEintrag> {
    await this.geladen;
    const da = this.d.raeume.find((x) => x.tag === r.tag);
    if (da) return structuredClone(da);
    const e: RaumEintrag = { tag: r.tag, schluessel: bytesToHex(r.schluessel), spiel: r.spiel, relays: [...r.relays], optionen, mitspieler: [], stand: null, nr: Math.max(0, ...this.d.raeume.map((x) => x.nr)) + 1 };
    this.d.raeume.push(e);
    // wer einen verlassenen Raum wieder betritt, will ihn wieder sehen
    this.d.entfernt = this.d.entfernt.filter((s) => s !== e.schluessel);
    await this.sichern();
    return structuredClone(e);
  }

  async beitreten(link: string): Promise<{ eintrag: RaumEintrag } | { problem: EinladungsProblem }> {
    const x = einladungLesen(link);
    if (!('raum' in x)) return x;
    return { eintrag: await this.hinzufuegen(x.raum) };
  }

  async verlassen(tag: string): Promise<boolean> {
    await this.geladen;
    const r = this.d.raeume.find((x) => x.tag === tag);
    if (!r) return false;
    this.d.raeume = this.d.raeume.filter((x) => x !== r);
    this.d.entfernt.push(r.schluessel);
    await this.sichern();
    return true;
  }

  async aktualisieren(tag: string, w: { mitspieler?: string[]; stand?: LetzterStand | null }): Promise<void> {
    await this.geladen;
    const r = this.d.raeume.find((x) => x.tag === tag);
    if (!r) return;
    const neu = { ...r, ...(w.mitspieler ? { mitspieler: w.mitspieler } : {}), ...(w.stand !== undefined ? { stand: w.stand } : {}) };
    if (JSON.stringify(neu) === JSON.stringify(r)) return;
    Object.assign(r, neu);
    await this.sichern();
  }

  // ---- Abgleich über das Konto-Ereignis ----

  async kontoInhalt(name: string, farbe: number, neuerStand: boolean): Promise<KontoInhalt> {
    await this.geladen;
    if (neuerStand) { this.d.kontoStand++; await this.sichern(); }
    return {
      v: 1, stand: this.d.kontoStand, name, farbe,
      raeume: this.d.raeume.map((r) => ({ schluessel: r.schluessel, relays: r.relays, spiel: r.spiel })),
      entfernt: [...this.d.entfernt],
    };
  }

  /// created_at des letzten eigenen Konto-Ereignisses (konto.ts kontoEreignis, Parameter vorig)
  async vorig(): Promise<number> { await this.geladen; return this.d.kontoVorig; }
  async gesendet(createdAt: number): Promise<void> { await this.geladen; this.d.kontoVorig = createdAt; await this.sichern(); }

  /// Übernimmt den zusammengeführten Stand aller Geräte: fehlende Räume dazu, anderswo verlassene weg. Liefert Anzahl der Änderungen.
  async uebernehmen(k: KontoInhalt): Promise<number> {
    await this.geladen;
    let n = 0;
    this.d.kontoStand = Math.max(this.d.kontoStand, k.stand);
    const weg = new Set(k.entfernt);
    for (const s of weg) if (!this.d.entfernt.includes(s)) this.d.entfernt.push(s);
    const vorher = this.d.raeume.length;
    this.d.raeume = this.d.raeume.filter((r) => !weg.has(r.schluessel));
    n += vorher - this.d.raeume.length;
    for (const r of k.raeume) {
      if (weg.has(r.schluessel)) continue;
      let raum: Raum;
      try { raum = raumAusSchluessel(hexToBytes(r.schluessel), r.spiel ?? '', r.relays); } catch { continue; }
      if (this.d.raeume.some((x) => x.tag === raum.tag)) continue;
      this.d.raeume.push({ tag: raum.tag, schluessel: r.schluessel, spiel: raum.spiel, relays: raum.relays, optionen: {}, mitspieler: [], stand: null, nr: Math.max(0, ...this.d.raeume.map((x) => x.nr)) + 1 });
      n++;
    }
    await this.sichern();
    return n;
  }
}
