// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Partie-Zeugnisse im Netz (A31). Verbindet kern/rangliste/zeugnis.ts mit den Relays.
//  - Privat: Jede Hälfte geht verschlüsselt (NIP-44, Umschlag kind 7491, unterschrieben mit einem Einmalschlüssel, Tag p = Empfänger)
//    an alle anderen Beteiligten. Relays sehen Empfänger und Zeit, nicht Absender und Inhalt.
//  - Öffentlich (nur wenn „Ergebnisse öffentlich teilen“ an ist, Standard aus): die eigene Hälfte offen (kind 7490, Tag t =
//    fasan-rang/<spiel>/<klasse>). Pseudonym = Konto-Schlüssel, kein Name. Ein Ergebnis erscheint öffentlich nur, wenn ALLE
//    Beteiligten ihre Hälfte offen teilen (jeder entscheidet nur über seine eigene).
//  - Mehrere Relays: Senden geht an die aktiven Relays; lehnt eines ab oder ist tot, springt das nächste aus der Ersatzliste ein, bis
//    `mindestens` angenommen haben. Lesen ebenso. Abgleich: Fehlt einem erreichten Relay etwas, das wir kennen (eigene Umschläge,
//    öffentliche Hälften), wird es dort nachgereicht – dieselben, schon signierten Ereignisse, nichts Neues.
//  - Nichts wird je gelöscht oder überschrieben; alles ist wiederholbar (gleiche Ereignis-Kennung).
// Tests laufen nur gegen lokale Relays (tests/hilfen/relay.ts). MPL-2.0
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { schnorr } from '@noble/curves/secp256k1.js';
import { ART_UMSCHLAG, ART_ZEUGNIS, haelfte, inhaltBauen, pruefeHaelfte, rangTag, sammle, zeugnisId, type Zeugnis, type ZeugnisEingabe } from '../kern/rangliste/zeugnis';
import { erstelle, gueltig, jetztSekunden, RelayPool, tagWert, type Ereignis, type Filter, type RelayOptionen } from './nostr';
import { konversationsSchluessel, nip44Entschluesseln, nip44Verschluesseln, zufall } from './verschluesselung';
import type { Ablage } from './partie';

/// Weitere öffentliche Relays als Ersatz (Vorschlag, nie von uns getestet; jede Liste ist in „Profil“ änderbar).
export const ERSATZ_RELAYS: readonly string[] = ['wss://relay.nostr.band', 'wss://relay.snort.social'];

const HEX64 = /^[0-9a-f]{64}$/;
const SPEICHER = 'rang/haelften', UMSCHLAEGE = 'rang/umschlaege', GESENDET = 'rang/gesendet';
const MAX_HAELFTEN = 20000, MAX_UMSCHLAEGE = 2000, MAX_PRO_UMSCHLAG = 12;

export interface ZeugnisOptionen {
  konto: { priv: string; pub: string };
  /// aktive Relays (Standard der App)
  relays: readonly string[];
  /// Ersatz, wenn aktive ausfallen
  ersatz?: readonly string[];
  /// so viele Relays müssen angenommen haben / gelesen worden sein (Standard 2; weniger Relays insgesamt: alle)
  mindestens?: number;
  ablage: Ablage;
  relayOptionen?: RelayOptionen;
  /// Einstellung „Ergebnisse öffentlich teilen“, bei jedem Senden neu gefragt
  oeffentlich: () => boolean;
  uhr?: () => number;
  /// wie lange Lesen höchstens wartet (ms)
  frist?: number;
}

export interface Sendebericht { relays: { relay: string; ok: boolean }[]; angenommen: number; ersatzGenutzt: string[] }
export interface Abrufbericht { gelesen: string[]; ausgefallen: string[]; ersatzGenutzt: string[]; neueHaelften: number; nachgereicht: number }

interface Speicherstand { haelften: Ereignis[]; eingang: Record<string, number> }

export class ZeugnisDienst {
  private stand: Speicherstand | null = null;
  private lese: Promise<void> = Promise.resolve();
  private readonly uhr: () => number;
  constructor(private readonly o: ZeugnisOptionen) { this.uhr = o.uhr ?? jetztSekunden; }

  private async laden(): Promise<Speicherstand> {
    if (!this.stand) {
      const s = await this.o.ablage.lesen<Speicherstand>(SPEICHER);
      this.stand = { haelften: Array.isArray(s?.haelften) ? s!.haelften.filter((e) => !!pruefeHaelfte(e)) : [], eingang: s?.eingang && typeof s.eingang === 'object' ? { ...s.eingang } : {} };
    }
    return this.stand;
  }
  /// Serialisiert Änderungen (Dienst kann parallel aufgerufen werden)
  private sperre<T>(f: () => Promise<T>): Promise<T> {
    const r = this.lese.then(f, f);
    this.lese = r.then(() => undefined, () => undefined);
    return r;
  }
  private async aufnehmen(es: readonly Ereignis[]): Promise<number> {
    const s = await this.laden(), bekannt = new Set(s.haelften.map((e) => e.id));
    let neu = 0;
    for (const e of es) {
      if (bekannt.has(e.id) || !pruefeHaelfte(e)) continue;
      bekannt.add(e.id); s.haelften.push(e); s.eingang[e.id] = this.uhr(); neu++;
    }
    if (neu) {
      if (s.haelften.length > MAX_HAELFTEN) { for (const e of s.haelften.splice(0, s.haelften.length - MAX_HAELFTEN)) delete s.eingang[e.id]; }
      await this.o.ablage.schreiben(SPEICHER, s);
    }
    return neu;
  }

  /// Alle vollständigen Zeugnisse, die dieses Gerät kennt (eigene, empfangene, öffentliche). Die Zeit ist die Seitenangabe der Hälften.
  /// Bewusst OHNE Eingangszeit: Ein neues Gerät, das eine ältere Geschichte nachlädt, würde sonst alles auf „heute“ setzen, Tagesgrenzen
  /// und Reihenfolge der Wertung kippen. Rückdatieren bleibt möglich und ist in docs/recherche/ranglisten.md als Grenze benannt; Schutz
  /// gegen Aufwerten kommt aus dem Vertrauensgewicht („Freunde“), nicht aus der Uhr. Der Eingang wird trotzdem gemerkt (`eingang()`).
  async zeugnisse(): Promise<Zeugnis[]> {
    return sammle((await this.laden()).haelften);
  }
  /// Wann dieses Gerät welche Hälfte zuerst sah (Sekunden), z. B. für eine spätere strengere Wertung.
  async eingang(): Promise<ReadonlyMap<string, number>> { return new Map(Object.entries((await this.laden()).eingang)); }
  async haelften(): Promise<Ereignis[]> { return [...(await this.laden()).haelften]; }

  // ---- Senden ----

  private pool(urls: readonly string[]): RelayPool { return new RelayPool(urls, this.o.relayOptionen); }
  private ziel(): number { return Math.min(this.o.mindestens ?? 2, this.o.relays.length + (this.o.ersatz?.length ?? 0)); }

  /// Sendet an die aktiven Relays; was nicht angenommen wird, geht reihum an Ersatz-Relays, bis `mindestens` angenommen haben.
  async senden(e: Ereignis, nur?: readonly string[]): Promise<Sendebericht> {
    const bericht: Sendebericht = { relays: [], angenommen: 0, ersatzGenutzt: [] };
    const queue = [...(nur ?? this.o.relays)], ersatz = [...(this.o.ersatz ?? [])].filter((u) => !queue.includes(u));
    let offen = queue.splice(0), ok = 0;
    const ziel = this.ziel();
    while (offen.length) {
      const p = this.pool(offen);
      try {
        const r = await p.senden(e);
        for (const j of r.je) { bericht.relays.push({ relay: j.relay, ok: j.ok }); if (j.ok || /duplicate/i.test(j.nachricht)) ok++; }
      } finally { p.schliessen(); }
      const fehlt = ziel - ok;
      offen = fehlt > 0 ? ersatz.splice(0, fehlt) : [];
      bericht.ersatzGenutzt.push(...offen);
    }
    bericht.angenommen = ok;
    return bericht;
  }

  /// Nach Partieende: eigene Hälfte signieren, ablegen, verschlüsselt an die anderen, auf Wunsch öffentlich. Wiederholbar.
  async abschliessen(e: ZeugnisEingabe): Promise<{ id: string; bericht: Sendebericht[] } | null> {
    const inhalt = inhaltBauen(e);
    if (!inhalt || !inhalt.ergebnis.some((x) => x.k === this.o.konto.pub)) return null;
    const id = zeugnisId(inhalt);
    return this.sperre(async () => {
      const mein = haelfte(this.o.konto.priv, inhalt, this.uhr());
      const s = await this.laden();
      const schon = s.haelften.find((h) => h.pubkey === this.o.konto.pub && pruefeHaelfte(h)?.zid === id);
      const h = schon ?? mein;
      await this.aufnehmen([h]);
      const gesendet = (await this.o.ablage.lesen<Record<string, number>>(GESENDET)) ?? {};
      const bericht: Sendebericht[] = [];
      if (!gesendet[id]) {
        for (const x of inhalt.ergebnis) if (x.k !== this.o.konto.pub) bericht.push(await this.umschlagSenden(x.k, [h]));
        gesendet[id] = this.uhr();
        await this.o.ablage.schreiben(GESENDET, gesendet);
      }
      if (this.o.oeffentlich()) bericht.push(await this.senden(h));
      return { id, bericht };
    });
  }

  private async umschlagSenden(empfaenger: string, hs: readonly Ereignis[]): Promise<Sendebericht> {
    const u = this.umschlag(empfaenger, hs);
    const liste = (await this.o.ablage.lesen<Ereignis[]>(UMSCHLAEGE)) ?? [];
    liste.push(u);
    await this.o.ablage.schreiben(UMSCHLAEGE, liste.slice(-MAX_UMSCHLAEGE));
    return this.senden(u);
  }

  /// Umschlag: Einmalschlüssel × Empfänger (NIP-44), p-Tag = Empfänger. Absender steht nur im Inhalt (die Hälften selbst sind signiert).
  umschlag(empfaenger: string, hs: readonly Ereignis[]): Ereignis {
    if (!HEX64.test(empfaenger)) throw new Error('Empfänger ungültig');
    const priv = bytesToHex(zufall(32));
    const konv = konversationsSchluessel(priv, empfaenger);
    return erstelle(priv, { kind: ART_UMSCHLAG, tags: [['p', empfaenger]], content: nip44Verschluesseln(JSON.stringify({ v: 1, h: hs.slice(0, MAX_PRO_UMSCHLAG) }), konv), created_at: this.uhr() });
  }

  /// Gibt meine vollständigen Zeugnisse an Freunde weiter (damit sie „Freunde und Freundesfreunde“ rechnen können). Nur Zeugnisse,
  /// an denen ich beteiligt bin (kern/vertrauen.ts `teilen`). Die Hälften sind signiert; ein Empfänger kann nichts verändern.
  async weitergeben(an: readonly string[]): Promise<number> {
    const z = (await this.zeugnisse()).filter((x) => x.inhalt.ergebnis.some((e) => e.k === this.o.konto.pub));
    const ids = new Set(z.flatMap((x) => x.haelften));
    const hs = (await this.haelften()).filter((h) => ids.has(h.id));
    let n = 0;
    for (const f of an) {
      if (f === this.o.konto.pub || !HEX64.test(f)) continue;
      for (let i = 0; i < hs.length; i += MAX_PRO_UMSCHLAG) { await this.umschlagSenden(f, hs.slice(i, i + MAX_PRO_UMSCHLAG)); n++; }
    }
    return n;
  }

  // ---- Lesen und Abgleich ----

  /// Holt Umschläge an mich und (auf Wunsch) öffentliche Hälften zu den genannten (Spiel, Klasse). Fällt ein Relay aus, wird ein Ersatz
  /// gefragt. Danach Abgleich: was ein erreichtes Relay von meinen Umschlägen und den öffentlichen Hälften nicht hat, wird nachgereicht.
  async abrufen(oeffentlich: readonly { spiel: string; klasse: string }[] = []): Promise<Abrufbericht> {
    return this.sperre(async () => {
      const b: Abrufbericht = { gelesen: [], ausgefallen: [], ersatzGenutzt: [], neueHaelften: 0, nachgereicht: 0 };
      const mein = (await this.o.ablage.lesen<Ereignis[]>(UMSCHLAEGE)) ?? [];
      // Auch die eigenen, an andere gesendeten Umschläge abfragen: sonst sähe man nie, ob ein Relay sie schon hat (Abgleich)
      const filter: Filter[] = [{ kinds: [ART_UMSCHLAG], '#p': [this.o.konto.pub], limit: 2000 }];
      if (mein.length) filter.push({ ids: mein.slice(-200).map((e) => e.id) });
      if (oeffentlich.length) filter.push({ kinds: [ART_ZEUGNIS], '#t': [...new Set(oeffentlich.map((x) => rangTag(x.spiel, x.klasse)))], limit: 5000 });
      const hatRelay = new Map<string, Set<string>>(); // Relay → Ereignis-Kennungen
      const eigene: Ereignis[] = [];
      const alle = new Map<string, Ereignis>();
      let queue = [...this.o.relays];
      const ersatz = [...(this.o.ersatz ?? [])].filter((u) => !queue.includes(u));
      const ziel = this.ziel();
      while (queue.length) {
        const r = await this.leseRunde(queue, filter, hatRelay, alle);
        for (const u of queue) (r.ausgefallen.has(u) ? b.ausgefallen : b.gelesen).push(u);
        const fehlt = ziel - b.gelesen.length;
        queue = fehlt > 0 ? ersatz.splice(0, fehlt) : [];
        b.ersatzGenutzt.push(...queue);
      }
      // Auswerten: Umschläge öffnen, Hälften aufnehmen
      const haelften: Ereignis[] = [];
      for (const e of alle.values()) {
        if (e.kind === ART_ZEUGNIS) haelften.push(e);
        else if (e.kind === ART_UMSCHLAG && tagWert(e, 'p') === this.o.konto.pub) haelften.push(...this.oeffnen(e));
      }
      b.neueHaelften = await this.aufnehmen(haelften);
      // Abgleich
      eigene.push(...mein);
      if (this.o.oeffentlich()) eigene.push(...(await this.haelften()).filter((h) => h.pubkey === this.o.konto.pub));
      for (const e of alle.values()) if (e.kind === ART_ZEUGNIS) eigene.push(e); // öffentliche anderer: nur weiterreichen, was dort schon öffentlich ist
      const einzigartig = [...new Map(eigene.map((e) => [e.id, e])).values()];
      for (const u of b.gelesen) {
        const hat = hatRelay.get(u) ?? new Set<string>();
        const fehlt = einzigartig.filter((e) => !hat.has(e.id) && gueltig(e));
        if (!fehlt.length) continue;
        const p = this.pool([u]);
        try { for (const e of fehlt.slice(0, 200)) { const r = await p.senden(e); if (r.ok) b.nachgereicht++; } } finally { p.schliessen(); }
      }
      return b;
    });
  }

  private oeffnen(e: Ereignis): Ereignis[] {
    try {
      const klar = nip44Entschluesseln(e.content, konversationsSchluessel(this.o.konto.priv, e.pubkey));
      const j = JSON.parse(klar) as { v?: unknown; h?: unknown };
      if (j.v !== 1 || !Array.isArray(j.h)) return [];
      return j.h.slice(0, MAX_PRO_UMSCHLAG).filter((x): x is Ereignis => !!pruefeHaelfte(x));
    } catch { return []; }
  }

  private leseRunde(urls: readonly string[], filter: Filter[], hat: Map<string, Set<string>>, alle: Map<string, Ereignis>): Promise<{ ausgefallen: Set<string> }> {
    return new Promise((fertig) => {
      const p = this.pool(urls), aus = new Set<string>(), erreicht = new Set<string>();
      let abo: { schliessen(): void } | undefined, uhr: ReturnType<typeof setTimeout> | undefined, fertigGemeldet = false;
      const ende = () => {
        if (fertigGemeldet) return;
        fertigGemeldet = true;
        if (uhr) clearTimeout(uhr);
        abo?.schliessen(); p.schliessen();
        fertig({ ausgefallen: aus });
      };
      uhr = setTimeout(() => { for (const u of urls) if (!erreicht.has(u)) aus.add(u); ende(); }, this.o.frist ?? 6000);
      abo = p.abonnieren(filter, {
        ereignis: (e, relay) => { (hat.get(relay) ?? hat.set(relay, new Set()).get(relay)!).add(e.id); if (!alle.has(e.id)) alle.set(e.id, e); },
        eoseRelay: (relay, fehler) => { if (fehler) aus.add(relay); else erreicht.add(relay); },
        eose: () => ende(),
      });
      if (fertigGemeldet) abo.schliessen(); // EOSE kam schon während des Abonnierens
    });
  }
}

/// Einmalschlüssel-Hilfe nur für Tests: öffentlicher Schlüssel zu einem privaten.
export const pubVon = (priv: string): string => bytesToHex(schnorr.getPublicKey(hexToBytes(priv)));
