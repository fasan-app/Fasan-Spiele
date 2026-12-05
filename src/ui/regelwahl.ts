// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Hilfen für die Regelwahl (ui/Regelwahl.svelte) und die Regelanzeige (ui/RegelAnzeige.svelte), ohne Oberfläche und
// für jedes Spiel mit `Varianten` (kern/varianten.ts) gleich. Texte folgen einer festen Namensregel, damit ein Spiel nur seine
// Felder und Vorlagen benennt und nie Oberflächencode braucht:
//   <vorsatz>.vorlage.<name>      Name einer Vorlage        (Pflicht)
//   <vorsatz>.feld.<feld>         Name eines Feldes         (Pflicht)
//   <vorsatz>.wert.<feld>.<wert>  Name eines Wertes         (sonst regel.wert.<wert>, bei Zahlen die Zahl selbst)
// Der Vorsatz ist „<spiel-id>.regel“; die Statistik leitet daraus die Namen der Klassen ab, ohne ein Spiel zu laden. MPL-2.0
import { bereinige, klasse, FREI, type Regelsatz, type Varianten } from '../kern/varianten';
import { de } from '../texte/de';
import { t, type Schluessel } from '../texte';

export const vorsatz = (spielId: string) => `${spielId}.regel`;
const hat = (k: string): k is Schluessel => k in de;

/** Name einer Wertungsklasse: Vorlagenname, für „frei“ der allgemeine Text. */
export function klassenName(vors: string, k: string): string {
  const s = `${vors}.vorlage.${k}`;
  return k !== FREI && hat(s) ? t(s) : t('regel.freiName');
}
export const feldName = (vors: string, feld: string) => t(`${vors}.feld.${feld}` as Schluessel);
/** Name eines Wertes: eigener Text des Spiels, sonst der allgemeine („an“, „aus“), sonst der Wert selbst. */
export function wertName(vors: string, feld: string, w: string | number | boolean): string {
  const s = `${vors}.wert.${feld}.${w}`, a = `regel.wert.${w}`;
  return hat(s) ? t(s) : hat(a) ? t(a) : String(w);
}

/** Alle Textschlüssel, die ein Spiel für seine Regelwahl liefern muss (für den Test, der fehlende findet). */
export function fehlendeSchluessel(vors: string, v: Varianten): string[] {
  const fehlt: string[] = [];
  for (const n of Object.keys(v.vorlagen)) if (!hat(`${vors}.vorlage.${n}`)) fehlt.push(`${vors}.vorlage.${n}`);
  for (const [f, feld] of Object.entries(v.felder)) {
    if (!hat(`${vors}.feld.${f}`)) fehlt.push(`${vors}.feld.${f}`);
    for (const w of feld.werte) if (typeof w !== 'number' && !hat(`${vors}.wert.${f}.${w}`) && !hat(`regel.wert.${w}`)) fehlt.push(`${vors}.wert.${f}.${w}`);
  }
  return fehlt;
}

/** Gespeicherten oder empfangenen Regelsatz prüfen; bei jedem Fehler gilt der Standard (nie ein halb gültiger Satz). */
export function sicher(v: Varianten, roh: unknown): Regelsatz {
  try { return bereinige(v, roh); } catch { return bereinige(v, {}); }
}
/** Wie `sicher`, meldet aber, ob der Satz gültig war (für die Anzeige eines fremden Regelsatzes vor dem Beitritt). */
export function pruefe(v: Varianten, roh: unknown): { satz: Regelsatz; klasse: string } | null {
  try { const satz = bereinige(v, roh); return { satz, klasse: klasse(v, satz) }; } catch { return null; }
}
/** Satz aus einer Vorlage (Kopie, geprüft). */
export const vorlageSatz = (v: Varianten, name: string): Regelsatz => bereinige(v, v.vorlagen[name]);
/** Ein Feld ändern; das Ergebnis ist wieder ein geprüfter Satz. */
export const mitFeld = (v: Varianten, satz: Regelsatz, feld: string, wert: string | number | boolean): Regelsatz => bereinige(v, { ...satz, [feld]: wert });
