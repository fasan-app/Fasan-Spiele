# Flackerprüfung: nimmt einen Wechsel als Video auf (25 fps) und meldet Bilder, die weder dem Anfangs- noch dem Endbild ähneln
# und heller/dunkler „aufblitzen“. python3 flackern.py <weg> <selektor> [stil] [hell]
import sys,subprocess,glob,os,shutil
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
weg,sel=sys.argv[1],sys.argv[2]; stil=sys.argv[3] if len(sys.argv)>3 else 'ruhe'; hell=sys.argv[4] if len(sys.argv)>4 else 'dunkel'
B='http://127.0.0.1:8792/Fasan-Spiele/'; d='/tmp/flackern'; shutil.rmtree(d,True); os.makedirs(d)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx=br.new_context(viewport={'width':390,'height':844},record_video_dir=d,record_video_size={'width':390,'height':844},has_touch=True)
    pg=ctx.new_page(); pg.add_init_script(f"window.__fasanTest={{stil:'{stil}',hell:'{hell}'}}")
    pg.goto(B+weg); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('dialog[open]')?.close()"); pg.wait_for_timeout(300)
    pg.evaluate("(()=>{const m=document.createElement('div');m.id='marke';m.style.cssText='position:fixed;left:0;top:0;width:6px;height:6px;background:#f0f;z-index:99999';document.body.append(m)})()")
    pg.wait_for_timeout(400); pg.tap(sel); pg.wait_for_timeout(1500)
    ctx.close(); br.close()
v=glob.glob(d+'/*.webm')[0]
subprocess.run(['ffmpeg','-loglevel','error','-i',v,'-vf','fps=50',d+'/f%04d.png'])
fs=sorted(glob.glob(d+'/f*.png'))
im=[Image.open(f).convert('L') for f in fs]
hell_=[ImageStat.Stat(i).mean[0] for i in im]
# Bereich um den Klick: ab Bild mit deutlicher Änderung
diffs=[ImageStat.Stat(ImageChops.difference(im[k],im[k-1])).mean[0] for k in range(1,len(im))]
# Tipp-Zeitpunkt: Marke (magenta Punkt oben links) erscheint 400 ms vorher
rgb=[Image.open(f).convert('RGB') for f in fs]
mk=next(k for k,i in enumerate(rgb) if (lambda p: p[0]>200 and p[1]<80 and p[2]>200)(i.getpixel((2,2))))
start=next((k+1 for k in range(mk+1,len(diffs)) if diffs[k]>0.3),None)
if start is None: print('keine Änderung'); sys.exit()
a,b=im[max(0,start-1)],im[-1]
auff=[]
for k in range(start,len(im)):
    da=ImageStat.Stat(ImageChops.difference(im[k],a)).mean[0]; db=ImageStat.Stat(ImageChops.difference(im[k],b)).mean[0]; dab=ImageStat.Stat(ImageChops.difference(a,b)).mean[0]
    # Zwischenbild, das weiter von beiden entfernt ist als die beiden voneinander: falsches Zwischenbild
    if da>dab*1.1+1 and db>dab*0.3+1: auff.append((k,round(da,1),round(db,1),round(hell_[k],1)))
print('Bilder',len(im),'Wechsel ab',start,'Abstand Anfang/Ende',round(ImageStat.Stat(ImageChops.difference(a,b)).mean[0],1))
print('verdächtig:',auff[:12])
for k,*_ in auff[:3]: im[k].save(f'/tmp/flackern-{k}.png')
