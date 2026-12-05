// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Stadtschutz: Von oben fallen Geschosse auf sechs Städte. Tippe dorthin, wo eine Abwehrwolke entstehen soll: die
// Rakete fliegt hin und explodiert, alles in der Wolke wird zerstört. Munition ist begrenzt, darum vorausschauend tippen. MPL-2.0
import { t } from '../../texte';
import { zufall, type Arcade, type Eingabe, type Klangart } from './motor';

interface Geschoss { x0: number; y0: number; x: number; y: number; zx: number; zy: number; v: number; eigen: boolean; geteilt?: boolean }
interface Wolke { x: number; y: number; t: number; max: number }

export class Stadtschutz implements Arcade {
  readonly W = 360; readonly H = 640;
  punkte = 0; leben = 0; stufe = 1; vorbei = false; klaenge: Klangart[] = [];
  private staedte = [40, 90, 140, 220, 270, 320].map((x) => ({ x, steht: true }));
  private geschosse: Geschoss[] = []; private wolken: Wolke[] = [];
  private munition = 0; private offen = 0; private bisNaechstes = 0; private pause = 0;
  private r: () => number; private grund: number;

  constructor(schwer: number, samen: number) { this.r = zufall(samen); this.grund = [0.75, 1, 1.3][schwer] ?? 1; this.welle(); }

  private welle() { this.offen = 8 + this.stufe * 3; this.munition = Math.ceil(this.offen * 1.6) + 6; this.bisNaechstes = 1.2; this.pause = 0; }

  private feind(x0?: number, y0?: number) {
    const ziele = [...this.staedte.filter((s) => s.steht).map((s) => s.x), 180];
    const zx = ziele[Math.floor(this.r() * ziele.length)]!;
    const x = x0 ?? 20 + this.r() * (this.W - 40), y = y0 ?? 0;
    this.geschosse.push({ x0: x, y0: y, x, y, zx, zy: 600, v: (32 + this.stufe * 7) * this.grund, eigen: false, geteilt: x0 !== undefined });
  }

  schritt(dt: number, e: Eingabe): void {
    this.leben = this.staedte.filter((s) => s.steht).length;
    if (e.tipp && e.x !== null && e.y !== null && e.y < 560 && this.munition > 0) {
      this.munition--;
      this.geschosse.push({ x0: 180, y0: 600, x: 180, y: 600, zx: e.x, zy: e.y, v: 520, eigen: true });
      this.klaenge.push('tick');
    }
    if (this.offen > 0) { this.bisNaechstes -= dt; if (this.bisNaechstes <= 0) { this.feind(); this.offen--; this.bisNaechstes = (1.6 - Math.min(1.1, this.stufe * 0.12)) * (0.6 + this.r() * 0.8) / this.grund; } }
    this.geschosse = this.geschosse.filter((g) => {
      const dx = g.zx - g.x0, dy = g.zy - g.y0, l = Math.hypot(dx, dy);
      g.x += dx / l * g.v * dt; g.y += dy / l * g.v * dt;
      if (!g.eigen && !g.geteilt && this.stufe >= 2 && g.y > 180 && g.y < 182 && this.r() < 0.3) { this.feind(g.x, g.y); }
      if ((g.x - g.x0) * dx + (g.y - g.y0) * dy >= l * l) {
        if (g.eigen) { this.wolken.push({ x: g.zx, y: g.zy, t: 0, max: 34 }); this.klaenge.push('boom'); }
        else {
          const s = this.staedte.find((st) => st.steht && Math.abs(st.x - g.zx) < 2);
          if (s) { s.steht = false; this.klaenge.push('verloren'); }
          this.wolken.push({ x: g.zx, y: 600, t: 0, max: 24 });
        }
        return false;
      }
      if (!g.eigen) for (const w of this.wolken) {
        const rad = this.radius(w);
        if (Math.hypot(g.x - w.x, g.y - w.y) < rad) { this.punkte += 25 * this.stufe; this.klaenge.push('treffer'); this.wolken.push({ x: g.x, y: g.y, t: 0.3, max: 22 }); return false; }
      }
      return true;
    });
    for (const w of this.wolken) w.t += dt;
    this.wolken = this.wolken.filter((w) => w.t < 1.6);
    if (!this.staedte.some((s) => s.steht)) { this.vorbei = true; return; }
    if (this.offen === 0 && !this.geschosse.some((g) => !g.eigen)) {
      this.pause += dt;
      if (this.pause > 1.5) {
        this.punkte += this.munition * 5 + this.staedte.filter((s) => s.steht).length * 100;
        this.stufe++; this.klaenge.push('stufe');
        if (this.stufe % 3 === 1) { const weg = this.staedte.find((s) => !s.steht); if (weg) weg.steht = true; }
        this.welle();
      }
    }
  }

  private radius(w: Wolke) { return w.t < 0.6 ? w.max * w.t / 0.6 : w.max * Math.max(0, 1 - (w.t - 0.6)); }

  zeichne(c: CanvasRenderingContext2D, zeit: number): void {
    const g = c.createLinearGradient(0, 0, 0, this.H); g.addColorStop(0, '#0B1026'); g.addColorStop(0.75, '#2A1B3D'); g.addColorStop(1, '#3A2440');
    c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    c.fillStyle = '#4A3A2A'; c.beginPath(); c.moveTo(0, 610); for (let x = 0; x <= this.W; x += 20) c.lineTo(x, 606 + Math.sin(x * 0.07) * 4); c.lineTo(this.W, this.H); c.lineTo(0, this.H); c.fill();
    c.fillStyle = '#6B5640'; c.beginPath(); c.moveTo(150, 610); c.lineTo(165, 592); c.lineTo(195, 592); c.lineTo(210, 610); c.fill();
    for (const s of this.staedte) {
      if (s.steht) { c.fillStyle = '#56B4E9'; for (const [dx, h] of [[-12, 14], [-5, 22], [3, 16], [9, 11]] as const) c.fillRect(s.x + dx, 606 - h, 6, h);
        c.fillStyle = '#FFE58A'; c.fillRect(s.x - 4, 590, 2, 2); c.fillRect(s.x + 4, 596, 2, 2); }
      else { c.fillStyle = '#3A2A22'; c.fillRect(s.x - 12, 600, 24, 6); }
    }
    for (const gs of this.geschosse) {
      c.strokeStyle = gs.eigen ? 'rgba(86,180,233,0.8)' : 'rgba(255,107,94,0.8)'; c.lineWidth = gs.eigen ? 1.5 : 2;
      c.beginPath(); c.moveTo(gs.x0, gs.y0); c.lineTo(gs.x, gs.y); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(gs.x - 1.5, gs.y - 1.5, 3, 3);
      if (gs.eigen) { c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(gs.zx - 5, gs.zy - 5); c.lineTo(gs.zx + 5, gs.zy + 5); c.moveTo(gs.zx + 5, gs.zy - 5); c.lineTo(gs.zx - 5, gs.zy + 5); c.stroke(); }
    }
    for (const w of this.wolken) {
      const rad = this.radius(w); if (rad <= 0) continue;
      const rg = c.createRadialGradient(w.x, w.y, 0, w.x, w.y, rad);
      rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.4, Math.sin(zeit * 40) > 0 ? '#FFD166' : '#FF8A4C'); rg.addColorStop(1, 'rgba(229,72,77,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(w.x, w.y, rad, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '600 13px system-ui'; c.textAlign = 'center';
    c.fillText(t('arcade.stadt.munition', this.munition), 180, 630);
  }
}
