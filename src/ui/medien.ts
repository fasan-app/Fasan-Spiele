// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Standbild und Video aus einer Leinwand, nur lokal: Die Datei wird auf dem Gerät gespeichert oder über das Teilen-Menü
// des Geräts weitergegeben (der Mensch entscheidet). Nichts wird hochgeladen. Video per MediaRecorder (MP4, wo möglich, sonst WebM). MPL-2.0

function herunterladen(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Speichert die Leinwand als PNG. Auf Handys öffnet sich, wenn möglich, das Teilen-Menü (dort: „Bild sichern“). */
export async function standbild(leinwand: HTMLCanvasElement, name: string): Promise<void> {
  const blob = await new Promise<Blob | null>((ok) => leinwand.toBlob(ok, 'image/png'));
  if (!blob) return;
  const datei = new File([blob], `${name}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (matchMedia('(pointer: coarse)').matches && nav.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return; } catch { /* abgebrochen: als Datei speichern */ }
  }
  herunterladen(blob, datei.name);
}

const FORMATE = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export class VideoAufnahme {
  private rec: MediaRecorder | null = null;
  private teile: Blob[] = [];
  constructor(leinwand: HTMLCanvasElement, private name: string, private fertig: () => void) {
    const typ = typeof MediaRecorder !== 'undefined' ? FORMATE.find((f) => MediaRecorder.isTypeSupported(f)) : undefined;
    if (!typ || !leinwand.captureStream) { fertig(); return; }
    this.rec = new MediaRecorder(leinwand.captureStream(60), { mimeType: typ, videoBitsPerSecond: 6_000_000 });
    this.rec.ondataavailable = (e) => { if (e.data.size) this.teile.push(e.data); };
    this.rec.onstop = () => {
      const blob = new Blob(this.teile, { type: typ.split(';')[0] });
      herunterladen(blob, `${this.name}.${typ.includes('mp4') ? 'mp4' : 'webm'}`);
      this.fertig();
    };
    this.rec.start(500);
  }
  stopp(): void { if (this.rec?.state === 'recording') this.rec.stop(); }
}
