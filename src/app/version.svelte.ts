// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Dienst-Skript anmelden und neue Versionen melden. Gewechselt wird nur auf Wunsch (Knopf auf der Startseite). MPL-2.0
export const version = $state({ neu: false, offline: false });
let wartend: ServiceWorker | null = null;

export async function anmelden(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const pruefe = () => { if (reg.waiting && navigator.serviceWorker.controller) { wartend = reg.waiting; version.neu = true; } };
    pruefe();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', pruefe));
    setInterval(() => void reg.update().catch(() => {}), 30 * 60 * 1000);
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (wechselGewuenscht) location.reload(); });
  } catch { /* ohne Dienst-Skript läuft alles online weiter */ }
}
let wechselGewuenscht = false;
export function jetztWechseln(): void { wechselGewuenscht = true; wartend?.postMessage('jetzt-wechseln'); }
