// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – lokaler Speicher (IndexedDB): Einstellungen, Ergebnisse, Partien. Jede Änderung wird sofort geschrieben.
// Der Browser wird um dauerhaften Speicher gebeten (WebKit entscheidet u. a. danach, ob die App auf dem Home-Bildschirm liegt).
// Ohne IndexedDB (z. B. privates Fenster mancher Browser) läuft alles im Arbeitsspeicher weiter, mit Hinweis. MPL-2.0

const DB = 'fasan-spiele', VERSION = 1, LAGER = 'daten';
let db: Promise<IDBDatabase | null> | null = null;
const fluechtig = new Map<string, unknown>();
export let nurFluechtig = false;

function oeffnen(): Promise<IDBDatabase | null> {
  db ??= new Promise((res) => {
    try {
      const r = indexedDB.open(DB, VERSION);
      r.onupgradeneeded = () => r.result.createObjectStore(LAGER);
      r.onsuccess = () => res(r.result);
      r.onerror = () => { nurFluechtig = true; res(null); };
    } catch { nurFluechtig = true; res(null); }
  });
  return db;
}

export async function lesen<T>(schluessel: string): Promise<T | undefined> {
  const d = await oeffnen();
  if (!d) return fluechtig.get(schluessel) as T | undefined;
  return new Promise((res, rej) => {
    const r = d.transaction(LAGER).objectStore(LAGER).get(schluessel);
    r.onsuccess = () => res(r.result as T | undefined);
    r.onerror = () => rej(r.error);
  });
}

/// Gespeichert werden nur einfache JSON-Daten. Der Umweg über JSON löst auch Svelte-Zustandsobjekte (Proxys) auf, die IndexedDB
/// sonst mit „could not be cloned“ ablehnt (gefunden im Browser-Test 03.12.).
const rein = (w: unknown): unknown => (w === undefined ? undefined : JSON.parse(JSON.stringify(w)));

export async function schreiben(schluessel: string, wert: unknown): Promise<void> {
  wert = rein(wert);
  const d = await oeffnen();
  if (!d) { fluechtig.set(schluessel, wert); return; }
  return new Promise((res, rej) => {
    const t = d.transaction(LAGER, 'readwrite');
    t.objectStore(LAGER).put(wert, schluessel);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

/// Hängt an eine Liste an (z. B. Ergebnisse); schreibt die ganze Liste in einem Schritt.
export async function anhaengen<T>(schluessel: string, eintrag: T, hoechstens = 2000): Promise<T[]> {
  const l = [...((await lesen<T[]>(schluessel)) ?? []), eintrag].slice(-hoechstens);
  await schreiben(schluessel, l);
  return l;
}

export async function dauerhaftBitten(): Promise<boolean | null> {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : null; } catch { return null; }
}

/// Alle Schlüssel mit einem Anfang (für Statistik und Sicherung).
export async function schluessel(anfang = ''): Promise<string[]> {
  const d = await oeffnen();
  if (!d) return [...fluechtig.keys()].filter((k) => k.startsWith(anfang));
  return new Promise((res, rej) => {
    const r = d.transaction(LAGER).objectStore(LAGER).getAllKeys();
    r.onsuccess = () => res((r.result as string[]).filter((k) => typeof k === 'string' && k.startsWith(anfang)));
    r.onerror = () => rej(r.error);
  });
}

/// Nur für Tests: frische Datenbank
export function _zuruecksetzen(): void { db = null; fluechtig.clear(); nurFluechtig = false; }
