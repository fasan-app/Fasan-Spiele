// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Ablauf einer Sperrsteine-Partie mit 2 bis 4 Plätzen: jeder Platz ist ein Mensch am Gerät oder ein Computer
// (Stufe 1–5). Jeder Zug läuft durch die Zugkette und wird sofort gespeichert (Neuladen geht an derselben Stelle weiter).
// Der Wurf ist ein eigener Zug: Menschen würfeln mit dem Zufallsstrom des Geräts, der Computer ebenso, nie mit Vorwissen.
// Der Computer „überlegt“ eine menschlich schwankende Zeit und sieht nur das Brett. MPL-2.0
import { Zugkette, type Kopf } from '../../kern/zugkette';
import { Strom } from '../../kern/zufall';
import { lesen, schreiben } from '../../kern/speicher';
import { regeln as R, type S, type Z } from './regeln';
import { kiZug } from './ki';
import { strategeZug } from './stratege';
import { protokolliere } from '../../kern/protokoll';

/** Plätze in Sitzreihenfolge: 0 = Mensch am Gerät, 1–5 = Computer dieser Stufe. */
export interface Modus { plaetze: number[] }
export type Bilanz = Record<string, [number, number, number]>;
type Export = ReturnType<Zugkette<S, Z>['export']>;

export class SperrPartie {
  modus = $state<Modus | null>(null);
  kette = $state.raw<Zugkette<S, Z> | null>(null);
  zustand = $state.raw<S | null>(null);
  laenge = $state(0);
  denkt = $state(false);
  geladen = $state(false);
  bilanz = $state<Bilanz>({});
  private uhr: ReturnType<typeof setTimeout> | undefined;
  /** Bis wann die Ansicht noch zeigt (Würfel rollt, Figur läuft; performance.now()): der Computer handelt erst danach. */
  belegtBis = 0;
  private strom = Strom.frisch();

  constructor(private readonly bei: { zug?: (z: Z, alt: S, neu: S, computer: boolean) => void; ende?: (sieger: number, sieg: boolean | null) => void } = {}) {}

  async laden(): Promise<void> {
    this.bilanz = (await lesen<Bilanz>('bilanz/sperrsteine')) ?? {};
    const g = await lesen<{ modus: Modus; daten: Export }>('partie/sperrsteine/lokal');
    if (g) {
      try { this.setze(g.modus, Zugkette.laden(g.daten, R)); this.computerDran(true); } catch { this.setze(null, null); }
    }
    this.geladen = true;
  }
  private setze(m: Modus | null, k: Zugkette<S, Z> | null) { this.modus = m; this.kette = k; this.zustand = k?.zustand ?? null; this.laenge = k?.laenge ?? 0; }

  neu(plaetze: number[]) {
    this.abbrechen();
    const n = Math.max(2, Math.min(4, plaetze.length));
    const p = plaetze.slice(0, n);
    const kopf: Kopf = { partie: crypto.randomUUID(), spiel: R.id, regelVersion: R.version, spieler: p.map((x, i) => (x === 0 ? `mensch${i}` : `computer${i}`)),
      optionen: { beginner: this.strom.zahl(n) }, mindestApp: 1 };
    this.setze({ plaetze: p }, new Zugkette(kopf, R));
    void this.sichern();
    this.computerDran();
  }
  nochmal() { if (this.modus) this.neu(this.modus.plaetze); }
  beenden() { this.abbrechen(); this.setze(null, null); void schreiben('partie/sperrsteine/lokal', null); }

  private async sichern() { if (this.kette && this.modus) await schreiben('partie/sperrsteine/lokal', { modus: $state.snapshot(this.modus), daten: this.kette.export() }); }

  get platz(): number { return this.zustand ? this.zustand.aktiv : -1; }
  get ende() { return this.zustand ? R.ende(this.zustand) : null; }
  get istComputer(): boolean { return !!this.modus && this.platz >= 0 && this.modus.plaetze[this.platz]! > 0; }
  /** Darf ein Mensch am Gerät jetzt etwas tun? */
  get menschDran(): boolean { return !!this.kette && !this.ende && !this.istComputer && !this.denkt; }

  /** Ein Mensch zieht (oder würfelt). */
  ziehen(z: Z): boolean { return this.anwenden(z, false); }
  wuerfeln(): boolean { return this.zustand?.phase === 'wurf' ? this.anwenden({ t: 'wurf', augen: this.strom.wuerfel() }, false) : false; }

  private anwenden(z: Z, computer: boolean): boolean {
    const k = this.kette, alt = this.zustand;
    if (!k || !alt || this.istComputer !== computer) return false;
    const wer = k.amZug;
    if (!wer) return false;
    if (!k.anhaengen(k.naechstes(wer, z)).ok) return false;
    this.zustand = k.zustand; this.laenge = k.laenge;
    void this.sichern();
    this.bei.zug?.(z, alt, k.zustand, computer);
    const e = R.ende(k.zustand);
    if (e) void this.abschliessen(e.sieger[0]!);
    else this.computerDran();
    return true;
  }

  private async abschliessen(sieger: number) {
    const m = this.modus;
    if (!m) return;
    const menschen = m.plaetze.map((x, i) => (x === 0 ? i : -1)).filter((i) => i >= 0);
    const computer = m.plaetze.filter((x) => x > 0);
    let sieg: boolean | null = null;
    if (menschen.length === 1 && computer.length) {
      sieg = menschen[0] === sieger;
      const s = String(Math.max(...computer)), [g, u, v] = this.bilanz[s] ?? [0, 0, 0];
      this.bilanz[s] = sieg ? [g + 1, u, v] : [g, u, v + 1];
      await schreiben('bilanz/sperrsteine', $state.snapshot(this.bilanz));
    }
    this.bei.ende?.(sieger, sieg);
  }

  private abbrechen() { clearTimeout(this.uhr); this.denkt = false; }

  private computerDran(sofort = false) {
    const k = this.kette, m = this.modus;
    if (!k || !m || this.ende || !this.istComputer) return;
    const s = k.zustand, stufe = m.plaetze[s.aktiv]!;
    this.denkt = true;
    const nachdenken = sofort ? 300 : s.phase === 'wurf' ? 450 + this.strom.bruch() * 350 : R.zuege(s).length <= 1 ? 500 + this.strom.bruch() * 250 : 650 + this.strom.bruch() * 700;
    const warte = Math.max(0, this.belegtBis - (typeof performance !== 'undefined' ? performance.now() : 0)) + nachdenken; // erst schauen, dann denken
    clearTimeout(this.uhr);
    this.uhr = setTimeout(() => {
      this.denkt = false;
      // Stufe 5: der Stratege (feste Regeln, Grund jeder Entscheidung im Protokoll: Einstellungen → Protokoll)
      let zug: Z;
      if (stufe >= 5 && s.phase !== 'wurf') {
        const e = strategeZug(s); zug = e.zug;
        protokolliere('sperrsteine', 'ki', `seat=${s.aktiv + 1} phase=${s.phase} roll=${s.augen} ${zug.t === 'zug' ? `move=${zug.von}->${zug.nach}` : zug.t === 'sperre' ? `block=${zug.feld}` : ''} ${e.grund}`);
      } else zug = kiZug(s, stufe, this.strom);
      this.anwenden(zug, true);
    }, warte);
  }

  zerstoeren() { this.abbrechen(); }
}
