# SPDX-License-Identifier: MPL-2.0
# Runde 2: vier offene Toene aus der Familie Holz + Schlagstaebe (Buche, Leder, Marimba, Vibrafon; C-Dur)
import synth as S, numpy as np, os, shutil, subprocess
from synth import *
S.R=np.random.default_rng(77); 
def u(a,b): return S.R.uniform(a,b)
def holzwuerfel(v,f=(900,1250),hell=1.):
    """Buchenwuerfel (kein Kunststoff) auf demselben Buchenbrett wie der Spielstein; schwacher Aufschlag = weicher, dumpfer"""
    tc=.0005+.0006*(1-v); k=norm(schlag(np.pad(stein(u(*f),.045,.09),(0,n_(.21))),tc)); b=norm(schlag(brett(),tc*1.1))
    return v*(.55*hell*k+.6*b)
def rollen(anzahl,dt0,q,vq,kipp):
    ev=[]
    for d in range(anzahl):
        t=d*u(.03,.06); v=1.-.15*d; dt=dt0*u(.92,1.08); f=(u(880,960),u(1080,1200))
        while dt>.03 and v>.05:   # Spruenge
            ev.append((t,holzwuerfel(v,f)))
            if u(0,1)<.55: ev.append((t+u(.007,.018),holzwuerfel(v*u(.2,.4),f)))
            t+=dt; dt*=q*u(.9,1.1); v*=vq*u(.92,1.05)
        for i in range(kipp):     # kippt ueber die letzten Kanten, wird langsamer statt schneller
            ev.append((t,holzwuerfel(max(.05,.26-.05*i),f,.7))); t+=.05+.022*i+u(0,.01)
    return mix(max(t for t,_ in ev)+.35,*ev)
def wurf2(a): return {'A':lambda:rollen(1,.17,.66,.6,3),'B':lambda:rollen(2,.17,.66,.58,2),'C':lambda:rollen(1,.12,.6,.5,2)}[a]()
def ged(f,d=.075,dur=.5): # abgedaempfter Stab: Schlegel bleibt liegen
    y=marimba(f,dur); return y*np.exp(-np.arange(len(y))/SR/d)
def wirbel(noten,t0,dauer,v): # Marimba-Wirbel, schwillt an
    ev=[];t=t0;i=0
    while t<t0+dauer: ev.append((t,v*(.35+.65*(t-t0)/dauer)*u(.9,1.05)*marimba(hz(noten[i%len(noten)])))); t+=.052*u(.93,1.07); i+=1
    return ev
def ak(t,ns,v,inst=marimba): return [(t+i*.012,v*inst(hz(n))) for i,n in enumerate(ns)]
def fanfare2(a):
    if a=='A': # Erfolgsmotiv, weitergefuehrt, Schlussakkord mit Vibrafon
        ev=[(i*.085,.8*marimba(hz(n))) for i,n in enumerate(['C5','E5','G5','C6'])]+[(.42,.8*marimba(hz('A5'))),(.55,.85*marimba(hz('H5')))]
        return mix(3,*ev,*ak(.72,['C4','G4','E5','C6'],.75),*ak(.72,['E5','G5','C6'],.33,vibra),(.72,.4*setzen('A')))
    if a=='B': # Rhythmus: kurz-kurz-kurz-lang, Holz schlaegt mit
        ev=[]
        for t,ns in ((0,['G4','C5']),(.12,['G4','C5']),(.24,['G4','C5']),(.36,['C5','E5']),(.60,['A4','F5'])): ev+=ak(t,ns,.65)+[(t,.35*setzen('A'))]
        return mix(3,*ev,*ak(.84,['C4','G4','C5','G5'],.75),*ak(.84,['E5','C6'],.35,vibra),(.84,.6*setzen('A')))
    return mix(3.2,*wirbel(['C4','G4','E5'],0,.75,.5),*ak(.80,['C4','G4','E5','C6'],.85),*ak(.80,['C5','E5','G5'],.35,vibra),*ak(1.0,['G5'],.3),*ak(1.12,['C6'],.35),(.80,.5*setzen('A')))
def tafel2(a):
    if a=='A': return mix(1.6,(0,.45*setzen('A')),(.02,.45*vibra(hz('C5'),1.4)))    # Taefelchen klappt um, Vibrafon klingt nach
    if a=='B': return mix(1.0,(0,.30*zunge('A')),(.045,.6*setzen('A')),(.05,.6*ged(hz('G5'),.16,.8)))
    return mix(1.1,(0,.75*marimba(hz('C5'),1.)),(.0,.3*marimba(hz('G5'),1.)),(0,.25*setzen('A')))
def fehler2(a): # Grundtoene ueber 350 Hz, sonst schluckt sie der Handylautsprecher
    if a=='A': return mix(.8,(0,.8*ged(hz('A4'),.06)),(.13,ged(hz('F4'),.09)),(.13,.25*setzen('A')))
    if a=='B': return mix(.7,(0,.7*ged(hz('F4'),.05)),(0,.4*setzen('A')),(.11,.7*ged(hz('F4'),.06)),(.11,.4*setzen('A')))
    return mix(.8,(0,.7*ged(hz('G4'),.10)),(0,.6*ged(hz('F#4'),.10)),(0,.45*setzen('A')))
P={'wuerfel':(wurf2,4,(.22,.10),-17),'fanfare':(fanfare2,1,(1.,.12),-16),'tafel':(tafel2,1,(.8,.10),-19),'fehler':(fehler2,1,(.4,.08),-18)}
def schreibe(y,p,ziel):
    y=y*10**((ziel-laut(y))/20); sp=np.abs(y).max(); y=np.where(np.abs(y)>.6,np.sign(y)*(.6+.3*np.tanh((np.abs(y)-.6)/.3)),y)
    wavfile.write(p+'.wav',SR,(y*32767).astype(np.int16)); subprocess.run(['ffmpeg','-v','error','-y','-i',p+'.wav','-c:a','libmp3lame','-b:a','112k',p+'.mp3'],check=True)
    s=np.abs(np.fft.rfft(y.mean(1)))**2; F=np.fft.rfftfreq(len(y),1/SR); return round(len(y)/SR,2),round(float(sp),2),int((s*F).sum()/s.sum()),round(float(s[F>350].sum()/s.sum()),2)
if __name__=='__main__':
    shutil.rmtree('aus2',ignore_errors=True); os.makedirs('aus2')
    for n,(fn,k,(t,an),z) in P.items():
        for a in 'ABC':
            for i in range(k):
                m=schreibe(raum(filt(fn(a),'highpass',70),t,an),f'aus2/{n}-{a}{i+1}',z)
                if i==0: print(n+a,*m)
