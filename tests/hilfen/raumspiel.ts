// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Hilfen für Online-Tests über die Oberfläche-Logik (NetzDienst + RaumSicht): Geräte mit eigenem Tresor und eigener
// Ablage, Raum mit Link, Lobby, Start, ganze Partie mit beliebigen Regeln, Neuladen (neuer Dienst auf demselben Speicher). Nur gegen
// das lokale Test-Relay (127.0.0.1), nur erfundene Namen. MPL-2.0
import { expect } from 'vitest';
import { FluechtigerTresor } from '../../src/konto/konto';
import { NetzDienst } from '../../src/netz/dienst';
import { RaumSicht, type SichtOptionen } from '../../src/netz/sicht';
import type { Ablage } from '../../src/netz/partie';
import type { Regeln } from '../../src/kern/regeln';
import { bis } from './relay';

export class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}
export const RO = { pause: 20, hoechstePause: 200, okFrist: 2000, verbindeFrist: 500 };
export const NAMEN = ['Testperson Amsel', 'Testperson Buche', 'Testperson Chilli', 'Testperson Dachs'];

/// Ein Gerät: Speicher bleibt beim Neuladen erhalten (neuer Dienst auf demselben Speicher).
export class Geraet {
  readonly konto = new FluechtigerTresor();
  readonly raeume = new FluechtigerTresor();
  readonly ablage = new MapAblage();
  dienst: NetzDienst;
  constructor(private readonly relay: string, private readonly aufraeumen: (() => Promise<void> | void)[]) { this.dienst = this.neu(); }
  private neu(): NetzDienst {
    const d = new NetzDienst({ kontoTresor: this.konto, raumTresor: this.raeume, ablage: this.ablage, relays: [this.relay], relayOptionen: RO, takt: 40, abgleichFrist: 1500, imHintergrund: true, basis: 'http://127.0.0.1:4184/Fasan-Spiele/' });
    this.aufraeumen.push(() => d.beenden());
    return d;
  }
  /// Seite neu laden: alter Dienst zu, neuer auf demselben Speicher
  async neuLaden(): Promise<void> { await this.dienst.beenden(); this.dienst = this.neu(); }
  async sicht<S, Z>(tag: string, regeln: Regeln<S, Z>, o: SichtOptionen): Promise<RaumSicht<S, Z>> {
    const g = await this.dienst.partie<S, Z>(tag, regeln);
    const s = new RaumSicht(g, { frist: 60, startFrist: 400, ...o });
    this.aufraeumen.push(() => s.schliessen());
    return s;
  }
}

/// n Geräte mit Profil; das erste erstellt den Raum, die anderen treten per Link bei.
export async function raumMit(spiel: string, n: number, relay: string, aufraeumen: (() => Promise<void> | void)[]) {
  const geraete = Array.from({ length: n }, () => new Geraet(relay, aufraeumen));
  for (const [i, g] of geraete.entries()) await g.dienst.kontoAnlegen(NAMEN[i]!, i);
  const { link, tag } = await geraete[0]!.dienst.raumErstellen(spiel);
  for (const g of geraete.slice(1)) expect(await g.dienst.beitreten(link)).toEqual({ ok: true, tag, spiel });
  return { geraete, tag, link };
}

/// Lobby: alle da, alle außer dem ersten bereit, der erste startet.
export async function starten<S, Z>(sichten: RaumSicht<S, Z>[], erwartet = sichten.length): Promise<void> {
  await bis(() => sichten.every((s) => s.lage.phase === 'lobby' && s.lage.teilnehmer.length === sichten.length), 6000, 'Lobby');
  for (const s of sichten.slice(1)) expect(await s.bereit(true)).toBe(true);
  await bis(() => sichten[0]!.lage.kannStarten && sichten[0]!.lage.bereitAnzahl === erwartet, 6000, 'Start möglich');
  expect((await sichten[0]!.starten()).ok).toBe(true);
  await bis(() => sichten.every((s) => s.lage.phase === 'laeuft'), 6000, 'läuft');
}

/// Alle sehen denselben Stand (Länge und Zustand).
export const einig = <S, Z>(sichten: RaumSicht<S, Z>[]) => () => {
  const a = sichten[0]!.lage.stand;
  return sichten.every((s) => s.lage.stand.partie === a.partie && s.lage.stand.laenge === a.laenge && JSON.stringify(s.lage.stand.zustand) === JSON.stringify(a.zustand));
};

/// Spielt bis zum Ende oder höchstens `max` Züge: wer dran ist, wählt mit `waehle`; die anderen dürfen nicht und kennen den Grund.
export async function spielen<S, Z>(sichten: RaumSicht<S, Z>[], waehle: (s: S) => Z, max = 2000, nachZug?: (n: number) => Promise<void>): Promise<number> {
  let n = 0;
  for (; n < max && sichten[0]!.lage.phase === 'laeuft'; n++) {
    await bis(einig(sichten), 8000, `gleicher Stand vor Zug ${n}`);
    if (sichten[0]!.lage.phase !== 'laeuft') break;
    const am = sichten.find((s) => s.lage.meinPlatz !== null && s.lage.meinPlatz === s.lage.amZugPlatz);
    expect(am, `jemand ist dran (Zug ${n})`).toBeTruthy();
    await bis(() => am!.lage.ziehenDarf, 8000, `darf ziehen ${n}`);
    for (const s of sichten) if (s !== am) expect(s.lage.ziehenDarf).toBe(false);
    const vorher = am!.lage.stand.laenge;
    const z = waehle(am!.lage.stand.zustand!);
    const r = await am!.zug(z);
    expect(r, `Zug ${n}: ${JSON.stringify(z)}`).toEqual({ ok: true });
    await bis(() => sichten.every((s) => s.lage.stand.laenge > vorher), 8000, `Zug ${n} überall angekommen`);
    if (nachZug) await nachZug(n);
  }
  return n;
}
