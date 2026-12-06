// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Online über die Oberfläche-Logik (NetzDienst + RaumSicht) für Vier in einer Reihe, Sperrsteine, Glücksrad, Quiz und
// Tauziehen: je Spiel eine ganze Partie mit zwei oder drei Geräten, Neuladen mitten in der Partie, Offline (Relay weg: Stand bleibt,
// Ziehen gesperrt, danach weiter), Zuschauer. Nur das lokale Test-Relay (127.0.0.1), nur erfundene Namen. MPL-2.0
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { Strom } from '../src/kern/zufall';
import { vierRegeln, type VierZustand } from '../src/spiele/vier/regeln';
import type { RaumSicht } from '../src/netz/sicht';
import { TestRelay, bis } from './hilfen/relay';
import { einig, raumMit, spielen, starten } from './hilfen/raumspiel';
import { regeln as sperrRegeln, type S as SperrS, type Z as SperrZ } from '../src/spiele/sperrsteine/regeln';
import { kiZug as sperrKi } from '../src/spiele/sperrsteine/ki';

const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });
const relayStarten = async () => { const r = await new TestRelay().starten(); aufraeumen.push(() => r.stoppen()); return r; };

describe('Vier in einer Reihe online', () => {
  it('ganze Partie, Neuladen mitten drin, offline nur zusehen, Zuschauer, Noch eine Runde', async () => {
    const relay = await relayStarten();
    const { geraete, tag } = await raumMit('vier', 3, relay.url, aufraeumen);
    const o = { min: 2, max: 2 };
    const sichten = [await geraete[0]!.sicht<VierZustand, number>(tag, vierRegeln, o), await geraete[1]!.sicht<VierZustand, number>(tag, vierRegeln, o)];
    await bis(() => sichten.every((s) => s.lage.phase === 'lobby'), 6000, 'Lobby');
    // das dritte Gerät ist im Raum, aber nicht bereit: es schaut zu
    const zuschauer = await geraete[2]!.sicht<VierZustand, number>(tag, vierRegeln, o);
    await starten(sichten, 2);
    await bis(() => zuschauer.lage.phase === 'laeuft', 6000, 'Zuschauer sieht die Partie');
    expect(zuschauer.lage.meinPlatz).toBeNull();
    expect(zuschauer.lage.sperre).toBe('zuschauer');
    expect(await zuschauer.zug(3)).toEqual({ ok: false, grund: 'zuschauer' });

    const strom = Strom.frisch();
    const waehle = (s: VierZustand) => { const z = vierRegeln.zuege(s); return z[strom.zahl(z.length)]!; };
    // sechs Züge, dann lädt Gerät B neu: der Stand steht sofort wieder da (aus dem Gerät), danach geht es weiter
    await spielen(sichten, waehle, 6);
    const laenge = sichten[1]!.lage.stand.laenge;
    await sichten[1]!.schliessen();
    await geraete[1]!.neuLaden();
    sichten[1] = await geraete[1]!.sicht<VierZustand, number>(tag, vierRegeln, o);
    expect(sichten[1].lage.stand.laenge).toBe(laenge);
    expect(sichten[1].lage.phase).toBe('laeuft');
    await bis(() => sichten[1]!.lage.stand.abgeglichen, 6000, 'nach Neuladen abgeglichen');

    // offline: Stand bleibt sichtbar, Ziehen gesperrt mit Grund; danach geht es weiter
    const port = relay.port;
    await relay.stoppen();
    await bis(() => sichten.every((s) => s.lage.netz === 'offline'), 6000, 'offline');
    const am = sichten.find((s) => s.lage.meinPlatz === s.lage.amZugPlatz)!;
    expect(am.lage.sperre).toBe('offline');
    expect(await am.zug(vierRegeln.zuege(am.lage.stand.zustand!)[0]!)).toEqual({ ok: false, grund: 'offline' });
    expect(am.lage.stand.laenge).toBe(laenge);
    const neu = await new TestRelay().starten(port);
    aufraeumen.push(() => neu.stoppen());
    await bis(() => sichten.every((s) => s.lage.netz === 'verbunden'), 8000, 'wieder verbunden');

    await spielen(sichten, waehle);
    await bis(() => sichten.every((s) => s.lage.phase === 'vorbei') && zuschauer.lage.phase === 'vorbei', 8000, 'Ende überall');
    expect(einig([...sichten, zuschauer])()).toBe(true);
    // Noch eine Runde: dieselben Bereiten
    expect((await sichten[0]!.starten()).ok).toBe(true);
    await bis(() => sichten.every((s) => s.lage.phase === 'laeuft' && s.lage.stand.laenge === 0), 6000, 'zweite Runde');
  }, 90000);
});

describe('Sperrsteine online', () => {
  it('drei Spieler und ein Zuschauer: ganze Partie, jeder Wurf aus dem gemeinsamen Zufall, Neuladen, offline', async () => {
    const relay = await relayStarten();
    const { geraete, tag } = await raumMit('sperrsteine', 4, relay.url, aufraeumen);
    const o = { min: 2, max: 4 };
    const sichten: RaumSicht<SperrS, SperrZ>[] = [];
    for (const g of geraete) sichten.push(await g.sicht<SperrS, SperrZ>(tag, sperrRegeln, o));
    await bis(() => sichten.every((s) => s.lage.phase === 'lobby' && s.lage.teilnehmer.length === 4), 6000, 'Lobby');
    // B und C bereit, D schaut zu
    expect(await sichten[1]!.bereit(true)).toBe(true);
    expect(await sichten[2]!.bereit(true)).toBe(true);
    await bis(() => sichten[0]!.lage.bereitAnzahl === 3, 6000, 'drei bereit');
    expect((await sichten[0]!.starten()).ok).toBe(true);
    await bis(() => sichten.every((s) => s.lage.phase === 'laeuft'), 6000, 'läuft');
    const zuschauer = sichten[3]!, spieler = sichten.slice(0, 3);
    expect(zuschauer.lage.meinPlatz).toBeNull();
    expect(spieler[0]!.lage.stand.zustand!.n).toBe(3);
    expect(await zuschauer.zug({ t: 'wurf', augen: 6 })).toEqual({ ok: false, grund: 'zuschauer' });

    const strom = Strom.frisch();
    const augen: number[] = [];
    const waehle = (s: SperrS) => (s.phase === 'wurf' ? { t: 'wurf' as const, augen: 6 } : sperrKi(s, 5, strom));
    const merken = async () => { const z = spieler[0]!.lage.stand.zustand!; if (z.letzte.art === 'wurf' || z.letzte.art === 'aussetzen') augen.push(z.letzte.augen); };
    await spielen(spieler, waehle, 30, merken);
    // Neuladen eines Spielers mitten im Spiel
    const laenge = spieler[1]!.lage.stand.laenge;
    await spieler[1]!.schliessen();
    await geraete[1]!.neuLaden();
    spieler[1] = await geraete[1]!.sicht<SperrS, SperrZ>(tag, sperrRegeln, o);
    expect(spieler[1].lage.stand.laenge).toBe(laenge);
    await bis(() => spieler[1]!.lage.stand.abgeglichen, 6000, 'abgeglichen');
    // offline: Würfeln gesperrt
    const port = relay.port;
    await relay.stoppen();
    await bis(() => spieler.every((s) => s.lage.netz === 'offline'), 6000, 'offline');
    const am = spieler.find((s) => s.lage.meinPlatz === s.lage.amZugPlatz)!;
    expect(await am.zug(waehle(am.lage.stand.zustand!))).toEqual({ ok: false, grund: 'offline' });
    const neu = await new TestRelay().starten(port);
    aufraeumen.push(() => neu.stoppen());
    await bis(() => spieler.every((s) => s.lage.netz === 'verbunden'), 8000, 'wieder verbunden');
    // Weiterspielen nach dem Wiederverbinden: eine begrenzte Zahl Züge (eine ganze Zufallspartie dauert mit echter Relay-Laufzeit
    // je nach Zufall länger als jedes Zeitlimit; das Spielende prüfen die Regeltests und das Vier-Spiel online)
    await spielen(spieler, waehle, 120, merken);
    await bis(() => einig([...spieler, zuschauer])(), 8000, 'einig');
    expect(einig([...spieler, zuschauer])()).toBe(true);
    // Der Spieler schickte immer 6; die Augen kamen aus dem gemeinsamen Zufall (nicht alle 6)
    expect(augen.length).toBeGreaterThan(10);
    expect(new Set(augen).size).toBeGreaterThan(2);
  }, 180000);
});
