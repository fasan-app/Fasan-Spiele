// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Einstellungen (Stil, Hell/Dunkel, Akzent, Ton, Vibration), sofort wirksam und sofort gespeichert. MPL-2.0
import { lesen, schreiben } from '../kern/speicher';

export type Stil = 'ruhe' | 'spieltisch' | 'bauhaus';
export interface Einstellungen {
  stil: Stil;
  hell: 'system' | 'hell' | 'dunkel';
  akzent: string | null;
  ton: boolean;
  vibration: boolean;
  weniger: boolean; // weniger Bewegung (zusätzlich zur Systemeinstellung)
}
const STANDARD: Einstellungen = { stil: 'ruhe', hell: 'system', akzent: null, ton: true, vibration: true, weniger: false };

export const einst: Einstellungen = $state({ ...STANDARD });

const systemDunkel = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function anwenden(): void {
  const r = document.documentElement;
  r.dataset.stil = einst.stil;
  r.dataset.hell = einst.hell === 'system' ? (systemDunkel?.matches ? 'dunkel' : 'hell') : einst.hell;
  if (einst.akzent) { r.dataset.akzent = ''; r.style.setProperty('--eigener-akzent', einst.akzent); }
  else { delete r.dataset.akzent; r.style.removeProperty('--eigener-akzent'); }
  r.style.setProperty('--dauer', einst.weniger || matchMedia('(prefers-reduced-motion: reduce)').matches ? '0ms' : '220ms');
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', getComputedStyle(r).getPropertyValue('--grund').trim() || '#F4F2EE');
}

export async function laden(): Promise<void> {
  Object.assign(einst, STANDARD, (await lesen<Partial<Einstellungen>>('einstellungen')) ?? {});
  // Nur für die Browser-Prüfung: Stil von außen setzen (wird nie gespeichert)
  const t = (window as unknown as { __fasanTest?: Partial<Einstellungen> }).__fasanTest;
  if (t) Object.assign(einst, t);
  anwenden();
  systemDunkel?.addEventListener('change', anwenden);
}

export async function aendern(teil: Partial<Einstellungen>): Promise<void> {
  Object.assign(einst, teil);
  anwenden();
  await schreiben('einstellungen', $state.snapshot(einst));
}
