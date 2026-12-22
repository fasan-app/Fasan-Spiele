# SPDX-License-Identifier: MPL-2.0
# Misst die Grundtoene der VSCO-2-CE-Aufnahmen (CC0); Dateinamen sind je Instrument um Oktaven versetzt.
import numpy as np,json,os,subprocess
from scipy.signal import resample_poly
W='/home/claude/vsco/v/'
def lade(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',W+p,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).astype(float)
def f0(x,sr=48000):
    x=x/abs(x).max(); i=int(np.nonzero(abs(x)>.05)[0][0]); s=x[i+int(.05*sr):i+int(.35*sr)]; s=s[:len(s)//4*4]
    if len(s)<4000: s=x[i:i+int(.2*sr)]
    s=resample_poly(s-s.mean(),1,4); r=sr/4; n=len(s); F=np.fft.rfft(s*np.hanning(n),4*n); a=np.fft.irfft(abs(F)**2); a/=a[0]
    lo,hi=int(r/2600),min(int(r/40),n-2); w=a[:hi+1]/(1-np.arange(hi+1)/n*.5); k=lo
    while k<hi and w[k]>0: k+=1
    k0=max(k,lo); m=w[k0:hi].max(); j=k0
    while not (w[j]>=.88*m and w[j]>=w[j-1] and w[j]>=w[j+1]): j+=1
    d=(w[j-1]-w[j+1])/(2*(w[j-1]-2*w[j]+w[j+1])); return r/(j+d)
if __name__=='__main__':
    A={}
    for p in open('/home/claude/vsco/wahl.txt').read().split('\n'):
        if not p: continue
        try: f=f0(lade(p)); A[p]=f
        except Exception as e: print('?',p,e)
    json.dump(A,open('noten.json','w'))
    N='C C# D D# E F F# G G# A A# H'.split()
    letzt=''
    for p,f in A.items():
        g='/'.join(p.split('/')[:-1]); m=69+12*np.log2(f/440); r=round(m)
        if g!=letzt: print('\n##',g); letzt=g
        print(p.split('/')[-1][-24:-4],'→%s%d%+d'%(N[r%12],r//12-1,round((m-r)*100)),end=' | ')
