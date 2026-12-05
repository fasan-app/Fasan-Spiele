// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Namen für Ranglisten: Klasse eines Spiels in Worten, „Regelsatz X“. MPL-2.0
import { KLASSE_STANDARD } from '../kern/rangliste/zeugnis';
import { RANG_SPIELE } from '../spiele/rangklassen';
import { klassenName } from './regelwahl';
import { t } from '../texte';

export function klasseText(spiel: string, klasse: string): string {
  if (klasse === KLASSE_STANDARD) return t('rang.standard');
  return klassenName(RANG_SPIELE.find((s) => s.id === spiel)?.vors ?? '', klasse);
}
export const regelsatzText = (spiel: string, klasse: string): string => t('rang.regelsatz', klasseText(spiel, klasse));
