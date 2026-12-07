// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – welche Bildschirme muss die Bedien-Prüfung ansehen? Nur die, die eine Änderung berührt.
// Aufruf: node scripts/e2e-betroffen.mjs [Basis-Stand]   → schreibt "alle", "keine" oder "id1,id2" auf die Standardausgabe.
// Regel: Änderung nur in src/spiele/<Spiel>/ → nur dieses Spiel. Nur Doku/Tests/Proben/Skripte → nur Start. Alles andere → alle.
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';

const basis = process.argv[2] || 'origin/main';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
let dateien;
try { dateien = [...new Set([...git('diff', '--name-only', `${basis}...HEAD`), ...git('diff', '--name-only', 'HEAD')])]; }
catch { console.log('alle'); process.exit(0); } // Basis unbekannt (z. B. flacher Klon): sicher ist alles

const spiele = readdirSync('src/spiele').filter((n) => statSync(`src/spiele/${n}`).isDirectory());
// Verzeichnisse, die mehrere Spiele teilen, sind keine einzelnen Spiele
const GETEILT = new Set(['brett', 'buehne', 'miniaturen', 'vorfuehrungen']);
const einzeln = new Set(spiele.filter((n) => !GETEILT.has(n)));
const NUR_BEGLEITUNG = /^(docs\/|tests\/|proben\/|scripts\/|STAND\.md|CLAUDE\.md|README|LICENSE|\.github\/ISSUE)/;

const betroffen = new Set();
for (const d of dateien) {
  if (NUR_BEGLEITUNG.test(d) && !/^e2e\//.test(d)) continue;
  const m = /^src\/spiele\/([^/]+)\//.exec(d);
  if (m && einzeln.has(m[1])) { betroffen.add(m[1]); continue; }
  console.log('alle'); process.exit(0);
}
console.log(betroffen.size ? [...betroffen].join(',') : 'keine');
