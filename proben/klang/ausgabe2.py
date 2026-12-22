# SPDX-License-Identifier: MPL-2.0
# Wuerfel und Tafel fuers Spiel. Wuerfel: echte Aufnahme (Wuzzy, CC0) an kraeftigen Kontakten geschnitten, damit jeder sichtbare Aufschlag
# genau seinen Klang samt natuerlichem Nachklappern bekommt. Aufruf: python3 ausgabe2.py <ziel> <quelle1.mp3> ...
import sys,numpy as np,messen
from synth import *
from runde2 import schreibe
import runde3
from scipy.signal import find_peaks
z=sys.argv[1]; k=0
for q in sys.argv[2:]:
    x=messen.lade(q); x=x/abs(x).max(); e=np.convolve(np.abs(filt(x,'highpass',900)),np.ones(48)/48,'same'); pk,_=find_peaks(e,height=e.max()*.38,distance=n_(.075))
    for i in pk:
        a=max(0,i-n_(.003)); s=x[a:a+n_(.21)].copy()
        if len(s)<n_(.12): continue
        s=np.pad(s,(0,max(0,n_(.21)-len(s)))); t=np.arange(len(s))/SR; s*=np.where(t<.09,1,np.exp(-(t-.09)/.03)); s[:48]*=np.linspace(0,1,48); s/=abs(s[:n_(.012)]).max()
        k+=1; print('wuerfel',k,schreibe(raum(s,.22,.05),f'{z}/wuerfel-{k}',-20))
print('tafel',schreibe(raum(filt(runde3.tafel1('A'),'highpass',70),.7,.09),f'{z}/tafel-1',-19))
