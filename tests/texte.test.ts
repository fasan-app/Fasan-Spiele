// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { de } from '../src/texte/de';
import { SPRACHEN, t, tn, sprache } from '../src/texte';

const platzhalter = (s: string) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort().join(',');

describe('Texte', () => {
  it('kein deutscher Text ist leer', () => {
    for (const [k, v] of Object.entries(de)) expect(v.trim(), k).not.toBe('');
  });
  it('jede fertige Sprache hat alle Schlüssel mit denselben Platzhaltern; unfertige werden gezählt', () => {
    for (const s of SPRACHEN) {
      const fehlt = Object.keys(de).filter((k) => !(k in s.texte));
      const falsch = Object.entries(s.texte).filter(([k, v]) => k in de && platzhalter(v!) !== platzhalter(de[k as keyof typeof de]));
      expect(falsch.map(([k]) => k), `${s.code}: Platzhalter`).toEqual([]);
      if (s.fertig) expect(fehlt, `${s.code}: fehlende Schlüssel`).toEqual([]);
      else console.info(`Sprache ${s.code}: ${fehlt.length} von ${Object.keys(de).length} Texten fehlen noch`);
      for (const k of Object.keys(s.texte)) expect(k in de, `${s.code}: unbekannter Schlüssel ${k}`).toBe(true);
    }
  });
  it('Platzhalter und Mehrzahl', () => {
    sprache.code = 'de';
    expect(t('allg.stufe', 3)).toBe('Stufe 3');
    expect(tn('allg.punkte', 1)).toBe('1 Punkt');
    expect(tn('allg.punkte', 1250)).toBe('1.250 Punkte');
    sprache.code = 'qps';
    expect(t('allg.stufe', 3)).toMatch(/^⟦.*3.*⟧$/);
    sprache.code = 'de';
  });
  it('jeder Schlüssel im Code existiert (t(…) mit festem Schlüssel)', () => {
    const dateien: string[] = [];
    const lauf = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) lauf(p); else if (/\.(ts|svelte)$/.test(f)) dateien.push(p); } };
    lauf('src');
    dateien.splice(0, dateien.length, ...dateien.filter((p) => !p.includes('/texte/')));
    const fehlt: string[] = [];
    for (const p of dateien) for (const m of readFileSync(p, 'utf8').matchAll(/\btn?\('([a-z0-9]+(?:\.[A-Za-z0-9]+)+)'/g)) {
      const k = m[1]!; if (!(k in de) && !(`${k}.eins` in de)) fehlt.push(`${p}: ${k}`);
    }
    expect(fehlt).toEqual([]);
  });
  it('wer einem Text Werte mitgibt, bekommt sie auch angezeigt (Text hat Platzhalter)', () => {
    const dateien: string[] = [];
    const lauf = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) lauf(p); else if (/\.(ts|svelte)$/.test(f) && !p.includes('/texte/')) dateien.push(p); } };
    lauf('src');
    const ohne: string[] = [];
    for (const p of dateien) for (const m of readFileSync(p, 'utf8').matchAll(/\bt\('([a-z0-9]+(?:\.[A-Za-z0-9]+)+)', /g)) {
      const k = m[1]! as keyof typeof de; if (k in de && !/\{0\}/.test(de[k])) ohne.push(`${p}: ${k}`);
    }
    expect(ohne).toEqual([]);
  });
  it('kein deutscher Oberflächentext in Svelte-Dateien (Stringliterale und Textknoten)', () => {
    const funde: string[] = [];
    const lauf = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) lauf(p); else if (f.endsWith('.svelte')) pruefe(p); } };
    const pruefe = (p: string) => {
      const s = readFileSync(p, 'utf8'), ohneStil = s.slice(0, s.indexOf('<style') >= 0 ? s.indexOf('<style') : s.length).replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const m of ohneStil.matchAll(/'([A-ZÄÖÜ][a-zäöüß]+(?:[ ,!?…][^'{}<>=.]*)?)'/g)) if (!/^(Enter|Escape|Backspace|Tab|Space|Arrow\w+)$/.test(m[1]!)) funde.push(`${p}: '${m[1]}'`);
      const vorlage = ohneStil.slice(ohneStil.lastIndexOf('</script>') + 1);
      // feste Texte in Attributen, die Menschen hören oder sehen (Vorleser, Tooltip, Platzhalter)
      for (const m of vorlage.matchAll(/\b(aria-label|title|placeholder|alt)="([^"{]*[A-Za-zäöüß]{3,}[^"]*)"/g)) funde.push(`${p}: ${m[1]}="${m[2]}"`);
      for (const m of vorlage.matchAll(/>([^<>{}]*[a-zäöüß]{3,}[^<>{}]*)</g)) if (!/&&|\|\|/.test(m[1]!)) funde.push(`${p}: >${m[1]!.trim()}<`);
      for (const m of vorlage.matchAll(/>([^<>{}"'=]*[a-zäöüß]{3,}[^<>{}"'=]*)\{/g)) if (!/&&|\|\||[()$&]/.test(m[1]!)) funde.push(`${p}: >${m[1]!.trim()}{`);
      // Text zwischen zwei Ausdrücken oder nach einem Block, z. B. {#if n}· {n} daneben{/if} (Attribute ausgenommen)
      for (const m of vorlage.matchAll(/\}([^<>{}"'=]*[a-zäöüß]{3,}[^<>{}"'=]*)(?=[{<])/g)) if (!/&&|\|\||=>|[()$&]|\dpx/.test(m[1]!)) funde.push(`${p}: }${m[1]!.trim()}{`);
    };
    lauf('src');
    expect(funde).toEqual([]);
  });
});
