// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Sammlungen für Startseite (Regale) und „Alle“-Ansicht: eine Quelle, damit beide dieselben Spiele zeigen. MPL-2.0
import { SPIELE, KATEGORIEN, type Kategorie, type SpielEintrag } from '../spiele/katalog';
import { MINI } from '../spiele/miniaturen';
import { lesen, schreiben } from '../kern/speicher';
import { t, tn } from '../texte';

export type Sammlung = 'favoriten' | 'zuletzt' | 'gemeinsam' | 'kurz' | 'alle' | Kategorie;
export interface Nutzerdaten { favoriten: string[]; zuletzt: Record<string, number>; offen: { id: string; text: string }[] }

/** Alles, was die Startseite vom Gerät braucht, in einem Schritt laden: so erscheint sie einmal fertig und springt nicht nach. */
let letzte: Nutzerdaten | null = null;
/** Zuletzt geladener Stand, sofort verfügbar: beim Zurückkehren erscheint die Seite gleich fertig (kein leeres Zwischenbild). */
export const zwischenstand = (): Nutzerdaten | null => (letzte ? { ...letzte, favoriten: [...letzte.favoriten], zuletzt: { ...letzte.zuletzt }, offen: [...letzte.offen] } : null);
export async function nutzerdaten(): Promise<Nutzerdaten> {
  const BRETT = ['vier', 'muehle', 'dame', 'sperrsteine'];
  const [favoriten, zuletzt, z2048, ...brett] = await Promise.all([
    lesen<string[]>('favoriten'), lesen<Record<string, number>>('zuletzt'), lesen<{ vorbei: boolean; punkte: number }>('partie/2048'),
    ...BRETT.map((id) => lesen<{ modus: { art?: string; stufe?: number; plaetze?: number[] } } | null>(`partie/${id}/lokal`)),
  ]);
  const offen: Nutzerdaten['offen'] = [];
  BRETT.forEach((id, i) => {
    const p = brett[i] as { modus: { art?: string; stufe?: number; plaetze?: number[] } } | null | undefined;
    if (p) offen.push({ id, text: p.modus.plaetze ? t('start.offen.mehrere', p.modus.plaetze.length) : p.modus.art === 'computer' ? t('start.offen.computer', p.modus.stufe ?? 1) : t('start.offen.zuzweit') });
  });
  if (z2048 && !z2048.vorbei && z2048.punkte > 0) offen.push({ id: 'z2048', text: tn('allg.punkte', z2048.punkte) });
  const z = zuletzt ?? {};
  offen.sort((a, b) => (z[b.id] ?? 0) - (z[a.id] ?? 0));
  letzte = { favoriten: (favoriten ?? []).filter((id) => SPIELE.some((s) => s.id === id)), zuletzt: z, offen };
  return zwischenstand()!;
}

export const favoritSetzen = async (d: Nutzerdaten, id: string) => {
  d.favoriten = d.favoriten.includes(id) ? d.favoriten.filter((f) => f !== id) : [...d.favoriten, id];
  if (letzte) letzte.favoriten = [...d.favoriten];
  await schreiben('favoriten', d.favoriten);
};

const name = (a: SpielEintrag, b: SpielEintrag) => a.name.localeCompare(b.name);
export const istKategorie = (k: string): k is Kategorie => k in KATEGORIEN;

/** Spiele einer Sammlung in der Reihenfolge, in der sie gezeigt werden. */
export function spieleIn(k: Sammlung, d: Nutzerdaten): SpielEintrag[] {
  switch (k) {
    case 'favoriten': return d.favoriten.map((id) => SPIELE.find((s) => s.id === id)!).filter(Boolean);
    case 'zuletzt': return Object.entries(d.zuletzt).sort((a, b) => b[1] - a[1]).map(([id]) => SPIELE.find((s) => s.id === id)).filter((s): s is SpielEintrag => !!s);
    case 'gemeinsam': return SPIELE.filter((s) => /2/.test(s.spieler)).sort(name);
    case 'kurz': return SPIELE.filter((s) => (MINI[s.id]?.min ?? 5) <= 2).sort(name);
    case 'alle': return [...SPIELE].sort(name);
    default: return SPIELE.filter((s) => s.kategorie === k);
  }
}

export function titelVon(k: Sammlung): string {
  switch (k) {
    case 'favoriten': return t('start.favoriten');
    case 'zuletzt': return t('start.zuletzt');
    case 'gemeinsam': return t('start.gemeinsam');
    case 'kurz': return t('start.kurz');
    case 'alle': return t('start.alleSpiele');
    default: return KATEGORIEN[k];
  }
}

/** Reihenfolge der Regale: Eigenes zuerst, dann Anlässe, dann die Kategorien. */
export const REGALE: Sammlung[] = ['favoriten', 'zuletzt', 'gemeinsam', 'kurz', ...(Object.keys(KATEGORIEN) as Kategorie[])];

export const meta = (s: SpielEintrag) =>
  `${KATEGORIEN[s.kategorie]} · ${s.spieler === '1' ? t('start.allein') : s.spieler === '2' ? t('start.zuzweit') : s.spieler} · ${t('zeit.minuten', MINI[s.id]?.min ?? 5)}`;
