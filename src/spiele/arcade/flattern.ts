// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Flattern und Wüstenlauf: zwei Ein-Knopf-Spiele. Flattern: Tippen gibt Auftrieb, durch die Lücken fliegen.
// Wüstenlauf: Tippen springt (länger halten = höher), über Hindernisse laufen, das Tempo steigt. Eigene Figuren. MPL-2.0
import { t } from '../../texte';
import { zufall, type Arcade, type Eingabe, type Klangart } from './motor';

export class Flattern implements Arcade {
  readonly W = 360; readonly H = 640;
  punkte = 0; leben = 0; stufe = 1; vorbei = false; klaenge: Klangart[] = [];
  private y = 300; private vy = 0; private roehren: { x: number; luecke: number; gezaehlt: boolean }[] = [];
  private weite: number; private tempo: number; private r: () => number; private laeuft = false; private boden = 0;

  constructor(schwer: number, samen: number) {
    this.r = zufall(samen); this.weite = [190, 160, 135][schwer] ?? 160; this.tempo = [120, 140, 165][schwer] ?? 140;
    for (let k = 0; k < 3; k++) this.roehren.push({ x: 420 + k * 200, luecke: 180 + this.r() * 260, gezaehlt: false });
  }

  schritt(dt: number, e: Eingabe): void {
    if (e.tipp) { this.vy = -330; this.laeuft = true; this.klaenge.push('tick'); }
    if (!this.laeuft) return;
    this.vy += 980 * dt; this.y += this.vy * dt; this.boden = (this.boden + this.tempo * dt) % 24;
    const v = this.tempo + this.punkte * 1.2;
    for (const r of this.roehren) {
      r.x -= v * dt;
      if (!r.gezaehlt && r.x < 90) { r.gezaehlt = true; this.punkte++; this.klaenge.push('punkt'); this.stufe = 1 + Math.floor(this.punkte / 10); }
      if (r.x < -40) { r.x += 600; r.luecke = 160 + this.r() * 280; r.gezaehlt = false; }
      if (Math.abs(r.x - 100) < 30 + 13 && (this.y < r.luecke - this.weite / 2 + 13 || this.y > r.luecke + this.weite / 2 - 13)) this.aus();
    }
    if (this.y > 584 || this.y < -40) this.aus();
  }
  private aus() { if (!this.vorbei) { this.vorbei = true; this.klaenge.push('verloren'); } }

  zeichne(c: CanvasRenderingContext2D, zeit: number): void {
    const g = c.createLinearGradient(0, 0, 0, this.H); g.addColorStop(0, '#7CC6F2'); g.addColorStop(1, '#D8F1FF');
    c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let k = 0; k < 4; k++) { const x = ((k * 130 - zeit * 12) % 480 + 480) % 480 - 60; c.beginPath(); c.ellipse(x, 90 + k * 70, 40, 14, 0, 0, Math.PI * 2); c.fill(); }
    for (const r of this.roehren) {
      for (const [y0, y1] of [[0, r.luecke - this.weite / 2], [r.luecke + this.weite / 2, 596]] as const) {
        const rg = c.createLinearGradient(r.x - 30, 0, r.x + 30, 0); rg.addColorStop(0, '#2E8B57'); rg.addColorStop(0.5, '#5BD08A'); rg.addColorStop(1, '#22744A');
        c.fillStyle = rg; c.fillRect(r.x - 28, y0, 56, y1 - y0);
        c.fillRect(r.x - 32, y0 === 0 ? y1 - 18 : y0, 64, 18);
      }
    }
    c.fillStyle = '#D9B26A'; c.fillRect(0, 596, this.W, 44);
    c.fillStyle = '#B98F45'; for (let x = -this.boden; x < this.W; x += 24) c.fillRect(x, 596, 12, 6);
    c.save(); c.translate(100, this.y); c.rotate(Math.max(-0.5, Math.min(1.2, this.vy / 500)));
    c.fillStyle = '#E9B23C'; c.beginPath(); c.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#F7D98B'; c.beginPath(); c.ellipse(-4, 2 + Math.sin(zeit * 20) * 3, 8, 5, -0.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(6, -4, 4.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(7.5, -4, 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#E5484D'; c.beginPath(); c.moveTo(12, 0); c.lineTo(21, 3); c.lineTo(12, 6); c.fill();
    c.restore();
    if (!this.laeuft) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.font = '700 16px system-ui'; c.textAlign = 'center'; c.fillText(t('arcade.flattern.tippen'), 180, 380); }
    c.fillStyle = '#fff'; c.font = '800 44px system-ui'; c.textAlign = 'center'; c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 4;
    c.strokeText(String(this.punkte), 180, 130); c.fillText(String(this.punkte), 180, 130);
  }
}

export class Wuestenlauf implements Arcade {
  readonly W = 640; readonly H = 360;
  punkte = 0; leben = 0; stufe = 1; vorbei = false; klaenge: Klangart[] = [];
  private y = 0; private vy = 0; private amBoden = true; private halten = 0; private strecke = 0;
  private hindernisse: { x: number; b: number; h: number; vogel: boolean }[] = [];
  private bisNaechstes = 1; private r: () => number; private grund: number; private geduckt = false;

  constructor(schwer: number, samen: number) { this.r = zufall(samen); this.grund = [230, 280, 330][schwer] ?? 280; }

  schritt(dt: number, e: Eingabe): void {
    const tempo = this.grund + this.strecke * 0.012;
    this.strecke += tempo * dt; this.punkte = Math.floor(this.strecke / 10); this.stufe = 1 + Math.floor(this.punkte / 250);
    const springen = e.gedrueckt || e.aktion || e.hoch;
    this.geduckt = e.runter && this.amBoden;
    if (springen && this.amBoden) { this.vy = 560; this.amBoden = false; this.halten = 0.18; this.klaenge.push('tick'); }
    if (!this.amBoden) {
      if (springen && this.halten > 0) { this.halten -= dt; this.vy += 900 * dt; }
      this.vy -= 2200 * dt; this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.amBoden = true; }
    }
    this.bisNaechstes -= dt;
    if (this.bisNaechstes <= 0) {
      const vogel = this.punkte > 200 && this.r() < 0.25;
      this.hindernisse.push({ x: this.W + 20, b: vogel ? 34 : 16 + Math.floor(this.r() * 3) * 12, h: vogel ? 50 + Math.floor(this.r() * 2) * 34 : 30 + this.r() * 22, vogel });
      this.bisNaechstes = (0.75 + this.r() * 1.1) * 300 / tempo;
    }
    for (const o of this.hindernisse) o.x -= tempo * dt;
    this.hindernisse = this.hindernisse.filter((o) => o.x > -60);
    const kopf = this.geduckt ? 24 : 44;
    for (const o of this.hindernisse) {
      const unten = o.vogel ? o.h : 0, oben = o.vogel ? o.h + 22 : o.h;
      if (o.x < 104 && o.x + o.b > 74 && this.y < oben - 4 && this.y + kopf > unten + 4) { this.vorbei = true; this.klaenge.push('verloren'); }
    }
    if (this.punkte > 0 && this.punkte % 100 === 0 && Math.floor((this.strecke - tempo * dt) / 10) % 100 !== 0) this.klaenge.push('punkt');
  }

  zeichne(c: CanvasRenderingContext2D, zeit: number): void {
    const BODEN = 300;
    const g = c.createLinearGradient(0, 0, 0, this.H); g.addColorStop(0, '#FCE7C8'); g.addColorStop(1, '#F6C98E');
    c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    c.fillStyle = '#F4A259'; c.beginPath(); c.arc(520, 80, 34, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#E8B07A'; c.beginPath(); c.moveTo(0, BODEN);
    for (let x = 0; x <= this.W; x += 16) c.lineTo(x, BODEN - 40 - Math.sin((x + this.strecke * 0.2) * 0.012) * 24); c.lineTo(this.W, BODEN); c.fill();
    c.fillStyle = '#C98B4F'; c.fillRect(0, BODEN, this.W, this.H - BODEN);
    c.fillStyle = '#B07A42'; for (let x = -(this.strecke % 40); x < this.W; x += 40) c.fillRect(x, BODEN + 10, 14, 3);
    for (const o of this.hindernisse) {
      if (o.vogel) {
        const fl = Math.sin(zeit * 14) * 8;
        c.fillStyle = '#5B3A29'; c.beginPath(); c.ellipse(o.x + 17, BODEN - o.h - 11, 14, 7, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.moveTo(o.x + 10, BODEN - o.h - 12); c.lineTo(o.x + 20, BODEN - o.h - 24 - fl); c.lineTo(o.x + 26, BODEN - o.h - 12); c.fill();
      } else {
        c.fillStyle = '#3F8F4F'; c.beginPath(); c.roundRect(o.x, BODEN - o.h, o.b, o.h, [8, 8, 0, 0]); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(o.x + 3, BODEN - o.h + 6, 2, o.h - 10);
      }
    }
    // Läufer: einfacher Fuchs
    const y = BODEN - this.y, bein = this.amBoden ? Math.sin(zeit * 22) * 6 : 0, h = this.geduckt ? 24 : 44;
    c.fillStyle = '#C2410C'; c.beginPath(); c.roundRect(76, y - h, 28, h - 8, 8); c.fill();
    c.beginPath(); c.moveTo(78, y - h + 10); c.lineTo(58, y - h + 4); c.lineTo(76, y - h + 22); c.fill();
    c.fillStyle = '#FFF'; c.beginPath(); c.moveTo(104, y - h + 6); c.lineTo(114, y - h + 12); c.lineTo(104, y - h + 16); c.fill();
    c.fillStyle = '#1B1B1A'; c.beginPath(); c.arc(97, y - h + 8, 2.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#7A2A08'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(84, y - 8); c.lineTo(84 + bein, y); c.moveTo(96, y - 8); c.lineTo(96 - bein, y); c.stroke();
    c.fillStyle = '#7A2A08'; c.font = '800 22px system-ui'; c.textAlign = 'right'; c.fillText(String(this.punkte).padStart(5, '0'), this.W - 16, 34);
  }
}
