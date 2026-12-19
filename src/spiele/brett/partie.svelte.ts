// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Ablauf einer Brettpartie (Mühle, Dame …), einmal für alle: gegen den Computer oder zu zweit an einem Gerät,
// jeder Zug durch die Zugkette, sofort gespeichert (Neuladen geht an derselben Stelle weiter), Rückgängig, Bilanz je Stufe.
// Der Computer rechnet im eigenen Thread und zieht nie sofort: Er „überlegt“ eine menschlich schwankende Zeit. Er sieht nur das
// Brett. Rückgängig betrifft nur die eigene, lokale Partie (sie ist mit niemandem geteilt). MPL-2.0
import { Zugkette, type Kopf } from '../../kern/zugkette';
import type { Ende, Regeln } from '../../kern/regeln';
import { Strom } from '../../kern/zufall';
import { lesen, schreiben } from '../../kern/speicher';
import type { Lage, RaumSicht } from '../../netz/sicht';

export type Modus = { art: 'computer'; stufe: number; du: number } | { art: 'zuzweit' } | { art: 'online' };
export type Bilanz = Record<string, [number, number, number]>;
type Export<S, Z> = ReturnType<Zugkette<S, Z>['export']>;

export class Partie<S, Z> {
  modus = $state<Modus | null>(null);
  kette = $state.raw<Zugkette<S, Z> | null>(null);
  zustand = $state.raw<S | null>(null);
  denkt = $state(false);
  bilanz = $state<Bilanz>({});
  stufe = $state(2);
  geladen = $state(false);
  /** Zahl der Züge in der Kette (für Ableitungen, die auf Änderungen der Kette hören). */
  laenge = $state(0);

  /** Online: Lage des Raums (netz/sicht.ts), sonst null. Zug und Stand kommen dann aus dem Raum, nicht aus `kette`. */
  online = $state.raw<Lage<S, Z> | null>(null);
  /** Grund, warum der letzte eigene Online-Zug nicht ging (leer = alles gut) */
  zugFehler = $state('');
  private sicht: RaumSicht<S, Z> | null = null;
  private abmelden: (() => void) | null = null;
  private worker: Worker | null = null;
  private anfrage = 0;
  private uhren: ReturnType<typeof setTimeout>[] = [];
  /** Bis wann die Ansicht noch einen Stein bewegt (performance.now()); der Computer zieht erst danach. */
  belegtBis = 0;
  private strom = Strom.frisch();

  constructor(readonly id: string, readonly regeln: Regeln<S, Z>, private readonly neuerWorker: () => Worker,
    private readonly bei: { zug?: (z: Z, vomComputer: boolean) => void; ende?: (sieg: boolean | null, info: { modus: Modus | null; zustand: S | null }) => void } = {}) {}

  private get speicher() { return `partie/${this.id}/lokal`; }

  async laden(): Promise<void> {
    this.bilanz = (await lesen<Bilanz>(`bilanz/${this.id}`)) ?? {};
    this.stufe = (await lesen<number>(`${this.id}/stufe`)) ?? 2;
    const g = await lesen<{ modus: Modus; daten: Export<S, Z> }>(this.speicher);
    if (g && this.sicht) { /* Online-Raum geöffnet: die lokale Partie bleibt liegen */ } else if (g) {
      try { this.setze(g.modus, Zugkette.laden(g.daten, this.regeln)); this.computerDran(true); } catch { this.modus = null; this.kette = null; this.zustand = null; }
    }
    this.geladen = true;
  }

  /** Raum öffnen: ab jetzt kommen Stand und Züge aus dem Raum. Die lokale Partie (falls es eine gibt) bleibt gespeichert. */
  onlineAn(sicht: RaumSicht<S, Z>): void {
    this.abbrechen();
    this.sicht = sicht;
    this.setze({ art: 'online' }, null);
    this.abmelden?.();
    this.abmelden = sicht.beobachten((l) => this.onlineLage(l));
  }

  private onlineLage(l: Lage<S, Z>): void {
    const alt = this.online;
    this.online = l;
    this.zugFehler = '';
    this.zustand = l.stand.zustand;
    const neuerZug = !!alt && alt.stand.partie === l.stand.partie && l.stand.laenge === alt.stand.laenge + 1;
    this.laenge = l.stand.laenge;
    if (neuerZug && l.stand.letzterZug !== null) this.bei.zug?.(l.stand.letzterZug, false);
    if (alt && alt.stand.partie === l.stand.partie && !alt.stand.ende && l.stand.ende) {
      const s = l.stand.ende.sieger;
      this.bei.ende?.(s.length ? (l.meinPlatz !== null && s.includes(l.meinPlatz)) : null, { modus: this.modus, zustand: l.stand.zustand });
    }
  }

  onlineBereit(b: boolean): Promise<boolean> { return this.sicht ? this.sicht.bereit(b) : Promise.resolve(false); }
  async onlineStarten(): Promise<void> { await this.sicht?.starten(); }
  onlineWecken(): void { this.sicht?.wecken(); }

  /** Name der Person auf Platz p (Spielernummer in den Regeln) */
  platzName(p: number, du: string, computer: string, spieler: (n: number) => string): string {
    if (this.online) {
      const pub = this.online.stand.kopf?.spieler[p];
      const m = this.online.teilnehmer.find((x) => x.pub === pub);
      return pub && pub === this.online.stand.ich ? du : m?.name || spieler(p + 1);
    }
    const k = this.kette?.kopf.spieler[p];
    return k === 'du' ? du : k === 'computer' ? computer : spieler(p + 1);
  }

  private setze(m: Modus | null, k: Zugkette<S, Z> | null) {
    this.modus = m; this.kette = k; this.zustand = k?.zustand ?? null; this.laenge = k?.laenge ?? 0;
  }

  /** Wer zieht als Erster? Spieler 0 der Regeln beginnt immer; „du“ sitzt auf Platz `du`. */
  neu(m: Modus, optionen: Record<string, unknown> = {}) {
    this.abbrechen();
    const spieler = m.art === 'computer' ? (m.du === 0 ? ['du', 'computer'] : ['computer', 'du']) : ['eins', 'zwei'];
    const kopf: Kopf = { partie: crypto.randomUUID(), spiel: this.regeln.id, regelVersion: this.regeln.version, spieler, optionen, mindestApp: 1 };
    this.setze(m, new Zugkette(kopf, this.regeln));
    if (m.art === 'computer') { this.stufe = m.stufe; void schreiben(`${this.id}/stufe`, m.stufe); }
    void this.sichern();
    this.computerDran();
  }

  /** Noch einmal mit denselben Einstellungen; gegen den Computer wechselt, wer beginnt. */
  nochmal() {
    if (!this.modus || !this.kette) return;
    this.neu(this.modus.art === 'computer' ? { ...this.modus, du: 1 - this.modus.du } : this.modus, this.kette.kopf.optionen);
  }

  private async sichern() {
    if (!this.kette || !this.modus) return;
    await schreiben(this.speicher, { modus: $state.snapshot(this.modus), daten: this.kette.export() });
  }

  get wer(): string | undefined {
    if (this.online) return this.online.stand.amZug === this.online.stand.ich ? 'du' : this.online.stand.amZug ?? undefined;
    return this.kette?.amZug;
  }
  get ende(): Ende { return this.zustand ? this.regeln.ende(this.zustand) : null; }
  /** Darf der Mensch gerade ziehen? */
  get menschDran(): boolean { if (this.online) return this.online.ziehenDarf; return !!this.kette && !this.denkt && !this.ende && (this.modus?.art === 'zuzweit' || this.wer === 'du'); }
  /** Spielernummer (Platz in den Regeln) des Menschen gegen den Computer, sonst null. */
  get duPlatz(): number | null { if (this.online) return this.online.meinPlatz ?? 0; return this.modus?.art === 'computer' ? this.modus.du : null; }

  ziehen(z: Z, vomComputer = false): boolean {
    if (this.sicht) {
      // Online: nur ein Zug über den Raum; Bewegung, Klang und Stand folgen aus der Lage (onlineLage), nie aus dem Tippen selbst
      if (vomComputer || !this.menschDran || !this.zustand || !this.regeln.erlaubt(this.zustand, z)) return false;
      this.zugFehler = '';
      void this.sicht.zug(z).then((r) => { if (!r.ok) this.zugFehler = r.grund; });
      return true;
    }
    const k = this.kette;
    if (!k) return false;
    const wer = k.amZug;
    if (!wer || (wer === 'computer') !== vomComputer) return false;
    const r = k.anhaengen(k.naechstes(wer, z));
    if (!r.ok) return false;
    this.zustand = k.zustand; this.laenge = k.laenge;
    void this.sichern();
    this.bei.zug?.(z, vomComputer);
    const e = this.regeln.ende(k.zustand);
    if (e) void this.abschliessen(e, false);
    else this.computerDran();
    return true;
  }

  private async abschliessen(e: NonNullable<Ende>, aufgegeben: boolean) {
    if (!this.modus || !this.kette) return;
    // Stand festhalten: Beim Aufgeben ruft `beenden()` gleich danach, während unten noch auf den Speicher gewartet wird.
    const modus = this.modus, kette = this.kette, zustand = this.zustand;
    let sieg: boolean | null = e.sieger.length ? e.sieger.some((p) => kette.kopf.spieler[p] === 'du') : null;
    if (aufgegeben) sieg = false;
    if (modus.art === 'computer') {
      const s = String(modus.stufe), [g, u, v] = this.bilanz[s] ?? [0, 0, 0];
      this.bilanz[s] = sieg === null ? [g, u + 1, v] : sieg ? [g + 1, u, v] : [g, u, v + 1];
      await schreiben(`bilanz/${this.id}`, $state.snapshot(this.bilanz));
    }
    this.bei.ende?.(modus.art === 'computer' ? sieg : e.sieger.length ? true : null, { modus, zustand });
  }

  /** Zug(e) zurücknehmen: gegen den Computer bis vor deinen letzten Zug, zu zweit genau einen. */
  get kannZurueck(): boolean {
    const k = this.kette;
    if (!k || !k.laenge) return false;
    if (this.modus?.art === 'zuzweit') return !this.ende;
    return k.alle.some((g) => g.von === 'du');
  }
  zurueck() {
    const k = this.kette;
    if (!k || !this.kannZurueck || !this.modus) return;
    this.abbrechen();
    const d = k.export();
    if (this.modus.art === 'zuzweit') d.glieder.pop();
    else { while (d.glieder.length && d.glieder[d.glieder.length - 1]!.von !== 'du') d.glieder.pop(); d.glieder.pop(); }
    this.setze(this.modus, Zugkette.laden(d, this.regeln));
    void this.sichern();
    this.computerDran();
  }

  aufgeben() {
    const k = this.kette;
    if (k && this.modus?.art === 'computer' && k.alle.some((g) => g.von === 'du') && !this.ende) void this.abschliessen({ sieger: [], grund: 'aufgegeben' }, true);
    this.beenden();
  }
  beenden() { this.abbrechen(); this.setze(null, null); void schreiben(this.speicher, null); }

  private abbrechen() { this.anfrage++; this.denkt = false; this.uhren.forEach(clearTimeout); this.uhren = []; }

  /** Computer am Zug: rechnen lassen, dabei eine menschliche Bedenkzeit einhalten (nach dem Laden kürzer). */
  private computerDran(sofort = false) {
    const k = this.kette;
    if (!k || this.modus?.art !== 'computer' || k.amZug !== 'computer' || this.ende) return;
    this.denkt = true;
    const id = ++this.anfrage, start = performance.now();
    const moeglich = this.regeln.zuege(k.zustand).length;
    const mindest = sofort ? 300 : moeglich <= 1 ? 450 + this.strom.bruch() * 250 : 600 + this.strom.bruch() * 700;
    this.worker ??= this.neuerWorker();
    this.worker.onmessage = (e: MessageEvent<{ id: number; zug: Z }>) => {
      if (e.data.id !== this.anfrage) return;
      const jetzt = performance.now(), rest = Math.max(0, mindest - (jetzt - start), this.belegtBis - jetzt + 120); // erst wenn der letzte Stein liegt
      this.uhren.push(setTimeout(() => { if (id !== this.anfrage) return; this.denkt = false; this.ziehen(e.data.zug, true); }, rest));
    };
    this.worker.postMessage({ zustand: $state.snapshot(k.zustand), stufe: this.modus.stufe, id });
  }

  zerstoeren() { this.abmelden?.(); this.abmelden = null; void this.sicht?.schliessen(); this.sicht = null; this.abbrechen(); this.worker?.terminate(); this.worker = null; }
}
