// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Texte zu den Codes aus netz/ und konto/ (kein Text im Code: alles über t()). MPL-2.0
import { t } from '../texte';
import type { KontoFehler } from '../konto/konto';
import type { StartGrund, ZugGrund } from './partie';
import type { EinladungsProblem } from './raum';
import type { NetzAusnahme } from './dienst';
import type { Sperre } from './sicht';

export function netzText(code: ZugGrund | StartGrund | EinladungsProblem | KontoFehler | NetzAusnahme['code'] | 'vorhanden'): string {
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
    case 'vorhanden': return t('netz.konto.vorhanden');
    case 'kein-konto': return t('netz.konto.fehlt');
    case 'unbekannter-raum': return t('netz.raum.unbekannt');
    case 'falsches-spiel': return t('netz.raum.falschesSpiel');
  }
}

/// Text zu dem, was eine Online-Ansicht als Grund meldet (Sperre der Sicht oder Grund der Zugkette).
export function sperreText(g: Exclude<Sperre, null> | ZugGrund): string {
  switch (g) {
    case 'laedt': return t('netz.grund.nichtAbgeglichen');
    case 'zuschauer': return t('online.zuschauer');
    case 'vorbei': return t('netz.grund.beendet');
    case 'offline': return t('online.sperreOffline');
    default: return netzText(g);
  }
}
