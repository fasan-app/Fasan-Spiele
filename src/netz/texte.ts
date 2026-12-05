// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Texte zu den Codes aus netz/ und konto/ (kein Text im Code: alles über t()). MPL-2.0
import { t } from '../texte';
import type { KontoFehler } from '../konto/konto';
import type { StartGrund, ZugGrund } from './partie';
import type { EinladungsProblem } from './raum';

export function netzText(code: ZugGrund | StartGrund | EinladungsProblem | KontoFehler): string {
  switch (code) {
    case 'nicht-abgeglichen': return t('netz.grund.nichtAbgeglichen');
    case 'keine-partie': return t('netz.grund.keinePartie');
    case 'nicht-dabei': return t('netz.grund.nichtDabei');
    case 'nicht-am-zug': return t('netz.grund.nichtAmZug');
    case 'regelwidrig': return t('netz.grund.regelwidrig');
    case 'beendet': return t('netz.grund.beendet');
    case 'wurf-laeuft': return t('netz.grund.wurfLaeuft');
    case 'app-zu-alt': return t('netz.grund.appZuAlt');
    case 'laeuft-noch': return t('netz.grund.laeuftNoch');
    case 'zu-wenige': return t('netz.grund.zuWenige');
    case 'leer': return t('netz.einladung.leer');
    case 'abgeschnitten': return t('netz.einladung.abgeschnitten');
    case 'ungueltig': return t('netz.einladung.ungueltig');
    case 'woerter-ungueltig': return t('netz.konto.woerterUngueltig');
  }
}
