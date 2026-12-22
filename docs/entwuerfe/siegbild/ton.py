import json,subprocess,random,math
Q='/home/claude/fasan-spiele/src/ui/proben-klang/'; random.seed(3)
LAND=.12+math.sqrt(2*(6.75-3.476)/120)
def film(a,n,dauer):
    e=[('fanfare-1',.70,1.),('holz-1',LAND-.004,1.)]
    if a=='B':
        k=[x for x in json.load(open('klack.json')) if x[0]>1]; letzte=0; m=0
        for t,s in k:
            if t-letzte<.022: continue
            letzte=t; m+=1; e.append((f'holz-{m%4+1}',t,.12+.42*s))
        print('Holzklaenge',m)
    inp=[];fl=[]
    for i,(n_,t,v) in enumerate(e): inp+=['-i',Q+n_+'.mp3']; ms=max(0,int(t*1000)); r=1 if 'holz' not in n_ or i<2 else random.uniform(.92,1.12); fl.append(f'[{i+1}:a]aresample=48000,asetrate={int(48000*r)},aresample=48000,adelay={ms}|{ms},volume={v:.2f}[a{i}]')
    f=';'.join(fl)+';'+''.join(f'[a{i}]' for i in range(len(e)))+f'amix=inputs={len(e)}:normalize=0,alimiter=limit=.9,apad=whole_dur={dauer}[a];[0:v]tpad=stop_mode=clone:stop_duration=3,format=yuv420p[v]'
    subprocess.run(['ffmpeg','-v','error','-y','-framerate','24','-start_number','1','-i',f'{a}/%03d.jpg',*inp,'-filter_complex',f,'-map','[v]','-map','[a]','-frames:v',str(int(dauer*24)),'-t',str(dauer),'-c:v','libx264','-crf','17','-preset','slow','-movflags','+faststart','-c:a','aac','-b:a','160k',f'{a}.mp4'],check=True)
film('A',66,4.4); film('B',74,4.4)
