# SPDX-License-Identifier: MPL-2.0
# Runde 3: abgeleitet aus docs/recherche/2026-12-22-klangfamilie-psychoakustik.md, Wuerfel an echter Holzwuerfel-Aufnahme geeicht
import sys, os, shutil, numpy as np, synth as S
from synth import *
from runde2 import schreibe, ged
S.R=np.random.default_rng(311)
def u(a,b): return S.R.uniform(a,b)
def treffer(v):
    """Ein Kontakt eines kleinen Holzwuerfels: Ecke (hart, kurz) bis Flaeche (weicher); jeder Kontakt an anderer Stelle"""
    ecke=u(0,1); tc=.00012+.00022*ecke
    b=norm(schlag(platte(u(300,420),u(1.3,1.9),.028,(u(.08,.45),u(.08,.45)),.16,11000,neig=.12),tc))
    w=norm(schlag(np.pad(stein(u(1350,2900),.035,.05,(1,1.43,1.97,2.6)),(0,n_(.11))),tc)); m=min(len(b),len(w))
    t=norm(schlag(brett(),.0009))[:m]
    return v*(.5*b[:m]+u(.45,.85)*w[:m]+.22*t[:m])
def wurf3(a):
    # Zeitmuster wie gemessen: Abstaende 6-58 ms dicht und unregelmaessig, Pegel faellt nicht glatt, spaete Kontakte noch kraeftig
    ev=[(0,treffer(1))]; t=0; ende={'A':.55,'B':.85}[a]
    while t<ende:
        r=t/ende
        t+=float(np.clip(S.R.lognormal(np.log(.024 if a=='A' else .030),.62),.006,.085)) if u(0,1)>.13*(1-r) else u(.07,.11)
        gross=u(0,1)<.38-.12*r
        ev.append((t,treffer((10**(u(-6,-1)/20) if gross else 10**(u(-22,-10)/20))*(1-.55*r))))
    for k in range(2): t+=u(.05,.075); ev.append((t,treffer(.16-.07*k)))   # legt sich auf die Flaeche
    return mix(t+.3,*ev)
def schlaegel(f,dur=1.2,v=1.): # haerterer Schlaegel: gleiche Marimba, klarer Anschlag
    y=stab(f,(1,3.98,9.6),(.30*(440/f)**.5,.09,.03),(1,.34,.16),.0006,dur,.16); return v*y
def akk(t,ns,v,dur=1.5): return [(t+i*.008,v*schlaegel(hz(n),dur)) for i,n in enumerate(ns)]
def kurz(t,ns,v): return [(t+i*.004,v*schlaegel(hz(n),.5)*np.exp(-np.arange(n_(.5))/SR/.085)) for i,n in enumerate(ns)]
def vib(t,ns,v,dur=2.2): return [(t,v*vibra(hz(n),dur)) for n in ns]
def fanfare3(a):
    q=.17  # rund 6 Toene/s: oberes Ende des Bereichs, der als froehlich bewertet wurde
    if a=='A': # Mediantkadenz As-B-C: zwei geliehene Dur-Akkorde, dann Ankunft
        ev=kurz(0,['Ab3','C5','Eb5'],.6)+kurz(q,['C5','Ab5'],.6)+kurz(2*q,['Hb3','D5','F5'],.65)+kurz(3*q,['D5','Hb5'],.7)
        return mix(3.6,*ev,*akk(4.35*q,['C4','G4','E5','G5','C6'],.72,2),*vib(4.35*q,['C5','E5','G5'],.26),(4.35*q,.5*setzen('A')))
    if a=='B': # Auftakt kurz-kurz-kurz-lang, Dominante haelt, loest sich
        ev=kurz(0,['G4','D5'],.55)+kurz(q*.67,['G4','D5'],.55)+kurz(q*1.33,['G4','D5'],.6)+akk(q*2,['G3','H4','F5'],.6,.6)+kurz(q*3.7,['A4','D5','F5'],.55)+kurz(q*4.4,['H4','D5','G5'],.65)
        return mix(3.6,*ev,*akk(5.3*q,['C4','G4','E5','C6'],.75,2),*vib(5.3*q,['C5','G5','E5'],.26),(5.3*q,.5*setzen('A')),*[(5.3*q+.15+.09*i,.22*schlaegel(hz(n),1)) for i,n in enumerate(['E6','G6'])])
    # C: knapp und singend: Vorhalt (F) loest sich zur Terz (E), IV-V-I
    ev=kurz(0,['F3','A4','C5'],.6)+kurz(q,['C5','F5'],.6)+kurz(2*q,['G3','H4','G5'],.65)+kurz(3*q,['D5','A5'],.6)
    return mix(3.6,*ev,*akk(4*q,['C4','G4','F5','C6'],.7,1.8),(5.6*q,.75*schlaegel(hz('E5'),1.8)),*vib(5.6*q,['E5','G5','C5'],.26))
def tafel1(a):
    klapp=[(0,.22*treffer(1)),(.016,.10*treffer(1))]  # Taefelchen klappt um
    if a=='A': return mix(1.1,*klapp,(.012,.6*stab(hz('D6'),(1,4,10.1),(.28,.08,.02),(1,.2,.06),.0004,1.,.05)))
    if a=='B': return mix(1.1,*klapp,(.012,.45*stab(hz('C6'),(1,4,10.1),(.25,.07,.02),(1,.2,.06),.0004,1.,.05)),(.012,.4*stab(hz('G6'),(1,4),(.2,.05),(1,.15),.0004,1.,.03)))
    return mix(.9,*klapp,(.012,.7*schlaegel(hz('G5'),.8)))
def tafel3(a): # so, wie man es im Spiel hoert: drei Buchstaben nacheinander, gleiche Tonhoehe wie im Fernsehen
    return mix(1.7,*[(i*.26,tafel1(a)) for i in range(3)])
def tot(n,v=1.,d=.075): return v*schlaegel(hz(n),.6)*np.exp(-np.arange(n_(.6))/SR/d)
def fehler3(a):
    if a=='A': return mix(.9,(0,.75*tot('H4',d=.06)),(.14,.7*tot('F4',d=.12)),(.14,.5*tot('F#4',d=.12)))        # Tritonus abwaerts, endet rau
    if a=='B': return mix(.9,(0,.6*tot('A4',d=.05)),(.105,.6*tot('Ab4',d=.05)),(.21,.75*tot('G4',d=.12)),(.21,.45*tot('F#4',d=.12)))  # drei Halbtoene hinab
    return mix(.8,(0,.65*tot('C5',d=.07)),(0,.6*tot('H4',d=.07)),(.12,.75*tot('F#4',d=.13)))                      # Reibung, dann Abstieg
if __name__=='__main__':
    shutil.rmtree('aus4',ignore_errors=True); os.makedirs('aus4'); print('dauer spitze schwerpunkt >350Hz')
    PL={'wuerfel':(wurf3,4,'AB',(.22,.09),-20),'fanfare':(fanfare3,1,'ABC',(1.1,.12),-16),'tafel':(tafel3,1,'ABC',(.7,.09),-19),'fehler':(fehler3,1,'ABC',(.4,.07),-18)}
    for n,(fn,k,vs,(t,an),z) in PL.items():
        for a in vs:
            for i in range(k):
                m=schreibe(raum(filt(fn(a),'highpass',70),t,an),f'aus4/{n}-{a}{i+1}',z)
                if i==0: print(n+a,*m)
    # C = unveraenderte echte Aufnahme (CC0, Wuzzy), nur Pegel und derselbe kleine Raum
    from messen import lade
    for i,k in enumerate([1,4,2]): schreibe(raum(lade(f'/home/claude/fasan-spiele/src/ui/proben-klang/wurf-{k}.mp3'),.22,.05),f'aus4/wuerfel-C{i+1}',-20)
