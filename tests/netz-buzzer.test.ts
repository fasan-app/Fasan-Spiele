// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Buzzer-Runde über Nostr (A29, netz/buzzer.ts). Nur gegen lokale Test-Relays (127.0.0.1) mit nachgebildeter Laufzeit
// je Gerät und Relay (tests/hilfen/verzoegerung.ts). Ehrliche Runde, Betrüger (zu kleine Zeit, Frühdruck, Nicht-Aufdecken beim Start
// und bei der Zeit), Relay-Ausfall mitten in der Runde, Neuladen. Nur erfundene Namen. Nie ein Relay im Internet. MPL-2.0
import { afterEach, describe, expect, it } from 'vitest';
import { kontoAnlegen, type Konto } from '../src/konto/konto';
import { druckFestlegung, startFestlegung, zufallHex, type Auffaellig, type Signiert } from '../src/kern/reaktion';
import { BuzzerRaum, rundenKennung, type BuzzerStand } from '../src/netz/buzzer';
import { erstelle, RelayPool } from '../src/netz/nostr';
import { KIND_RAUM, type Ablage } from '../src/netz/partie';
import { bindung, neuerRaum, raumAad, raumPaar, type Raum } from '../src/netz/raum';
import { meldungAusWiderspruch } from '../src/netz/widerspruch';
import { pruefeRaumMeldung } from '../src/kern/vertrauen/raummeldung';
import { jsonAuffuellen, versiegeln } from '../src/netz/verschluesselung';
import { TestRelay, bis, warte } from './hilfen/relay';
import { verzoegerterSocket } from './hilfen/verzoegerung';

class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}

const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });

const RO = { pause: 20, hoechstePause: 200, okFrist: 1500, verbindeFrist: 500 };
// Kürzere Wartezeiten als im Spiel, damit die Tests schnell bleiben; Obergrenze und Sperrzeit wie im Kern.
const E = { startVonMs: 300, startBisMs: 700, fensterMs: 800 };
const F = { startMs: 2500, signalAusfallMs: 800, aufdeckenMs: 1500, ohneDruckMs: 3000, pingMs: 250 };
const jetzt = () => performance.timeOrigin + performance.now();

interface Sp {
  i: number; konto: Konto; ablage: MapAblage; b: BuzzerRaum; pub: string;
  sicht: Map<number, number>; plan: Map<number, (t: number) => void>; gemeldet: Signiert<Auffaellig>[];
  widersprueche: { raumPub: string; a: Signiert; b: Signiert }[];
}

interface Welt { raum: Raum; relays: TestRelay[]; sp: Sp[]; pubs: string[]; geraet(i: number): Sp }

async function welt(verz: number[][], nRelays = 2): Promise<Welt> {
  const relays: TestRelay[] = [];
  for (let k = 0; k < nRelays; k++) { const r = await new TestRelay().starten(); relays.push(r); aufraeumen.push(() => r.stoppen()); }
  const raum = neuerRaum('buzzer', relays.map((r) => r.url));
  const konten = verz.map((_, i) => kontoAnlegen(`Testperson ${['Amsel', 'Buche', 'Clematis', 'Distel', 'Eibe'][i]}`, i % 6));
  const ablagen = verz.map(() => new MapAblage());
  const w: Welt = { raum, relays, sp: [], pubs: konten.map((k) => raumPaar(k.priv, raum).pub), geraet: () => null as unknown as Sp };
  w.geraet = (i: number): Sp => {
    const sp = { i, konto: konten[i]!, ablage: ablagen[i]!, sicht: new Map(), plan: new Map(), gemeldet: [], widersprueche: [] } as unknown as Sp;
    sp.b = new BuzzerRaum({
      raum, konto: konten[i]!, ablage: ablagen[i]!, einstellungen: E, fristen: F,
      relayOptionen: { ...RO, socket: verzoegerterSocket((url) => verz[i]![relays.findIndex((r) => r.url === url)] ?? 0) },
      frage: (nr, sichtbar) => { sichtbar(); const t = jetzt(); sp.sicht.set(nr, t); sp.plan.get(nr)?.(t); },
      auffaellig: (_nr, l) => sp.gemeldet.push(...l),
      widerspruch: (x) => sp.widersprueche.push(x),
    });
    sp.pub = sp.b.ich.pub;
    aufraeumen.push(() => sp.b.schliessen());
    return sp;
  };
  w.sp = verz.map((_, i) => w.geraet(i));
  return w;
}

/// Spieler drückt ms nach dem Sichtbarwerden (echte Wartezeit). gemeldet: Betrüger meldet so viel ms ab Sichtbarkeit.
function reagiere(s: Sp, nr: number, ms: number, gemeldet?: number): void {
  s.plan.set(nr, (t) => { setTimeout(() => s.b.druecken(nr, gemeldet === undefined ? undefined : t + gemeldet), ms); });
}

const runde = (w: Welt, nr: number, wer = w.sp) => Promise.all(wer.map((s) => s.b.runde(nr, w.pubs)));
const ende = (s: BuzzerStand | null) => s?.phase === 'fertig' || s?.phase === 'abgebrochen';
const fertig = (wer: Sp[], nr: number) => bis(() => wer.every((s) => ende(s.b.stand(nr))), 20000, `Runde ${nr} fertig`);
const st = (s: Sp, nr: number) => s.b.stand(nr)!;

/// Alle Geräte werten gleich: Sieger und Prüfsumme.
function einig(wer: Sp[], nr: number): BuzzerStand {
  const a = st(wer[0]!, nr);
  for (const s of wer) {
    expect(st(s, nr).phase).toBe('fertig');
    expect(st(s, nr).ergebnis?.sieger).toBe(a.ergebnis?.sieger);
    expect(st(s, nr).ergebnis?.pruefsumme).toBe(a.ergebnis?.pruefsumme);
  }
  return a;
}

/// Roh-Client eines Betrügers: sendet selbst gebaute Datensätze in den Raum (gleiche Verschlüsselung wie die App).
function roh(raum: Raum, raumPriv: string, d: Signiert, pool: RelayPool) {
  const content = versiegeln(jsonAuffuellen(JSON.stringify({ v: 1, typ: 'bz', d })), raum.inhalt, raumAad(raum, d.von));
  return pool.senden(erstelle(raumPriv, { kind: KIND_RAUM, tags: [['t', raum.tag]], content }));
}

describe('Buzzer über Nostr', () => {
  it('ehrliche Runde zu viert: verschiedene Laufzeiten je Spieler und Relay, der Schnellste gewinnt, alle Geräte werten gleich', async () => {
    // Einweg-Laufzeit [Spieler][Relay] in ms; der schnellste Spieler hat die langsamste Leitung
    const w = await welt([[5, 60], [40, 10], [80, 90], [20, 35]]);
    const zeiten = [650, 1000, 300, 800]; // große Abstände: unter Last (volle Testläufe auf 2 Kernen) verspäten sich Zeitgeber um 100 ms und mehr
    w.sp.forEach((s, i) => reagiere(s, 1, zeiten[i]!));
    await runde(w, 1);
    await fertig(w.sp, 1);
    const a = einig(w.sp, 1);
    expect(a.ergebnis!.sieger).toBe(w.sp[2]!.pub);
    expect(a.ergebnis!.ausgeschlossen).toEqual([]);
    expect(a.ergebnis!.rangfolge.map((r) => r.von)).toEqual([2, 0, 3, 1].map((i) => w.sp[i]!.pub));
    // gemessene Zeit nahe an der echten (Zeitgeber-Ungenauigkeit), Klammer hebt Ehrliche höchstens wenig an
    // gemessene Zeit nahe an der echten (Zeitgeber, Rechenzeit). Die Klammer hebt Ehrliche nur an, wenn ihre Umlaufzeit über der
    // Obergrenze liegt: Spieler 2 hat 170–210 ms (Obergrenze 150) und verliert bis zu diesen Überschuss (bekannter Tausch, Doku).
    for (const r of a.ergebnis!.rangfolge) {
      const i = w.pubs.indexOf(r.von);
      expect(Math.abs(r.gemeldetMs - zeiten[i]!)).toBeLessThan(150);
      expect(r.zeitMs - r.gemeldetMs).toBeLessThan(i === 2 ? 110 : 60);
    }
    expect(w.sp.flatMap((s) => s.gemeldet.map((g) => `${s.i}:${g.grund}:${g.staerke}:${Math.round(g.wert)}`)), "ehrliche Runde ohne Meldung").toEqual([]);
    expect(a.start!.gueltig).toHaveLength(4);
    expect(w.sp.some((s) => s.b.rtt(w.pubs[(s.i + 1) % 4]!) !== null)).toBe(true);
    // Relays sehen keine Datensätze im Klartext
    for (const r of w.relays) for (const e of r.gesehen) {
      expect(e.content).not.toMatch(/druck|zeitMs|"art"|bz-ping|Testperson/);
      expect(e.pubkey).not.toBe(w.sp[0]!.konto.pub);
    }
  }, { retry: 2 }); // Zeitmessung: unter voller Last (alle Test-Dateien parallel) kann die Reihenfolge knapper Zeiten kippen

  it('Betrüger meldet 100 ms: Klammer hebt ihn auf fast seine wahre Zeit, der ehrlich Schnellste gewinnt, Mitspieler melden ihn', async () => {
    const w = await welt([[10, 30], [30, 15], [25, 40], [15, 20]]);
    reagiere(w.sp[0]!, 1, 560, 100); // wahr 560 ms, gemeldet 100 ms
    reagiere(w.sp[1]!, 1, 320);
    reagiere(w.sp[2]!, 1, 450);
    reagiere(w.sp[3]!, 1, 500);
    await runde(w, 1);
    await fertig(w.sp, 1);
    const a = einig(w.sp, 1);
    expect(a.ergebnis!.sieger).toBe(w.sp[1]!.pub);
    const b = a.ergebnis!.rangfolge.find((r) => r.von === w.sp[0]!.pub)!;
    expect(b.gemeldetMs).toBe(100);
    expect(b.geklammert).toBe(true);
    expect(b.zeitMs).toBeGreaterThanOrEqual(560 - 150 - 20); // Gewinn höchstens die Obergrenze (plus Zeitgeber-Ungenauigkeit)
    for (const s of w.sp.slice(1)) {
      expect(s.gemeldet.some((m) => m.ueber === w.sp[0]!.pub && m.grund === 'unter-schranke')).toBe(true);
      expect(st(s, 1).auffaellig).toEqual(s.gemeldet);
    }
  });

  it('Frühdruck: Ausschluss mit Sperrzeit, in der nächsten Runde zählen frühe Drücke nicht', async () => {
    const w = await welt([[10, 20], [20, 10], [15, 15]]);
    reagiere(w.sp[1]!, 1, 300);
    reagiere(w.sp[2]!, 1, 400);
    await runde(w, 1);
    await w.sp[0]!.b.abgleich();
    expect(w.sp[0]!.b.druecken(1)).toEqual({ art: 'frueh' }); // vor dem Signal
    expect(w.sp[0]!.b.druecken(1)).toBeNull(); // nur der erste Druck zählt
    await fertig(w.sp, 1);
    const a = einig(w.sp, 1);
    expect(a.ergebnis!.sieger).toBe(w.sp[1]!.pub);
    expect(a.ergebnis!.ausgeschlossen).toEqual([{ von: w.sp[0]!.pub, grund: 'frueh' }]);
    expect(a.ergebnis!.sperren[w.sp[0]!.pub]).toBe(2000);
    expect(w.sp[1]!.gemeldet.some((m) => m.ueber === w.sp[0]!.pub && m.grund === 'frueh')).toBe(true);
    // Runde 2: in den ersten 2 s nach Sichtbarkeit ist der Buzzer für ihn gesperrt
    let antwort: unknown = 'nichts';
    w.sp[0]!.plan.set(2, () => { setTimeout(() => { antwort = w.sp[0]!.b.druecken(2); }, 150); });
    reagiere(w.sp[1]!, 2, 300);
    await runde(w, 2);
    await bis(() => antwort !== 'nichts', 15000, 'Druck in Runde 2');
    expect(antwort).toEqual({ art: 'gesperrt' });
    await fertig(w.sp, 2);
    expect(einig(w.sp, 2).ergebnis!.sieger).toBe(w.sp[1]!.pub);
  });

  it('Nicht-Aufdecken der Zeit: wer drückt und verschwindet, ist ausgeschlossen und gesperrt', async () => {
    const w = await welt([[10, 20], [20, 10], [15, 15]]);
    reagiere(w.sp[0]!, 1, 200);
    reagiere(w.sp[1]!, 1, 350);
    reagiere(w.sp[2]!, 1, 420);
    w.sp[0]!.b.beobachten((s) => {
      if (s.nr === 1 && s.meinDruck?.art === 'zeit') setTimeout(() => void w.sp[0]!.b.schliessen(), 200); // Druck ist unterwegs, Aufdeckung nie
    });
    await runde(w, 1);
    const andere = w.sp.slice(1);
    await fertig(andere, 1);
    const a = einig(andere, 1);
    expect(a.ergebnis!.sieger).toBe(w.sp[1]!.pub);
    expect(a.ergebnis!.ausgeschlossen).toEqual([{ von: w.sp[0]!.pub, grund: 'kein-aufdecken' }]);
    expect(a.ergebnis!.sperren[w.sp[0]!.pub]).toBe(2000);
    expect(w.sp[1]!.gemeldet.some((m) => m.ueber === w.sp[0]!.pub && m.grund === 'kein-aufdecken')).toBe(true);
  });

  it('Nicht-Aufdecken beim Start und fehlende Festlegung: Ausschluss bzw. Abbruch; falsche Datensätze zählen nicht', async () => {
    const w = await welt([[10, 20], [20, 10], [15, 15], [0, 0]]);
    const ehrlich = w.sp.slice(0, 3);
    const betrueger = w.sp[3]!;
    await betrueger.b.schliessen(); // der Betrüger spielt mit einem eigenen Roh-Client
    const pool = new RelayPool(w.relays.map((r) => r.url), RO);
    aufraeumen.push(() => pool.schliessen());
    const bp = raumPaar(betrueger.konto.priv, w.raum);
    // Runde 1: er legt sich fest, deckt nie auf; dazu ein Druck vor jedem Signal und ein Datensatz für eine andere Runde
    const zus1 = rundenKennung(w.raum.tag, 1, w.pubs);
    await roh(w.raum, bp.priv, startFestlegung(bp.priv, zus1, zufallHex(), zufallHex()), pool);
    await roh(w.raum, bp.priv, druckFestlegung(bp.priv, zus1, 100, zufallHex()), pool);
    reagiere(ehrlich[0]!, 1, 380);
    reagiere(ehrlich[1]!, 1, 260);
    reagiere(ehrlich[2]!, 1, 330);
    await runde(w, 1, ehrlich);
    await fertig(ehrlich, 1);
    const a = einig(ehrlich, 1);
    expect(a.start!.ausgeschlossen).toEqual([{ von: bp.pub, grund: 'kein-aufdecken' }]);
    expect(a.start!.sperren[bp.pub]).toBe(2000);
    expect(a.start!.gueltig).not.toContain(bp.pub);
    expect(a.ergebnis!.sieger).toBe(ehrlich[1]!.pub);
    expect(a.ergebnis!.rangfolge.map((r) => r.von)).not.toContain(bp.pub);
    // Runde 2: er legt sich gar nicht fest: nach der Frist bricht die Runde ab (niemand deckt auf, kein Samen wählbar)
    await runde(w, 2, ehrlich);
    await fertig(ehrlich, 2);
    for (const s of ehrlich) {
      expect(st(s, 2).phase).toBe('abgebrochen');
      expect(st(s, 2).abbruch).toEqual({ grund: 'fehlt-festlegung', wer: [bp.pub] });
    }
    // Ohne ihn (neue Teilnehmerliste = neue Runde) läuft es
    const ohne = ehrlich.map((s) => s.pub);
    reagiere(ehrlich[2]!, 3, 250);
    await Promise.all(ehrlich.map((s) => s.b.runde(3, ohne)));
    await fertig(ehrlich, 3);
    expect(einig(ehrlich, 3).ergebnis!.sieger).toBe(ehrlich[2]!.pub);
  });

  it('Relay fällt mitten in der Runde aus: das andere liefert weiter, alle werten gleich', async () => {
    const w = await welt([[5, 50], [10, 40], [8, 60]]);
    reagiere(w.sp[1]!, 1, 280);
    reagiere(w.sp[2]!, 1, 350);
    // Relay 0 (für alle das schnellere) fällt aus, sobald die Frage bei Spieler 0 sichtbar ist
    w.sp[0]!.plan.set(1, () => { void w.relays[0]!.stoppen(); setTimeout(() => w.sp[0]!.b.druecken(1), 420); });
    await runde(w, 1);
    await fertig(w.sp, 1);
    const a = einig(w.sp, 1);
    expect(a.ergebnis!.sieger).toBe(w.sp[1]!.pub);
    expect(a.ergebnis!.rangfolge).toHaveLength(3);
    expect(a.ergebnis!.ausgeschlossen).toEqual([]);
  });

  it('Neuladen: nach dem Druck wird trotzdem aufgedeckt; wer die Frage schon sah, kann nicht mehr drücken; fertige Runde kommt aus der Ablage', async () => {
    const w = await welt([[10, 20], [20, 10], [15, 15]]);
    reagiere(w.sp[1]!, 1, 450);
    let neu0: Sp | null = null, neu2: Sp | null = null;
    // Spieler 0 drückt nach 260 ms und lädt 100 ms später neu (Fenster ist noch offen)
    w.sp[0]!.plan.set(1, (t) => {
      setTimeout(() => {
        w.sp[0]!.b.druecken(1);
        setTimeout(async () => { await w.sp[0]!.b.schliessen(); neu0 = w.geraet(0); await neu0.b.runde(1, w.pubs); }, 100);
      }, 260);
      void t;
    });
    // Spieler 2 lädt neu, sobald die Frage sichtbar ist, ohne gedrückt zu haben
    w.sp[2]!.plan.set(1, () => { setTimeout(async () => { await w.sp[2]!.b.schliessen(); neu2 = w.geraet(2); await neu2.b.runde(1, w.pubs); }, 20); });
    await runde(w, 1);
    await bis(() => !!neu0 && !!neu2 && !!st(neu2!, 1), 10000, 'neu geladen');
    await bis(() => st(neu2!, 1).neuGeladen, 5000, 'neuGeladen');
    expect(neu2!.b.druecken(1)).toEqual({ art: 'ungueltig', grund: 'neu-geladen' });
    expect(st(neu0!, 1).meinDruck?.art).toBe('zeit');
    const jetztDa = [neu0!, w.sp[1]!, neu2!];
    await fertig(jetztDa, 1);
    const a = einig(jetztDa, 1);
    expect(a.ergebnis!.sieger).toBe(w.sp[0]!.pub);
    expect(a.ergebnis!.ausgeschlossen).toEqual([]);
    expect(a.ergebnis!.rangfolge.map((r) => r.von)).toEqual([w.sp[0]!.pub, w.sp[1]!.pub]);
    // Laden = Nachrechnen: Relays weg, Gerät neu, Ergebnis steht aus der Ablage
    await neu0!.b.schliessen();
    for (const r of w.relays) await r.stoppen();
    const wieder = w.geraet(0);
    const s = await wieder.b.runde(1, w.pubs);
    expect(s.ergebnis?.pruefsumme).toBe(a.ergebnis!.pruefsumme);
    expect(wieder.b.druecken(1)).toEqual({ art: 'ungueltig', grund: 'nicht-abgeglichen' });
    await warte(10);
  });

  it('Eingaben werden geprüft: Rundennummer und Teilnehmer', async () => {
    const w = await welt([[0], [0]], 1);
    await expect(w.sp[0]!.b.runde(-1, w.pubs)).rejects.toThrow();
    await expect(w.sp[0]!.b.runde(1, [w.pubs[0]!])).rejects.toThrow();
    expect(w.sp[0]!.b.druecken(7)).toEqual({ art: 'ungueltig', grund: 'keine-runde' });
    expect(rundenKennung(w.raum.tag, 1, [w.pubs[1]!, w.pubs[0]!])).toBe(rundenKennung(w.raum.tag, 1, w.pubs));
  });

  it('Widerspruch: zwei verschiedene Festlegungen desselben Absenders werden beweisbar gemeldet (nur mit Kontobindung)', async () => {
    const w = await welt([[10, 20], [20, 10], [15, 15], [0, 0]]);
    const ehrlich = w.sp.slice(0, 3);
    const betrueger = w.sp[3]!;
    await betrueger.b.schliessen();
    const pool = new RelayPool(w.relays.map((r) => r.url), RO);
    aufraeumen.push(() => pool.schliessen());
    const bp = raumPaar(betrueger.konto.priv, w.raum);
    const zus1 = rundenKennung(w.raum.tag, 1, w.pubs);
    await roh(w.raum, bp.priv, startFestlegung(bp.priv, zus1, zufallHex(), zufallHex()), pool);
    await roh(w.raum, bp.priv, startFestlegung(bp.priv, zus1, zufallHex(), zufallHex()), pool);
    await runde(w, 1, ehrlich);
    const funde = ehrlich[0]!.widersprueche;
    await bis(() => funde.length === 1, 10000, 'Widerspruch erkannt');
    expect(funde[0]!.raumPub).toBe(bp.pub);
    const mitglied = { konto: betrueger.konto.pub, bindung: bindung(betrueger.konto.priv, w.raum, bp.pub) };
    const e = meldungAusWiderspruch(ehrlich[0]!.konto.priv, w.raum.tag, funde[0]!, mitglied, 1700000000);
    expect(e).not.toBeNull();
    expect(pruefeRaumMeldung(e!)?.ziel).toBe(betrueger.konto.pub);
    // ohne oder mit falscher Bindung gibt es keine Meldung
    expect(meldungAusWiderspruch(ehrlich[0]!.konto.priv, w.raum.tag, funde[0]!, undefined, 1)).toBeNull();
    expect(meldungAusWiderspruch(ehrlich[0]!.konto.priv, w.raum.tag, funde[0]!, { ...mitglied, bindung: 'a'.repeat(128) }, 1)).toBeNull();
    // doppelt gemeldet wird nicht
    await warte(300);
    expect(funde).toHaveLength(1);
  });
});
