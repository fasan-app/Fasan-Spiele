// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Online-Raum eines Spiels für die Oberfläche, für jedes Spiel gleich (Vier, Sperrsteine, Glücksrad, Quiz, Tauziehen; Mühle
// und Dame tun dasselbe im Brett-Rahmen): öffnet den Raum aus dem Weg #/online/<Raum>, hält die Lage (netz/sicht.ts), meldet neue Züge
// und das Ende an die Ansicht und schickt Züge. Stand und Züge kommen nur aus dem Raum; die Ansicht rechnet nichts selbst nach.
// Bewegung und Klang folgen aus der Lage (ein angekommener Zug), nie aus dem Tippen selbst. MPL-2.0
import type { Regeln } from '../../kern/regeln';
import type { Varianten } from '../../kern/varianten';
import type { Lage, RaumSicht, SichtOptionen } from '../../netz/sicht';
import { raumInfo, raumOeffnen, raumVerlassen } from './netz.svelte';

export interface RaumMelder<S, Z> {
  /** ein Zug kam an (auch der eigene): vorher, nachher */
  zug?: (z: Z, alt: S, neu: S) => void;
  /** die Partie ist eben zu Ende gegangen; sieg: true/false für Mitspieler, null bei Remis oder für Zuschauer */
  ende?: (sieg: boolean | null, l: Lage<S, Z>) => void;
}

export class OnlineRaum<S, Z> {
  lage = $state.raw<Lage<S, Z> | null>(null);
  link = $state('');
  fehlt = $state(false);
  /** Grund, warum der letzte eigene Zug nicht ging (leer = alles gut) */
  zugFehler = $state('');
  private sicht: RaumSicht<S, Z> | null = null;
  private ab: (() => void)[] = [];
  private zu = false;

  constructor(readonly spielId: string, private readonly regeln: Regeln<S, Z>, private readonly o: SichtOptionen,
    private readonly bei: RaumMelder<S, Z> = {}, private readonly varianten?: Varianten) {}

  /** Raum öffnen (aus dem Weg). Ist er auf diesem Gerät unbekannt, steht `fehlt`. */
  async oeffnen(tag: string): Promise<void> {
    if (!(await raumInfo(tag))) { this.fehlt = true; return; }
    const r = await raumOeffnen(tag, this.regeln, this.o, this.varianten);
    if (this.zu) { void r.sicht.schliessen(); return; }
    this.sicht = r.sicht; this.link = r.link;
    this.ab.push(r.sicht.beobachten((l) => this.neueLage(l)));
    // App kommt in den Vordergrund oder Netz ist wieder da: sofort neu verbinden (eingefrorene Verbindungen sehen offen aus)
    const wecken = () => { if (document.visibilityState !== 'hidden') this.wecken(); };
    document.addEventListener('visibilitychange', wecken);
    addEventListener('online', wecken);
    this.ab.push(() => { document.removeEventListener('visibilitychange', wecken); removeEventListener('online', wecken); });
  }

  private neueLage(l: Lage<S, Z>): void {
    const alt = this.lage;
    this.lage = l;
    this.zugFehler = '';
    const gleich = !!alt && alt.stand.partie === l.stand.partie;
    if (gleich && l.stand.laenge === alt.stand.laenge + 1 && l.stand.letzterZug !== null && alt.stand.zustand && l.stand.zustand)
      this.bei.zug?.(l.stand.letzterZug, alt.stand.zustand, l.stand.zustand);
    if (gleich && !alt.stand.ende && l.stand.ende) {
      const s = l.stand.ende.sieger;
      this.bei.ende?.(s.length && l.meinPlatz !== null ? s.includes(l.meinPlatz) : null, l);
    }
  }

  /** Ein Zug aus der Ansicht; false, wenn er hier schon nicht geht (nicht dran, regelwidrig). Der Grund eines späteren Fehlers steht in `zugFehler`. */
  zug(z: Z): boolean {
    const l = this.lage;
    if (!this.sicht || !l?.ziehenDarf || !l.stand.zustand) return false;
    try { if (!this.regeln.erlaubt(l.stand.zustand, z)) return false; } catch { return false; }
    this.zugFehler = '';
    void this.sicht.zug(z).then((r) => { if (!r.ok) this.zugFehler = r.grund; });
    return true;
  }
  /** Reaktionsrunden dieses Raums (Spiel „Buzzer“) auf denselben Verbindungen; erst nach `oeffnen` */
  buzzer(o?: Parameters<RaumSicht<S, Z>['buzzer']>[0]) { return this.sicht?.buzzer(o) ?? null; }
  bereit(b: boolean): void { void this.sicht?.bereit(b); }
  starten(): void { void this.sicht?.starten(); }
  wecken(): void { this.sicht?.wecken(); }
  /** Raum verlassen (auf allen Geräten des Kontos) und zurück zur Spielseite. */
  async verlassen(tag: string): Promise<void> {
    this.zerstoeren();
    await raumVerlassen(tag);
    location.hash = `#/spiel/${this.spielId}`;
  }

  /** Platz in der Sitzordnung (Spielernummer der Regeln), null = Zuschauer */
  get meinPlatz(): number | null { return this.lage?.meinPlatz ?? null; }
  /** Name der Person auf Platz p: „du“ für sich selbst, sonst der Name aus dem Raum (oder „Spieler n“). */
  name(p: number, du: string, spieler: (n: number) => string): string {
    const l = this.lage;
    const pub = l?.stand.kopf?.spieler[p];
    if (pub && pub === l!.stand.ich) return du;
    return l?.teilnehmer.find((x) => x.pub === pub)?.name || spieler(p + 1);
  }

  zerstoeren(): void {
    if (this.zu) return;
    this.zu = true;
    this.ab.forEach((a) => a()); this.ab = [];
    void this.sicht?.schliessen(); this.sicht = null;
  }
}
