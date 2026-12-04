// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Paddel: Tischtennis am Bildschirm. Du unten, der Computer oben. Der Computer sieht den Ball erst nach einer
// Reaktionszeit, schätzt den Aufprallpunkt mit einem Fehler und bewegt sich nur so schnell, wie es die Stufe erlaubt – er spielt
// wie ein Mensch, nie mit perfekter Vorhersage. Wer zuerst 7 Punkte hat, gewinnt die Partie. MPL-2.0
import { klemme, zufall, type Arcade, type Eingabe, type Klangart } from './motor';

const STUFEN = [
  { reaktion: 0.32, fehler: 46, tempo: 260 },
  { reaktion: 0.22, fehler: 26, tempo: 360 },
  { reaktion: 0.14, fehler: 12, tempo: 470 },
];

export class Paddel implements Arcade {
  readonly W = 360; readonly H = 640;
  punkte = 0; leben = 0; stufe = 1; vorbei = false; klaenge: Klangart[] = [];
  private ich = { x: 180, b: 78 }; private er = { x: 180, b: 78, ziel: 180 };
  private ball = { x: 180, y: 320, vx: 0, vy: 0 };
  private stand = [0, 0]; private warte = 1.2; private sieht = 0; private r: () => number;
  private k: (typeof STUFEN)[number];
  private ballwechsel = 0;

  constructor(schwer: number, samen: number) { this.r = zufall(samen); this.k = STUFEN[schwer] ?? STUFEN[1]!; this.aufschlag(1); }

  private aufschlag(richtung: number) {
    this.ball = { x: 180, y: 320, vx: (this.r() - 0.5) * 220, vy: 300 * richtung };
    this.warte = 1; this.ballwechsel = 0;
  }

  schritt(dt: number, e: Eingabe): void {
    if (e.x !== null) this.ich.x += (e.x - this.ich.x) * Math.min(1, dt * 28);
    if (e.links) this.ich.x -= 440 * dt;
    if (e.rechts) this.ich.x += 440 * dt;
    this.ich.x = klemme(this.ich.x, this.ich.b / 2, this.W - this.ich.b / 2);
    // Computer: neues Ziel erst nach Reaktionszeit, dann mit Schätzfehler
    this.sieht -= dt;
    if (this.sieht <= 0) {
      this.sieht = this.k.reaktion;
      // schnelle Bälle sind schwerer zu lesen: der Schätzfehler wächst mit dem Tempo
      const fehler = this.k.fehler * (0.6 + Math.hypot(this.ball.vx, this.ball.vy) / 400);
      this.er.ziel = this.ball.vy < 0 ? this.vorhersage(52) + (this.r() - 0.5) * 2 * fehler : 180 + (this.ball.x - 180) * 0.3;
    }
    const d = this.er.ziel - this.er.x;
    this.er.x += Math.sign(d) * Math.min(Math.abs(d), this.k.tempo * dt);
    this.er.x = klemme(this.er.x, this.er.b / 2, this.W - this.er.b / 2);
    if (this.warte > 0) { this.warte -= dt; return; }
    const b = this.ball;
    const teile = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 5);
    for (let i = 0; i < teile; i++) this.bewege(dt / teile);
  }

  /** Wo kreuzt der Ball die Höhe y? (mit Abprall an den Seiten) */
  private vorhersage(y: number): number {
    const b = this.ball;
    if (b.vy === 0) return b.x;
    let t = (y - b.y) / b.vy;
    if (t < 0) t = 0;
    let x = b.x + b.vx * t;
    const breite = this.W - 16;
    x -= 8; x = ((x % (2 * breite)) + 2 * breite) % (2 * breite); if (x > breite) x = 2 * breite - x;
    return x + 8;
  }

  private bewege(dt: number) {
    const b = this.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 8) { b.x = 8; b.vx = Math.abs(b.vx); this.klaenge.push('tick'); }
    if (b.x > this.W - 8) { b.x = this.W - 8; b.vx = -Math.abs(b.vx); this.klaenge.push('tick'); }
    const treffen = (p: { x: number; b: number }, py: number, nachUnten: boolean) => {
      if ((nachUnten ? b.vy > 0 : b.vy < 0) && Math.abs(b.y - py) < 12 && Math.abs(b.x - p.x) < p.b / 2 + 8) {
        const rel = klemme((b.x - p.x) / (p.b / 2), -1, 1), v = Math.min(820, Math.hypot(b.vx, b.vy) * 1.045 + 6);
        b.vx = Math.sin(rel * 1.0) * v; b.vy = (nachUnten ? -1 : 1) * Math.cos(rel * 1.0) * v; b.y = py + (nachUnten ? -12 : 12);
        this.ballwechsel++; this.klaenge.push('treffer');
      }
    };
    treffen(this.ich, 596, true);
    treffen(this.er, 44, false);
    if (b.y > this.H + 10) { this.stand[1]!++; this.klaenge.push('verloren'); this.punkt(-1); }
    if (b.y < -10) { this.stand[0]!++; this.punkte += 100 + this.ballwechsel * 10; this.klaenge.push('punkt'); this.punkt(1); }
  }

  private punkt(richtung: number) {
    this.stufe = this.stand[0]! + this.stand[1]! + 1;
    if (this.stand[0]! >= 7 || this.stand[1]! >= 7) {
      if (this.stand[0]! >= 7) this.punkte += 1000;
      this.vorbei = true; return;
    }
    this.aufschlag(richtung);
  }

  zeichne(c: CanvasRenderingContext2D): void {
    c.fillStyle = '#0B3B2E'; c.fillRect(0, 0, this.W, this.H);
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3; c.strokeRect(6, 6, this.W - 12, this.H - 12);
    c.setLineDash([10, 10]); c.lineWidth = 2; c.beginPath(); c.moveTo(6, this.H / 2); c.lineTo(this.W - 6, this.H / 2); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(this.W / 2, 6); c.lineTo(this.W / 2, this.H - 6); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.font = '800 96px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(this.stand[1]), this.W / 2, this.H / 4); c.fillText(String(this.stand[0]), this.W / 2, this.H * 3 / 4);
    c.fillStyle = '#FF8A4C'; c.beginPath(); c.roundRect(this.er.x - this.er.b / 2, 38, this.er.b, 12, 6); c.fill();
    c.fillStyle = '#F8FAFC'; c.beginPath(); c.roundRect(this.ich.x - this.ich.b / 2, 590, this.ich.b, 12, 6); c.fill();
    const b = this.ball;
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(b.x + 4, b.y + 6, 7, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#FFE066'; c.beginPath(); c.arc(b.x, b.y, 7, 0, Math.PI * 2); c.fill();
  }
}
