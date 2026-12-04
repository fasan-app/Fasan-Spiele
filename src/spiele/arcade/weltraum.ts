// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Weltraum-Abwehr: Ein Schwarm wandert hin und her und sinkt tiefer. Dein Schiff unten schießt, solange du drückst
// (Leertaste am PC). Schutzschilde nutzen sich ab. Je weniger Gegner übrig, desto schneller der Rest – wie beim bekannten Vorbild,
// aber mit eigenen Formen und Farben. MPL-2.0
import { klemme, zufall, type Arcade, type Eingabe, type Klangart } from './motor';

interface Gegner { x: number; y: number; art: number; lebt: boolean }
interface Schuss { x: number; y: number; vy: number }

const FARBEN = ['#E5484D', '#A855F7', '#3B82F6'];

export class Weltraum implements Arcade {
  readonly W = 360; readonly H = 640;
  punkte = 0; leben = 3; stufe = 1; vorbei = false; klaenge: Klangart[] = [];
  private schiff = 180; private nachlade = 0; private unverwundbar = 0;
  private gegner: Gegner[] = []; private richtung = 1; private versatz = 0; private takt = 0; private bild = 0;
  private meine: Schuss[] = []; private ihre: Schuss[] = [];
  private schilde: number[][] = []; // je Schild ein Raster aus Stärken
  private r: () => number; private grund: number; private funken: { x: number; y: number; t: number; f: string }[] = [];

  constructor(schwer: number, samen: number) { this.r = zufall(samen); this.grund = [0.75, 1, 1.3][schwer] ?? 1; this.welle(); }

  private welle() {
    this.gegner = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) this.gegner.push({ x: 40 + i * 36, y: 90 + j * 34 + Math.min(4, this.stufe - 1) * 12, art: j === 0 ? 0 : j < 3 ? 1 : 2, lebt: true });
    this.schilde = [0, 1, 2, 3].map(() => Array.from({ length: 24 }, () => 3));
    this.versatz = 0; this.richtung = 1; this.meine = []; this.ihre = [];
  }

  schritt(dt: number, e: Eingabe): void {
    if (e.x !== null) this.schiff += (e.x - this.schiff) * Math.min(1, dt * 24);
    if (e.links) this.schiff -= 260 * dt;
    if (e.rechts) this.schiff += 260 * dt;
    this.schiff = klemme(this.schiff, 18, this.W - 18);
    this.nachlade -= dt; this.unverwundbar -= dt;
    if ((e.gedrueckt || e.aktion) && this.nachlade <= 0 && this.meine.length < 2) { this.meine.push({ x: this.schiff, y: 560, vy: -520 }); this.nachlade = 0.32; this.klaenge.push('tick'); }
    // Schwarm: schrittweise, schneller wenn weniger übrig
    const lebend = this.gegner.filter((g) => g.lebt);
    const intervall = (0.06 + 0.5 * lebend.length / 40) / this.grund / (1 + (this.stufe - 1) * 0.12);
    this.takt += dt;
    if (this.takt >= intervall) {
      this.takt = 0; this.bild ^= 1;
      const rand = this.richtung > 0 ? Math.max(...lebend.map((g) => g.x)) : Math.min(...lebend.map((g) => g.x));
      if ((this.richtung > 0 && rand > this.W - 24) || (this.richtung < 0 && rand < 24)) { this.richtung *= -1; for (const g of lebend) g.y += 14; }
      else for (const g of lebend) g.x += 6 * this.richtung;
      // schießen: nur die unterste Reihe je Spalte
      if (this.r() < 0.35 * this.grund) {
        const schuetze = lebend[Math.floor(this.r() * lebend.length)];
        if (schuetze && !lebend.some((g) => Math.abs(g.x - schuetze.x) < 4 && g.y > schuetze.y)) this.ihre.push({ x: schuetze.x, y: schuetze.y + 12, vy: 220 + this.stufe * 15 });
      }
    }
    for (const s of this.meine) s.y += s.vy * dt;
    for (const s of this.ihre) s.y += s.vy * dt;
    this.meine = this.meine.filter((s) => {
      if (s.y < 40) return false;
      if (this.schildTreffer(s.x, s.y)) return false;
      for (const g of this.gegner) if (g.lebt && Math.abs(g.x - s.x) < 14 && Math.abs(g.y - s.y) < 12) {
        g.lebt = false; this.punkte += [30, 20, 10][g.art]! * this.stufe; this.klaenge.push('treffer');
        for (let k = 0; k < 8; k++) this.funken.push({ x: g.x, y: g.y, t: 0, f: FARBEN[g.art]! });
        return false;
      }
      return true;
    });
    this.ihre = this.ihre.filter((s) => {
      if (s.y > this.H) return false;
      if (this.schildTreffer(s.x, s.y)) return false;
      if (Math.abs(s.x - this.schiff) < 16 && Math.abs(s.y - 576) < 12 && this.unverwundbar <= 0) {
        this.leben--; this.unverwundbar = 1.5; this.klaenge.push('boom');
        if (this.leben <= 0) this.vorbei = true;
        return false;
      }
      return true;
    });
    for (const f of this.funken) f.t += dt;
    this.funken = this.funken.filter((f) => f.t < 0.4);
    if (lebend.some((g) => g.y > 540)) { this.vorbei = true; this.klaenge.push('verloren'); }
    if (!this.gegner.some((g) => g.lebt)) { this.stufe++; this.punkte += 300; this.klaenge.push('stufe'); this.welle(); }
  }

  private schildTreffer(x: number, y: number): boolean {
    for (let s = 0; s < 4; s++) {
      const sx = 45 + s * 90 - 24, sy = 500;
      const i = Math.floor((x - sx) / 8), j = Math.floor((y - sy) / 8);
      if (i < 0 || i >= 6 || j < 0 || j >= 4) continue;
      const k = j * 6 + i;
      if (this.schilde[s]![k]! > 0) { this.schilde[s]![k]!--; return true; }
    }
    return false;
  }

  zeichne(c: CanvasRenderingContext2D, zeit: number): void {
    c.fillStyle = '#03040A'; c.fillRect(0, 0, this.W, this.H);
    for (let k = 0; k < 60; k++) { // Sterne, ruhig funkelnd
      const x = (k * 97) % this.W, y = (k * 53 + zeit * (8 + (k % 3) * 6)) % this.H;
      c.fillStyle = `rgba(255,255,255,${0.2 + 0.3 * Math.abs(Math.sin(k + zeit))})`; c.fillRect(x, y, 1.5, 1.5);
    }
    // eigene Formen: Untertasse, Qualle, Drohne (bewusst anders als bekannte Vorbilder)
    for (const g of this.gegner) if (g.lebt) {
      c.fillStyle = FARBEN[g.art]!; const w = this.bild ? 1 : -1;
      if (g.art === 0) {
        c.beginPath(); c.ellipse(g.x, g.y + 2, 13, 5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#FBCFE8'; c.beginPath(); c.ellipse(g.x, g.y - 2, 6, 5, 0, Math.PI, 0); c.fill();
        c.fillStyle = '#fff'; for (const dx of [-7, 0, 7]) c.fillRect(g.x + dx - 1 + w, g.y + 1, 2, 2);
      } else if (g.art === 1) {
        c.beginPath(); c.arc(g.x, g.y - 2, 9, Math.PI, 0); c.lineTo(g.x + 9, g.y + 1); c.lineTo(g.x - 9, g.y + 1); c.fill();
        c.strokeStyle = FARBEN[1]!; c.lineWidth = 2; c.beginPath();
        for (const dx of [-6, -2, 2, 6]) { c.moveTo(g.x + dx, g.y + 1); c.quadraticCurveTo(g.x + dx + 3 * w, g.y + 6, g.x + dx, g.y + 10); }
        c.stroke(); c.fillStyle = '#fff'; c.fillRect(g.x - 4, g.y - 4, 2, 2); c.fillRect(g.x + 2, g.y - 4, 2, 2);
      } else {
        c.beginPath(); c.moveTo(g.x, g.y - 9); c.lineTo(g.x + 10, g.y); c.lineTo(g.x, g.y + 9); c.lineTo(g.x - 10, g.y); c.closePath(); c.fill();
        c.fillStyle = '#BFDBFE'; c.beginPath(); c.arc(g.x, g.y, 3.2 + w * 0.8, 0, Math.PI * 2); c.fill();
      }
    }
    for (let s = 0; s < 4; s++) for (let k = 0; k < 24; k++) {
      const h = this.schilde[s]![k]!; if (!h) continue;
      c.fillStyle = `rgba(43,182,115,${0.35 + h * 0.2})`; c.fillRect(45 + s * 90 - 24 + (k % 6) * 8, 500 + Math.floor(k / 6) * 8, 8, 8);
    }
    if (this.unverwundbar <= 0 || Math.sin(zeit * 30) > 0) {
      c.fillStyle = '#E2E8F0'; c.beginPath(); c.moveTo(this.schiff, 562); c.lineTo(this.schiff + 16, 586); c.lineTo(this.schiff - 16, 586); c.closePath(); c.fill();
      c.fillStyle = '#FFD166'; c.fillRect(this.schiff - 2, 556, 4, 8);
    }
    c.fillStyle = '#FFD166'; for (const s of this.meine) c.fillRect(s.x - 1.5, s.y - 8, 3, 12);
    c.fillStyle = '#FF6B5E'; for (const s of this.ihre) { c.beginPath(); c.moveTo(s.x, s.y + 8); c.lineTo(s.x + 3, s.y); c.lineTo(s.x - 3, s.y - 4); c.lineTo(s.x, s.y - 10); c.strokeStyle = '#FF6B5E'; c.lineWidth = 2; c.stroke(); }
    for (const f of this.funken) { const w = f.t * 140; c.fillStyle = f.f; c.globalAlpha = 1 - f.t / 0.4; c.fillRect(f.x + Math.cos(f.x + w) * w - 1.5, f.y + Math.sin(f.y + w) * w - 1.5, 3, 3); }
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(43,182,115,0.5)'; c.fillRect(0, 600, this.W, 2);
  }
}
