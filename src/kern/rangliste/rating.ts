// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Wertung je (Spiel, Klasse) aus gegenseitig signierten Zeugnissen (kern/rangliste/zeugnis.ts). Reines Modul.
//
// Verfahren: Glicko (Glickman 1999) in Tagesperioden, mit Gewichten. Wertung r (Start 1500) und Unsicherheit RD (Start 350).
//  - Alle Partien eines Tages werden gleichzeitig aus den Werten vom Tagesanfang verrechnet: Reihenfolge innerhalb eines Tages
//    spielt keine Rolle. Die Tage selbst folgen der Seitenangabe `zeit` der Zeugnisse (sortiert nach (Zeit, Kennung)).
//    Ergebnis hängt nur von der MENGE der Zeugnisse ab (Test: gemischte Reihenfolge, Doppelte, Müll).
//  - Neulinge: RD 350, wirkt stark; sie stehen unter „Einstufung“, bis genug Partien gegen genug verschiedene Gegner belegt sind.
//  - Inaktivität: RD wächst je Tag ohne Partie (Verfall der Sicherheit, nicht der Wertung selbst); über RD 200 gilt eine Person
//    wieder als „nicht belegt“. Zeugnisse über einem Jahr alt zählen nicht mehr.
//  - „frei“ wird nie gewertet; Partien unter `mindestZuege` Zügen zählen nicht (Phantompartien sind so nur nicht ganz kostenlos).
//  - Schutz: Zeugnisse nur zwischen verschiedenen Schlüsseln (Format), Ratenlimit je Paar und Tag und je Person und Tag (die ersten
//    in kanonischer Reihenfolge zählen, der Rest nicht), weitere Partien desselben Paares im Fenster zählen weniger (1/(1+0,5·n)).
//  - Gewichte je Betrachter: `gewicht(fuer, gegen)` = wie sehr die Partie von `fuer` gegen `gegen` für diesen Betrachter zählt
//    (persönliche Rangliste: Vertrauen in den Gegner, kern/rangliste/sicht.ts). 0 schließt aus.
// Mehrspieler: jedes Paar der Beteiligten ist eine Partie mit Gewicht 1/(n−1). MPL-2.0
import { summe } from '../hash';
import { TAG } from '../vertrauen/typen';
import { istGewertet, type Ausgang, type Zeugnis } from './zeugnis';

export interface RatingParameter {
  start: number; rd0: number; rdMin: number;
  /// RD-Zuwachs: Varianz +c² je Tag (Glicko c; Tag = Wertungsperiode). Aus RD 100 sind in rund 230 Tagen 200 geworden
  c: number;
  paarProTag: number; personProTag: number;
  wiederholung: number; wiederholFenster: number;
  mindestZuege: number; maxAlter: number;
  belegtPartien: number; belegtGegner: number; belegtRd: number;
}
export const RATING: Readonly<RatingParameter> = {
  start: 1500, rd0: 350, rdMin: 40, c: 12,
  paarProTag: 3, personProTag: 12, wiederholung: 0.5, wiederholFenster: 30 * TAG,
  mindestZuege: 4, maxAlter: 365 * TAG,
  belegtPartien: 5, belegtGegner: 3, belegtRd: 200,
};

export interface Zeile {
  schluessel: string;
  wertung: number; rd: number;
  /// konservativer Wert für die Reihenfolge: wertung − 2·rd
  untere: number;
  partien: number; gegner: number;
  siege: number; unentschieden: number; niederlagen: number;
  belegt: boolean;
}
export interface Tabelle {
  spiel: string; klasse: string;
  /// belegte zuerst (nach `untere`), dann Einstufung (nach Partien)
  zeilen: Zeile[];
  /// Prüfsumme der berücksichtigten Zeugnisse (exakt) und der gerundeten Ergebnisse (zum Vergleich zweier Geräte)
  eingabeHash: string; ergebnisHash: string;
  /// wie viele Zeugnisse zählten / wegen Ratenlimit nicht zählten
  gezaehlt: number; abgelehnt: number;
}

const Q = Math.LN10 / 400;
const gF = (rd: number) => 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));
const erwartet = (r: number, rj: number, rdj: number) => 1 / (1 + Math.pow(10, (-gF(rdj) * (r - rj)) / 400));
const tagNr = (t: number) => Math.floor(t / TAG);
const punkt = (a: Ausgang, b: Ausgang): number => (a === b ? 0.5 : a === 's' ? 1 : a === 'n' ? 0 : b === 's' ? 0 : 1); // u gegen s/n zählt nie vor, bei Format ausgeschlossen

interface Spieler { r: number; rd: number; letzter: number; partien: Set<string>; gegner: Set<string>; s: number; u: number; n: number }
interface Beitrag { id: string; i: string; j: string; si: number; wi: number; wj: number }

export function bewerte(zeugnisse: readonly Zeugnis[], spiel: string, klasse: string, jetzt: number,
  gewicht: (fuer: string, gegen: string) => number = () => 1, eigene: Partial<RatingParameter> = {}): Tabelle {
  const p: RatingParameter = { ...RATING, ...eigene };
  const leer = (): Tabelle => ({ spiel, klasse, zeilen: [], eingabeHash: summe([]), ergebnisHash: summe([]), gezaehlt: 0, abgelehnt: 0 });
  if (!istGewertet(klasse) || !Number.isFinite(jetzt)) return leer();
  const liste = zeugnisse.filter((z) => z.inhalt.spiel === spiel && z.inhalt.klasse === klasse && z.inhalt.zuege >= p.mindestZuege
    && Number.isFinite(z.zeit) && z.zeit <= jetzt && jetzt - z.zeit <= p.maxAlter)
    .sort((a, b) => a.zeit - b.zeit || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Ratenlimit in kanonischer Reihenfolge
  const paarTag = new Map<string, number>(), personTag = new Map<string, number>();
  const paarZeiten = new Map<string, number[]>();
  const angenommen: { z: Zeugnis; f: Map<string, number> }[] = [];
  let abgelehnt = 0;
  for (const z of liste) {
    const ks = z.inhalt.ergebnis.map((e) => e.k), tn = tagNr(z.zeit);
    const paare: string[] = [];
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) paare.push(`${ks[a]}|${ks[b]}`);
    const zu = paare.some((pk) => (paarTag.get(`${pk}#${tn}`) ?? 0) >= p.paarProTag) || ks.some((k) => (personTag.get(`${k}#${tn}`) ?? 0) >= p.personProTag);
    if (zu) { abgelehnt++; continue; }
    const f = new Map<string, number>();
    for (const pk of paare) {
      paarTag.set(`${pk}#${tn}`, (paarTag.get(`${pk}#${tn}`) ?? 0) + 1);
      const frueher = (paarZeiten.get(pk) ?? []).filter((t) => z.zeit - t <= p.wiederholFenster).length;
      f.set(pk, 1 / (1 + p.wiederholung * frueher));
      (paarZeiten.get(pk) ?? paarZeiten.set(pk, []).get(pk)!).push(z.zeit);
    }
    for (const k of ks) personTag.set(`${k}#${tn}`, (personTag.get(`${k}#${tn}`) ?? 0) + 1);
    angenommen.push({ z, f });
  }
  // Paarpartien, nach Tagen gebündelt
  const tage = new Map<number, Beitrag[]>();
  const ausgangVon = new Map<string, Map<string, Ausgang>>();
  for (const { z, f } of angenommen) {
    const es = z.inhalt.ergebnis, n = es.length;
    ausgangVon.set(z.id, new Map(es.map((e) => [e.k, e.a] as const)));
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const i = es[a]!, j = es[b]!, basis = f.get(`${i.k}|${j.k}`)! / (n - 1);
      const wi = clamp(gewicht(i.k, j.k)) * basis, wj = clamp(gewicht(j.k, i.k)) * basis;
      if (!(wi > 0) && !(wj > 0)) continue;
      const t = tagNr(z.zeit), l = tage.get(t) ?? [];
      l.push({ id: z.id, i: i.k, j: j.k, si: punkt(i.a, j.a), wi, wj });
      tage.set(t, l);
    }
  }
  const sp = new Map<string, Spieler>();
  const hol = (k: string, tag: number): Spieler => {
    let s = sp.get(k);
    if (!s) sp.set(k, (s = { r: p.start, rd: p.rd0, letzter: tag, partien: new Set(), gegner: new Set(), s: 0, u: 0, n: 0 }));
    else if (s.letzter < tag) { s.rd = Math.min(p.rd0, Math.sqrt(s.rd * s.rd + p.c * p.c * (tag - s.letzter))); s.letzter = tag; }
    return s;
  };
  for (const tag of [...tage.keys()].sort((a, b) => a - b)) {
    const bs = tage.get(tag)!;
    for (const b of bs) { hol(b.i, tag); hol(b.j, tag); }
    const alt = new Map<string, { r: number; rd: number }>();
    for (const b of bs) for (const k of [b.i, b.j]) if (!alt.has(k)) { const s = sp.get(k)!; alt.set(k, { r: s.r, rd: s.rd }); }
    const summeD = new Map<string, number>(), summeE = new Map<string, number>();
    const zaehle = (k: string, g: string, w: number, s: number, id: string, ausgang: Ausgang | undefined) => {
      if (!(w > 0)) return;
      const me = alt.get(k)!, ge = alt.get(g)!, e = erwartet(me.r, ge.r, ge.rd), gg = gF(ge.rd);
      summeD.set(k, (summeD.get(k) ?? 0) + w * gg * gg * e * (1 - e));
      summeE.set(k, (summeE.get(k) ?? 0) + w * gg * (s - e));
      const st = sp.get(k)!;
      st.gegner.add(g);
      if (!st.partien.has(id)) { st.partien.add(id); if (ausgang === 's') st.s++; else if (ausgang === 'n') st.n++; else st.u++; }
    };
    for (const b of bs) {
      const ao = ausgangVon.get(b.id)!;
      zaehle(b.i, b.j, b.wi, b.si, b.id, ao.get(b.i));
      zaehle(b.j, b.i, b.wj, 1 - b.si, b.id, ao.get(b.j));
    }
    for (const [k, d] of summeD) {
      const me = alt.get(k)!, s = sp.get(k)!;
      const nenner = 1 / (me.rd * me.rd) + Q * Q * d;
      s.r = me.r + (Q / nenner) * summeE.get(k)!;
      s.rd = Math.max(p.rdMin, Math.min(p.rd0, Math.sqrt(1 / nenner)));
    }
  }
  const heute = tagNr(jetzt);
  const zeilen: Zeile[] = [];
  for (const [k, s0] of [...sp].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (s0.partien.size === 0) continue;
    const rd = Math.min(p.rd0, Math.sqrt(s0.rd * s0.rd + p.c * p.c * Math.max(0, heute - s0.letzter)));
    zeilen.push({ schluessel: k, wertung: Math.round(s0.r), rd: Math.round(rd), untere: Math.round(s0.r - 2 * rd), partien: s0.partien.size, gegner: s0.gegner.size,
      siege: s0.s, unentschieden: s0.u, niederlagen: s0.n, belegt: s0.partien.size >= p.belegtPartien && s0.gegner.size >= p.belegtGegner && rd <= p.belegtRd });
  }
  zeilen.sort((a, b) => Number(b.belegt) - Number(a.belegt) || (a.belegt ? b.untere - a.untere : b.partien - a.partien) || (a.schluessel < b.schluessel ? -1 : 1));
  const eingabeHash = summe(angenommen.map((a) => a.z.id).sort());
  return { spiel, klasse, zeilen, eingabeHash, gezaehlt: angenommen.length, abgelehnt,
    ergebnisHash: summe(zeilen.map((z) => [z.schluessel, z.wertung, z.rd, z.partien, z.gegner])) };
}
const clamp = (w: number): number => (Number.isFinite(w) ? Math.max(0, Math.min(1, w)) : 0);
