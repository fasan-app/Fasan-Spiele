// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad: Computerspieler in 5 Stufen. Stufe 1 rät wild und löst spät, Stufe 5 nennt Buchstaben nach ihrer
// Häufigkeit im Deutschen, kauft klug Vokale und erkennt Rätsel früh. Der Zufall kommt aus dem übergebenen Strom. MPL-2.0
import type { Strom } from '../../kern/zufall';
import { type S, type Z, wand, FELDER, KONSONANTEN, VOKALE, gross, istBuchstabe, konsonantenOffen, vokaleOffen, vokalPreis, sichtbarAnteil, hoechster } from './regeln';
import { ERNSTL, FRAGEN, losAus } from './zusatz';

/** Konsonanten und Vokale ungefähr nach Häufigkeit in deutschen Texten */
const HAEUFIG_K = 'NRSTHDLGMCBFKWZPVJYXQ'.split('');
const HAEUFIG_V = 'EAIUOÄÜÖ'.split('');
/** Namen der Stufen als Schlüssel der Sprachdateien */
export const STUFEN = ['ki.stufe1', 'ki.stufe2', 'ki.stufe3', 'ki.stufe4', 'ki.stufe5'] as const;

/** Eine falsche, aber naheliegende Lösung: ein noch verdeckter Buchstabe wird durch einen anderen ersetzt. */
function daneben(s: S, z: Strom): string {
  const t = [...gross(s.raetsel[s.nr]!.text)], verdeckt = t.flatMap((c, i) => (istBuchstabe(c) && !s.gerufen.includes(c) ? [i] : []));
  if (!verdeckt.length) return t.join('') + 'S';
  const i = verdeckt[z.zahl(verdeckt.length)]!, andere = HAEUFIG_K.filter((b) => b !== t[i]);
  t[i] = andere[z.zahl(6)]!;
  return t.join('');
}

/** Zusatzrunden und Risiko: Der Computer nutzt dieselben Zufallsteile (Los) wie ein Mensch, aus seinem Strom. */
function sonderzug(s: S, st: number, z: Strom): Z | null {
  const ich = s.spieler[s.aktiv]!;
  // „Viel Geld“ misst sich am höchsten Betrag der Runde (die Beträge hängen von Runde und Fassung ab: 2016 bis 1.500, 1991 bis 5.000)
  const hoch = hoechster(s.nr, s.regelsatz);
  switch (s.phase) {
    case 'extradreh': { // Stufenlogik: schwache Stufen setzen nach Zufall ein, starke rechnen. Der Jeton verfällt am Rundenende, also lieber früh bei viel Einsatz.
      if (ich.joker >= 2) return { t: 'extradreh-ja' };
      if (st === 1) return { t: z.bruch() < 0.5 ? 'extradreh-ja' : 'extradreh-nein' };
      // Wert des Zuges: viel aufgedeckt (die Runde endet bald, der Jeton verfällt), viel Rundengeld zu verteidigen (nur der Löser behält es)
      const wert = 0.5 * sichtbarAnteil(s) + (ich.runde >= 0.8 * hoch ? 0.25 : 0) + (ich.runde >= 2 * hoch ? 0.1 : 0);
      return { t: wert + 0.04 * st + (z.bruch() - 0.5) * 0.2 >= 0.4 ? 'extradreh-ja' : 'extradreh-nein' };
    }
    case 'pflicht': { // nach dem Zeitsignal: ein Lösungsversuch ist Pflicht
      const reif = Math.max(0, Math.min(1, (sichtbarAnteil(s) - 0.3) / 0.5));
      return { t: 'loesen', text: z.bruch() < Math.min(0.97, 0.3 + st * 0.1 + reif * 0.3) ? s.raetsel[s.nr]!.text : daneben(s, z) };
    }
    case 'risiko-betrag': { // je stärker, desto mehr Mut
      const anteil = [0.15, 0.25, 0.35, 0.5, 0.6][st - 1]!;
      return { t: 'risiko-setzen', betrag: Math.max(1, Math.min(ich.runde, Math.round(ich.runde * anteil))), los: losAus(z) };
    }
    case 'risiko-antwort': { // weiß die Antwort mit Wahrscheinlichkeit 0,5 + 0,08 · Stufe, sonst rät er falsch
      const richtig = FRAGEN[s.frage!.nr]!.richtig;
      return { t: 'antwort', wahl: z.bruch() < 0.5 + st * 0.08 ? richtig : ((1 - richtig) as 0 | 1) };
    }
    case 'risiko-verdeckt': // mit wenig Rundengeld lohnt es sich eher
      return z.bruch() < (ich.runde < hoch ? 0.8 : 0.35) ? { t: 'annehmen', los: losAus(z) } : { t: 'ablehnen' };
    case 'zusatz-start': return { t: 'zusatzstart', los: losAus(z) };
    case 'bonus-wahl': {
      const r = wand(s).raetsel.text.toUpperCase(), ahnt = z.bruch() < (st - 1) * 0.1;
      const gut = (liste: string[]) => [...liste.filter((b) => !ERNSTL.includes(b) && (!ahnt || r.includes(b))), ...liste.filter((b) => !ERNSTL.includes(b))];
      const k = [...new Set(gut(HAEUFIG_K))].slice(0, 2);
      return { t: 'bonuswahl', k, v: gut(HAEUFIG_V)[0]! };
    }
    case 'bonus-raten': {
      const treffer = z.bruch() < Math.min(0.95, 0.2 + st * 0.15);
      return { t: 'bonusloesen', text: treffer ? wand(s).raetsel.text : '' };
    }
    case 'super': { // jeder Versuch gelingt mit Wahrscheinlichkeit 0,3 bis 0,9; sonst läuft die Zeit des Kandidaten ab
      const p = [0.3, 0.45, 0.6, 0.75, 0.9][st - 1]!;
      return z.bruch() < p ? { t: 'superloesen', text: wand(s).raetsel.text } : { t: 'superzeit' };
    }
    default: return null;
  }
}

export function kiZug(s: S, stufe: number, z: Strom): Z {
  if (s.phase === 'rundenende') return { t: 'weiter' };
  const st = Math.max(1, Math.min(5, Math.round(stufe))), sonder = sonderzug(s, st, z);
  if (sonder) return sonder;
  const loesung = s.raetsel[s.nr]!.text;
  // Zeitsignal: im Fernsehen nach einer Zeit; hier kommt es für den Computer von Zeit zu Zeit (er hat keine Uhr), nur wenn der Satz es erlaubt
  if (s.phase === 'drehen' && s.regelsatz.zeitsignal === 'an' && s.signal === 0 && konsonantenOffen(s).length > 0 && z.bruch() < 0.06) return { t: 'zeitsignal', los: losAus(z) };
  const sicht = sichtbarAnteil(s), kOffen = konsonantenOffen(s), vOffen = vokaleOffen(s);
  const geld = s.spieler[s.aktiv]!.runde, preis = vokalPreis(s);
  const freieV = VOKALE.filter((v) => !s.gerufen.includes(v)), freieK = KONSONANTEN.filter((k) => !s.gerufen.includes(k));
  const kannVokal = freieV.length > 0 && geld >= preis && (s.phase === 'drehen' || (s.phase === 'buchstabe' && s.signal > 0));

  // Lösen: Je mehr aufgedeckt ist und je stärker die Stufe, desto eher (und desto öfter richtig).
  const wissen = [0.12, 0.25, 0.45, 0.65, 0.85][st - 1]!, reif = Math.max(0, Math.min(1, (sicht - 0.3) / 0.5));
  const festgefahren = (s.phase === 'drehen' || s.phase === 'buchstabe') && kOffen.length === 0 && !kannVokal;
  if (festgefahren || z.bruch() < wissen * reif * reif) {
    const trifft = z.bruch() < Math.min(0.97, 0.45 + st * 0.1 + reif * 0.2);
    return { t: 'loesen', text: trifft ? loesung : daneben(s, z) };
  }
  if (s.phase === 'buchstabe') {
    if (s.signal > 0 && kOffen.length === 0 && kannVokal) return { t: 'vokal', b: HAEUFIG_V.find((v) => freieV.includes(v))! }; // nichts mehr zu gewinnen: Vokal statt blindem Konsonanten
    const ahnt = kOffen.length > 0 && z.bruch() < (st - 1) * 0.07;
    const klug = z.bruch() < 0.2 + st * 0.15;
    const b = ahnt ? kOffen[z.zahl(kOffen.length)]! : klug ? HAEUFIG_K.find((k) => freieK.includes(k))! : freieK[z.zahl(freieK.length)]!;
    return { t: 'konsonant', b };
  }
  // Vokal-Feld: der gratis Vokal (belegt: ein Vokal, den noch nicht genannt wurde)
  if (s.phase === 'vokalfrei') {
    const ahnt = vOffen.length > 0 && z.bruch() < (st - 1) * 0.12;
    return { t: 'vokal', b: ahnt ? vOffen[0]! : HAEUFIG_V.find((v) => freieV.includes(v))! };
  }
  // Am Zug vor dem Drehen: Vokal kaufen, wenn es sich lohnt (oder wenn es keine Konsonanten mehr gibt).
  const lohnt = kOffen.length === 0 || (geld >= preis + 200 && sicht > 0.15 && z.bruch() < 0.1 + st * 0.08);
  if (kannVokal && lohnt) {
    const ahnt = vOffen.length > 0 && z.bruch() < (st - 1) * 0.12;
    return { t: 'vokal', b: ahnt ? vOffen[0]! : HAEUFIG_V.find((v) => freieV.includes(v))! };
  }
  if (kOffen.length === 0) return { t: 'loesen', text: z.bruch() < 0.5 + st * 0.1 ? loesung : daneben(s, z) };
  return { t: 'drehen', feld: z.zahl(FELDER) };
}
