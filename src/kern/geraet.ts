// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Gerät erkennen, soweit der Speicherschutz es braucht. Rein, ohne Zugriff auf window (testbar).
// Grund: Safari auf iPhone und iPad löscht Skript-Speicher (IndexedDB, Konto) nach 7 Tagen ohne Besuch, solange die Seite im
// Browser-Tab läuft. Als Home-Bildschirm-App zählt eigene Nutzungszeit (WebKit-Blog „Full Third-Party Cookie Blocking and More“).
// Ohne die 12 Wörter wäre das Konto dann weg.

export interface GeraetSicht {
  userAgent: string;
  maxTouchPunkte: number;
  /// navigator.standalone (nur Safari) oder display-mode: standalone/fullscreen
  eigenstaendig: boolean;
}

/// iPhone/iPad (auch iPadOS, das sich als Mac meldet) im normalen Browser-Tab, nicht als Home-Bildschirm-App.
export function iosImBrowserTab(g: GeraetSicht): boolean {
  if (g.eigenstaendig) return false;
  const ios = /iPhone|iPad|iPod/.test(g.userAgent) || (/Macintosh/.test(g.userAgent) && g.maxTouchPunkte > 1);
  return ios;
}

export function geraetSicht(): GeraetSicht {
  const nav = navigator as Navigator & { standalone?: boolean };
  const mm = typeof matchMedia === 'function' ? matchMedia : null;
  return {
    userAgent: nav.userAgent ?? '',
    maxTouchPunkte: nav.maxTouchPoints ?? 0,
    eigenstaendig: nav.standalone === true || !!mm?.('(display-mode: standalone)').matches || !!mm?.('(display-mode: fullscreen)').matches,
  };
}
