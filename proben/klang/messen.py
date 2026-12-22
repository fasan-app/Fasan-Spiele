import numpy as np,subprocess,glob
from scipy.signal import butter,sosfilt,find_peaks
def lade(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).astype(float)
def analyse(p):
    x=lade(p); sr=48000; x=x/abs(x).max()
    h=sosfilt(butter(2,1500,'highpass',fs=sr,output='sos'),x); w=int(.0012*sr); e=np.sqrt(np.convolve(h*h,np.ones(w)/w,'same'))
    d=np.maximum(0,np.diff(np.log(e+.004),prepend=np.log(.004))); d=np.convolve(d,np.ones(96),'same')
    pk,_=find_peaks(d,height=.9,distance=int(.006*sr)); a=[e[i:i+240].max() for i in pk]
    S=abs(np.fft.rfft(x))**2;F=np.fft.rfftfreq(len(x),1/sr); band=[(0,350),(350,1000),(1000,2000),(2000,4000),(4000,8000),(8000,16000)]
    print(p.split('/')[-1],'%.2fs'%(len(x)/sr),'n',len(pk),'IOI ms',[int(v) for v in np.diff(pk)/sr*1000],'dB',[int(20*np.log10(v/max(a))) for v in a]); print('   Baender %',[round(100*S[(F>=l)&(F<h2)].sum()/S.sum()) for l,h2 in band],'Schwerpunkt',int((S*F).sum()/S.sum()))
if __name__=='__main__':
    import sys
    for p in sys.argv[1:]: analyse(p)
