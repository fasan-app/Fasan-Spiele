# SPDX-License-Identifier: MPL-2.0
# Klangwerkstatt Fasan Spiele: physikalisch angelehnte Klaenge, offline berechnet. Keine fremden Aufnahmen.
import numpy as np, os, subprocess, shutil, json
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR=48000
R=np.random.default_rng(2026)
def n_(s): return int(s*SR)
def filt(x,typ,f,o=2): return sosfilt(butter(o,f,typ,fs=SR,output='sos'),x)
def mix(dur,*ev):
    y=np.zeros(n_(dur))
    for t,x in ev:
        i=n_(t); m=min(len(x),len(y)-i)
        if m>0:
            z=x[:m].copy(); q=min(m//4,n_(.02)); z[-q:]*=np.linspace(1,0,q)**2; y[i:i+m]+=z  # nie abrupt enden
    return y
def u(a,b): return R.uniform(a,b)

# --- Schlag: Kontaktkraft (weiche Halbwelle, Dauer = Haerte) regt Eigenschwingungen an
def puls(tc):
    m=max(3,n_(tc)); p=np.sin(np.pi*np.arange(m)/m)**1.5; return p/p.sum()
def moden(f,tau,a,dur):
    t=np.arange(n_(dur))/SR; y=np.zeros_like(t)
    for fi,ti,ai in zip(f,tau,a):
        if 30<fi<19000: y+=ai*np.exp(-t/ti)*np.sin(2*np.pi*fi*t)
    return y
def platte(f0,seite,eta,pos=None,dur=.35,fmax=9000,tief=.0,neig=.5):
    """Holzplatte: Moden m,n mit Verlustfaktor eta; Anregung haengt vom Auftreffpunkt ab."""
    px,py=pos or (u(.2,.45),u(.2,.45)); f=[];ta=[];a=[]
    for m in range(1,14):
        for k in range(1,14):
            fr=f0*(m*m+seite*k*k)/(1+seite)*u(.985,1.015)
            if fr>fmax: continue
            f.append(fr); ta.append(1/(np.pi*fr*eta+55)) # Auflage bedaempft auch tiefe Moden
            a.append(np.sin(m*np.pi*px)*np.sin(k*np.pi*py)*(f0/fr)**neig*fr*fr/(fr*fr+850**2)) # tiefe Moden strahlen kaum ab
    return moden(f,ta,a,dur)
def schlag(koerper,tc): return fftconvolve(koerper,puls(tc))[:len(koerper)]
def norm(x): return x/(np.abs(x).max()+1e-12)
def stein(f,eta,dur=.12,verh=(1,1.58,2.24,2.92,3.7)):
    fr=[f*v*u(.98,1.02) for v in verh]
    return moden(fr,[1/(np.pi*x*eta) for x in fr],[1/(1+i*.6) for i in range(len(fr))],dur)
def rausch(dur): return R.standard_normal(n_(dur))
def huell(dur,an,ab):
    t=np.arange(n_(dur))/SR; return np.minimum(1,t/an)*np.exp(-np.maximum(0,t-an)/ab)
def koernig(dur,dichte):
    """Reibung: viele winzige Haftabrisse statt gleichmaessigem Rauschen"""
    m=n_(dur); x=np.zeros(m); k=R.poisson(dichte*dur); x[R.integers(0,m,k)]=R.normal(0,1,k)*R.exponential(1,k); return x

# --- Raum: wenige fruehe Reflexionen plus kurzer, nach oben gedaempfter Nachhall, stereo
def raum(x,t60=.28,anteil=.10,vor=.006,hell=5000,dur=None):
    m=n_(t60*1.1); aus=[]
    t=np.arange(m)/SR
    lang=np.concatenate([x,np.zeros(m)])
    for s in range(2):
        ir=filt(R.standard_normal(m),'lowpass',hell,1)*np.exp(-6.9*t/t60)*np.minimum(1,t/.004)
        ir/=np.sqrt((ir**2).sum())
        for _ in range(5): ir[n_(u(.002,.022))]+=u(-.35,.35)
        h=fftconvolve(np.concatenate([np.zeros(n_(vor)),ir]),x)[:len(lang)]
        aus.append(lang+anteil*h*2)
    y=np.stack(aus,1)
    # Ende sauber ausblenden, Stille kappen
    e=np.abs(y).max(1); last=np.nonzero(e>e.max()*.0012)[0][-1]; y=y[:last+1]
    f=min(len(y)//3,n_(.03)); y[-f:]*=np.linspace(1,0,f)[:,None]**2
    return y

# ================= Holz, Stein, Wuerfel, Karte =================
def brett(weich=False,f0=230): return norm(platte(f0,1.7,.032 if not weich else .06,dur=.3))
def setzen(art):
    if art=='A':   # Buchenstein auf Holzbrett, setzt leicht verkantet auf (zweiter Kontakt)
        g=lambda v,tc: v*(.9*norm(schlag(brett(),tc))+.35*norm(schlag(np.pad(stein(u(1500,1700),.035),(0,n_(.18))),tc)))
        return mix(.35,(0,g(1,.0005)),(u(.014,.022),g(u(.25,.4),.0006)),(u(.034,.044),g(u(.06,.12),.0007)))
    if art=='B':   # schwerer Stein mit Filzboden: dunkel, satt
        return mix(.35,(0,norm(schlag(brett(True,190),.0013))),(.001,.16*filt(rausch(.05),'bandpass',[700,2600])*huell(.05,.002,.012)),(u(.02,.028),.2*norm(schlag(brett(True,190),.003))))
    g=lambda v: v*(.8*norm(schlag(np.pad(stein(u(2500,2800),.012),(0,n_(.18))),.00035))+.75*norm(schlag(norm(platte(310,1.5,.022,dur=.3)),.0006)))
    return mix(.35,(0,g(1)),(u(.011,.017),g(u(.18,.3))),(u(.024,.03),g(u(.05,.1)))) # Go-Stein auf massivem Brett
def aufprall(art):
    if art=='A': # Figur schlaegt Figur (hell, hohl), Figur kippt und rollt aus
        k=lambda v:v*norm(schlag(np.pad(stein(u(1150,1300),.02),(0,n_(.1))),.0006))
        ev=[(0,k(1)),(.004,.7*setzen('A'))]; t=.10
        for i in range(5): ev.append((t,.42*.68**i*setzen('A'))); t+=.085*.8**i*u(.9,1.1)
        return mix(.8,*ev)
    if art=='B': # schwerer Aufschlag mit zwei Rueckprallern
        w=norm(schlag(platte(120,1.6,.045,dur=.45,neig=.35),.0009))
        return mix(.8,(0,w),(0,.5*setzen('A')),(.115,.36*setzen('A')),(.18,.16*setzen('A')),(.215,.07*setzen('A')))
    s=setzen('C'); return mix(.7,(0,s),(.05,.55*setzen('C')),(.128,.3*setzen('C')),(.172,.15*setzen('C')),(.198,.07*setzen('C')))
def wurf(art):
    def treff(v):
        w=norm(schlag(np.pad(stein(u(3400,5200),.02,.06),(0,n_(.2))),.0003))
        if art=='B': b=norm(schlag(brett(True,260),.0011)); return v*(.22*w[:len(b)]+.8*b[:len(w)])
        b=norm(schlag(platte(u(240,270),1.7,.035,dur=.26),.0006)); return v*(.5*w[:len(b)]+.8*b[:len(w)])
    ev=[]
    start=0
    if art=='C': # erst im Lederbecher geschuettelt
        becher=lambda v:v*(.5*norm(schlag(np.pad(stein(u(3300,5000),.03,.05),(0,n_(.05))),.0004))+.8*norm(schlag(stein(u(520,680),.09,.1),.0012)))
        for k in range(4):
            for _ in range(R.integers(3,6)): ev.append((k*.125+abs(R.normal(0,.016)),becher(u(.2,.6))))
        start=.66
    for d in range(2):  # zwei Wuerfel, jeder mit eigener Sprungbahn
        t=start+d*u(.02,.05); v=1.; dt=u(.13,.16)
        while v>.05:
            ev.append((t,treff(v)))
            for _ in range(R.integers(0,3)): ev.append((t+u(.004,.02),treff(v*u(.15,.45)))) # Kanten nachklappern
            t+=dt*u(.85,1.15); dt*=.72; v*=.66
            if dt<.018: dt=u(.02,.03); v*=.75
    return mix(start+1.1,*ev)
def karte(art):
    gl=lambda d,l,h,ab: filt(koernig(d,26000)+.4*rausch(d),'bandpass',[l,h])*ab
    if art=='A': # ueber den Filz gezogen und abgelegt
        d=.13; t=np.linspace(0,1,n_(d)); z=norm(gl(d,1200,7500,np.sin(np.pi*t**1.6)**1.3))
        p=norm(filt(rausch(.06),'bandpass',[500,4200])*huell(.06,.0008,.007)); b=norm(schlag(brett(True,210),.0025))
        return mix(.4,(0,.42*z),(.118,.8*p),(.118,.5*b))
    if art=='B': # knackig geschnippt: Karte biegt sich und schnellt
        s=norm(moden([u(900,1000),u(2300,2500),u(4100,4500)],[.006,.004,.003],[1,.8,.6],.05)+.9*filt(rausch(.05),'bandpass',[1500,9000])*huell(.05,.0003,.004))
        d=.07; t=np.linspace(0,1,n_(d)); return mix(.35,(0,.9*s),(.006,.22*norm(gl(d,2500,9000,(1-t)**2))),(.075,.45*norm(filt(rausch(.05),'bandpass',[400,3000])*huell(.05,.001,.008))))
    d=.09; t=np.linspace(0,1,n_(d)) # sanft hingelegt, Luft entweicht
    return mix(.35,(0,.35*norm(gl(d,700,4000,np.sin(np.pi*t)**2))),(.07,.8*norm(filt(rausch(.09),'bandpass',[250,1800])*huell(.09,.004,.014))),(.07,.35*norm(schlag(brett(True,180),.004))))

# ================= Bedienung =================
def plopp(f,g,tau,dur=.12):
    t=np.arange(n_(dur))/SR; fr=f*(1+g*np.exp(-t/.008)); return np.sin(2*np.pi*np.cumsum(fr)/SR)*np.exp(-t/tau)*np.minimum(1,t/.0012)
def taste(gross):
    """Mechanische Taste: Druckpunkt, Anschlag im Gehaeuse, leiser Rueckweg"""
    f=1 if gross else 1.45
    a=norm(moden([2900*f,4700*f,6800*f],[.0022,.0016,.001],[1,.7,.4],.03)); b=norm(schlag(moden([430*f,790*f,1250*f,2100*f],[.013,.010,.007,.004],[1,.8,.55,.3],.09),.0008))
    return mix(.18,(0,.22*a),(.007,b),(.062,.10*a+.12*b[:len(a)]))
def klick(art):
    if art=='A': return norm(schlag(stein(u(1350,1450),.05,.06),.0009))
    if art=='B': return plopp(u(840,880),.5,.011,.07)
    return taste(False)
def knopf(art):
    if art=='A': return mix(.2,(0,norm(schlag(stein(u(760,800),.05,.1),.0012))),(0,.5*norm(schlag(brett(True,260),.0018))))
    if art=='B': return mix(.2,(0,plopp(u(500,520),.7,.020)),(.045,.45*plopp(u(750,770),.4,.018)))
    return taste(True)
def stift(art):
    if art=='A': return zunge('A',.8)
    if art=='B': return zunge('B',.8)
    return norm(moden([u(2750,2850),5300,8100,11200],[.03,.018,.01,.006],[1,.7,.45,.25],.15))*.7+np.pad(norm(schlag(stein(900,.05,.08),.0006))*.5,(0,n_(.07)))

# ================= Gluecksrad =================
def zunge(art,s=1.):
    """Zunge wird gespannt, rutscht ab, schwingt als Kragarm (1 : 6,27 : 17,5) und prellt; Radscheibe antwortet."""
    if art=='A': f,et,rad,tc=u(205,215),.16,(170,.05),.0005   # Leder an Holzzapfen
    elif art=='B': f,et,rad,tc=u(330,345),.07,(260,.03),.00035 # straffer Kunststoff an Metallstift
    else: f,et,rad,tc=u(150,158),.12,(130,.05),.0007          # dicke Zunge, schweres Holzrad
    fr=np.array([1,6.27,17.55,34.4])*f
    arm=norm(moden(fr,1/(np.pi*fr*et*.55+60),[.12,1,.7,.35],.12))
    sch=norm(schlag(platte(rad[0],1.3,rad[1],dur=.12,neig=.3),tc))
    y=mix(.13,(0,.7*norm(schlag(arm,tc))+{'A':.75,'B':.4,'C':1.}[art]*sch),(u(.006,.009),.28*norm(schlag(arm,tc))))
    if art=='B': y+=mix(.13,(0,.16*moden([u(4200,4400),u(7100,7400)],[.012,.007],[1,.6],.12)))
    return s*y
def rad(art):
    D={'A':(330,5.6),'B':(360,6.2),'C':(280,6.4)}[art]; zapf=7.5; T=D[1]; ev=[]
    dt=1/2000; v=D[0]; w=0; t=0; k=1; vs=[]; reib=D[0]/T*.55
    while v>0 and t<9:
        vs.append(v); v-=(reib+v*.26)*dt; w+=v*dt; t+=dt
        if w>=k*zapf:
            q=v/D[0]; ev.append((t+u(-.0006,.0006),zunge(art,(.62+.38*q)*u(.88,1.08)))); k+=1
    y=mix(t+.5,*ev); vz=np.interp(np.arange(len(y))/SR,np.arange(len(vs))*dt,vs,right=0)/D[0]
    lager=filt(rausch(len(y)/SR+.001)[:len(y)],'bandpass',[180,620]); lager/=lager.std()
    phase=np.cumsum(vz*D[0])/SR/360*2*np.pi
    luft=filt(R.standard_normal(len(y)),'bandpass',[900,3500],1); luft/=luft.std()
    return y+.035*lager*vz*(1+.35*np.sin(phase))+.016*luft*vz**2

# ================= Instrumente =================
NAMEN={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'H':11}
def hz(s): 
    m=NAMEN[s[0]]+(1 if '#' in s else 0)-(1 if 'b' in s else 0)+12*(int(s[-1])+1); return 440*2**((m-69)/12)
def stab(f,verh,tau,amp,tc,dur,knock=.12):
    y=moden([f*v for v in verh],tau,amp,dur); y=schlag(y,tc)
    k=norm(filt(rausch(.03),'bandpass',[600,3500])*huell(.03,.0008,.005))*knock; y=y/np.abs(y).max(); y[:len(k)]+=k; return y
def marimba(f,dur=1.): return stab(f,(1,3.98,9.6),(.26*(440/f)**.5,.06,.02),(1,.22,.08),.0011,dur)
def kalimba(f,dur=1.4): return stab(f,(1,2.0,5.9,10.6),(.42,.18,.05,.02),(1,.10,.16,.06),.0006,dur,.10)
def vibra(f,dur=2.2):
    y=stab(f,(1,4.0,10.1),(.8,.22,.05),(1,.16,.05),.001,dur,.05); t=np.arange(len(y))/SR; return y*(1+.10*np.sin(2*np.pi*5*t))
def glocke(f,dur=2.): return stab(f,(1,1.003,2.756,5.404,8.93),(.62,.55,.25,.09,.04),(.88,.12,.30,.14,.05),.0004,dur,.05)
def klavier(f,dur=1.8,v=.6):
    t=np.arange(n_(dur))/SR; y=np.zeros_like(t); B=.0004*(f/440)**1.2
    for h in range(1,int(min(22,14000/f))+1):
        fh=f*h*np.sqrt(1+B*h*h); a=h**-(1.9-.8*v)*abs(np.sin(np.pi*h/7.6))+.02/h
        tau=1.1*(261/f)**.5/(1+.28*h)
        for c in (-.6,.1,.7):
            y+=a/3*np.sin(2*np.pi*fh*2**(c/1200)*t+u(0,.6))*(.75*np.exp(-t/(tau*.35))+.25*np.exp(-t/(tau*1.6)))
    y*=np.minimum(1,t/.0018); y=norm(y); k=norm(filt(rausch(.05),'bandpass',[150,1400])*huell(.05,.001,.010)); y[:len(k)]+=.10*k; return y
def blech(f,dur,v=1.):
    m=n_(dur+.18); t=np.arange(m)/SR; y=np.zeros(m)
    for _ in range(3): # drei Spieler, leicht verschieden
        an=u(.022,.034); e=np.minimum(1,t/an)*(.78+.22*np.exp(-t/.12))*np.where(t<dur,1,np.exp(-(t-dur)/.045))
        ph=2*np.pi*np.cumsum(f*2**((u(-5,5)-28*np.exp(-t/.018)+5*np.sin(2*np.pi*5.2*t+u(0,6))*np.clip((t-.25)/.3,0,1))/1200))/SR
        for h in range(1,int(min(20,12000/f))+1):
            y+=e**(1+.32*h)*h**-.55*np.exp(-((h*f-900)/2600)**2 if h*f>900 else 0)*np.sin(h*ph+u(0,6))
    return norm(y)*v
def streicher(f,dur,an=.25):
    m=n_(dur+.5); t=np.arange(m)/SR; y=np.zeros(m)
    for _ in range(6):
        ph=f*np.cumsum(2**((u(-7,7)+9*np.sin(2*np.pi*u(4.8,6)*t+u(0,6)))/1200))/SR+u(0,1)
        for h in range(1,int(min(16,8000/f))+1): y+=np.sin(2*np.pi*h*ph)/h**1.15
    y=filt(y,'lowpass',4200,1); return norm(y)*np.minimum(1,t/an)**1.5*np.where(t<dur,1,np.exp(-(t-dur)/.13))
def pauke(f,dur=1.2): return norm(schlag(moden([f,f*1.5,f*1.99,f*2.44,f*2.9,f*4.2],[.45,.35,.25,.16,.1,.04],[1,.8,.5,.35,.25,.2],dur),.0025))
def zupf(f,dur=.6):
    p=int(SR/f); x=R.uniform(-1,1,p); x=np.convolve(np.r_[x,x,x],np.ones(5)/5,'same')[p:2*p]; m=n_(dur); y=np.zeros(m); y[:p]=x
    for i in range(p,m,p):
        q=min(p,m-i); v=y[i-p:i]; y[i:i+q]=(.985*(.5*v+.25*np.roll(v,1)+.25*np.roll(v,-1)))[:q]
    return norm(y)*np.minimum(1,np.arange(m)/60)
def folge(dur,inst,noten,**k): return mix(dur,*[(t,v*inst(hz(n),**k)) for t,n,v in noten])

def dran(a):
    return folge(1.7,*{'A':(marimba,[(0,'G4',.8),(.13,'C5',1)]),'B':(klavier,[(0,'E4',.7),(.16,'A4',.9)]),'C':(kalimba,[(0,'D5',.8),(.12,'A5',.8)])}[a])
def erfolg(a):
    if a=='A': return folge(1.6,marimba,[(0,'C5',.8),(.085,'E5',.85),(.17,'G5',.9),(.255,'C6',1)])+.35*folge(1.6,glocke,[(.255,'C6',1)])
    if a=='B': return folge(2.2,klavier,[(0,'F4',.6),(0,'A4',.6),(.15,'C5',.7),(.15,'F5',.9)])
    return folge(2.4,kalimba,[(0,'G4',.7),(.1,'D5',.8),(.2,'H5',1),(.2,'G5',.5)])
def fanfare(a):
    if a=='A': # Blech mit Pauke: ta-ta-ta-taaa
        ak=lambda t,ns,d,v:[(t,v*blech(hz(n),d)) for n in ns]
        ev=ak(0,['G3','C4','E4'],.10,.55)+ak(.15,['G3','C4','E4'],.10,.55)+ak(.30,['G3','C4','E4'],.10,.6)+ak(.45,['A3','D4','F#4'],.26,.65)+ak(.80,['H3','D4','G4','H4'],1.0,.75)
        return mix(2.6,*ev,(0,.5*pauke(98)),(.45,.5*pauke(110)),(.80,1.*pauke(98)),(.80,.22*glocke(hz('G5'))))
    if a=='B': # Marimba, Zupfer, Glockenspiel: verspielt
        ev=[(i*.095,.8*marimba(hz(n))) for i,n in enumerate(['C5','E5','G5','C6','G5','C6','E6'])]
        ev+=[(t,.55*zupf(hz(n))) for t,n in [(0,'C3'),(.19,'G3'),(.38,'E3'),(.57,'G3')]]
        ev+=[(.76,.7*marimba(hz(n))) for n in ('C5','E5','G5')]+[(.76,.4*glocke(hz('C6'))),(.76,.6*zupf(hz('C3'),.9)),(.76,.35*pauke(131))]
        return mix(2.6,*ev)
    ev=[(0,.6*klavier(hz('F3'))),(0,.55*klavier(hz('C4'))),(0,.6*klavier(hz('A4'))),(.28,.6*klavier(hz('C5'))),(.42,.6*klavier(hz('D5')))]
    ev+=[(.62,.6*klavier(hz(n),2.4,.8)) for n in ('F2','C4','F4','A4','F5')]+[(.45,.26*streicher(hz(n),1.5,.35)) for n in ('F3','C4','A4','F5')]
    return mix(3.4,*ev) # Klavier mit Streichern: warm
def tafel(a):
    if a=='A': return folge(2,glocke,[(0,'E6',.9)])
    if a=='B': return mix(2,(0,.8*taste(True)),(.055,.6*vibra(hz('G5'),1.6)),(.055,.25*glocke(hz('G6'),1.4)))
    kl=norm(schlag(stein(620,.06,.1),.001)); return mix(1.2,(0,.5*kl),(.05,.85*kl),(.055,.4*marimba(hz('E5'),.9)))
def signal(a):
    if a=='A': return folge(2.8,vibra,[(0,'E5',.8),(.22,'C5',1)])
    if a=='B': return folge(2.6,glocke,[(0,'G5',.7),(.14,'C6',.8),(.28,'E6',.9)])
    return folge(2.4,marimba,[(0,'C5',.8),(.12,'C5',.8),(.24,'G5',1)])
def fehler(a):
    if a=='A': k=lambda f:norm(schlag(stein(f,.07,.16),.0007)); return mix(.5,(0,.9*k(410)),(.13,k(325)))
    if a=='B': return folge(1.2,klavier,[(0,'Eb4',.7),(.14,'C4',.9),(.14,'H3',.35)])*np.r_[np.ones(n_(.35)),np.exp(-np.arange(n_(1.2)-n_(.35))/SR/.12)]
    return mix(.6,(0,.9*np.tanh(2*plopp(440,.25,.05,.3))),(.12,np.tanh(2*plopp(330,.25,.08,.4))))

# Name: (Funktion, Aufnahmen je Variante, Raum, Zielpegel dB)
P={'rad':(rad,1,(.35,.10),-17),'holz':(setzen,4,(.22,.10),-16),'aufprall':(aufprall,3,(.28,.12),-15),'wuerfel':(wurf,3,(.28,.10),-17),'karte':(karte,4,(.2,.08),-20),
'klick':(klick,3,(.12,.04),-23),'knopf':(knopf,3,(.14,.05),-20),'stift':(stift,4,(.2,.08),-19),'dran':(dran,1,(.8,.10),-19),'erfolg':(erfolg,1,(1.,.12),-18),
'fanfare':(fanfare,1,(1.4,.15),-16),'tafel':(tafel,1,(.9,.10),-19),'signal':(signal,1,(1.1,.12),-18),'fehler':(fehler,1,(.3,.07),-19)}
def laut(y):  # lauteste 50 ms, wie das Ohr und ein Handylautsprecher sie gewichten (unter 350 Hz fast nichts)
    m=filt(y.mean(1),'highpass',350,2); e=np.convolve(m**2,np.ones(n_(.05))/n_(.05)); return 10*np.log10(e.max()+1e-12)
if __name__=='__main__':
    shutil.rmtree('aus',ignore_errors=True); os.makedirs('aus'); M=[]
    for name,(fn,k,(t60,ant),ziel) in P.items():
        for a in 'ABC':
            for i in range(k):
                y=raum(filt(fn(a),'highpass',70),t60,ant); y*=10**((ziel-laut(y))/20)
                sp=np.abs(y).max()
                if sp>.89: y=np.where(np.abs(y)>.6,np.sign(y)*(.6+.3*np.tanh((np.abs(y)-.6)/.3)),y)
                p=f'aus/{name}-{a}{i+1}'; wavfile.write(p+'.wav',SR,(y*32767).astype(np.int16))
                subprocess.run(['ffmpeg','-v','error','-y','-i',p+'.wav','-c:a','libmp3lame','-b:a','112k',p+'.mp3'],check=True)
                S=np.abs(np.fft.rfft(y.mean(1)))**2; F=np.fft.rfftfreq(len(y),1/SR)
                if i==0: M.append((name+a,round(len(y)/SR,2),round(float(sp),2),round(float(laut(y)),1),int((S*F).sum()/S.sum()),round(float(S[F>350].sum()/S.sum()),2),bool(np.isfinite(y).all())))
    print('name dauer spitze(vor) laut schwerpunktHz anteil>350Hz ok'); [print(*m) for m in M]
