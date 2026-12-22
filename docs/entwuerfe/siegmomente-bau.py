import base64,json,os
Q='/home/claude/fasan-spiele/src/ui/proben-klang/'
A={n:base64.b64encode(open(Q+n+'.mp3','rb').read()).decode() for n in ['fanfare-1','signal-1','aufprall-1','klick-1','klick-2','klick-3']+[f'holz-{i}' for i in (1,2,3,4)]}
h=r'''<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fasan Spiele Siegmomente</title>
<meta name="claude:search" content="Bewegte Entwürfe für Siegmomente in einer Spielesammlung: vier Fassungen am Brett, zwei für neue Rekorde und eine ruhige Niederlage. Antippen spielt Bild und Ton ab und merkt die Wahl.">
<style>:root{color-scheme:light dark;--w:#1f7a4d}body{font:15px system-ui;margin:0 auto;max-width:480px;padding:12px}h1{font-size:16px;margin:0 0 12px}h2{font-size:15px;margin:16px 0 2px}p{margin:0 0 8px;font-size:13px;opacity:.75}
canvas{display:block;width:100%;border-radius:12px;background:#F4F2EE}.z{display:grid;gap:8px;margin-top:8px}.z4{grid-template-columns:repeat(4,1fr) 44px}.z2{grid-template-columns:1fr 1fr 44px}
button{font:inherit;color:inherit;min-width:0;min-height:48px;padding:4px;border-radius:8px;border:1px solid #8886;background:#8881;touch-action:manipulation}b,small{display:block}small{font-size:12px;line-height:1.2}
button[aria-pressed=true]{background:var(--w);border-color:var(--w);color:#fff}.x[aria-pressed=true]{background:#b3382c;border-color:#b3382c}#k{width:100%;margin-top:16px}textarea{width:100%;box-sizing:border-box;margin-top:8px;font:14px system-ui}</style></head><body>
<h1>Antippen spielt ab und merkt die Wahl. ✗ = keiner gut.</h1>
<h2>Sieg am Brett</h2><p>Beispiel Vier in einer Reihe, im Takt des Harfenlaufs</p><canvas id="c1"></canvas><div class="z z4" id="z1"></div>
<h2>Neuer Rekord</h2><p>Für Arcade, Quiz, 2048, Messspiele</p><canvas id="c2"></canvas><div class="z z2" id="z2"></div>
<h2>Niederlage</h2><p>Heute rüttelt das Brett</p><canvas id="c3"></canvas><div class="z z2" id="z3"></div>
<button id="k">Auswahl kopieren</button><textarea id="a" rows="3" readonly aria-label="Auswahl"></textarea>
<script>
const TON=__TON__;
// ---------- Hilfen ----------
const kl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),weich=x=>{x=kl(x);return x*x*(3-2*x)},aus=x=>1-(1-kl(x))**3,mix=(a,b,t)=>a+(b-a)*t;
const SCHLAG=.688; // Schlussakkord der Fanfare
const O='#C2410C',B='#1D4E89',W=700,H=600;
const SPALTEN=['B','oB','Bo','OBoB'.slice(0,3)+'B','BOBo','OB','O']; // unten nach oben, o = Siegstein
const STEINE=[];SPALTEN.forEach((s,c)=>[...s].forEach((f,r)=>STEINE.push({c,r,f:f==='B'?B:O,sieg:f==='o'})));
const SIEG=STEINE.filter(s=>s.sieg).sort((a,b)=>a.c-b.c);
const mitte=s=>[s.c*100+50,(5-s.r)*100+50];
function kugel(g,x,y,r,f,licht=0,winkel=0){ // Licht oben links wie im Spiel; licht 0..1 leuchtet warm von innen
  g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill();
  if(licht>0){const w=g.createRadialGradient(x,y,0,x,y,r);w.addColorStop(0,`rgba(255,214,140,${.85*licht})`);w.addColorStop(.6,`rgba(255,170,80,${.45*licht})`);w.addColorStop(1,'rgba(255,150,60,0)');g.fillStyle=w;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  const lx=x-r*.3*Math.cos(winkel)-r*.4*Math.sin(winkel)*.6,ly=y-r*.4;const v=g.createRadialGradient(lx,ly,0,lx,ly,r*1.7);v.addColorStop(0,'rgba(255,255,255,.42)');v.addColorStop(.45,'rgba(255,255,255,.06)');v.addColorStop(.75,'rgba(0,0,0,.08)');v.addColorStop(1,'rgba(0,0,0,.3)');g.fillStyle=v;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
function brettform(g){g.beginPath();g.roundRect(0,0,W,H,28);for(let c=0;c<7;c++)for(let r=0;r<6;r++){g.moveTo(c*100+90,r*100+50);g.arc(c*100+50,r*100+50,40,0,7,true)}}
/** zustand(s) -> {weg,dy,licht,hoch,dunkel}; ueber(g) zeichnet zuletzt */
function brett(g,zustand,ueber,schieber=0,schein=-1){
  g.fillStyle='#F4F2EE';g.fillRect(-40,-40,W+80,H+160);g.fillStyle='#DDD6C9';g.beginPath();g.roundRect(0,0,W,H,28);g.fill();g.fillStyle='#F4F2EE';for(let c=0;c<7;c++)for(let r=0;r<6;r++){g.beginPath();g.arc(c*100+50,r*100+50,40,0,7);g.fill()}
  const Z=STEINE.map(s=>[s,zustand(s)]);
  for(const [s,z] of Z){if(z.hoch)continue;const [x,y]=mitte(s);const yy=y+(z.dy||0);if(yy>H+130)continue;kugel(g,x,yy,40,s.f,z.licht||0);if(z.dunkel){g.fillStyle=`rgba(28,24,20,${z.dunkel})`;g.beginPath();g.arc(x,yy,40.5,0,7);g.fill()}}
  g.fillStyle='#E4DED3';brettform(g);g.fill('evenodd');
  // Lochkante: oben Schatten, unten Licht
  g.lineWidth=3;for(let c=0;c<7;c++)for(let r=0;r<6;r++){const x=c*100+50,y=r*100+50;g.strokeStyle='rgba(60,45,25,.22)';g.beginPath();g.arc(x,y,41,Math.PI*1.05,Math.PI*1.95);g.stroke();g.strokeStyle='rgba(255,255,255,.3)';g.beginPath();g.arc(x,y,41,Math.PI*.1,Math.PI*.9);g.stroke()}
  if(schein>=0&&schein<=1){g.save();brettform(g);g.clip('evenodd');const x=mix(-300,W+300,schein),v=g.createLinearGradient(x-150,0,x+150,90);v.addColorStop(0,'rgba(255,240,205,0)');v.addColorStop(.5,'rgba(255,240,205,.75)');v.addColorStop(1,'rgba(255,240,205,0)');g.fillStyle=v;g.fillRect(0,0,W,H);g.restore()}
  // Schieber unten
  g.save();g.beginPath();g.rect(-40,H-7,W+80,20);g.clip();const sx=schieber*(W+60);g.fillStyle='rgba(0,0,0,.15)';g.fillRect(14+sx,H-2,W-28,9);g.fillStyle='#CFC6B5';g.beginPath();g.roundRect(10+sx,H-6,W-20,10,4);g.fill();g.restore();
  for(const [s,z] of Z){if(!z.hoch)continue;const [x,y]=mitte(s),h=z.hoch;g.save();g.filter=`blur(${2+h*9}px)`;g.fillStyle=`rgba(40,28,14,${.38-.12*h})`;g.beginPath();g.arc(x+4+h*20,y+6+h*28,40*(1+.05*h),0,7);g.fill();g.restore();kugel(g,x,y-h*8,40*(1+.17*h),s.f,z.licht||0,z.winkel||0)}
  ueber&&ueber(g)}
const ruhe=()=>({});
// ---------- Entwürfe: reine Funktionen der Zeit ----------
const fallend=STEINE.filter(s=>!s.sieg&&!STEINE.some(t=>t.sieg&&t.c===s.c&&t.r<s.r));
fallend.forEach(s=>{s.los=SCHLAG+.02+s.c*.028+s.r*.045;s.raus=s.los+Math.sqrt(2*((s.r+.9)*100)/5200)});
const E={
 '1A':{dauer:2.4,ton:[['fanfare-1',0,1]],bild(g,t){const i=s=>SIEG.indexOf(s);brett(g,s=>{if(!s.sieg)return{dunkel:.34*weich((t-.05)/.5)*(1-weich((t-1.5)/.7))};const a=weich((t-i(s)*.17)/.16),p=Math.exp(-Math.max(0,t-SCHLAG)*2.2);return{licht:a*(t<SCHLAG?.6:.38+.62*p)}},null,0,(t-SCHLAG)/.75)}},
 '1B':{dauer:2.4,ton:[['fanfare-1',0,1],['holz-1',1.52,.35],['holz-2',1.60,.35],['holz-3',1.68,.35],['holz-4',1.76,.45]],bild(g,t){brett(g,s=>{if(!s.sieg)return{dunkel:.30*weich(t/.5)*(1-weich((t-1.6)/.5))};const i=SIEG.indexOf(s),auf=aus((t-i*.17)/.30),ab=kl((t-1.34-i*.08)/.18),h=auf*(1-ab*ab);return{hoch:Math.max(.0001,h),winkel:auf*2.2*(1-ab),licht:.25*h+.35*Math.exp(-Math.abs(t-SCHLAG)*5)}})}},
 '1C':{dauer:2.4,ton:[['fanfare-1',0,1],...fallend.map((s,i)=>['holz-'+(i%4+1),s.raus,.42-.02*i])],bild(g,t){brett(g,s=>{if(s.sieg){const i=SIEG.indexOf(s);return{licht:.5*weich((t-i*.17)/.16)*(1-.5*weich((t-1.6)/.7))}}const u=t-s.los;return s.los&&u>0?{dy:.5*5200*u*u}:{}},null,aus((t-.42)/.28))}},
 '1D':{dauer:2.4,ton:[['fanfare-1',0,1],['klick-2',.67,.9]],bild(g,t){brett(g,s=>s.sieg?{}:{dunkel:.22*weich((t-.1)/.5)*(1-weich((t-1.7)/.6))},g=>{const [ax,ay]=mitte(SIEG[0]),[bx,by]=mitte(SIEG[3]),L=Math.hypot(bx-ax,by-ay),w=Math.atan2(by-ay,bx-ax),u=kl(t/.67),v=u<1?u*u*(2.2-1.2*u):1+.012*Math.exp(-(t-.67)*16)*Math.sin((t-.67)*70),n=L+52,vorn=mix(-26-n,0,v)+n-26+0;
   g.save();g.translate(ax,ay);g.rotate(w);g.beginPath();g.rect(-26,-40,n+40,90);g.clip();
   const x0=vorn-n;g.save();g.filter='blur(4px)';g.fillStyle='rgba(30,18,6,.42)';g.beginPath();g.roundRect(x0+4,-2,n,15,7);g.fill();g.restore();
   const m=g.createLinearGradient(0,-8,0,8);m.addColorStop(0,'#8E6A1F');m.addColorStop(.22,'#F6DE96');m.addColorStop(.38,'#FFF6D2');m.addColorStop(.55,'#D2A443');m.addColorStop(1,'#765313');g.fillStyle=m;g.beginPath();g.roundRect(x0,-8,n,16,8);g.fill();
   const q=(t-.72)/.6;if(q>0&&q<1){g.beginPath();g.roundRect(x0,-8,n,16,8);g.clip();const x=x0+q*n,s=g.createLinearGradient(x-55,0,x+55,0);s.addColorStop(0,'rgba(255,255,255,0)');s.addColorStop(.5,'rgba(255,255,255,.95)');s.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=s;g.fillRect(x0,-8,n,16)}
   g.restore()})}},
 '3A':{dauer:.9,ton:[['signal-1',0,1]],bild(g,t){const s=5*Math.max(0,1-t/.22),k=Math.floor(t/.037);g.save();g.translate(Math.sin(k*12.9)*s*1.9,Math.sin(k*7.3+1)*s*1.9);brett(g,ruhe);g.restore()}},
 '3B':{dauer:2.8,ton:[['signal-1',0,1]],bild(g,t){const a=weich(t/.55)*(1-.75*weich((t-1.6)/1));brett(g,s=>({dunkel:s.sieg?0:.45*a}),g=>{g.save();const v=g.createRadialGradient(330,330,120,350,300,620);v.addColorStop(0,'rgba(40,30,20,0)');v.addColorStop(1,`rgba(40,30,20,${.42*a})`);g.fillStyle=v;g.fillRect(-40,-40,W+80,H+90);g.restore()})}},
};
// Zählwerk
const ALT=1240,NEU=1387,STELLEN=4;
const zaehl=t=>mix(ALT,NEU,1-(1-kl(t/SCHLAG))**1.7);
E['2A']={dauer:2,ton:[['fanfare-1',0,1],...[.03,.10,.17,.25,.34,.45,.57].map((d,i)=>['klick-'+(i%3+1),d,.5]),['klick-1',SCHLAG,1]],bild(g,t){
  g.fillStyle='#F4F2EE';g.fillRect(0,0,W,300);const n=zaehl(t),bw=104,x0=W/2-STELLEN*bw/2,y0=62,h=150;
  g.save();g.shadowColor='rgba(50,35,15,.35)';g.shadowBlur=22;g.shadowOffsetY=9;const r=g.createLinearGradient(0,y0-18,0,y0+h+18);r.addColorStop(0,'#B98B56');r.addColorStop(1,'#8C6236');g.fillStyle=r;g.beginPath();g.roundRect(x0-20,y0-18,STELLEN*bw+40,h+36,18);g.fill();g.restore();
  for(let i=0;i<STELLEN;i++){const w=10**(STELLEN-1-i),q=n/w,z=Math.floor(q+1e-6),rest=q-z;let dreh=w===1?rest:kl((((n/(w/10))%10)-9));if(t>=SCHLAG)dreh=.05*Math.exp(-(t-SCHLAG)*14)*Math.cos((t-SCHLAG)*55)*(w===1?1:0);
    const x=x0+i*bw;g.save();g.beginPath();g.roundRect(x+4,y0,bw-8,h,8);g.clip();g.fillStyle='#FBF7EE';g.fillRect(x,y0,bw,h);g.font='700 104px ui-serif,Georgia,serif';g.textAlign='center';g.textBaseline='middle';
    for(let k=-1;k<=2;k++){const a=(k-dreh)*.92;if(Math.abs(a)>1.5)continue;g.save();g.translate(x+bw/2,y0+h/2-Math.sin(-a)*-h*.62*-1*-1);g.scale(1,Math.cos(a));g.fillStyle='#2A2118';g.fillText(String(((z+k)%10+10)%10),0,6);g.restore()}
    const v=g.createLinearGradient(0,y0,0,y0+h);v.addColorStop(0,'rgba(30,18,5,.72)');v.addColorStop(.28,'rgba(30,18,5,.08)');v.addColorStop(.46,'rgba(255,255,255,.22)');v.addColorStop(.72,'rgba(30,18,5,.08)');v.addColorStop(1,'rgba(30,18,5,.72)');g.fillStyle=v;g.fillRect(x,y0,bw,h);g.restore()}
  text(g,t)}};
function text(g,t){const a=weich((t-SCHLAG)/.3);g.font='600 30px system-ui';g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=`rgba(42,33,24,${.55*(1-a)})`;g.fillText('Bisher 1.240',W/2,284);g.fillStyle=`rgba(194,65,12,${a})`;g.fillText('Neuer Rekord',W/2,284)}
const maser=(()=>{const c=document.createElement('canvas');c.width=480;c.height=190;const g=c.getContext('2d');const v=g.createLinearGradient(0,0,0,190);v.addColorStop(0,'#C99B63');v.addColorStop(1,'#A87443');g.fillStyle=v;g.fillRect(0,0,480,190);let s=7;const z=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<70;i++){const y=z()*190,a=2+z()*7,p=z()*6;g.strokeStyle=`rgba(${z()<.6?'92,54,22':'236,200,150'},${.06+z()*.16})`;g.lineWidth=.6+z()*1.8;g.beginPath();for(let x=0;x<=480;x+=12)g.lineTo(x,y+Math.sin(x/95+p)*a+Math.sin(x/31+p)*1.2);g.stroke()}return c})();
E['2B']={dauer:2,ton:[['fanfare-1',0,1],['aufprall-1',SCHLAG-.005,.8]],bild(g,t){
  g.fillStyle='#F4F2EE';g.fillRect(0,0,W,300);const n=t-SCHLAG,st=n>0?.985+.015*(1-Math.exp(-n*14)*Math.cos(n*40)):1,x=110,y=44;g.save();g.translate(W/2,y+95);g.scale(st,st);g.translate(-W/2,-y-95);
  g.save();g.shadowColor='rgba(50,35,15,.4)';g.shadowBlur=n>0&&n<.12?12:24;g.shadowOffsetY=n>0&&n<.12?4:10;g.beginPath();g.roundRect(x,y,480,190,20);g.fillStyle='#A87443';g.fill();g.restore();g.save();g.beginPath();g.roundRect(x,y,480,190,20);g.clip();g.drawImage(maser,x,y);
  g.font='700 132px ui-serif,Georgia,serif';g.textAlign='center';g.textBaseline='middle';
  if(n>0){const cx=W/2,cy=y+101;g.fillStyle='rgba(255,226,178,.75)';g.fillText('1387',cx,cy+2.5);g.fillStyle='rgba(60,32,8,.75)';g.fillText('1387',cx,cy-2);const m=g.createLinearGradient(x,y,x+480,y+190);m.addColorStop(0,'#A87B25');m.addColorStop(.35,'#EBCB74');m.addColorStop(.5,'#C6983A');m.addColorStop(.75,'#F0D588');m.addColorStop(1,'#93691B');g.fillStyle=m;g.fillText('1387',cx,cy);
   const q=(n-.08)/.7;if(q>0&&q<1){const sx=mix(x-80,x+560,q),s=g.createLinearGradient(sx-60,0,sx+60,40);s.addColorStop(0,'rgba(255,255,255,0)');s.addColorStop(.5,'rgba(255,252,235,.95)');s.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=s;g.fillText('1387',cx,cy)}}
  g.restore();g.restore();
  if(n<.34){const u=kl((t-SCHLAG+.26)/.26),hoch=n<0?1-u*u:aus(n/.34),a=n<0?weich((t-.2)/.22):1-weich((n-.08)/.26);if(a>0){g.save();g.globalAlpha=a;const yy=y-hoch*150;g.shadowColor=`rgba(30,18,5,${.5-.3*hoch})`;g.shadowBlur=10+50*hoch;g.shadowOffsetY=6+90*hoch;const m=g.createLinearGradient(0,yy,0,yy+190);m.addColorStop(0,'#7A776F');m.addColorStop(.1,'#D9D6CE');m.addColorStop(.9,'#9C988F');m.addColorStop(1,'#5D5A53');g.fillStyle=m;g.beginPath();g.roundRect(x+34,yy+14,412,162,14);g.fill();g.restore()}}
  text(g,t)}};
// ---------- Abspielen ----------
let c,quellen=[],lauf={};const puffer={},U={};
async function ton(liste){c??=new AudioContext();if(c.state!=='running')await c.resume();await Promise.all(liste.map(async([n])=>{puffer[n]??=await c.decodeAudioData(Uint8Array.from(atob(TON[n]),x=>x.charCodeAt(0)).buffer)}));
 for(const q of quellen)try{q.stop()}catch{}quellen=[];const t=c.currentTime+.04;for(const [n,d,l] of liste){const q=c.createBufferSource(),v=c.createGain(),b=puffer[n],x=b.getChannelData(0);let i=0;while(i<4000&&Math.abs(x[i])<.004)i++;q.buffer=b;v.gain.value=l;q.connect(v).connect(c.destination);q.start(t+d,i/b.sampleRate);quellen.push(q)}return t}
const flaeche={1:[c1,W+40,H+110,20,20],2:[c2,W,300,0,0],3:[c3,W+40,H+40,20,20]};
for(const k in flaeche){const [el,w,h]=flaeche[k];el.width=w*1.2;el.height=h*1.2;el.style.aspectRatio=w+'/'+h}
function male(id,t){const [el,w,h,x,y]=flaeche[id[0]],g=el.getContext('2d');g.setTransform(1.2,0,0,1.2,0,0);g.clearRect(0,0,w,h);g.fillStyle='#F4F2EE';g.fillRect(0,0,w,h);g.translate(x,y);E[id].bild(g,t)}
async function spiele(id){const f=id[0],nr=lauf[f]=(lauf[f]||0)+1,e=E[id],t0=await ton(e.ton);const bild=()=>{if(lauf[f]!==nr)return;const t=c.currentTime-t0-(c.outputLatency||0)*0;male(id,Math.max(0,Math.min(e.dauer,t)));if(t<e.dauer)requestAnimationFrame(bild)};bild()}
window.male=male;
const G=[['1','Sieg am Brett',['Lichtlauf','Steine heben ab','Brett leert sich','Goldstab'],z1],['2','Neuer Rekord',['Zählwerk','Prägung'],z2],['3','Niederlage',['Rütteln (heute)','Licht wird leiser'],z3]];
function text2(){a.value=G.map(([k,n])=>n+': '+(U[k]||'offen')).join('\n')}
for(const [k,n,v,z] of G){const bs=[...v,null].map((x,j)=>{const b=document.createElement('button'),B1=document.createElement('b'),s='ABCD'[j];b.append(B1);B1.textContent=x?s:'✗';if(x){const m=document.createElement('small');m.textContent=x;b.append(m)}else{b.className='x';b.ariaLabel=n+': keiner gut'}
 b.onclick=()=>{U[k]=x?s+' ('+x+')':'keiner';bs.forEach(y=>y.setAttribute('aria-pressed',y===b));text2();if(x)spiele(k+s)};b.setAttribute('aria-pressed',false);z.append(b);return b});male(k+'A',0)}
k.onclick=()=>{a.select();const ja=()=>k.textContent='Kopiert',nein=()=>k.textContent='Text unten ist markiert: bitte kopieren';navigator.clipboard?navigator.clipboard.writeText(a.value).then(ja,nein):nein()};text2();
</script></body></html>'''
open('index.html','w').write(h.replace('__TON__',json.dumps(A)))
