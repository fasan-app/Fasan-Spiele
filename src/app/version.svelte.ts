// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Version anzeigen, Dienst-Skript anmelden, neue Versionen melden und auf Wunsch prüfen. Gewechselt wird nur auf
// Wunsch, damit nie mitten im Spiel neu geladen wird. MPL-2.0
export const VERSION = __VERSION__;
export const COMMIT = __COMMIT__;
export const GEBAUT = __GEBAUT__;
/** Kurz für Gespräche über Stände: „0.4.0 · 1a2b3c4“. */
export const VERSION_TEXT = `${VERSION} · ${COMMIT}`;

export const version = $state({ neu: false, pruefung: '' as '' | 'laeuft' | 'aktuell' | 'neu' | 'fehler' });
let wartend: ServiceWorker | null = null;
let registrierung: ServiceWorkerRegistration | null = null;

export async function anmelden(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    registrierung = reg;
    const pruefe = () => { if (reg.waiting && navigator.serviceWorker.controller) { wartend = reg.waiting; version.neu = true; version.pruefung = 'neu'; } };
    pruefe();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', pruefe));
    setInterval(() => void reg.update().catch(() => {}), 30 * 60 * 1000);
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (wechselGewuenscht) location.reload(); });
  } catch { /* ohne Dienst-Skript läuft alles online weiter */ }
}

/** Fragt den Server nach einer neuen Version. Lädt sie im Hintergrund; gewechselt wird erst mit jetztWechseln(). */
export async function aufUpdatesPruefen(): Promise<void> {
  if (!registrierung) { version.pruefung = 'fehler'; return; }
  version.pruefung = 'laeuft';
  try {
    await registrierung.update();
    // Eine neue Version braucht einen Moment zum Laden; danach meldet „pruefe“ sie.
    const ende = Date.now() + 8000;
    while (Date.now() < ende && !registrierung.waiting && registrierung.installing) await new Promise((r) => setTimeout(r, 250));
    version.pruefung = registrierung.waiting ? 'neu' : 'aktuell';
    if (registrierung.waiting) { wartend = registrierung.waiting; version.neu = true; }
  } catch { version.pruefung = 'fehler'; }
}
let wechselGewuenscht = false;
export function jetztWechseln(): void { wechselGewuenscht = true; wartend?.postMessage('jetzt-wechseln'); }
