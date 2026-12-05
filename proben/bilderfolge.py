# Bildfolge eines Wechsels als Kontaktbogen (/tmp/fl-'+B+'.png) und Liste der Bildänderungen. python3 bilderfolge.py <weg> <selektor>
import sys,glob,subprocess,os
hier=os.path.dirname(os.path.abspath(__file__)); B=os.environ.get('FASAN_BROWSER','chromium')
subprocess.run(['python3',hier+'/flackern.py',*sys.argv[1:]],capture_output=True)
from PIL import Image, ImageChops, ImageStat
fs=sorted(glob.glob(f'/tmp/flackern-{B}/f*.png'))
im=[Image.open(f).convert('RGB') for f in fs]
mk=next(k for k,i in enumerate(im) if (lambda p: p[0]>200 and p[1]<80 and p[2]>200)(i.getpixel((2,2))))
d=[ImageStat.Stat(ImageChops.difference(im[k],im[k-1]).convert('L')).mean[0] for k in range(1,len(im))]
s=next(k+1 for k in range(mk+1,len(d)) if d[k]>0.3)
print('Bildänderungen ab Tipp:',[round(x,1) for x in d[s-1:s+24] if x>0.05])
sel=im[s-1:s+15]
o=Image.new('RGB',(8*200,2*433),'white')
for i,x in enumerate(sel): o.paste(x.resize((195,422)),((i%8)*200,(i//8)*433))
o.save('/tmp/fl-'+B+'.png')
