# SPDX-License-Identifier: MPL-2.0
import sys,os,math,json,random,time,bpy
from mathutils import Vector,Matrix
from szene import baue,kamera,licht,quader
art=sys.argv[1]; nur=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else None
FPS=24; START=.12; G=120; LAND=None; HARFE=.70; AKKORD=HARFE+.688
sc,ob,schieber,k=baue(-1.75 if art=='B' else -1.0); sc.render.fps=FPS; sc.cycles.samples=16; sc.render.resolution_x,sc.render.resolution_y=480,532; sc.render.use_motion_blur=True; sc.render.motion_blur_shutter=.45
f=lambda t:1+t*FPS
sieg=[x for x in ob if x[4]]; sieg.sort(key=lambda x:x[1]); letzter=sieg[-1][0]; zl=letzter.location.z; oben=6.75
def key(o,pfad,wert,t,index=-1):
    a,_,b=pfad.rpartition('.'); z=o.path_resolve(a) if a else o; setattr(z,b,wert); z.keyframe_insert(b,frame=f(t))
fall=math.sqrt(2*(oben-zl)/G); LAND=START+fall
N=int((2.75 if art=='A' else 3.1)*FPS); klack=[(LAND,1.)]
def bahn(t):
    if t<START: return oben+.0
    if t<LAND: return oben-.5*G*(t-START)**2
    u=t-LAND; v=G*fall*.16; d=2*v/G
    if u<d: return zl+v*u-.5*G*u*u
    return zl
if art=='B':
    import mathutils
    sc.gravity=(0,0,-G*.55); bpy.ops.rigidbody.world_add(); w=sc.rigidbody_world; w.substeps_per_frame=60; w.solver_iterations=40; T0=AKKORD-.05; w.point_cache.frame_end=400
    def rb(o,typ,form,**kw):
        bpy.context.view_layer.objects.active=o; bpy.ops.rigidbody.object_add(type=typ); b=o.rigid_body; b.collision_shape=form; b.friction=.28; b.restitution=.32; b.use_margin=True; b.collision_margin=.004
        for a,c in kw.items(): setattr(b,a,c)
    huell=[]
    def wand(ort,mass):
        bpy.ops.mesh.primitive_cube_add(size=1,location=ort); o=bpy.context.object; o.scale=mass; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.hide_render=True; rb(o,'PASSIVE','BOX',friction=.05); huell.append(o)
    wand((3.5,-.30,3.0),(7.2,.39,6.1)); wand((3.5,.30,3.0),(7.2,.39,6.1))
    for i in range(8): wand((i,0,3.05),(.006,.19,6.0))
    for o in bpy.data.objects:
        if o.type=='MESH' and (o.name.startswith('pfosten') or o.name.startswith('fuss')): rb(o,'PASSIVE','BOX')
        if o.name.startswith('Plane') and o.location.z<0: rb(o,'PASSIVE','BOX',friction=.95); 
    rampe=quader('rampe',(3.5,-.30,-1.12),(6.9,1.75,.12),bpy.data.materials['nuss'],.03); rampe.rotation_euler=(math.radians(36),0,0); bpy.context.view_layer.update(); rb(rampe,'PASSIVE','BOX',friction=.12)
    fallend=[]
    halt={x[1]:x[2] for x in sieg}
    random.seed(9)
    for o,c,r,b,s in ob:
        if c in halt and r>=halt[c]: continue
        o.scale=(.955,.85,.955); rb(o,'ACTIVE','CONVEX_HULL',mass=.1,linear_damping=.12,angular_damping=.45); fallend.append((o,c,r))
        o.location.y=random.uniform(-.012,.012)
    SUB=4; sc.render.fps=FPS*SUB; bahnen={o.name:[] for o,_,_ in fallend}; M=int((3.3-T0)*FPS*SUB)
    for i in range(1,M+2):
        sc.frame_set(i); dg=bpy.context.evaluated_depsgraph_get()
        for o,_,_ in fallend: bahnen[o.name].append(o.evaluated_get(dg).matrix_world.copy())
    anfang={o.name:bahnen[o.name][0] for o,_,_ in fallend}
    for o,_,_ in fallend:
        b=[m.translation.z for m in bahnen[o.name]]; letzte=-9
        for i in range(2,len(b)-1):
            v0,v1=(b[i]-b[i-1])*FPS*SUB,(b[i+1]-b[i])*FPS*SUB
            if v1-v0>3.2 and v0<-1 and (i-letzte)>5: klack.append((T0+i/(FPS*SUB),min(1,(v1-v0)/16))); letzte=i
    bpy.ops.object.select_all(action='DESELECT'); bpy.ops.rigidbody.world_remove(); sc.render.fps=FPS
    for o,_,_ in fallend:
        o.scale=(1,1,1)
        o.rotation_mode='QUATERNION'; q0=None
        for i in range(0,len(bahnen[o.name]),1):
            m=bahnen[o.name][i]; t=T0+i/(FPS*SUB); o.location=m.translation; q=m.to_quaternion(); 
            if q0 and q.dot(q0)<0: q.negate()
            q0=q.copy(); o.rotation_quaternion=q; o.keyframe_insert('location',frame=f(t)); o.keyframe_insert('rotation_quaternion',frame=f(t))
    x0=schieber.location.x
    for i in range(13):
        u=i/12; key(schieber,'location',Vector((x0+7.6*(1-(1-u)**2.2),0,schieber.location.z)),AKKORD-.30+u*.26)
    json.dump(sorted(klack),open('klack.json','w')); print('Klacks',len(klack))
t=0
while t<LAND+.12:
    key(letzter,'location',Vector((letzter.location.x,0,bahn(t))),t); t+=1/(FPS*4)
key(letzter,'location',Vector((letzter.location.x,0,zl)),t)
L={n:bpy.data.objects[n].data for n in ('fenster','fuellung','kante')}; bg=sc.world.node_tree.nodes['Background'].inputs[1]
def lk(l,e,t): l.energy=e; l.keyframe_insert('energy',frame=f(t))
tief={'A':.20,'B':.62}[art]
for n,l in L.items():
    e=l.energy; lk(l,e,0); lk(l,e,.50); lk(l,e*tief,1.15); lk(l,e*tief,2.35); lk(l,e*(.62 if art=='A' else 1),2.95)
b0=bg.default_value; bg.keyframe_insert('default_value',frame=f(.5)); bg.default_value=b0*(.30 if art=='A' else .8); bg.keyframe_insert('default_value',frame=f(1.15))
for i,(o,c,r,_,_) in enumerate(reversed(sieg)):   # vom letzten Stein zurueck durch die Reihe
    l=bpy.data.lights.new(f'spot{i}','SPOT'); l.spot_size=math.radians(3.9); l.spot_blend=.55; l.shadow_soft_size=.12; l.color=(1,.80,.52); s=bpy.data.objects.new(f'spot{i}',l); bpy.context.collection.objects.link(s); z=Vector((c+.5,-.1,r*.992+.5)); s.location=(c-3.2,-15,r+7.5); s.rotation_euler=(z-s.location).to_track_quat('-Z','Y').to_euler()
    a=HARFE+.02+i*.165; E=5200 if art=='A' else 2600; lk(l,0,0); lk(l,0,a); lk(l,E*.62,a+.13); lk(l,E*.62,AKKORD-.03); lk(l,E*1.25,AKKORD+.06); lk(l,E*.8,AKKORD+.55); lk(l,E*.7,2.95)
for i in range(N+1):   # langsame Naeherung, sanft an und aus
    u=min(1,max(0,(i/FPS-.45)/2.1)); u=u*u*(3-2*u); kamera(k,u*(1.6 if art=='A' else -.4)-(1.6 if art=='B' else 0)); k.location.z-=(.35 if art=='B' else 0); k.rotation_euler.x-=(.018 if art=='B' else 0); k.keyframe_insert('location',frame=1+i); k.keyframe_insert('rotation_euler',frame=1+i)
os.makedirs(art,exist_ok=True); sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=95; t0=time.time()
for i in (nur or range(1,N+1)):
    p=f'{art}/{i:03d}.jpg'
    if os.path.exists(p) and not nur: continue
    sc.frame_set(i); sc.render.filepath=os.path.abspath(p); bpy.ops.render.render(write_still=True)
print('fertig',N,round(time.time()-t0))
