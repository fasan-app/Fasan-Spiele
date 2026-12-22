# SPDX-License-Identifier: MPL-2.0
# Runde 4: Fanfare und Fehler mit echten Instrumentenaufnahmen (VSCO 2 Community Edition, CC0, github.com/sgossner/VSCO-2-CE)
import json,re,os,shutil,numpy as np
from fractions import Fraction
from scipy.signal import resample_poly
from synth import hz,mix,raum,filt,n_,SR
from runde2 import schreibe
from noten import lade
M=json.load(open('noten.json')); NM=dict(zip('C C# D D# E F F# G G# A A# B'.split(),range(12)))
def bank(pfad,muster='',versatz=12):
    b=[]
    for p,f in M.items():
        if not p.startswith(pfad) or not re.search(muster,p): continue
        k=re.search(r'_([A-G]#?)(\d)[_.]',p.split('/')[-1])
        soll=NM[k[1]]+12*(int(k[2])+1)+versatz; ist=69+12*np.log2(f/440); c=ist-soll
        b.append((soll+(c if abs(c)<.6 else 0),p))
    return b
I={'marimba':bank('Percussion/Marimba/'),'glock':bank('Percussion/Glock/'),'xylo':bank('Percussion/Xylo/'),'harfe':bank('Strings/Harp/',versatz=0),'geige':bank('Strings/Violin Section/Pizz','_v2_'),'cello':bank('Strings/Cello Section/pizzT','_v2_'),
'bass':bank('Strings/Solo Contrabass/Pizz','_v1_'),'trp':bank('Brass/Trumpet/stac'),'trpL':bank('Brass/Trumpet/sus'),'horn':bank('Brass/F Horn/stac'),'hornL':bank('Brass/F Horn/sus'),'pos':bank('Brass/Tenor Trombone/stac'),'posL':bank('Brass/Tenor Trombone/sus'),'fagott':bank('Woodwinds/Bassoon/stac','_v2_'),'klar':bank('Woodwinds/Clarinet/stac','_v2_')}
P='Percussion/Timpani/Timpani'; I['pauke']=[(37.33,P+'3_Hit_v3_rr1_Sum.wav'),(42.63,P+'5_Hit_v3_rr1_Sum.wav')]
C={}
def ton(ins,note,v=1.,dur=None,aus=.06):
    m=69+12*np.log2(hz(note)/440); q,p=min(I[ins],key=lambda x:abs(x[0]-m))
    if (p,note) not in C:
        x=lade(p); x=x/abs(x).max(); i=int(np.nonzero(abs(x)>.03)[0][0]); x=x[max(0,i-n_(.004)):][:n_(4)]
        fr=Fraction(2**((q-m)/12)).limit_denominator(400); C[p,note]=resample_poly(x,fr.numerator,fr.denominator)
    y=C[p,note]*v
    if dur: # abdaempfen bzw. Ton beenden
        y=y[:n_(dur+aus*5)].copy(); t=np.arange(len(y))/SR; y*=np.where(t<dur,1,np.exp(-(t-dur)/aus))
    return y
def ak(t,ins,ns,v,dur=None,aus=.06,roll=0): return [(t+i*roll,ton(ins,n,v,dur,aus)) for i,n in enumerate(ns)]
def fanfare(a):
    if a=='A': # Schlagstaebe und Zupfer: I-IV-V-I, jede Harmonie zwei Toene, Bass zupft mit
        q=.165; ev=[]
        for i,(n1,n2,b,g) in enumerate([('E5','G5','C3',['G4','C5']),('A5','C6','F3',['A4','C5']),('H5','D6','G3',['H4','D5'])]):
            t=2*i*q; ev+=[(t,ton('marimba',n1,.62)),(t+q,ton('marimba',n2,.62)),(t,ton('cello',b,.6,.22))]+ak(t+q,'geige',g,.3,.12)
        t=6*q+.03; ev+=ak(t,'marimba',['C4','G4','E5','C6'],.6,roll=.012)+ak(t,'geige',['C5','E5','G5'],.34)+[(t,ton('cello','C3',.8)),(t,ton('glock','E6',.16)),(t+.14,ton('glock','G6',.13)),(t+.28,ton('glock','C7',.13))]
        return mix(3.2,*ev)
    if a=='B': # Blaeser und Pauke: kurz-kurz-kurz-lang, dann Schritt hinauf
        ev=[]; d=.125
        def satz(t,tr,ho,po,lang=0,v=1.):
            L='L' if lang else ''; dd=lang or .10
            return ak(t,'trp'+L,tr,.42*v,dd,.05)+ak(t,'horn'+L,ho,.34*v,dd,.06)+ak(t,'pos'+L,po,.36*v,dd,.06)
        for i in range(3): ev+=satz(i*d,['G4','C5'],['E4'],['C3','G3'],v=.8)
        ev+=satz(3*d,['C5','E5'],['G4'],['C3','G3'],.30)+satz(3*d+.40,['H4','D5'],['G4'],['G2','G3'],.13,.9)+satz(3*d+.60,['C5','E5','G5'],['E4','G4'],['C3','G3','C4'],.95,1.05)
        ev+=[(3*d,ton('pauke','C2',.35)),(3*d+.40,ton('pauke','G2',.35)),(3*d+.60,ton('pauke','C2',.6)),(3*d+.62,ton('glock','G6',.12))]
        return mix(3.2,*ev)
    ev=[];t=0 # Harfenlauf in den Schlussakkord
    lauf=['G3','C4','D4','E4','G4','A4','C5','D5','E5','G5','A5','C6','D6','E6']
    for i,n in enumerate(lauf): ev.append((t,ton('harfe',n,.35+.02*i))); t+=.062-.0022*i
    t+=.02; ev+=ak(t,'harfe',['C3','G3','E4','C5','G5'],.55,roll=.010)+ak(t,'marimba',['C4','G4','E5','C6'],.42)+ak(t,'hornL',['E4','G4'],.16,.9,.15)+[(t,ton('cello','C3',.6)),(t,ton('glock','G6',.14)),(t+.15,ton('glock','C7',.13))]
    return mix(3.4,*ev)
def fehler(a):
    if a=='A': return mix(1.,(0,ton('marimba','C5',.7,.05,.03)),(.15,ton('marimba','F#4',.85,.10,.05)),(.15,ton('xylo','F#5',.10,.03,.02)))  # Marimba, Hand auf dem Stab
    if a=='B': return mix(1.1,(0,ton('geige','A4',.8,.08,.04)),(.16,ton('geige','D#4',.8,.18,.06)),(.16,ton('cello','D#4',.6,.18,.06)))        # gezupft
    return mix(1.,(0,ton('fagott','C4',.7,.09,.03)),(.17,ton('fagott','F#3',.85,.17,.04)))                                                    # Fagott, augenzwinkernd
if __name__=='__main__':
    shutil.rmtree('aus5',ignore_errors=True); os.makedirs('aus5')
    for n,fn,(t,an),z in (('fanfare',fanfare,(1.1,.10),-16),('fehler',fehler,(.4,.07),-19)):
        for a in 'ABC': print(n+a,*schreibe(raum(filt(fn(a),'highpass',60),t,an),f'aus5/{n}-{a}1',z))
    for k,v in I.items(): print(k,sorted(round(x,1) for x,_ in v)[:14],end=' ')
