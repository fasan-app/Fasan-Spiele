// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad-Physik (rein, ohne Oberfläche, voll testbar).
//
// Modell wie beim echten Rad: Stifte am Rand drücken die Zunge („Klöppel“) gegen eine Rückstellfeder zur Seite. Jeder Stift gibt dabei
// Schwung ab (Stoß auf die Zunge, gespannte Feder, die danach ungenutzt zurückschnappt). Ist das Rad schnell, hört man ein dichtes
// Rattern; wird es langsam, reicht der Schwung manchmal gerade noch über den Stift – oder die Feder drückt das Rad ein Stück zurück
// und es bleibt vor dem Stift stehen. Beides folgt aus der Rechnung, nichts ist aufgesetzt.
//
// Das Ergebnis folgt aus dem Schwung (Nutzer 15.12.: „die Art des Schwunges ist ausschlaggebend“): `simuliere` rechnet die ganze Bahn
// vorab aus der Startgeschwindigkeit, das Feld ist, wo das Rad ausrollt. Der Zufall steckt im Krypto-Rauschen auf der Geschwindigkeit
// (Ansicht, `RAUSCHEN`); die Geste ist nur die Geste. Die Oberfläche spielt die Bahn ab (Compositor); Klang und Haptik richten sich
// nach der Geschwindigkeit beim jeweiligen Anschlag. Zahlen und Rechenweg stehen in docs/recherche (Abschnitt Glücksrad).

/** Zapfen je Feld (an den Grenzen und dazwischen, wie am echten Rad). */
export const ZAPFEN = 3; // wie im Fernsehen: Zapfen an jeder Feldgrenze und zwei dazwischen (Nutzer 21.12.)
/** Zapfen je Feld: großes Rad einer an jeder Feldgrenze; kleine Räder mehr, damit rund 72 Zapfen bremsen wie beim echten Rad */
export const zapfenJe = (felder: number): number => (felder >= 20 ? ZAPFEN : Math.max(ZAPFEN, Math.round(72 / felder)));
export const SCHRITT = 1 / 960; // größter Rechenschritt in Sekunden (bei schnellem Rad kleiner, damit kein Zapfen übersprungen wird)
export const TAKT = 960; // gespeicherte Stützstellen je Sekunde (Abspielen läuft linear dazwischen)
let FEDER = 1.5; // Rad-Beschleunigung (Grad/s²) je Einheit Zungenausschlag: das Rad ist schwer, die Zunge leicht – sie zählt nur, wenn das Rad fast genau am Zapfen ausläuft (Nutzer 21.12.)
let STOSS = 0.0015; // Massenverhältnis Zunge/Rad: so wenig Schwung nimmt jeder Aufprall
let ZAEHIGKEIT = 0.5; // 1/s: Lager und Luft, geschwindigkeitsabhängig – das schwere Rad wird gleichmäßig anteilig langsamer, der Auslauf zieht sich
let TROCKEN = 4; // Grad/s²: trockene Lagerreibung, bringt das Rad zuletzt zum Stehen
let ZUNGE_FREI = 63165; // Eigenfrequenz² der freien Zunge (40 Hz): leichtes, steifes Blatt
let ZUNGE_DAEMPF = 60; // Dämpfung: wenige sichtbare Schwünge
let ANSCHLAG = 5.5; // Einheiten: weiter biegt sich das Blatt nicht (Halterplatte)
const MAX_ZEIT = 16; // Sekunden
/** Nur für Abstimmung und Tests */
export function setzePhysik(w: Partial<Record<'FEDER' | 'STOSS' | 'ZAEHIGKEIT' | 'TROCKEN' | 'ZUNGE_FREI' | 'ZUNGE_DAEMPF' | 'ANSCHLAG', number>>) {
  ({ FEDER = FEDER, STOSS = STOSS, ZAEHIGKEIT = ZAEHIGKEIT, TROCKEN = TROCKEN, ZUNGE_FREI = ZUNGE_FREI, ZUNGE_DAEMPF = ZUNGE_DAEMPF, ANSCHLAG = ANSCHLAG } = w);
}

export interface Anschlag { t: number; /** Radgeschwindigkeit beim Anschlag in Grad/s (mit Vorzeichen). */ v: number; art: 'stift' | 'schnapp'; /** Biegung beim Abschnalzen 0…1 */ b?: number }
/** Mindest- und Höchstgeschwindigkeit eines Schwungs in Grad/s: darunter dreht das Rad nicht richtig (Original: mindestens eine Umdrehung). */
export const OMEGA_MIN = 480, OMEGA_MAX = 3000;
/** Ab diesem Wisch (Grad/s) dreht das Rad überhaupt; schwächere, aber gültige Würfe werden auf OMEGA_MIN gehoben (zwei Umdrehungen). */
export const GESTE_MIN = 400;
/** Krypto-Rauschen auf der Geschwindigkeit (Anteil, ± die Hälfte): macht das Feld unvorhersagbar, ohne den Schwung zu entwerten. */
export const RAUSCHEN = 0.12;
export interface Bahn {
  /** Radwinkel je Stützstelle (Grad, im Uhrzeigersinn positiv). */ winkel: Float32Array;
  /** Zungenausschlag je Stützstelle (Grad Radweg). */ zunge: Float32Array;
  anschlaege: Anschlag[]; dauer: number; ende: number; feld: number; omega0: number;
  /** Hat das Rad am Ende ein Stück zurückgedreht? */ zurueck: boolean;
  /** Ausschlag der Zunge am Ende (> 0: Rad steht mit gebogener Zunge an einem Zapfen). */ zungeEnde: number;
}

/** Feld unter dem Zeiger bei Radwinkel `winkel` (Zeiger oben, Felder im Uhrzeigersinn nummeriert). */
export const feldVon = (winkel: number, felder: number): number => {
  const seg = 360 / felder;
  return Math.floor(((((-winkel) % 360) + 360) % 360) / seg) % felder;
};

/**
 * Feld, auf das die Zunge zeigt – so liest man es am echten Rad ab (Nutzer 21.12.: „landete grafisch auf Aussetzen, das andere Feld
 * wurde gezählt“). Bleibt das Rad an einem Grenzzapfen stehen, ist die Zunge zur Seite gebogen und ihre Spitze liegt neben dem Zapfen,
 * nicht über der Radachse. Maßgeblich ist darum die Lage der Spitze; der Radwinkel allein lag in 17 % der Drehungen im Nachbarfeld.
 */
export function feldAnZunge(winkel: number, zunge: number, felder: number): number {
  const [x, y] = zungenPunkt(zunge, 1);
  return feldVon(winkel - Math.atan2(x, -y) * 180 / Math.PI, felder);
}

/** Ein Schritt der Zunge: Kraft aufs Rad und die Ereignisse dieses Schritts. */
export interface ZungenSchritt { kraft: number; stift: boolean; schnapp: boolean; /** Biegung beim Abschnalzen (0…1): bestimmt die Lautstärke */ biegung: number }

/**
 * Gemeinsame Geometrie von Zeichnung und Physik (Einheiten des Rades, Radmitte (0,0), y nach unten): Die Zunge ist am Halter bei
 * (0, HALTER_Y) eingespannt und hängt ZUNGE_L lang nach unten. Die Zapfen sind Kreise auf dem Radius ZAPFEN_KREIS, jeder ZAPFEN-te
 * (Feldgrenze) ist größer. Die Zunge biegt sich wie ein Freiträger mit Last an der Spitze: seitlich x(s) = δ·b(s), b(s) = (3s² − s³)/2,
 * und wird dabei in der Länge kürzer (die Spitze hebt sich um 0,6·δ²/L). Nur so kann ein Zapfen unter der Spitze durch: Er kommt
 * erst vorbei, wenn sich die Spitze weit genug gehoben hat. Dieselben Zahlen zeichnen Rad und Nahsicht.
 */
export const GEO = { HALTER_Y: -213, ZUNGE_L: 20, ZAPFEN_KREIS: 190, ZAPFEN_GROSS: 3.4, ZAPFEN_KLEIN: 2.8 } as const;
const N_KURVE = 14;
/** Halbe Blattdicke bei s (0 Fuß, 1 Spitze) */
export const blattHalb = (s: number): number => (3.2 - 1.6 * s) / 2;
/** Punkt der gebogenen Zunge bei s ∈ [0,1] für Ausschlag δ (Einheiten, + = Spitze nach rechts). */
export function zungenPunkt(d: number, s: number): [number, number] {
  const L = GEO.ZUNGE_L, b = (3 * s * s - s * s * s) / 2, kurz = (d * d) / (2 * L) * (3 * s ** 3 - 2.25 * s ** 4 + 0.45 * s ** 5);
  return [d * b, GEO.HALTER_Y + L * s - kurz];
}
// Vorberechnet: Biegeform b(s) und Verkürzungsform je Stützpunkt der Kurve (die Kollision läuft viele tausend Mal je Drehung)
const KB = new Float64Array(N_KURVE + 1), KK = new Float64Array(N_KURVE + 1), KY = new Float64Array(N_KURVE + 1), KH = new Float64Array(N_KURVE + 1);
for (let i = 0; i <= N_KURVE; i++) {
  const s = i / N_KURVE;
  KB[i] = (3 * s * s - s * s * s) / 2; KK[i] = (3 * s ** 3 - 2.25 * s ** 4 + 0.45 * s ** 5) / (2 * GEO.ZUNGE_L);
  KY[i] = GEO.HALTER_Y + GEO.ZUNGE_L * s; KH[i] = blattHalb(s);
}
/** Abstand des Kreismittelpunkts (cx, cy) zur Zunge (Mittellinie minus halbe Blattdicke), Normale dorthin, x der Spitze. */
export function freiraum(d: number, cx: number, cy: number): { frei: number; spitzeX: number; nx: number; ny: number; s: number } {
  let best = Infinity, bx = 0, by = 0, bs = 0, bh = 0, px = 0, py = KY[0]!;
  const dd2 = d * d;
  for (let i = 1; i <= N_KURVE; i++) {
    const qx = d * KB[i]!, qy = KY[i]! - dd2 * KK[i]!, vx = qx - px, vy = qy - py, ll = vx * vx + vy * vy;
    const u = Math.max(0, Math.min(1, ((cx - px) * vx + (cy - py) * vy) / ll)), x = px + u * vx, y = py + u * vy, ex = cx - x, ey = cy - y, q = ex * ex + ey * ey;
    if (q < best) { best = q; bx = x; by = y; bs = (i - 1 + u) / N_KURVE; bh = KH[i - 1]! + u * (KH[i]! - KH[i - 1]!); }
    px = qx; py = qy;
  }
  const n = Math.sqrt(best) || 1;
  return { frei: n - bh, spitzeX: px, nx: (cx - bx) / n, ny: (cy - by) / n, s: bs };
}

/** Größter Radweg je Rechenschritt in Grad: ein Zapfen wandert höchstens 0,8 Einheiten (weniger als sein Radius), kann also nie durch die Zunge springen. */
export const SCHRITT_GRAD = 0.8 / (GEO.ZAPFEN_KREIS * Math.PI / 180);

/**
 * Die Zunge als dünnes Blatt (Federschwinger) mit echten Zapfenkreisen. Jeder Zapfen merkt sich, auf welcher Seite der Zunge er ist;
 * dringt er ein, wird die Zunge genau so weit weggebogen, dass er sie nur berührt (Zapfen sind unüberwindlich). Er kommt nur unter der
 * angehobenen Spitze vorbei – dann wechselt er die Seite, die Zunge ist frei und schwingt nach. Vorwärts und rückwärts gilt dieselbe
 * Regel (spiegelbildlich). Dieselbe Klasse rechnet die vorab berechnete Bahn und die Zunge beim Ziehen mit dem Finger.
 */
export class Zunge {
  /** Ausschlag der Spitze in Einheiten (+ = nach rechts) und seine Geschwindigkeit */
  p: number; pv = 0; kontakt = false;
  private seite: Int8Array; private anlage: Uint8Array;
  readonly anzahl: number;
  constructor(readonly abstand: number, p0 = 0, readonly je = ZAPFEN) {
    this.p = p0; this.anzahl = Math.round(360 / abstand);
    this.seite = new Int8Array(this.anzahl); this.anlage = new Uint8Array(this.anzahl);
  }
  /** Rad steht bei Winkel `a` (Grad) und dreht mit `w` (Grad/s); `dt` Sekunden vergehen. */
  schritt(dt: number, a: number, w: number): ZungenSchritt {
    const p0 = this.p;
    // frei: Feder und Dämpfung des Blatts
    this.pv += (-ZUNGE_FREI * this.p - ZUNGE_DAEMPF * this.pv) * dt; this.p += this.pv * dt;
    if (Math.abs(this.p) > ANSCHLAG) { this.p = Math.sign(this.p) * ANSCHLAG; if (this.pv * this.p > 0) this.pv *= -0.3; }
    let stift = false, schnapp = false, kraft = 0, kontakt = false, biegung = 0;
    const i0 = Math.round(-a / this.abstand);
    for (let k = i0 - 3; k <= i0 + 3; k++) {
      const i = ((k % this.anzahl) + this.anzahl) % this.anzahl, phi = (k * this.abstand + a) * Math.PI / 180;
      if (Math.abs(Math.sin(phi)) * GEO.ZAPFEN_KREIS > ANSCHLAG + 8 || Math.cos(phi) < 0) { this.anlage[i] = 0; this.seite[i] = 0; continue; } // weit weg
      const cx = GEO.ZAPFEN_KREIS * Math.sin(phi), cy = -GEO.ZAPFEN_KREIS * Math.cos(phi), r = i % this.je === 0 ? GEO.ZAPFEN_GROSS : GEO.ZAPFEN_KLEIN;
      let f = freiraum(this.p, cx, cy);
      if (this.seite[i] === 0) this.seite[i] = cx < f.spitzeX ? -1 : 1;
      if (f.frei >= r) {
        const neu = cx < f.spitzeX ? -1 : 1;
        // Klack nur, wenn der Zapfen unter der Spitze durch ist (Seite gewechselt): die Biegung entlädt sich schlagartig.
        // Weicht der Zapfen zurück (Rad rollt zurück, Finger zittert), löst sich die Zunge still.
        if (this.anlage[i]) { this.anlage[i] = 0; if (neu !== this.seite[i]) { schnapp = true; biegung = Math.max(biegung, Math.min(1, Math.abs(p0) / ANSCHLAG)); } }
        this.seite[i] = neu;
        continue;
      }
      // Zapfen drückt: Zunge auf die andere Seite wegbiegen, bis sie ihn gerade berührt (Halbierung, Zapfen links → δ wächst)
      const sg = -this.seite[i]!;
      let lo = this.p, hi = this.p + sg * 2;
      while (freiraum(hi, cx, cy).frei < r && Math.abs(hi - this.p) < 40) hi += sg * 2;
      for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; if (freiraum(m, cx, cy).frei < r) lo = m; else hi = m; }
      this.p = hi; f = freiraum(hi, cx, cy);
      const vk = (this.p - p0) / dt; // das Blatt bewegt sich mit dem Zapfen
      if (sg > 0 ? this.pv < vk : this.pv > vk) this.pv = Math.max(-4000, Math.min(4000, vk));
      if (!this.anlage[i]) { this.anlage[i] = 1; stift = true; }
      kontakt = true;
      // Kraft: Die Biegefeder hält dagegen; sie wirkt über die Normale am Berührpunkt aufs Rad (am Ende der Spitze schräg, also schwächer)
      const hebel = Math.max(0.25, Math.abs(f.nx * (3 * f.s * f.s - f.s ** 3) / 2 + f.ny * (-this.p / GEO.ZUNGE_L) * 1.2 * f.s ** 3));
      const druck = Math.abs(this.p) / hebel;
      kraft += FEDER * druck * (f.nx * Math.cos(phi) + f.ny * Math.sin(phi));
    }
    this.kontakt = kontakt;
    return { kraft, stift: stift && Math.abs(w) > 0, schnapp, biegung };
  }
  /**
   * Feld, auf das die Zunge bei Radwinkel `a` zeigt. Liegt ein Grenzzapfen an oder unter der Zunge, entscheidet seine Seite (die sich
   * jeder Zapfen merkt): Zapfen links → Zunge rechts davon → Feld rechts der Grenze. Das gilt auch, wenn die Spitze gerade auf dem
   * Zapfen liegt. Sonst die Lage der Spitze.
   */
  feld(a: number, felder: number): number {
    const i0 = Math.round(-a / this.abstand);
    let best: { k: number; seite: number; x: number } | null = null;
    for (let k = i0 - 3; k <= i0 + 3; k++) {
      const i = ((k % this.anzahl) + this.anzahl) % this.anzahl;
      if (i % this.je !== 0 || this.seite[i] === 0) continue;
      const phi = (k * this.abstand + a) * Math.PI / 180, x = Math.abs(GEO.ZAPFEN_KREIS * Math.sin(phi));
      if (Math.cos(phi) <= 0 || x > Math.abs(this.p) + GEO.ZAPFEN_GROSS + 1.5) continue; // nicht an der Zunge
      if (!best || x < best.x) best = { k: i / this.je, seite: this.seite[i]!, x };
    }
    if (best) return (((best.seite < 0 ? best.k : best.k - 1) % felder) + felder) % felder;
    return feldAnZunge(a, this.p, felder);
  }
}

/**
 * Rechnet eine Bahn für Startwinkel `start` (Grad) und Anfangsgeschwindigkeit `omega0` (Grad/s).
 * `zungeStart`: Ausschlag der Zunge zu Beginn (blieb das Rad zuvor mit gebogener Zunge stehen, liegt ein Zapfen an ihr).
 * Der Schritt wird bei schnellem Rad kleiner (ein Zapfen wandert höchstens 0,4 Einheiten), so kann kein Zapfen übersprungen werden.
 */
export function simuliere(felder: number, start: number, omega0: number, zungeStart = 0): Bahn {
  const je = zapfenJe(felder), abstand = 360 / felder / je, z = new Zunge(abstand, zungeStart, je);
  const schrittGrad = SCHRITT_GRAD;
  const winkel: number[] = [], zunge: number[] = [], anschlaege: Anschlag[] = [];
  let a = start, w = omega0, t = 0, ruhe = 0, zurueck = false;
  while (t < MAX_ZEIT) {
    const dt = Math.max(1 / 60000, Math.min(SCHRITT, schrittGrad / Math.max(Math.abs(w), 1)));
    a += w * dt; t += dt; // erst das Rad bewegen, dann die Zunge an die neue Lage: Bild und Physik passen immer zusammen
    const e = z.schritt(dt, a, w);
    if (e.stift) { anschlaege.push({ t, v: w, art: 'stift' }); w /= 1 + STOSS; }
    if (e.schnapp) anschlaege.push({ t, v: w, art: 'schnapp', b: e.biegung });
    // Rad: Feder der Zunge, Zähigkeit, trockene Reibung. Ist die Reibung stärker als die Feder, bleibt das Rad mit gebogener Zunge stehen.
    let acc = e.kraft - ZAEHIGKEIT * w;
    if (w === 0) {
      if (Math.abs(acc) <= TROCKEN) acc = 0; else acc -= TROCKEN * Math.sign(acc);
      w += acc * dt;
    } else {
      const wn = w + acc * dt, dw = TROCKEN * dt * Math.sign(w);
      w = Math.sign(wn - dw) !== Math.sign(w) ? 0 : wn - dw;
    }
    if (w < 0 && !zurueck) zurueck = true;
    while (winkel.length / TAKT <= t) { winkel.push(a); zunge.push(z.p); }
    if (w === 0 && Math.abs(z.pv) < 0.5 && (z.kontakt || Math.abs(z.p) < 0.02)) { ruhe += dt; if (ruhe > 0.25) break; } else ruhe = 0;
  }
  return { winkel: Float32Array.from(winkel), zunge: Float32Array.from(zunge), anschlaege, dauer: t, ende: a, feld: z.feld(a, felder), omega0, zurueck, zungeEnde: z.p };
}

/** Klemmt eine gemessene Wischgeschwindigkeit auf den zulässigen Bereich (Grad/s). */
export const klemme = (omega: number): number => Math.min(OMEGA_MAX, Math.max(OMEGA_MIN, omega));

let arbeiter: Worker | null | undefined;
let zaehler = 0;
/** Wie `simuliere`, aber in einem Worker (kein ausgelassenes Bild beim Anstoßen); ohne Worker rechnet es direkt. */
/**
 * Bahn, die auf Feld `ziel` endet (Zufallsrad: das Feld kommt gleichverteilt aus dem Krypto-Zufall, die Physik bleibt echt). Sucht
 * den Schwung nahe `omega0`, bei dem das Rad dort stehen bleibt: Der Weg wächst etwa mit dem Quadrat des Schwungs, also Newton auf
 * √Weg, Ziel ist die Stelle `innen` (0…1) im Feld, nie die Kante. Höchstens 12 Versuche, danach der nächstbeste Treffer im Ziel
 * (einfaches Abtasten); trifft nichts, gewinnt die Bahn mit dem kleinsten Abstand – das kommt nur bei Zapfenrastung vor.
 */
export function zielBahn(felder: number, start: number, omega0: number, ziel: number, innen: number, zungeStart = 0): Bahn {
  const seg = 360 / felder, w0 = klemme(Math.abs(omega0));
  let w = w0, best: Bahn | null = null, bestFehler = Infinity;
  const fehler = (b: Bahn) => { const d = ((b.feld - ziel) % felder + felder) % felder; return b.feld === ziel ? 0 : Math.min(d, felder - d); };
  for (let k = 0; k < 12; k++) {
    const b = simuliere(felder, start, w, zungeStart), f = fehler(b);
    if (f === 0) return b;
    if (f < bestFehler) { bestFehler = f; best = b; }
    // Zielwinkel: Feld `ziel` liegt unter der Zunge, wenn das Rad bei −(ziel + innen)·seg steht (Gegenrichtung); nächste solche Lage ab Ende
    const soll = -(ziel + 0.15 + 0.7 * innen) * seg, weg = b.ende - start;
    let d = (((soll - b.ende) % 360) + 540) % 360 - 180; // nächster Treffer vor oder hinter dem Ende
    if (weg + d < 60) d += 360;
    w = klemme(w * Math.sqrt((weg + d) / Math.max(1, weg)));
  }
  for (let q = 1; q <= 90; q++) for (const s of [1, -1]) { // Zapfen können das Rad rasten lassen: dann abtasten, bis ±45 %
    const b = simuliere(felder, start, klemme(w0 * (1 + s * q * 0.005)), zungeStart);
    if (fehler(b) === 0) return b;
  }
  return best!;
}

export function bahnAsync(felder: number, start: number, omega0: number, zungeStart = 0, ziel?: { feld: number; innen: number }): Promise<Bahn> {
  const rechne = () => (ziel ? zielBahn(felder, start, omega0, ziel.feld, ziel.innen, zungeStart) : simuliere(felder, start, omega0, zungeStart));
  if (arbeiter === undefined) {
    try { arbeiter = new Worker(new URL('./physik.worker.ts', import.meta.url), { type: 'module' }); } catch { arbeiter = null; }
  }
  const w = arbeiter;
  if (!w) return Promise.resolve(rechne());
  const id = ++zaehler;
  return new Promise((ok) => {
    const fertig = (e: MessageEvent<{ id: number; bahn: Bahn }>) => { if (e.data.id !== id) return; w.removeEventListener('message', fertig); ok(e.data.bahn); };
    w.addEventListener('message', fertig);
    w.addEventListener('error', () => { arbeiter = null; ok(rechne()); }, { once: true });
    w.postMessage({ id, felder, start, omega0, zungeStart, ziel });
  });
}
