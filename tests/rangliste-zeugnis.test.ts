// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { erstelle, type Ereignis } from '../src/netz/nostr';
import { ART_UMSCHLAG, ART_ZEUGNIS, alsPartien, ausgaenge, haelfte, inhaltPruefen, pruefeHaelfte, sammle, zeugnisId } from '../src/kern/rangliste';
import { ART } from '../src/kern/vertrauen';
import { kanonisch } from '../src/kern/hash';
import { haelften, inhalt, partie, person, strom, tag, T0, kette } from './hilfen/rang-welt';

const [anna, bert, cora, dirk] = ['anna', 'bert', 'cora', 'dirk'].map(person) as [ReturnType<typeof person>, ReturnType<typeof person>, ReturnType<typeof person>, ReturnType<typeof person>];

describe('Partie-Zeugnis', () => {
  it('Ereignisarten kollidieren nicht mit Vertrauen (7470–7474) und Freunden (7480–7489)', () => {
    for (const k of [ART_ZEUGNIS, ART_UMSCHLAG]) {
      expect(k).toBeGreaterThanOrEqual(7490); expect(k).toBeLessThanOrEqual(7499);
      expect(Object.values(ART)).not.toContain(k);
    }
  });
  it('beide Hälften gleich signiert = vollständiges Zeugnis; eine allein zählt nicht', () => {
    const hs = haelften([anna, bert], [0], T0);
    expect(sammle(hs)).toHaveLength(1);
    expect(sammle([hs[0]!])).toHaveLength(0);
    expect(sammle([hs[1]!])).toHaveLength(0);
  });
  it('Hälften sind kanonisch, tragen weder Namen noch Uhr im Inhalt und verraten den Raum nicht', () => {
    const e = haelften([anna, bert], [1], T0, { id: 'raum-geheim/3' })[0]!;
    expect(e.content).toBe(kanonisch(JSON.parse(e.content)));
    expect(e.content).not.toContain('raum-geheim');
    expect(Object.keys(JSON.parse(e.content)).sort()).toEqual(['ergebnis', 'kette', 'klasse', 'partie', 'spiel', 'v', 'zuege']);
  });
  it('Selbst-Zeugnis (derselbe Schlüssel zweimal) ist ungültig', () => {
    const i = inhalt([anna, bert], [0], T0);
    const doppelt = { ...i, ergebnis: [i.ergebnis[0]!, { ...i.ergebnis[0]!, a: 'n' as const }] };
    expect(inhaltPruefen(doppelt)).toBeNull();
    expect(inhaltPruefen({ ...i, ergebnis: [i.ergebnis[0]!] })).toBeNull();
  });
  it('Fälschungsversuche: anderer Inhalt, fremder Unterzeichner, veränderte Signatur, falsche Art, Nicht-Kanonisches', () => {
    const [a, b] = haelften([anna, bert], [0], T0) as [Ereignis, Ereignis];
    // Bert signiert ein anderes Ergebnis (er gewinnt): beide Zeugnisse unvollständig
    const i2 = inhalt([anna, bert], [1], T0, { id: 'x' });
    const b2 = haelfte(bert.priv, i2, T0);
    expect(sammle([a, b2])).toHaveLength(0);
    // Cora signiert Annas Inhalt, steht aber nicht im Ergebnis
    const c = erstelle(cora.priv, { kind: ART_ZEUGNIS, tags: a.tags, content: a.content, created_at: T0 });
    expect(pruefeHaelfte(c)).toBeNull();
    expect(sammle([a, c])).toHaveLength(0);
    // Inhalt verändert, Signatur bleibt
    expect(pruefeHaelfte({ ...b, content: b.content.replace('"s"', '"n"') })).toBeNull();
    expect(pruefeHaelfte({ ...b, sig: '0'.repeat(128) })).toBeNull();
    // falsche Art, Leerzeichen im Inhalt (nicht kanonisch), falsches d-Tag
    expect(pruefeHaelfte(erstelle(bert.priv, { kind: ART.zeugnis, tags: b.tags, content: b.content, created_at: T0 }))).toBeNull();
    expect(pruefeHaelfte(erstelle(bert.priv, { kind: ART_ZEUGNIS, tags: b.tags, content: JSON.stringify(JSON.parse(b.content), null, 1), created_at: T0 }))).toBeNull();
    expect(pruefeHaelfte(erstelle(bert.priv, { kind: ART_ZEUGNIS, tags: [['d', 'x']], content: b.content, created_at: T0 }))).toBeNull();
    // Müll
    for (const m of [null, 5, 'x', {}, [], { kind: ART_ZEUGNIS }]) expect(pruefeHaelfte(m)).toBeNull();
  });
  it('Ausgänge müssen zusammenpassen (Sieger gegen Verlierer oder alle unentschieden)', () => {
    const i = inhalt([anna, bert], [0], T0);
    const [x, y] = i.ergebnis;
    expect(inhaltPruefen({ ...i, ergebnis: [{ ...x!, a: 's' }, { ...y!, a: 's' }] })).toBeNull();
    expect(inhaltPruefen({ ...i, ergebnis: [{ ...x!, a: 'u' }, { ...y!, a: 'n' }] })).toBeNull();
    expect(inhaltPruefen({ ...i, ergebnis: [{ ...x!, a: 'u' }, { ...y!, a: 'u' }] })).not.toBeNull();
    expect(ausgaenge([], 3)).toEqual(['u', 'u', 'u']);
    expect(ausgaenge([0, 1, 2], 3)).toEqual(['u', 'u', 'u']);
    expect(ausgaenge([1], 3)).toEqual(['n', 's', 'n']);
  });
  it('Doppelzählung: gleiche Hälften mehrfach, gleiche Partie neu signiert, gleiche Kette unter neuer Kennung', () => {
    const hs = haelften([anna, bert], [0], T0, { id: 'p1' });
    expect(sammle([...hs, ...hs, ...hs])).toHaveLength(1);
    // spätere Neuunterschrift derselben Hälfte (andere Zeit, andere id)
    const neu = haelfte(anna.priv, inhalt([anna, bert], [0], T0, { id: 'p1' }), T0 + 50);
    expect(sammle([...hs, neu])).toHaveLength(1);
    // dieselbe Zugkette unter zweiter Partie-Kennung ist dieselbe Partie: zweites Zeugnis zählt nicht
    const i = inhalt([anna, bert], [0], T0, { id: 'p1' });
    const zweit = { ...i, partie: kette('anderes') };
    const hs2 = [haelfte(anna.priv, zweit, T0 + 5), haelfte(bert.priv, zweit, T0 + 6)];
    expect(sammle([...hs, ...hs2])).toHaveLength(1);
  });
  it('Hälften zu weit auseinander (Rückdatieren) zählen nicht; eigene Eingangszeit hebt zu frühe Zeiten an', () => {
    const i = inhalt([anna, bert], [0], T0);
    const a = haelfte(anna.priv, i, T0), b = haelfte(bert.priv, i, T0 + 30 * 86400);
    expect(sammle([a, b])).toHaveLength(0);
    const a2 = haelfte(anna.priv, i, T0 - 5 * 86400), b2 = haelfte(bert.priv, i, T0);
    const z = sammle([a2, b2], { eingang: new Map([[a2.id, T0 + 100]]) })[0]!;
    expect(z.zeit).toBe(T0 + 100);
  });
  it('Mehrspieler: alle müssen unterschreiben; Kanten für das Vertrauensnetz je Paar', () => {
    const hs = haelften([anna, bert, cora], [2], T0);
    expect(sammle(hs.slice(0, 2))).toHaveLength(0);
    const z = sammle(hs);
    expect(z).toHaveLength(1);
    const k = alsPartien(z);
    expect(k).toHaveLength(3);
    for (const q of k) expect(q.x < q.y).toBe(true);
  });
  it('Ergebnis hängt nur von der Menge ab (1000 gemischte Läufe), Müll stört nie', () => {
    const r = strom(7);
    const alle: Ereignis[] = [];
    const leute = [anna, bert, cora, dirk];
    for (let n = 0; n < 12; n++) {
      const a = leute[Math.floor(r() * 4)]!, b = leute[(leute.indexOf(a) + 1 + Math.floor(r() * 3)) % 4]!;
      alle.push(...haelften([a, b], r() < 0.5 ? [0] : [1], tag(n)));
    }
    const soll = sammle(alle).map((z) => z.id);
    expect(soll.length).toBe(12);
    for (let l = 0; l < 1000; l++) {
      const m: unknown[] = alle.filter(() => r() < 0.9 || l % 2 === 0);
      for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
      if (l % 3 === 0) m.push(...m.slice(0, 5), null, 7, 'x', { kind: ART_ZEUGNIS }, { ...(alle[0] as Ereignis), sig: 'ff' });
      const z = sammle(m);
      const ids = new Set(z.map((x) => x.id));
      for (const x of z) expect(soll).toContain(x.id);
      expect(z.map((x) => x.zeit)).toEqual([...z.map((x) => x.zeit)].sort((p, q) => p - q));
      if (l % 2 === 0) expect(ids.size).toBe(12);
    }
  });
  it('Zeugnis-Kennung ist für alle Beteiligten gleich', () => {
    const i = inhalt([anna, bert], [0], T0, { id: 'q' });
    expect(zeugnisId(i)).toBe(zeugnisId(JSON.parse(JSON.stringify(i))));
    expect(partie([anna, bert], [0], T0, { id: 'q' }).id).toBe(zeugnisId(i));
  });
});
