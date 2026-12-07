// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Zugkette (Beschluss 03.12., Familie): Eine Partie ist eine Kette, die nur wächst. Jedes Glied trägt seine Nummer
// und die Prüfsumme des Vorgängers. Es gibt nichts zu überschreiben: Ein Glied auf einen veralteten Vorgänger wird abgelehnt, zwei
// verschiedene Glieder mit derselben Nummer sind eine Gabel und werden gemeldet, nie still entschieden. Die Uhr zählt nie. MPL-2.0
import { summe } from './hash';
import type { Regeln } from './regeln';

export interface Glied<Z> {
  partie: string;
  nr: number; // 0 = erster Zug
  vor: string; // Prüfsumme des Vorgängers (beim ersten Zug: Prüfsumme des Kopfes)
  von: string; // Kennung des Spielers (öffentlicher Schlüssel)
  zug: Z;
}

export interface Kopf {
  partie: string;
  spiel: string;
  regelVersion: number;
  spieler: string[]; // Kennungen in Sitzreihenfolge
  optionen: Record<string, unknown>;
  mindestApp: number; // ältere App-Versionen dürfen lesen, nicht schreiben
}

export type Antwort =
  | { ok: true }
  | { ok: false; grund: 'veraltet' | 'gabel' | 'luecke' | 'fremd' | 'nicht-am-zug' | 'regelwidrig' | 'beendet' | 'doppelt' };

export class Zugkette<S, Z> {
  private glieder: Glied<Z>[] = [];
  private summen: string[] = [];
  private zustaende: S[];
  private wartend = new Map<number, Glied<Z>[]>();
  /// Gemeldete Gabeln: an Nummer nr liegt bereits ein anderes Glied.
  readonly gabeln: { nr: number; vorhanden: string; neu: string }[] = [];
  readonly kopfSumme: string;

  constructor(readonly kopf: Kopf, private readonly regeln: Regeln<S, Z>) {
    if (kopf.spiel !== regeln.id || kopf.regelVersion !== regeln.version) throw new Error('Regeln passen nicht zur Partie');
    this.kopfSumme = summe(kopf);
    this.zustaende = [regeln.start(kopf.spieler.length, kopf.optionen)];
  }

  get laenge(): number { return this.glieder.length; }
  get zustand(): S { return this.zustaende[this.zustaende.length - 1]!; }
  get letzteSumme(): string { return this.summen[this.summen.length - 1] ?? this.kopfSumme; }
  get alle(): readonly Glied<Z>[] { return this.glieder; }
  /// Wer ist am Zug (Kennung)?
  get amZug(): string | undefined { return this.regeln.ende(this.zustand) ? undefined : this.kopf.spieler[this.regeln.amZug(this.zustand)]; }

  /// Baut das nächste Glied für einen eigenen Zug (prüft nichts – das macht anhaengen).
  naechstes(von: string, zug: Z): Glied<Z> {
    return { partie: this.kopf.partie, nr: this.laenge, vor: this.letzteSumme, von, zug };
  }

  /// Nimmt ein Glied an, egal ob eigen oder empfangen. Glieder dürfen in beliebiger Reihenfolge und mehrfach eintreffen.
  anhaengen(g: Glied<Z>): Antwort {
    if (g.partie !== this.kopf.partie) return { ok: false, grund: 'fremd' };
    const s = summe(g);
    if (g.nr < this.laenge) {
      if (this.summen[g.nr] === s) return { ok: false, grund: 'doppelt' };
      this.gabeln.push({ nr: g.nr, vorhanden: this.summen[g.nr]!, neu: s });
      return { ok: false, grund: 'gabel' };
    }
    if (g.nr > this.laenge) {
      const l = this.wartend.get(g.nr) ?? [];
      if (!l.some((x) => summe(x) === s)) l.push(g);
      this.wartend.set(g.nr, l);
      return { ok: false, grund: 'luecke' };
    }
    const r = this.pruefe(g);
    if (!r.ok) return r;
    this.glieder.push(g);
    this.summen.push(s);
    this.zustaende.push(this.regeln.ziehe(this.zustand, g.zug));
    this.nachruecken();
    return { ok: true };
  }

  private pruefe(g: Glied<Z>): Antwort {
    if (g.vor !== this.letzteSumme) return { ok: false, grund: 'veraltet' };
    if (this.regeln.ende(this.zustand)) return { ok: false, grund: 'beendet' };
    if (this.regeln.jederDarf ? !this.kopf.spieler.includes(g.von) : this.amZug !== g.von) return { ok: false, grund: 'nicht-am-zug' };
    if (!this.regeln.erlaubt(this.zustand, g.zug)) return { ok: false, grund: 'regelwidrig' };
    return { ok: true };
  }

  private nachruecken(): void {
    for (;;) {
      const l = this.wartend.get(this.laenge);
      if (!l) return;
      this.wartend.delete(this.laenge);
      const passend = l.find((x) => this.pruefe(x).ok);
      if (!passend) return;
      this.anhaengen(passend);
    }
  }

  /// Für Speichern und Übertragen: Kopf plus Glieder. Laden rechnet alles nach.
  export(): { kopf: Kopf; glieder: Glied<Z>[] } { return { kopf: this.kopf, glieder: this.glieder.slice() }; }
  static laden<S, Z>(d: { kopf: Kopf; glieder: Glied<Z>[] }, regeln: Regeln<S, Z>): Zugkette<S, Z> {
    const k = new Zugkette(d.kopf, regeln);
    for (const g of d.glieder) {
      const r = k.anhaengen(g);
      if (!r.ok) throw new Error(`Gespeicherte Partie ungültig bei Zug ${g.nr}: ${r.grund}`);
    }
    return k;
  }
}
