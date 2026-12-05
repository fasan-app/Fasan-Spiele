// SPDX-License-Identifier: MPL-2.0
// Erzeugt erfundene, echt signierte Ergebnisse für die Browser-Prüfung (proben/rang.py). Läuft nur mit FASAN_SAAT=<Datei>. MPL-2.0
import { it } from 'vitest';
import { kontoAnlegen } from '../src/konto/konto';
import { haelfte, inhaltBauen, ausgaenge, type Ausgang } from '../src/kern/rangliste';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { person } from './hilfen/vertrauen-welt';

it.skipIf(!process.env.FASAN_SAAT)('Saat für die Browser-Prüfung', async () => {
  const fs = await import('node:fs');
  const ich = kontoAnlegen('Testperson Amsel', 0), jetzt = Math.floor(Date.now() / 1000), TAG = 86400;
  const f = ['f1', 'f2', 'f3'].map((n) => person(`saat-${n}`)), fremde = Array.from({ length: 12 }, (_, i) => person(`saat-x${i}`)), neu = person('saat-neu');
  const ereignisse: unknown[] = [];
  let nr = 0;
  const spiel = (a: { priv: string; pub: string }, b: { priv: string; pub: string }, sieger: number, tage: number, klasse = 'deutsch', sp = 'dame') => {
    const id = `saat-${nr++}`, aus: Ausgang[] = ausgaenge(sieger < 0 ? [] : [sieger], 2);
    const i = inhaltBauen({ spiel: sp, klasse, partie: id, kette: bytesToHex(sha256(utf8ToBytes(id))), zuege: 30,
      teilnehmer: [a, b].map((p, n) => ({ konto: p.pub, ausgang: aus[n]!, punkte: aus[n] === 's' ? 2 : aus[n] === 'u' ? 1 : 0 })) })!;
    const z = jetzt - tage * TAG;
    ereignisse.push(haelfte(a.priv, i, z), haelfte(b.priv, i, z + 5));
  };
  // ich gegen drei Freunde: 4 Partien je Freund an verschiedenen Tagen
  f.forEach((p, k) => { for (let g = 0; g < 4; g++) spiel(ich, p, g < 3 ? 0 : 1, 3 + k * 2 + g * 5); });
  // die Freunde untereinander und gegen Fremde
  for (let g = 0; g < 4; g++) { spiel(f[0]!, f[1]!, 0, 2 + g * 6); spiel(f[1]!, f[2]!, 1, 4 + g * 6); }
  fremde.forEach((x, i) => { spiel(f[i % 3]!, x, i % 4 === 0 ? 1 : 0, 6 + i * 3); spiel(fremde[(i + 1) % 12]!, x, 0, 5 + i * 4); });
  spiel(ich, neu, 0, 1);
  spiel(ich, f[0]!, 0, 2, 'international'); // zweiter Regelsatz: andere Liste
  fs.writeFileSync(process.env.FASAN_SAAT!, JSON.stringify({ woerter: ich.woerter, pub: ich.pub, ereignisse }));
});
