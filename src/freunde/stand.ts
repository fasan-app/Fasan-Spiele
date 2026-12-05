// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundesystem: Zustandsautomat ohne Netz und ohne Oberfläche. Alles, was passieren darf, steht hier; der Dienst
// (dienst.ts) schickt nur die Antworten ab und speichert. Regeln:
//  1. Freundschaft nur mit Zustimmung beider: eine Annahme zählt nur, wenn ICH vorher angefragt habe (gleiche Kennung). Sonst kann
//     niemand eine Freundschaft erzwingen. Fragen beide einander an, ist das beiderseitige Zustimmung (sofort Freunde).
//  2. Nachrichten, Einladungen und „zuletzt gesehen“ nur von Freunden. Alles von Unbekannten, Blockierten, Abgelehnten: still verworfen
//     (keine Antwort, keine Spur für den Absender).
//  3. Ablehnen ist still (der Absender erfährt es nicht; Wiederholungen 30 Tage lang verworfen). Blockieren ist still und lokal.
//  4. Grenzen: Anfragen 5 je Tag, Einladungen 10 je Stunde, Chat 12 je Minute je Freund; Eingang höchstens 30 je Minute je Absender.
// Zeit ist immer Parameter. MPL-2.0
import { einladungLesen } from '../netz/raum';
import { neueKennung } from './umschlag';
import { beweisBauen } from './meldung';
import { chatText } from './text';
import {
  GRENZEN, REAKTIONEN, SEKUNDE_TAG, leereDaten, type Art, type ChatNachricht, type Daten, type Einladung, type Freund, type MeldeGrund, type Meldeobjekt, type Pub,
  type Reaktion, type Rumpf,
} from './typen';
import type { Ereignis } from '../netz/nostr';

export interface Ich { pub: Pub; name: string; farbe: number; relays: string[] }

/// Was nach einer Aktion zu senden ist (der Dienst macht Umschläge daraus). `id` fehlt = neue Kennung.
export interface Ausgang { an: Pub; typ: Art; id?: string; felder: Partial<Rumpf> }

export type Folge = 'angewendet' | 'verworfen' | 'wartend';
export interface Wirkung { folge: Folge; antworten: Ausgang[] }

export type AktionFehler =
  | 'selbst' | 'blockiert' | 'schon-freund' | 'schon-gesendet' | 'zu-viele' | 'zu-viele-offen' | 'kein-freund' | 'unbekannt' | 'leer' | 'zu-schnell' | 'unbekannte-reaktion';
export type Aktion<T = object> = ({ ok: true; antworten: Ausgang[] } & T) | { ok: false; grund: AktionFehler };

const nein = (grund: AktionFehler): { ok: false; grund: AktionFehler } => ({ ok: false, grund });
const verworfen: Wirkung = { folge: 'verworfen', antworten: [] };
const ok: Wirkung = { folge: 'angewendet', antworten: [] };

export class FreundeStand {
  private fenster = new Map<string, number[]>();
  constructor(public d: Daten = leereDaten()) {}

  /// Wie viele Ereignisse dieser Art in den letzten `sek` Sekunden; trägt `jetzt` ein, wenn noch Platz ist.
  private frei(schluessel: string, jetzt: number, sek: number, max: number): boolean {
    const l = (this.fenster.get(schluessel) ?? []).filter((x) => x > jetzt - sek);
    if (l.length >= max) { this.fenster.set(schluessel, l); return false; }
    l.push(jetzt);
    this.fenster.set(schluessel, l);
    return true;
  }
  private naechste(): number { return ++this.d.zaehler; }

  // ---- Lesen ----

  freund(pub: Pub): Freund | undefined { return this.d.freunde[pub]; }
  private mitStatus(s: Freund['status']): Freund[] { return Object.values(this.d.freunde).filter((f) => f.status === s).sort((a, b) => b.nr - a.nr); }
  freunde(): Freund[] { return this.mitStatus('freund').sort((a, b) => a.name.localeCompare(b.name, 'de') || a.pub.localeCompare(b.pub)); }
  eingehend(): Freund[] { return this.mitStatus('eingehend'); }
  ausgehend(): Freund[] { return this.mitStatus('ausgehend'); }
  einladungen(jetzt: number): Einladung[] { return this.d.einladungen.filter((e) => e.t + e.gueltig > jetzt).sort((a, b) => b.t - a.t); }
  blockierte(): { pub: Pub; zeit: number; name: string }[] { return Object.entries(this.d.blockiert).map(([pub, b]) => ({ pub, ...b })).sort((a, b) => b.zeit - a.zeit); }
  chat(pub: Pub): ChatNachricht[] { return this.d.chats[pub] ?? []; }
  zaehler(jetzt: number): { anfragen: number; einladungen: number; ungelesen: number; summe: number } {
    const anfragen = this.eingehend().length, einladungen = this.einladungen(jetzt).length;
    const ungelesen = Object.values(this.d.freunde).reduce((n, f) => n + (f.status === 'freund' ? f.ungelesen : 0), 0);
    return { anfragen, einladungen, ungelesen, summe: anfragen + einladungen + ungelesen };
  }
  istBlockiert(pub: Pub): boolean { return pub in this.d.blockiert; }

  /// Verarbeitete Umschläge merken (begrenzt). true = neu.
  neuerUmschlag(id: string): boolean {
    if (this.d.gesehen.includes(id)) return false;
    this.d.gesehen.push(id);
    if (this.d.gesehen.length > GRENZEN.gesehenMax) this.d.gesehen.splice(0, this.d.gesehen.length - GRENZEN.gesehenMax);
    return true;
  }

  // ---- Empfangen ----

  /// `offenerChat`: dieser Chat ist gerade geöffnet (Nachrichten dort zählen nicht als ungelesen).
  empfangen(ich: Ich, von: Pub, r: Rumpf, siegel: Ereignis, jetzt: number, offenerChat?: Pub): Wirkung {
    if (von === ich.pub || r.an !== ich.pub) return verworfen;
    if (this.d.blockiert[von]) return verworfen;
    if (!this.frei(`ein:${von}`, jetzt, 60, GRENZEN.eingangProMinute)) return verworfen;
    const f = this.d.freunde[von];
    switch (r.typ) {
      case 'anfrage': {
        if (f?.status === 'freund') { this.auffrischen(f, r); return ok; }
        const abg = this.d.abgelehnt[von];
        if (abg !== undefined && jetzt - abg < GRENZEN.ablehnungSperre) return verworfen;
        if (f?.status === 'ausgehend') {
          // beide wollen: Zustimmung auf beiden Seiten, sofort Freunde (die andere Seite erfährt es durch die Annahme)
          this.auffrischen(f, r);
          f.status = 'freund'; f.ref = ''; f.seit = jetzt;
          const aus = this.wartendeNachholen(ich, von, jetzt, offenerChat);
          return { folge: 'angewendet', antworten: [{ an: von, typ: 'annahme', felder: { ref: r.id, name: ich.name, farbe: ich.farbe, relays: ich.relays } }, ...aus] };
        }
        if (f?.status === 'eingehend') { this.auffrischen(f, r); f.ref = r.id; return ok; }
        if (this.eingehend().length >= GRENZEN.offeneAnfragenMax) return verworfen;
        this.d.freunde[von] = { pub: von, name: r.name ?? '', farbe: r.farbe ?? 0, status: 'eingehend', relays: r.relays ?? [], ref: r.id, nr: this.naechste(), zeigeMich: false, zuletzt: null, ungelesen: 0, seit: jetzt };
        return ok;
      }
      case 'annahme': {
        if (f?.status !== 'ausgehend' || f.ref !== r.ref) return verworfen; // ich habe nicht gefragt: keine Freundschaft
        this.auffrischen(f, r);
        f.status = 'freund'; f.ref = ''; f.seit = jetzt;
        return { folge: 'angewendet', antworten: this.wartendeNachholen(ich, von, jetzt, offenerChat) };
      }
      case 'zurueck': {
        if (f?.status === 'eingehend' && f.ref === r.ref) { delete this.d.freunde[von]; return ok; }
        return verworfen;
      }
      case 'ende': {
        if (f?.status !== 'freund') return verworfen;
        this.vergessen(von);
        return ok;
      }
      default: {
        if (!f || f.status === 'eingehend') return verworfen;
        if (f.status === 'ausgehend') {
          // vor der Annahme angekommen (Relays liefern nicht in Reihenfolge): kurz zurückhalten
          if (r.typ === 'nachricht' || r.typ === 'reaktion' || r.typ === 'einladung') {
            if (this.d.wartend.length >= GRENZEN.wartendMax) return verworfen;
            this.d.wartend.push({ von, rumpf: r, siegel, eingang: jetzt });
            return { folge: 'wartend', antworten: [] };
          }
          return verworfen;
        }
        return this.anwenden(f, r, siegel, jetzt, offenerChat) ? ok : verworfen;
      }
    }
  }

  private auffrischen(f: Freund, r: Rumpf): void {
    if (r.name !== undefined) f.name = r.name;
    if (r.farbe !== undefined) f.farbe = r.farbe;
    if (r.relays?.length) f.relays = r.relays;
  }

  private wartendeNachholen(_ich: Ich, von: Pub, jetzt: number, offenerChat?: Pub): Ausgang[] {
    const f = this.d.freunde[von];
    const mein = this.d.wartend.filter((w) => w.von === von);
    this.d.wartend = this.d.wartend.filter((w) => w.von !== von);
    if (f) for (const w of mein) if (jetzt - w.eingang <= GRENZEN.wartendFrist) this.anwenden(f, w.rumpf, w.siegel, jetzt, offenerChat);
    return [];
  }

  /// Nachricht, Reaktion, Einladung, „gesehen“ eines Freundes. true = übernommen.
  private anwenden(f: Freund, r: Rumpf, siegel: Ereignis, jetzt: number, offenerChat?: Pub): boolean {
    switch (r.typ) {
      case 'nachricht': case 'reaktion': {
        const liste = (this.d.chats[f.pub] ??= []);
        if (liste.some((x) => x.id === r.id)) return false;
        const n: ChatNachricht = { id: r.id, von: 'er', text: r.typ === 'nachricht' ? r.text! : r.code!, art: r.typ === 'nachricht' ? 'text' : 'reaktion', t: jetzt };
        if (r.typ === 'nachricht') n.siegel = siegel;
        liste.push(n);
        this.kuerzen(liste);
        if (offenerChat !== f.pub) f.ungelesen++;
        return true;
      }
      case 'einladung': {
        const l = einladungLesen(r.raum!);
        if (!('raum' in l) || l.raum.spiel !== r.spiel) return false;
        const t = Math.min(r.t, jetzt);
        if (t + r.gueltig! <= jetzt) return false; // schon abgelaufen
        if (this.d.einladungen.some((e) => e.id === r.id)) return false;
        this.d.einladungen = this.d.einladungen.filter((e) => !(e.von === f.pub && e.raum === r.raum));
        this.d.einladungen.push({ id: r.id, von: f.pub, spiel: r.spiel!, raum: r.raum!, t, gueltig: r.gueltig! });
        if (this.d.einladungen.length > GRENZEN.einladungenMax) this.d.einladungen.splice(0, this.d.einladungen.length - GRENZEN.einladungenMax);
        return true;
      }
      case 'gesehen': {
        f.zuletzt = r.zuletzt ? Math.floor(Math.min(r.zuletzt, jetzt) / GRENZEN.zuletztRundung) * GRENZEN.zuletztRundung : null;
        return true;
      }
      default: return false;
    }
  }

  private kuerzen(liste: ChatNachricht[]): void {
    if (liste.length > GRENZEN.nachrichtenJeChat) liste.splice(0, liste.length - GRENZEN.nachrichtenJeChat);
    // Siegel (Beweise) nur für die letzten empfangenen Nachrichten behalten
    let n = 0;
    for (let i = liste.length - 1; i >= 0; i--) if (liste[i]!.siegel && ++n > GRENZEN.siegelAufbewahren) delete liste[i]!.siegel;
  }

  private vergessen(pub: Pub): void {
    delete this.d.freunde[pub];
    delete this.d.chats[pub];
    this.d.einladungen = this.d.einladungen.filter((e) => e.von !== pub);
    this.d.wartend = this.d.wartend.filter((w) => w.von !== pub);
  }

  // ---- Aktionen ----

  anfrageSenden(ich: Ich, pub: Pub, relays: string[], jetzt: number, nameHinweis = '', farbeHinweis = 0): Aktion {
    if (pub === ich.pub) return nein('selbst');
    if (this.d.blockiert[pub]) return nein('blockiert');
    const f = this.d.freunde[pub];
    if (f?.status === 'freund') return nein('schon-freund');
    if (f?.status === 'ausgehend') return nein('schon-gesendet');
    if (f?.status === 'eingehend') return this.annehmen(ich, pub, jetzt);
    const log = this.d.sendeLog.anfragen = this.d.sendeLog.anfragen.filter((x) => x > jetzt - SEKUNDE_TAG);
    if (log.length >= GRENZEN.anfragenProTag) return nein('zu-viele');
    if (this.ausgehend().length >= GRENZEN.ausgehendMax) return nein('zu-viele-offen');
    log.push(jetzt);
    delete this.d.abgelehnt[pub]; // wer selbst anfragt, hat kein Problem mit dem Absender
    const ref = neueKennung();
    this.d.freunde[pub] = { pub, name: nameHinweis, farbe: farbeHinweis, status: 'ausgehend', relays: relays.slice(0, GRENZEN.relaysMax), ref, nr: this.naechste(), zeigeMich: false, zuletzt: null, ungelesen: 0, seit: jetzt };
    return { ok: true, antworten: [{ an: pub, typ: 'anfrage', id: ref, felder: { name: ich.name, farbe: ich.farbe, relays: ich.relays } }] };
  }

  annehmen(ich: Ich, pub: Pub, jetzt: number): Aktion {
    const f = this.d.freunde[pub];
    if (f?.status !== 'eingehend') return nein('unbekannt');
    const ref = f.ref;
    f.status = 'freund'; f.ref = ''; f.seit = jetzt;
    delete this.d.abgelehnt[pub];
    this.wartendeNachholen(ich, pub, jetzt);
    return { ok: true, antworten: [{ an: pub, typ: 'annahme', felder: { ref, name: ich.name, farbe: ich.farbe, relays: ich.relays } }] };
  }

  /// Still: keine Nachricht an den Absender.
  ablehnen(pub: Pub, jetzt: number): Aktion {
    if (this.d.freunde[pub]?.status !== 'eingehend') return nein('unbekannt');
    delete this.d.freunde[pub];
    this.d.abgelehnt[pub] = jetzt;
    return { ok: true, antworten: [] };
  }

  zurueckziehen(pub: Pub): Aktion {
    const f = this.d.freunde[pub];
    if (f?.status !== 'ausgehend') return nein('unbekannt');
    delete this.d.freunde[pub];
    return { ok: true, antworten: [{ an: pub, typ: 'zurueck', felder: { ref: f.ref } }] };
  }

  entfernen(pub: Pub): Aktion {
    if (this.d.freunde[pub]?.status !== 'freund') return nein('kein-freund');
    this.vergessen(pub);
    return { ok: true, antworten: [{ an: pub, typ: 'ende', felder: {} }] };
  }

  /// Lokal und still: nichts wird gesendet, nichts veröffentlicht. Freundschaft, Chat und Einladungen dieses Kontos verschwinden hier.
  blockieren(pub: Pub, name: string, jetzt: number, ich?: Pub): Aktion {
    if (pub === ich) return nein('selbst');
    const f = this.d.freunde[pub];
    this.d.blockiert[pub] = { zeit: jetzt, name: name || f?.name || '' };
    this.vergessen(pub);
    return { ok: true, antworten: [] };
  }

  entblocken(pub: Pub): Aktion {
    if (!this.d.blockiert[pub]) return nein('unbekannt');
    delete this.d.blockiert[pub];
    return { ok: true, antworten: [] };
  }

  nachrichtSenden(pub: Pub, roh: string, jetzt: number): Aktion<{ id: string }> {
    const f = this.d.freunde[pub];
    if (f?.status !== 'freund') return nein('kein-freund');
    const text = chatText(roh);
    if (!text) return nein('leer');
    if (!this.frei(`aus:${pub}`, jetzt, 60, GRENZEN.chatProMinute)) return nein('zu-schnell');
    const id = neueKennung();
    const liste = (this.d.chats[pub] ??= []);
    liste.push({ id, von: 'ich', text, art: 'text', t: jetzt });
    this.kuerzen(liste);
    return { ok: true, id, antworten: [{ an: pub, typ: 'nachricht', id, felder: { text } }] };
  }

  reaktionSenden(pub: Pub, code: Reaktion, jetzt: number): Aktion<{ id: string }> {
    const f = this.d.freunde[pub];
    if (f?.status !== 'freund') return nein('kein-freund');
    if (!REAKTIONEN.includes(code)) return nein('unbekannte-reaktion');
    if (!this.frei(`aus:${pub}`, jetzt, 60, GRENZEN.chatProMinute)) return nein('zu-schnell');
    const id = neueKennung();
    const liste = (this.d.chats[pub] ??= []);
    liste.push({ id, von: 'ich', text: code, art: 'reaktion', t: jetzt });
    this.kuerzen(liste);
    return { ok: true, id, antworten: [{ an: pub, typ: 'reaktion', id, felder: { code } }] };
  }

  einladen(pub: Pub, spiel: string, raum: string, jetzt: number): Aktion {
    if (this.d.freunde[pub]?.status !== 'freund') return nein('kein-freund');
    const log = this.d.sendeLog.einladungen = this.d.sendeLog.einladungen.filter((x) => x > jetzt - 3600);
    if (log.length >= GRENZEN.einladungenProStunde) return nein('zu-viele');
    log.push(jetzt);
    return { ok: true, antworten: [{ an: pub, typ: 'einladung', felder: { spiel, raum, gueltig: GRENZEN.einladungGueltig } }] };
  }

  einladungVerwerfen(id: string): void { this.d.einladungen = this.d.einladungen.filter((e) => e.id !== id); }

  /// „Zuletzt gesehen“ ein- oder ausschalten (nur für diesen Freund). Ausschalten nimmt das Gesendete zurück.
  zeigeMich(pub: Pub, an: boolean, jetzt: number): Aktion {
    const f = this.d.freunde[pub];
    if (f?.status !== 'freund') return nein('kein-freund');
    f.zeigeMich = an;
    return { ok: true, antworten: [{ an: pub, typ: 'gesehen', felder: { zuletzt: an ? jetzt : 0 } }] };
  }

  /// Alle Freunde, denen ich es erlaube, bekommen meinen Stand (Aufruf beim Start und alle 10 Minuten bei offener App).
  gesehenSenden(jetzt: number): Ausgang[] {
    return this.freunde().filter((f) => f.zeigeMich).map((f) => ({ an: f.pub, typ: 'gesehen' as const, felder: { zuletzt: jetzt } }));
  }

  lesen(pub: Pub): void { const f = this.d.freunde[pub]; if (f) f.ungelesen = 0; }

  /// Meldeobjekt nur lokal. `konv` = Paarschlüssel zum Gemeldeten (meldung.ts paarSchluessel), nötig für die Beweise.
  melden(pub: Pub, grund: MeldeGrund, jetzt: number, konv: string | null, name = ''): Aktion<{ meldung: Meldeobjekt }> {
    const f = this.d.freunde[pub];
    const beweise = konv ? this.chat(pub).filter((n) => n.siegel).slice(-GRENZEN.beweiseJeMeldung).map((n) => beweisBauen(konv, n)).filter((b) => b !== null) : [];
    const m: Meldeobjekt = { id: neueKennung(), ziel: pub, zielName: name || f?.name || this.d.blockiert[pub]?.name || '', zeit: jetzt, grund, beweise, status: 'lokal' };
    this.d.meldungen.push(m);
    if (this.d.meldungen.length > GRENZEN.meldungenMax) this.d.meldungen.splice(0, this.d.meldungen.length - GRENZEN.meldungenMax);
    return { ok: true, meldung: m, antworten: [] };
  }

  // ---- Aufräumen ----

  /// Abgelaufenes entfernen. Liefert, ob sich etwas änderte.
  aufraeumen(jetzt: number): boolean {
    let g = false;
    const e = this.d.einladungen.length;
    this.d.einladungen = this.d.einladungen.filter((x) => x.t + x.gueltig > jetzt);
    g ||= this.d.einladungen.length !== e;
    for (const f of Object.values(this.d.freunde)) {
      if (f.status !== 'freund' && jetzt - f.seit > (f.status === 'ausgehend' ? GRENZEN.anfrageAblauf : 2 * GRENZEN.anfrageAblauf)) { delete this.d.freunde[f.pub]; g = true; }
    }
    const w = this.d.wartend.length;
    this.d.wartend = this.d.wartend.filter((x) => jetzt - x.eingang <= GRENZEN.wartendFrist);
    g ||= this.d.wartend.length !== w;
    for (const [p, t] of Object.entries(this.d.abgelehnt)) if (jetzt - t > GRENZEN.ablehnungSperre) { delete this.d.abgelehnt[p]; g = true; }
    return g;
  }
}
