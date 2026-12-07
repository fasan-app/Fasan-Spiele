// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { de } from '../src/texte/de';
import { en } from '../src/texte/en';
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
  it('Englisch ist übersetzt, nicht kopiert (gleiche Texte nur bei Namen, Zahlen und Zeichen)', () => {
    const gleich = Object.keys(de).filter((k) => { const d = de[k as keyof typeof de]; return en[k as keyof typeof de] === d && /[A-Za-zÄÖÜäöüß]{3,}/.test(d); });
    // Eigennamen, Lehnwörter und Namen von Komponisten, die in beiden Sprachen gleich geschrieben werden
    const ERLAUBT = new Set(['buzz.titel', 'spiel.buzzer.name', 'freunde.chat', 'freunde.melden.grund.spam', 'lied.entchen', 'lied.funkel', 'buehne.t.bass', 'buehne.t.snare', 'vorschalt.computer', 'vorschalt.online', 'kategorie.arcade', 'dame.regel.vorlage.international', 'buehne.tempo', 'vier.beginnComputer', 'brett.beginnComputer', 'start.alle', 'einst.optik.foto', 'gluecksrad.regel.vorlage.fernsehen', 'gluecksrad.regel.vorlage.sat1991', 'bald.chat', 'version.text', 'einst.vibration', 'einst.stil.bauhaus', 'mess.training', 'spiel.timing.name', 'geste.start', 'gr.computer', 'sperr.computerNr', 'buehne.instrument', 'arcade.opt.normal', 'lied.freude.herkunft', 'lied.elise', 'lied.elise.herkunft', 'lied.haenschen', 'lied.bergkoenig.herkunft', 'minen.mine', 'kartoffel.name', 'profil.name', 'profil.relays', 'online.profil', 'konto.profil', 'profil.titel', 'buehne.t.tom', 'allg.pause', 'arcade.pause', 'zufallsrad.v.wer.felder']);
    expect(gleich.filter((k) => !ERLAUBT.has(k)), 'Englisch gleich Deutsch').toEqual([]);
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
  it('kein deutscher Text in Stringliteralen von TS- und Svelte-Dateien (Skript, nicht nur Markup)', () => {
    // Inhalte, die absichtlich deutsch bleiben (Auftrag #27): Quizfragen, Glücksrad-Rätsel und -Zusatzfragen, Liedtexte als Rückfall.
    const INHALT = [/\/quiz\/daten\//, /\/gluecksrad\/raetsel\.ts$/, /\/gluecksrad\/zusatz\.ts$/, /\/buehne\/lieder\.ts$/];
    // Begründete Ausnahmen je Muster (Treffer ist das Literal ohne ${…}):
    const AUSNAHMEN: [RegExp, string][] = [
      [/^(Enter|Escape|Backspace|Tab|Space|Delete|Arrow\w+|Shift|Control|Alt|Meta|Home|End|Page\w+)$/, 'Tastennamen des Browsers (KeyboardEvent.key)'],
      [/^[A-ZÄÖÜ]+$/, 'Alphabete und Kürzel (Buchstabenmengen der deutschen Spielinhalte, Hex, Einheiten)'],
      [/^[a-zäöüß#]+$/, 'Tastenbelegung der Bühne (eine Tastenreihe) und ähnliche Zeichenfolgen ohne Leerzeichen'],
      [/^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)+/, 'Textschlüssel (gr.du, quiz.keine …) und Schlüsselteile'],
      [/^[a-z0-9]+(-[a-z0-9]+)+$/, 'Protokoll- und Fehlercodes (nicht-am-zug, kein-konto …), kein Anzeigetext'],
      [/^Wikipedia:/, 'Eigenname der Quelle'],
    ];
    const fehlerStelle = /(new\s+\w*Error|throw|assert\w*|console\.\w+|ungueltig\()\s*\(?[^;\n]*$/; // Entwicklermeldungen: nie angezeigt (siehe unten)
    const funde: string[] = [];
    const lauf = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!p.endsWith('/texte')) lauf(p); } else if (/\.(ts|svelte)$/.test(f) && !INHALT.some((r) => r.test(p))) pruefe(p); } };
    const pruefe = (p: string) => {
      let s = readFileSync(p, 'utf8');
      if (p.endsWith('.svelte') && s.includes('<style')) s = s.slice(0, s.indexOf('<style'));
      s = s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
      s.split('\n').forEach((zeile, n) => {
        if (/^\s*(import|export\s.*\sfrom)\b/.test(zeile)) return;
        const l = zeile.replace(/(^|[^:'"`\\])\/\/.*$/, '$1');
        for (const m of l.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\\n]|\\.)*)`/g)) {
          const x = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, '').trim();
          if (!/[A-Za-zäöüÄÖÜß]{3,}/.test(x) || AUSNAHMEN.some(([r]) => r.test(x))) continue;
          if (fehlerStelle.test(l.slice(0, m.index! + m[0].length))) continue;
          const deutsch = /[äöüÄÖÜß]/.test(x) || (/\s/.test(x) && /[A-Z]/.test(x) && /(^|\s)(der|die|das|dem|den|und|nicht|ist|wird|zum|zur|mit|für|von|kein|keine|noch|oder|auf|bei|wer|du|dein|deine|eine|einen|zu)(\s|$|[.,!?:])/i.test(x))
            || /^[A-ZÄÖÜ][a-zäöüß]{3,}(\s+\S+)*$/.test(x);
          if (deutsch) funde.push(`${p}:${n + 1}: ${x.slice(0, 70)}`);
        }
      });
    };
    lauf('src');
    expect(funde).toEqual([]);
  });
  it('Fehlermeldungen im Code sind für Entwickler und werden nie angezeigt (sonst gehören sie nach texte/)', () => {
    const angezeigt: string[] = [];
    const lauf = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) lauf(p); else if (f.endsWith('.svelte') && /\.message\b|String\(\s*e(rr)?\s*\)/.test(readFileSync(p, 'utf8'))) angezeigt.push(p); } };
    lauf('src');
    expect(angezeigt).toEqual([]);
  });
  it('Zahlen- und Datumsformate folgen der Sprache (kein festes Gebietsschema, kein toFixed in Anzeigen)', () => {
    const funde: string[] = [];
    const lauf = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!p.endsWith('/texte')) lauf(p); } else if (/\.(ts|svelte)$/.test(f)) pruefe(p); } };
    const pruefe = (p: string) => {
      const s = readFileSync(p, 'utf8');
      // Anzeige in Svelte-Markup und Text: toFixed liefert immer einen Punkt; Dezimaltrenner gehört in zahl()/format()
      if (p.endsWith('.svelte')) for (const m of s.matchAll(/[`{][^`\n]*\.toFixed\(\d\)[^`\n]*[`}]/g)) if (!/style|viewBox|points|transform|d=/.test(m[0])) funde.push(`${p}: ${m[0].slice(0, 80)}`);
      for (const m of s.matchAll(/toLocale\w*String\(\s*['"][a-z]{2}(-[A-Z]{2})?['"]|toLocale(Upper|Lower)Case\(\s*\)|Intl\.\w+\(\s*['"][a-z]{2}/g)) if (!/gluecksrad\/regeln\.ts$/.test(p)) funde.push(`${p}: ${m[0]}`);
    };
    lauf('src');
    expect(funde).toEqual([]);
  });
});
