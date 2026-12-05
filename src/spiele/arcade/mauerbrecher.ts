// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Mauerbrecher: Schläger unten, Ball prallt ab, Steine oben abräumen. Wo der Ball den Schläger trifft, bestimmt den
// Winkel (Mitte steil, Rand flach). Kapseln aus Steinen: breiter Schläger, drei Bälle, langsamer Ball. Eigene Umsetzung der
// bekannten Spielidee, ohne fremde Namen oder Grafiken. MPL-2.0
import { t } from '../../texte';
import { klemme, kreisRechteck, zufall, type Arcade, type Eingabe, type Klangart } from './motor';

interface Ball { x: number; y: number; vx: number; vy: number; klebt: boolean }
interface Stein { x: number; y: number; haerte: number; farbe: string; kapsel: '' | 'breit' | 'drei' | 'langsam' }
interface Kapsel { x: number; y: number; art: Stein['kapsel'] }

const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#3B82F6', '#A855F7'];
const SW = 40, SH = 16, SPALTEN = 8;

export class Mauerbrecher implements Arcade {
  readonly W = 360; readonly H = 640;
  punkte = 0; leben = 3; stufe = 1; vorbei = false; klaenge: Klangart[] = [];
  private schlaeger = { x: 180, y: 590, b: 72 };
  private baelle: Ball[] = [];
  private steine: Stein[] = [];
  private kapseln: Kapsel[] = [];
  private breitBis = 0; private langsamBis = 0; private zeit = 0;
  private r: () => number;
  private grund: number;

  constructor(schwer: number, samen: number) {
    this.r = zufall(samen);
    this.grund = [300, 360, 430][schwer] ?? 360;
    this.leben = [5, 3, 2][schwer] ?? 3;
    this.aufbauen();
  }

  private aufbauen() {
    this.steine = [];
    const reihen = Math.min(9, 4 + this.stufe);
    for (let j = 0; j < reihen; j++) for (let i = 0; i < SPALTEN; i++) {
      // Muster je Stufe: Lücken machen das Feld interessanter
      if (this.stufe % 3 === 2 && (i + j) % 4 === 0) continue;
      if (this.stufe % 3 === 0 && (i === 3 || i === 4) && j % 2 === 0) continue;
      const z = this.r();
      this.steine.push({ x: 20 + SW / 2 + i * SW, y: 90 + j * (SH + 4), haerte: j < this.stufe - 1 && j < 2 ? 2 : 1, farbe: FARBEN[j % FARBEN.length]!,
        kapsel: z < 0.05 ? 'breit' : z < 0.09 ? 'drei' : z < 0.12 ? 'langsam' : '' });
    }
    this.baelle = [{ x: this.schlaeger.x, y: this.schlaeger.y - 12, vx: 0, vy: 0, klebt: true }];
    this.kapseln = [];
  }

  private tempo() { return (this.grund + this.stufe * 18) * (this.zeit < this.langsamBis ? 0.7 : 1); }

  schritt(dt: number, e: Eingabe): void {
    this.zeit += dt;
    const s = this.schlaeger;
    s.b = this.zeit < this.breitBis ? 112 : 72;
    if (e.x !== null) s.x += (e.x - s.x) * Math.min(1, dt * 30);
    if (e.links) s.x -= 420 * dt;
    if (e.rechts) s.x += 420 * dt;
    s.x = klemme(s.x, s.b / 2, this.W - s.b / 2);
    for (const b of this.baelle) {
      if (b.klebt) {
        b.x = s.x; b.y = s.y - 12;
        if (e.tipp || e.aktion) { const w = (this.r() - 0.5) * 0.6; b.klebt = false; b.vx = Math.sin(w) * this.tempo(); b.vy = -Math.cos(w) * this.tempo(); this.klaenge.push('tick'); }
        continue;
      }
      // in kleinen Teilschritten, damit der Ball nie durch einen Stein tunnelt
      const teile = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 4);
      for (let k = 0; k < teile; k++) this.bewegeBall(b, dt / teile);
      // Geschwindigkeit an Tempo angleichen (langsam-Kapsel, Stufe)
      const v = Math.hypot(b.vx, b.vy), soll = this.tempo();
      if (v > 0) { b.vx *= soll / v; b.vy *= soll / v; }
      // nie zu flach: sonst pendelt der Ball ewig waagerecht
      if (Math.abs(b.vy) < soll * 0.3) { b.vy = Math.sign(b.vy || -1) * soll * 0.3; b.vx = Math.sign(b.vx) * Math.sqrt(soll * soll - b.vy * b.vy); }
    }
    this.baelle = this.baelle.filter((b) => b.y < this.H + 20);
    if (!this.baelle.length) {
      this.leben--; this.klaenge.push('verloren');
      if (this.leben <= 0) { this.vorbei = true; return; }
      this.baelle = [{ x: s.x, y: s.y - 12, vx: 0, vy: 0, klebt: true }];
    }
    for (const k of this.kapseln) k.y += 140 * dt;
    this.kapseln = this.kapseln.filter((k) => {
      if (k.y > this.H) return false;
      if (Math.abs(k.x - s.x) < s.b / 2 + 10 && Math.abs(k.y - s.y) < 12) {
        this.klaenge.push('stufe'); this.punkte += 50;
        if (k.art === 'breit') this.breitBis = this.zeit + 12;
        if (k.art === 'langsam') this.langsamBis = this.zeit + 10;
        if (k.art === 'drei') { const b = this.baelle.find((x) => !x.klebt) ?? this.baelle[0]!; for (const w of [-0.5, 0.5]) this.baelle.push({ x: b.x, y: b.y, vx: Math.sin(w) * this.tempo(), vy: -Math.cos(w) * this.tempo(), klebt: false }); }
        return false;
      }
      return true;
    });
    if (!this.steine.length) { this.stufe++; this.punkte += 500; this.klaenge.push('stufe'); this.aufbauen(); }
  }

  private bewegeBall(b: Ball, dt: number) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 6) { b.x = 6; b.vx = Math.abs(b.vx); }
    if (b.x > this.W - 6) { b.x = this.W - 6; b.vx = -Math.abs(b.vx); }
    if (b.y < 46) { b.y = 46; b.vy = Math.abs(b.vy); }
    const s = this.schlaeger;
    if (b.vy > 0 && kreisRechteck(b.x, b.y, 6, s.x, s.y, s.b / 2, 6)) {
      const rel = klemme((b.x - s.x) / (s.b / 2), -1, 1), w = rel * 1.05, v = Math.hypot(b.vx, b.vy);
      b.vx = Math.sin(w) * v; b.vy = -Math.cos(w) * v; b.y = s.y - 13; this.klaenge.push('tick');
    }
    for (let i = 0; i < this.steine.length; i++) {
      const st = this.steine[i]!;
      if (!kreisRechteck(b.x, b.y, 6, st.x, st.y, SW / 2 - 1, SH / 2)) continue;
      // Abprall an der Seite mit der kleineren Eindringtiefe
      const dx = (b.x - st.x) / (SW / 2), dy = (b.y - st.y) / (SH / 2);
      if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.sign(dx) * Math.abs(b.vx); else b.vy = Math.sign(dy) * Math.abs(b.vy);
      st.haerte--;
      if (st.haerte <= 0) {
        this.steine.splice(i, 1); this.punkte += 10 * this.stufe; this.klaenge.push('treffer');
        if (st.kapsel) this.kapseln.push({ x: st.x, y: st.y, art: st.kapsel });
      } else this.klaenge.push('tick');
      break;
    }
  }

  zeichne(c: CanvasRenderingContext2D, zeit: number): void {
    const g = c.createLinearGradient(0, 0, 0, this.H); g.addColorStop(0, '#0E1230'); g.addColorStop(1, '#05060F');
    c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1;
    for (let y = 60; y < this.H; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(this.W, y); c.stroke(); }
    for (const st of this.steine) {
      c.fillStyle = st.farbe; c.beginPath(); c.roundRect(st.x - SW / 2 + 1.5, st.y - SH / 2, SW - 3, SH, 4); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(st.x - SW / 2 + 4, st.y - SH / 2 + 2, SW - 8, 3);
      if (st.haerte > 1) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
      if (st.kapsel) { c.fillStyle = '#fff'; c.beginPath(); c.arc(st.x, st.y + 1, 3, 0, Math.PI * 2); c.fill(); }
    }
    for (const k of this.kapseln) {
      c.fillStyle = k.art === 'breit' ? '#3B82F6' : k.art === 'drei' ? '#A855F7' : '#2BB673';
      c.beginPath(); c.roundRect(k.x - 16, k.y - 8, 32, 16, 8); c.fill();
      c.fillStyle = '#fff'; c.font = '700 11px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(k.art === 'breit' ? '↔' : k.art === 'drei' ? '×3' : '⏷', k.x, k.y + 1);
    }
    const s = this.schlaeger;
    const sg = c.createLinearGradient(0, s.y - 6, 0, s.y + 6); sg.addColorStop(0, '#F8FAFC'); sg.addColorStop(1, '#94A3B8');
    c.fillStyle = sg; c.beginPath(); c.roundRect(s.x - s.b / 2, s.y - 6, s.b, 12, 6); c.fill();
    for (const b of this.baelle) {
      c.fillStyle = 'rgba(255,209,102,0.25)'; c.beginPath(); c.arc(b.x - b.vx * 0.02, b.y - b.vy * 0.02, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#FFD166'; c.beginPath(); c.arc(b.x, b.y, 6, 0, Math.PI * 2); c.fill();
    }
    if (this.baelle.some((b) => b.klebt) && Math.sin(zeit * 6) > -0.3) {
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.font = '600 15px system-ui'; c.textAlign = 'center'; c.fillText(t('arcade.mauer.tippen'), this.W / 2, 520);
    }
  }
}
