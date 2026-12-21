<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad: das Rad selbst. Das Rad folgt dem Finger 1:1; beim Loslassen bestimmt die Wischgeschwindigkeit, wie
     weit und wie lange es dreht (das Feld ergibt sich aus der Physik, siehe physik.ts). Die Stifte drücken die dünne rote Zunge zur
     Seite, sie rutscht ab, schnalzt und schwingt nach: oben im Gesamtbild, darunter in einer Nahsicht (Zeichenfläche). -->
<script lang="ts" module>
  /** Ein Feld des Rades: Beschriftung, Farben, Schriftgröße in Radeinheiten (Rad hat Radius 188) */
  export interface RadFeld { text: string; farbe: string; schrift: string; groesse: number; sperren?: boolean }
</script>

<script lang="ts">
  import { radLaufStarten, spieleKlang, tonBereit, tonZustand, vibriere } from '../rueckmeldung';
  import { zapfenStatistik } from '../klang';
  import { protokolliere } from '../../kern/protokoll';
  import { t, zahl } from '../../texte';
  import { still } from '../effekte';
  import { standbild, VideoAufnahme } from '../medien';
  import { bahnAsync, blattHalb, GEO, SCHRITT_GRAD, TAKT, Zunge, zapfenJe, zungenPunkt } from './physik';

  // Zunge als dünnes Blatt (Freiträger, Geometrie aus physik.ts GEO): im Gesamtbild Fuß (Halter bis Mitte) und Spitze als verschachtelte
  // Ebenen, nur Transform, läuft im Compositor. Ausschlag δ (Einheiten) → Sehnenwinkel aus der Biegelinie b(s) = (3s² − s³)/2:
  // Fuß atan(b(½)·δ / (L/2)), Spitze relativ dazu atan((1 − 2·b(½))·δ / (L/2)) (klein, also linear).
  const R = 188, ZUNGE_L = GEO.ZUNGE_L, GRAD = Math.PI / 180;
  const K_FUSS = 0.3125 * 2 / ZUNGE_L / GRAD, K_SPITZE = (1 - 2 * 0.3125) * 2 / ZUNGE_L / GRAD;
  const TIPP_OMEGA = 1200; // Tippen oder Knopf: mittlerer Schwung
  let { felder, name = 'rad', wartet = false, onschwung, onaufnahme, onwiederende }: {
    felder: RadFeld[]; name?: string; wartet?: boolean; onschwung?: (omega: number) => void; onaufnahme?: () => void; onwiederende?: () => void;
  } = $props();
  // Leistung (Nutzer 05.12.: „hängt beim Drehen“): Die Scheibe dreht als eigene Ebene per Web Animations API im Compositor; Rahmen,
  // Glanz, Nabe und Zunge liegen still darüber, der Schatten ist ein fester box-shadow. Die Nahsicht ist eine kleine Zeichenfläche.
  let winkel = 0, zungeRest = 0, dreht = $state(false);
  let wurzel: HTMLDivElement | undefined = $state(), scheibe: HTMLDivElement | undefined = $state(), zeiger: HTMLDivElement | undefined = $state();
  let spitze: HTMLDivElement | undefined = $state(), nah: HTMLCanvasElement | undefined = $state();
  const seg = $derived(360 / felder.length);
  const je = $derived(zapfenJe(felder.length)), abstand = $derived(seg / je);

  /** Zunge im Gesamtbild stellen (Ausschlag p in Einheiten), für den Finger-Dreh ohne Compositor-Bahn. */
  function zungeStellen(p: number) {
    if (zeiger) zeiger.style.transform = `rotate(${-p * K_FUSS}deg)`;
    if (spitze) spitze.style.transform = `rotate(${-p * K_SPITZE}deg)`;
  }

  // ---- Nahsicht: Ausschnitt um die Zungenspitze, 100 × 50 Einheiten des Rades, Radmitte bei (0, 0) ----
  const NAH_B = 100, NAH_H = 50, NAH_Y0 = -219;
  /** `alpha` < 1: Teilbild für Bewegungsunschärfe (mehrere Teilbilder übereinander ergeben den Mittelwert, wie eine Kamera mit Belichtungszeit). */
  function zeichneNah(a: number, p: number, alpha = 1, ziel: HTMLCanvasElement | undefined = nah) {
    const c = ziel?.getContext('2d');
    if (!c || !ziel || ziel.width < 8) return;
    const bw = ziel.width, k = bw / NAH_B, rad = (g: number) => g * GRAD;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = alpha;
    c.fillStyle = '#2A2118'; c.fillRect(0, 0, bw, ziel.height);
    c.setTransform(k, 0, 0, k, bw / 2, -NAH_Y0 * k);
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, 0, 202, 0, 7); c.fill();
    c.fillStyle = '#E9B23C'; c.beginPath(); c.arc(0, 0, 196, 0, 7); c.fill();
    // Felder und Stifte drehen mit dem Rad; nur der Teil nahe am Zeiger wird gezeichnet
    c.save(); c.rotate(rad(a));
    c.lineJoin = 'round'; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (let i = 0; i < felder.length; i++) {
      const mitte = ((i * seg + seg / 2 + a + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(mitte) > seg / 2 + 22) continue;
      const f = felder[i]!;
      c.fillStyle = f.farbe; c.strokeStyle = '#2A2118'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, rad(i * seg - 90), rad((i + 1) * seg - 90)); c.closePath(); c.fill(); c.stroke();
      // Beschriftung in der Nahsicht quer zum Rand, unter den Stiften (im Gesamtbild läuft sie zur Mitte; hier wäre sie außerhalb des Ausschnitts)
      const beschr = f.text, breite = 2 * 177 * Math.sin(rad(seg / 2)) * 0.82;
      c.save(); c.rotate(rad(i * seg + seg / 2)); c.translate(0, -176.5); c.textAlign = 'center';
      c.font = '900 12px system-ui, sans-serif'; const m = c.measureText(beschr).width;
      if (m > breite) c.font = `900 ${12 * breite / m}px system-ui, sans-serif`;
      c.fillStyle = f.schrift; c.fillText(beschr, 0, 0); c.restore();
    }
    for (let i = 0; i < felder.length * je; i++) {
      const g = i * abstand, d = ((g + a + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(d) > 24) continue;
      const x = GEO.ZAPFEN_KREIS * Math.sin(rad(g)), y = -GEO.ZAPFEN_KREIS * Math.cos(rad(g));
      c.fillStyle = '#FFF6D8'; c.strokeStyle = '#2A2118'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, i % je === 0 ? GEO.ZAPFEN_GROSS : GEO.ZAPFEN_KLEIN, 0, 7); c.fill(); c.stroke();
    }
    c.restore();
    // Zunge: dünnes rotes Blatt, am Halter eingespannt, genau die Kurve, mit der die Physik rechnet (gleiche Dicke, gleiche Biegung)
    const N = 14, links: number[] = [], rechts: number[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, [x, y] = zungenPunkt(p, s), [x2, y2] = zungenPunkt(p, Math.min(1, s + 0.01)), [x1, y1] = zungenPunkt(p, Math.max(0, s - 0.01));
      const tx = x2 - x1, ty = y2 - y1, tl = Math.hypot(tx, ty) || 1, h = blattHalb(s);
      links.push(x + (ty / tl) * h, y - (tx / tl) * h); rechts.push(x - (ty / tl) * h, y + (tx / tl) * h); // ± Normale
    }
    const bahn = (v: number[], dx0: number, dy0: number) => { for (let i = 0; i < v.length; i += 2) c.lineTo(v[i]! + dx0, v[i + 1]! + dy0); };
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.moveTo(links[0]! + 0.9, links[1]! + 0.9); bahn(links, 0.9, 0.9);
    for (let i = rechts.length - 2; i >= 0; i -= 2) c.lineTo(rechts[i]! + 0.9, rechts[i + 1]! + 0.9);
    c.closePath(); c.fill();
    c.fillStyle = '#E0262A'; c.beginPath(); c.moveTo(links[0]!, links[1]!); bahn(links, 0, 0);
    for (let i = rechts.length - 2; i >= 0; i -= 2) c.lineTo(rechts[i]!, rechts[i + 1]!);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(links[0]! + 0.4, links[1]!); for (let i = 2; i < links.length; i += 2) c.lineTo(links[i]! + 0.4, links[i + 1]!); c.stroke();
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, -213, 5, 0, 7); c.fill(); c.fillStyle = '#C9C2B4'; c.beginPath(); c.arc(0, -213, 1.8, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
  /** Bewegungsunschärfe: jedes Teilbild erst vollständig in einen Puffer malen, dann gemittelt auf das Ziel legen (wie eine Belichtung) */
  let puffer: HTMLCanvasElement | null = null;
  /** So viele Teilbilder, dass die Zapfen höchstens 5 Einheiten auseinander liegen (sonst sieht man Einzelbilder statt Wischen); 6 bis 16 */
  const teilbilder = (grad: number) => Math.max(6, Math.min(16, Math.ceil(grad * GRAD * GEO.ZAPFEN_KREIS / 5)));
  function nahUnscharf(proben: (readonly [number, number])[], ziel: HTMLCanvasElement | undefined = nah) {
    if (!ziel) return;
    if (!puffer) puffer = document.createElement('canvas');
    if (puffer.width !== ziel.width || puffer.height !== ziel.height) { puffer.width = ziel.width; puffer.height = ziel.height; }
    const c = ziel.getContext('2d')!;
    proben.forEach(([a, p], q) => { zeichneNah(a, p, 1, puffer!); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 / (q + 1); c.drawImage(puffer!, 0, 0); });
    c.globalAlpha = 1;
  }
  function nahGroesse() {
    if (!nah) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(nah.clientWidth * dpr);
    if (w < 8) return;
    nah.width = w; nah.height = Math.round(w * NAH_H / NAH_B);
    zeichneNah(winkel, zungeRest);
  }
  $effect(() => {
    if (!nah) return;
    felder; // Felder gewechselt (neues Rätsel): neu zeichnen
    nahGroesse();
    const o = new ResizeObserver(() => { if (!dreht) nahGroesse(); });
    o.observe(nah);
    return () => o.disconnect();
  });

  let letzte = $state.raw<{ bahn: Awaited<ReturnType<typeof bahnAsync>>; w0: number } | null>(null), video: VideoAufnahme | null = null;
  /**
   * Klang eines Zapfens wie am echten Rad (Nutzer 20.12.: „wann entsteht das Geräusch?“): Das Klack entsteht beim Abschnalzen, wenn der
   * Zapfen unter der Zungenspitze durch ist und sich die Biegung schlagartig entlädt – lauter, je stärker die Zunge gebogen war.
   * Das Anlegen ist bei langsamem Rad lautlos (Gummi legt sich weich an), erst bei schnellem Rad ein leises, helles Tick. Zurückweichen
   * ohne Abschnalzen bleibt still (kommt gar nicht als Ereignis). Gibt zurück, ob ein Klack gespielt wurde.
   */
  function klangAnschlag(art: 'stift' | 'schnapp', v: number, biegung: number): boolean {
    if (art === 'schnapp') { spieleKlang('zapfen', Math.min(0.95, 0.3 + 0.65 * biegung ** 0.8), 0.97 + Math.random() * 0.05); return true; }
    if (v > 600) spieleKlang('zapfen', Math.min(0.32, 0.1 + v / 14000), 1.35);
    return false;
  }
  const KF = 4, LATENZ = 0.08; // Compositor-Stützstellen: jede KF-te der Bahn (240/s, Zungenwerte gemittelt); LATENZ: Rechenzeit der Bahn, die das Rad überbrückt
  /**
   * Dreht mit Anfangsgeschwindigkeit `omega` (Grad/s, im Uhrzeigersinn) aus der aktuellen Lage. Die Bahn kommt aus der Physik
   * (physik.ts: Reibung, Stifte, Zunge an der Feder) und ist vorab gerechnet; hier wird sie nur abgespielt (Scheibe und Zunge als
   * Compositor-Animation), Klang und Haptik folgen der Radgeschwindigkeit je Zapfen. Während die Bahn gerechnet wird, dreht das Rad
   * mit dem Schwung des Fingers weiter (kein Stocken beim Loslassen); die Bahn beginnt dann dort, wo das Rad nach LATENZ wäre.
   * Mit `ziel` endet die Bahn auf diesem Feld (Schwung wird dafür leicht angepasst, Zufallsrad). Gibt das Feld zurück, auf dem das Rad steht.
   */
  export async function drehen(omega: number, ziel?: { feld: number; innen: number }): Promise<number> {
    if (!scheibe) return 0;
    dreht = true;
    tonBereit();
    const w0 = winkel, t0 = performance.now();
    let bruecke = true;
    const schiebe = () => { if (bruecke && scheibe) { scheibe.style.transform = `rotate(${w0 + omega * (performance.now() - t0) / 1000}deg)`; requestAnimationFrame(schiebe); } };
    schiebe();
    const bahn = await bahnAsync(felder.length, w0 + omega * LATENZ, omega, zungeRest, ziel);
    const bisher = Math.max(0, performance.now() - t0 - LATENZ * 1000);
    bruecke = false;
    letzte = { bahn, w0: w0 + omega * LATENZ };
    const n = bahn.winkel.length, dauerMs = (n - 1) / TAKT * 1000;
    const kw: Keyframe[] = [], kz: Keyframe[] = [], ks: Keyframe[] = [], m = Math.floor((n - 1) / KF);
    for (let j = 0; j <= m; j++) {
      const i = j * KF, offset = i / (n - 1);
      let p = 0, c = 0; for (let q = i; q < Math.min(n, i + KF); q++) { p += bahn.zunge[q]!; c++; }
      p /= c;
      kw.push({ offset, transform: `rotate(${bahn.winkel[i]}deg)` });
      kz.push({ offset, transform: `rotate(${-p * K_FUSS}deg)` });
      ks.push({ offset, transform: `rotate(${-p * K_SPITZE}deg)` });
    }
    // Letzte Stützstelle immer genau am Ende (offset 1): fehlt sie, rechnet der Browser im letzten Stück zur Ausgangslage zurück und das
    // Rad springt beim Stehenbleiben einmal in seine Lage (Nutzer 20.12.)
    if (kw.at(-1)!.offset !== 1) {
      const pe = bahn.zunge[n - 1]!;
      kw.push({ offset: 1, transform: `rotate(${bahn.winkel[n - 1]}deg)` });
      kz.push({ offset: 1, transform: `rotate(${-pe * K_FUSS}deg)` });
      ks.push({ offset: 1, transform: `rotate(${-pe * K_SPITZE}deg)` });
    }
    const dauer = still() ? Math.min(dauerMs, 1200) : dauerMs;
    const opt = { duration: dauer, easing: 'linear', fill: 'forwards' as const };
    const aw = scheibe.animate(kw, opt), az = zeiger?.animate(kz, opt), as = spitze?.animate(ks, opt);
    for (const an of [aw, az, as]) if (an) an.currentTime = Math.min(bisher, dauer - 1); // so weit ist das Rad während der Rechnung schon gelaufen
    let k = 0, aktiv = true, vorher = performance.now(), langsamster = 0, uebersprungen = 0, vibr = 0;
    while (k < bahn.anschlaege.length && bahn.anschlaege[k]!.t * 1000 < bisher * dauerMs / dauer) k++; // in der Überbrückung Vergangenes nicht nachspielen
    const statistik0 = { ...zapfenStatistik }, lauf = radLaufStarten();
    const horch = () => {
      if (!aktiv) return;
      const jetzt = performance.now();
      langsamster = Math.max(langsamster, jetzt - vorher); vorher = jetzt;
      const ms = Number(aw.currentTime ?? 0), t = ms / dauer * dauerMs / 1000;
      // Stockt ein Bild, sind auf einmal viele Anschläge fällig: nur die letzten drei werden gespielt, sonst entsteht ein Stoß aus Dutzenden Tönen
      let faellig = 0;
      while (k + faellig < bahn.anschlaege.length && bahn.anschlaege[k + faellig]!.t <= t) faellig++;
      if (faellig > 3) { uebersprungen += faellig - 3; k += faellig - 3; }
      while (k < bahn.anschlaege.length && bahn.anschlaege[k]!.t <= t) {
        const a = bahn.anschlaege[k]!, v = Math.abs(a.v);
        if (klangAnschlag(a.art, v, a.b ?? 0) && jetzt - vibr > 45) { vibr = jetzt; vibriere(Math.round(4 + 8 * (a.b ?? 0))); }
        k++;
      }
      // Nahsicht: Radwinkel und Zungenausschlag zur aktuellen Zeit. Bei schnellem Rad mehrere Teilbilder über 1/60 s gemittelt (Bewegungsunschärfe),
      // denn 80 Zapfen je Sekunde kann kein Auge einzeln sehen und ein Einzelbild würde nur flackern.
      const probe = (tt: number) => {
        const x = Math.min(n - 1.001, Math.max(0, tt * TAKT)), i0 = Math.floor(x), f = x - i0;
        return [bahn.winkel[i0]! + (bahn.winkel[i0 + 1]! - bahn.winkel[i0]!) * f, bahn.zunge[i0]! + (bahn.zunge[i0 + 1]! - bahn.zunge[i0]!) * f] as const;
      };
      const [a1, p1] = probe(t), [a0] = probe(Math.max(0, t - 1 / 60)), tempo = (a1 - a0) * 60;
      lauf?.setze(tempo);
      if (tempo < 200) zeichneNah(a1, p1);
      else { const n = teilbilder(Math.abs(a1 - a0)); nahUnscharf(Array.from({ length: n }, (_, q) => probe(Math.max(0, t - (1 / 60) * (n - 1 - q) / (n - 1))))); }
      requestAnimationFrame(horch);
    };
    requestAnimationFrame(horch);
    const ende = () => {
      aktiv = false; lauf?.stopp();
      const g = zapfenStatistik.gespielt - statistik0.gespielt, v = zapfenStatistik.verworfen - statistik0.verworfen;
      protokolliere(name, 'ton', `spin field=${bahn.feld} omega=${Math.round(omega)} hits=${bahn.anschlaege.length} played=${g} dropped=${v} skipped=${uebersprungen} bridgeMs=${Math.round(bisher)} longestFrameMs=${Math.round(langsamster)} audio=${tonZustand()}`);
    };
    return aw.finished.then(() => {
      ende(); winkel = bahn.winkel[n - 1]! % 360; // genau die letzte gezeigte Lage
      zungeRest = bahn.zunge[n - 1]!;
      // Steht das Rad mit gebogener Zunge an einem Zapfen, bleibt die Zunge gebogen (Pose festschreiben, nicht zurückspringen lassen)
      try { aw.commitStyles(); az?.commitStyles(); as?.commitStyles(); aw.cancel(); az?.cancel(); as?.cancel(); } catch { /* Element weg */ }
      scheibe!.style.transform = `rotate(${winkel}deg)`; dreht = false;
      zeichneNah(winkel, zungeRest);
      onaufnahme?.();
      return bahn.feld;
    }, () => { ende(); dreht = false; return bahn.feld; });
  }

  // ---- Aufnahme der letzten Drehung (wie bei Vier gewinnt): eine Leinwand außerhalb des Bildschirms zeigt Rad und Nahsicht, die Bahn wird
  // genau so abgespielt wie gerechnet; die Datei bleibt auf dem Gerät. ----
  const VB = 720, VH = 360;
  function zeichneGanz(c: CanvasRenderingContext2D, a: number, p: number) {
    const k = (VB / 2 - 30) / 202, rad = (g: number) => g * GRAD;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2A2118'; c.fillRect(0, 0, VB, VB);
    c.setTransform(k, 0, 0, k, VB / 2, VB / 2 + 6);
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, 0, 202, 0, 7); c.fill();
    c.fillStyle = '#E9B23C'; c.beginPath(); c.arc(0, 0, 196, 0, 7); c.fill();
    c.save(); c.rotate(rad(a)); c.lineJoin = 'round'; c.textBaseline = 'middle';
    for (let i = 0; i < felder.length; i++) {
      const f = felder[i]!;
      c.fillStyle = f.farbe; c.strokeStyle = '#2A2118'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, rad(i * seg - 90), rad((i + 1) * seg - 90)); c.closePath(); c.fill(); c.stroke();
      c.save(); c.rotate(rad(i * seg + seg / 2)); c.translate(0, -(R - 10)); c.rotate(Math.PI / 2); c.textAlign = 'left';
      c.fillStyle = f.schrift; c.font = `900 ${f.groesse}px system-ui, sans-serif`; c.fillText(f.text, 0, 0); c.restore();
    }
    for (let i = 0; i < felder.length * je; i++) {
      const g = i * abstand, x = GEO.ZAPFEN_KREIS * Math.sin(rad(g)), y = -GEO.ZAPFEN_KREIS * Math.cos(rad(g));
      c.fillStyle = '#FFF6D8'; c.strokeStyle = '#2A2118'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, i % je === 0 ? GEO.ZAPFEN_GROSS : GEO.ZAPFEN_KLEIN, 0, 7); c.fill(); c.stroke();
    }
    c.restore();
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fill();
    // Zunge als dünnes Blatt, Spitze nach unten, biegt mit p
    c.strokeStyle = '#E0262A'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 10; i++) { const [x, y] = zungenPunkt(p, i / 10); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, -213, 5, 0, 7); c.fill();
  }
  /** Lage (Radwinkel, Zungenausschlag) der letzten Bahn zur Zeit tt (linear zwischen den Stützstellen) */
  function lageBei(tt: number): readonly [number, number] {
    const b = letzte!.bahn, n = b.winkel.length, x = Math.min(n - 1.001, Math.max(0, tt * TAKT)), i0 = Math.floor(x), f = x - i0;
    return [b.winkel[i0]! + (b.winkel[i0 + 1]! - b.winkel[i0]!) * f, b.zunge[i0]! + (b.zunge[i0 + 1]! - b.zunge[i0]!) * f];
  }
  /** Nahsicht zur Zeit tt; `fenster` > 0: Belichtungszeit (Bahnsekunden) für Bewegungsunschärfe, 0 = scharfes Standbild */
  function nahBei(tt: number, fenster: number, ziel: HTMLCanvasElement | undefined = nah) {
    const [a, p] = lageBei(tt), [a0] = lageBei(Math.max(0, tt - fenster));
    if (!fenster || Math.abs(a - a0) / fenster < 200) { zeichneNah(a, p, 1, ziel); return; } // langsamer als 200 Grad/s: scharf
    const n = teilbilder(Math.abs(a - a0));
    nahUnscharf(Array.from({ length: n }, (_, q) => lageBei(Math.max(0, tt - fenster * (n - 1 - q) / (n - 1)))), ziel);
  }
  /** Ob es eine Drehung zum Ansehen gibt */
  export const aufnehmbar = () => !!letzte && !dreht;
  /** Letzte Drehung als Video speichern (Tempo wie gewählt, Zeitlupe also als Zeitlupe; zweiter Aufruf beendet). Gibt zurück, ob aufgenommen wird. */
  export function aufnehmen(fertig?: () => void, tempo = 1): boolean {
    if (video) { video.stopp(); return false; }
    if (!letzte || dreht) return false;
    const ganz = document.createElement('canvas'); ganz.width = VB; ganz.height = VB + VH;
    const na = document.createElement('canvas'); na.width = VB; na.height = VH;
    const c = ganz.getContext('2d')!, dauer = (letzte.bahn.winkel.length - 1) / TAKT;
    const bild = (tt: number) => { const [a, p] = lageBei(tt); zeichneGanz(c, a, p); nahBei(tt, tempo < 1 ? 1 / 2000 : 1 / 60, na); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(na, 0, VB); };
    bild(0);
    video = new VideoAufnahme(ganz, tempo < 1 ? `fasan-${name}-zeitlupe` : `fasan-${name}-drehung`, () => { video = null; videoLaeuft = false; fertig?.(); });
    videoLaeuft = true;
    const t0 = performance.now();
    const schritt = (jetzt: number) => {
      if (!video) return;
      const tt = (jetzt - t0) / 1000 * tempo;
      bild(Math.min(tt, dauer));
      if (tt > dauer + 1.2 * tempo) { video.stopp(); return; }
      requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
    return true;
  }

  // ---- Wiederholung (wie Vier gewinnt): die letzte Drehung in der App ansehen, abspielen, Zapfen für Zapfen vor und zurück, Zeitlupe,
  // Standbild, Video. Es wird dieselbe Bahn gezeigt, die gerechnet und gespielt wurde. ----
  let wieder = $state(false), wT = $state(0), wLaeuft = $state(false), wTempo = $state(1), videoLaeuft = $state(false);
  const wDauer = $derived(wieder && letzte ? (letzte.bahn.winkel.length - 1) / TAKT : 0);
  const wSchnapp = $derived(wieder && letzte ? letzte.bahn.anschlaege.filter((x) => x.art === 'schnapp').map((x) => x.t) : []);
  const wNr = $derived(wSchnapp.filter((x) => x <= wT + 1e-6).length);
  function wZeige(fenster = 0) {
    if (!letzte) return;
    const [a, p] = lageBei(wT);
    if (scheibe) scheibe.style.transform = `rotate(${a}deg)`;
    zungeStellen(p); nahBei(wT, fenster);
  }
  /** Wiederholung öffnen (am Anfang der Drehung, angehalten) */
  export function wiederholung(): boolean {
    if (!letzte || dreht) return false;
    wieder = true; wT = 0; wLaeuft = false; wTempo = 1; wZeige();
    return true;
  }
  function wSchliessen() {
    wLaeuft = false; wieder = false;
    if (scheibe) scheibe.style.transform = `rotate(${winkel}deg)`;
    zungeStellen(zungeRest); zeichneNah(winkel, zungeRest);
    onwiederende?.();
  }
  function wSetze(tt: number) { wLaeuft = false; wT = Math.max(0, Math.min(wDauer, tt)); wZeige(); }
  /** Zum nächsten (+1) oder vorigen (−1) Abschnalzen der Zunge; ohne weitere: ein Bild (1/60 s) */
  function wSchritt(r: number) {
    const ziel = r > 0 ? wSchnapp.find((x) => x > wT + 1e-6) : [...wSchnapp].reverse().find((x) => x < wT - 1e-6);
    wSetze(ziel ?? wT + r / 60);
  }
  $effect(() => {
    if (!wLaeuft) return;
    let vorher = performance.now(), id = 0;
    const geraeusch = radLaufStarten();
    const lauf = (jetzt: number) => {
      const alt = wT;
      wT = Math.min(wDauer, wT + (jetzt - vorher) / 1000 * wTempo); vorher = jetzt;
      // Klang wie beim echten Drehen: jedes Abschnalzen, das in diesem Bild lag (höchstens drei, sonst Stoß)
      const ton = letzte!.bahn.anschlaege.filter((x) => x.t > alt && x.t <= wT).slice(-3);
      for (const x of ton) klangAnschlag(x.art, Math.abs(x.v), x.b ?? 0);
      { const [a1] = lageBei(wT), [a0] = lageBei(Math.max(0, wT - 1 / 60)); geraeusch?.setze((a1 - a0) * 60 * wTempo); }
      wZeige(wTempo < 1 ? 1 / 2000 : 1 / 60); // Zeitlupe wie eine Hochgeschwindigkeitskamera: kurze Belichtung, die Zunge bleibt scharf
      if (wT >= wDauer) { wLaeuft = false; wZeige(); return; }
      id = requestAnimationFrame(lauf);
    };
    id = requestAnimationFrame(lauf);
    return () => { cancelAnimationFrame(id); geraeusch?.stopp(); };
  });
  async function wStandbild() {
    if (!letzte) return;
    const ganz = document.createElement('canvas'); ganz.width = VB; ganz.height = VB + VH;
    const na = document.createElement('canvas'); na.width = VB; na.height = VH;
    const c = ganz.getContext('2d')!, [a, p] = lageBei(wT);
    zeichneGanz(c, a, p); zeichneNah(a, p, 1, na); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(na, 0, VB);
    await standbild(ganz, `fasan-${name}-${Math.round(wT * 1000)}ms`);
  }
  const zeit = (x: number) => t('gr.w.sekunden', zahl(x, 2));
  const zeitlupe = () => { wTempo = wTempo === 1 ? 0.125 : 1; };

  // ---- Finger: Das Rad folgt 1:1, die Geschwindigkeit der letzten 100 ms beim Loslassen ist der Schwung ----
  // Die Zunge rechnet dabei mit derselben Klasse wie die Bahn (physik.ts): Zapfen drücken sie, sie rutscht ab, schnalzt und schwingt nach.
  type Zieh = { lauf: ReturnType<typeof radLaufStarten>; id: number; x: number; y: number; mx: number; my: number; gr: number; t0: number; w: number; proben: { t: number; w: number }[]; bewegt: number; z: Zunge; a: number; rt: number; schleife: number };
  let zieh: Zieh | null = null;
  const winkelVon = (z: Zieh, e: PointerEvent) => Math.atan2(e.clientX - z.mx, -(e.clientY - z.my)) / GRAD;
  const lage = () => { if (scheibe) scheibe.style.transform = `rotate(${winkel}deg)`; };
  /** Je Bild: Zunge um den Radweg seit dem letzten Bild weiterrechnen (in kleinen Schritten, kein Zapfen wird übersprungen) und zeichnen. */
  function ziehSchleife(jetzt: number) {
    const z = zieh;
    if (!z) return;
    const dt = Math.min(0.05, Math.max(0.001, (jetzt - z.rt) / 1000)), d = winkel - z.a, w = d / dt;
    const n = Math.max(1, Math.ceil(Math.abs(d) / SCHRITT_GRAD), Math.ceil(dt * 960));
    for (let i = 1; i <= n; i++) {
      const e = z.z.schritt(dt / n, z.a + d * i / n, w);
      if (e.stift || e.schnapp) { if (klangAnschlag(e.schnapp ? 'schnapp' : 'stift', Math.abs(w), e.biegung)) vibriere(Math.round(4 + 8 * e.biegung)); }
    }
    z.a = winkel; z.rt = jetzt; z.lauf?.setze(w);
    zungeStellen(z.z.p); zeichneNah(winkel, z.z.p);
    z.schleife = requestAnimationFrame(ziehSchleife);
  }
  function runter(e: PointerEvent) {
    if (!wartet || dreht || !wurzel) return;
    const r = wurzel.getBoundingClientRect();
    zieh = { lauf: radLaufStarten(), id: e.pointerId, x: e.clientX, y: e.clientY, mx: r.left + r.width * 0.5, my: r.top + r.height * 0.5093, gr: r.width, t0: e.timeStamp, w: 0, proben: [], bewegt: 0, z: new Zunge(abstand, zungeRest, je), a: winkel, rt: performance.now(), schleife: 0 };
    zieh.w = winkelVon(zieh, e); zieh.proben.push({ t: e.timeStamp, w: winkel });
    try { wurzel.setPointerCapture(e.pointerId); } catch { /* Zeiger weg */ }
    tonBereit(); vibriere(6); // Rückmeldung: Rad ist gegriffen
    zieh.schleife = requestAnimationFrame(ziehSchleife);
  }
  function weiter(e: PointerEvent) {
    const z = zieh;
    if (!z || e.pointerId !== z.id || dreht) return;
    z.bewegt = Math.max(z.bewegt, Math.hypot(e.clientX - z.x, e.clientY - z.y));
    if (Math.hypot(e.clientX - z.mx, e.clientY - z.my) < z.gr * 0.08) { z.w = winkelVon(z, e); return; } // an der Nabe springt der Winkel: dort nicht mitdrehen
    // Alle gebündelten Zwischenpunkte des Fingers auswerten (glatter und genauer als nur der letzte)
    const punkte = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const q of punkte.length ? punkte : [e]) {
      const w = winkelVon(z, q);
      let d = w - z.w; if (d > 180) d -= 360; if (d < -180) d += 360;
      z.w = w; winkel += d;
      z.proben.push({ t: q.timeStamp, w: winkel });
    }
    while (z.proben.length > 2 && e.timeStamp - z.proben[0]!.t > 120) z.proben.shift();
    lage();
  }
  function hoch(e: PointerEvent) {
    const z = zieh;
    if (!z || e.pointerId !== z.id) return;
    zieh = null; cancelAnimationFrame(z.schleife); z.lauf?.stopp(); // ab hier übernimmt die Drehung ihr eigenes Laufgeräusch
    try { wurzel?.releasePointerCapture(e.pointerId); } catch { /* Zeiger weg */ }
    if (dreht || !wartet) return;
    const a = z.proben[0]!, b = z.proben[z.proben.length - 1]!, dt = b.t - a.t;
    zungeRest = z.z.p; // liegt gerade ein Zapfen an der Zunge, bleibt sie gebogen (die Bahn rechnet von dort weiter)
    if (z.bewegt < 8 && e.timeStamp - z.t0 < 400) { onschwung?.(TIPP_OMEGA); return; } // Tippen = Knopf
    if (e.timeStamp - b.t > 80 || dt < 8) { zeichneNah(winkel, z.z.p); onschwung?.(0); return; } // vor dem Loslassen angehalten: kein Schwung
    onschwung?.((b.w - a.w) / dt * 1000);
  }
  const pfad = (i: number) => {
    const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
    return `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`;
  };
</script>

<div class="radbuehne">
  <div class="rad spielflaeche" class:wartet bind:this={wurzel} role="button" tabindex={wartet ? 0 : -1} aria-label={t('gr.drehen')} aria-disabled={!wartet}
    onpointerdown={runter} onpointermove={weiter} onpointerup={hoch} onpointercancel={hoch}
    onkeydown={(e) => { if (wartet && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); onschwung?.(TIPP_OMEGA); } }}>
    <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true"><circle r="202" fill="#2A2118" /><circle r="196" fill="#E9B23C" /></svg>
    <div class="scheibe" bind:this={scheibe}>
      <svg viewBox="-205 -218 410 428" aria-hidden="true">
        {#each felder as f, i (i)}
          <path d={pfad(i)} fill={f.farbe} stroke="#2A2118" stroke-width="1.5" />
          <text transform="rotate({i * seg + seg / 2}) translate(0 -{R - 10}) rotate(90)" text-anchor="start" dominant-baseline="central"
            font-size={f.groesse} font-weight="900" letter-spacing={f.sperren ? 0.5 : 0} fill={f.schrift}>{f.text}</text>
        {/each}
        <!-- Zapfen: an den Feldgrenzen und dazwischen (zapfenJe je Feld), wie am echten Rad -->
        {#each { length: felder.length * je } as _, i (i)}<circle cx={(R + 2) * Math.cos((i * abstand - 90) * Math.PI / 180)} cy={(R + 2) * Math.sin((i * abstand - 90) * Math.PI / 180)} r={i % je === 0 ? 3.4 : 2.8} fill="#FFF6D8" stroke="#2A2118" stroke-width="1" />{/each}
      </svg>
    </div>
    <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true">
      <defs><radialGradient id="radglanz"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /></radialGradient></defs>
      <circle class="radglanz" r={R} fill="url(#radglanz)" />
      <circle r="34" fill="#2A2118" /><circle r="28" fill="#E9B23C" /><circle r="10" fill="#2A2118" />
    </svg>
    <!-- Zunge: dünnes rotes Blatt, Fuß (am Halter eingespannt) und Spitze (Gelenk in der Mitte) als verschachtelte Ebenen -->
    <div class="zeiger" bind:this={zeiger}>
      <svg viewBox="-205 -218 410 428" aria-hidden="true"><path d="M-1.6 -213 L1.6 -213 L1.2 -202.6 L-1.2 -202.6 Z" fill="#E0262A" /></svg>
      <div class="spitze" bind:this={spitze}>
        <svg viewBox="-205 -218 410 428" aria-hidden="true"><path d="M-1.2 -203.4 L1.2 -203.4 L0.8 -193.6 Q0 -192.6 -0.8 -193.6 Z" fill="#E0262A" /></svg>
      </div>
      <svg viewBox="-205 -218 410 428" aria-hidden="true" class="halter"><circle cx="0" cy="-213" r="5" fill="#2A2118" /><circle cx="0" cy="-213" r="1.8" fill="#C9C2B4" /></svg>
    </div>
  </div>
  <canvas class="nahsicht" bind:this={nah} aria-hidden="true"></canvas>
  {#if wieder}
    <div class="wsteuer" role="toolbar" aria-label={t('gr.wiederholung')}>
      <span class="leise zahl">{zeit(wT)} / {zeit(wDauer)} · {t('gr.w.zapfen', wNr, wSchnapp.length)}</span>
      <input type="range" min="0" max={wDauer} step="0.001" value={wT} aria-label={t('gr.w.zeit')} oninput={(e) => wSetze(Number((e.currentTarget as HTMLInputElement).value))} />
      <div class="wknoepfe">
        <button onclick={() => wSetze(0)} aria-label={t('vier.zumAnfang')}>⏮</button>
        <button onclick={() => wSchritt(-1)} aria-label={t('gr.w.zurueck')}>◀︎</button>
        <button class="haupt" onclick={() => { if (wT >= wDauer) wT = 0; wLaeuft = !wLaeuft; if (!wLaeuft) wZeige(); }} aria-label={t(wLaeuft ? 'vier.anhalten' : 'vier.abspielen')}>{wLaeuft ? 'Ⅱ' : '▶'}</button>
        <button onclick={() => wSchritt(1)} aria-label={t('gr.w.vor')}>▶︎</button>
        <button class:an={wTempo < 1} onclick={zeitlupe} aria-pressed={wTempo < 1} aria-label={t('gr.w.zeitlupe')}>🐢</button>
        <button onclick={wStandbild} aria-label={t('arcade.standbildSpeichern')}>📷</button>
        <button onclick={() => aufnehmen(undefined, wTempo)} aria-label={t(videoLaeuft ? 'vier.videoAus' : 'vier.videoAn')}>{videoLaeuft ? '■' : '🎬'}</button>
        <button onclick={wSchliessen} aria-label={t('arcade.wiederholungSchliessen')}>✕</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .radbuehne { width: var(--rw, min(86vw, 58dvh, 440px)); display: grid; gap: 6px; }
  .rad { position: relative; width: 100%; aspect-ratio: 410 / 428; touch-action: none; user-select: none; -webkit-user-select: none; }
  .rad.wartet { cursor: grab; }
  .rad.wartet:active { cursor: grabbing; }
  .rad svg { width: 100%; height: 100%; display: block; }
  .lage, .scheibe, .zeiger { position: absolute; inset: 0; }
  /* fester Schatten unter dem Rad (wird nie neu gezeichnet): Kreis an der Lage des Rahmens */
  .rad::before { content: ''; position: absolute; left: 1.5%; right: 1.5%; top: 2.3%; aspect-ratio: 1; border-radius: 50%;
    box-shadow: 0 16px 28px rgb(0 0 0 / .35); }
  /* Drehpunkt der Scheibe = Radmitte: im viewBox (-205 -218 410 428) liegt (0,0) bei 50 % / 50,9 % */
  /* Die Scheibe ist rund: beim Drehen ragen die Ecken ihrer Fläche nicht über das Rad hinaus (sonst wird die Seite breiter) */
  .scheibe { transform-origin: 50% 50.93%; will-change: transform; clip-path: circle(49.5% at 50% 50.93%); }
  .zeiger { transform-origin: 50% 1.17%; pointer-events: none; will-change: transform; }
  .zeiger svg { position: absolute; inset: 0; }
  .spitze { position: absolute; inset: 0; transform-origin: 50% 3.50%; will-change: transform; }
  .wsteuer { display: grid; gap: 4px; width: 100%; }
  .wsteuer .zahl { font-size: 14px; text-align: center; }
  .wsteuer input { width: 100%; accent-color: var(--akzent); }
  .wknoepfe { display: flex; gap: 4px; }
  .wknoepfe button { flex: 1; min-width: 0; height: var(--ziel); border: 0; border-radius: var(--r1); background: var(--flaeche2); color: var(--text); font-size: 16px; cursor: pointer; }
  .wknoepfe button:active { filter: brightness(.9); }
  .wknoepfe .haupt, .wknoepfe .an { background: var(--akzent); color: var(--auf-akzent); }
  /* Nahsicht oben, das große Rad unten beim Finger (Fasan-Regel: Bedienung unten; Nutzer 21.12.) */
  .nahsicht { order: -1; display: block; width: 100%; aspect-ratio: 100 / 50; border-radius: 8px; background: #2A2118; }
</style>
