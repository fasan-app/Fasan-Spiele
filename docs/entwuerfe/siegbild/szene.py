# SPDX-License-Identifier: MPL-2.0
# Echtes Brett fuer "Vier in einer Reihe" in Blender: Buchenplatte mit 42 Loechern, lackierte Holzscheiben, ein Fensterlicht.
import bpy,math,random
from mathutils import Vector
SP=['B','oB','Bo','OBoB'[:3]+'B','BOBo','OB','O']
STEINE=[(c,r,f=='B',f=='o') for c,s in enumerate(SP) for r,f in enumerate(s)]
def neu():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def knoten(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; p=next(x for x in n.nodes if x.type=='BSDF_PRINCIPLED'); return m,n,p
def holz(name,hell,dunkel,laengs='X',mass=1.,rau=.42,coat=.25):
    m,n,p=knoten(name); N=n.nodes; L=n.links.new
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35*mass,3.2*mass,3.2*mass) if laengs=='X' else (3.2*mass,.35*mass,3.2*mass)
    L(tc.outputs['Object'],mp.inputs['Vector'])
    a=N.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=1.3; a.inputs['Detail'].default_value=6; a.inputs['Distortion'].default_value=1.1; L(mp.outputs[0],a.inputs['Vector'])
    f=N.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=14; f.inputs['Detail'].default_value=4; L(mp.outputs[0],f.inputs['Vector'])
    mi=N.new('ShaderNodeMath'); mi.operation='MULTIPLY_ADD'; mi.inputs[1].default_value=.35; L(f.outputs[0],mi.inputs[0]); L(a.outputs[0],mi.inputs[2])
    r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.48; r.color_ramp.elements[1].position=.86; r.color_ramp.elements[0].color=(*dunkel,1); r.color_ramp.elements[1].color=(*hell,1); L(mi.outputs[0],r.inputs[0]); L(r.outputs[0],p.inputs['Base Color'])
    b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.12; b.inputs['Distance'].default_value=.02; L(f.outputs[0],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal'])
    p.inputs['Roughness'].default_value=rau; p.inputs['Coat Weight'].default_value=coat; p.inputs['Coat Roughness'].default_value=.18; return m
def lack(name,farbe,glut=0):
    m,n,p=knoten(name); N=n.nodes; L=n.links.new; p.inputs['Base Color'].default_value=(*farbe,1); p.inputs['Roughness'].default_value=.38; p.inputs['Coat Weight'].default_value=.7; p.inputs['Coat Roughness'].default_value=.12
    f=N.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=9; tc=N.new('ShaderNodeTexCoord'); L(tc.outputs['Object'],f.inputs['Vector']); b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.05; L(f.outputs[0],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); return m
def platte():
    cu=bpy.data.curves.new('brett','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=.10; cu.bevel_depth=.035; cu.bevel_resolution=4; cu.resolution_u=24
    k=.5523
    def kreis(x,y,r):
        s=cu.splines.new('BEZIER'); s.bezier_points.add(3); s.use_cyclic_u=True
        for i,(a) in enumerate([0,90,180,270]):
            c,q=math.cos(math.radians(a)),math.sin(math.radians(a)); b=s.bezier_points[i]; b.co=(x+r*c,y+r*q,0); b.handle_left=(x+r*c+r*k*q,y+r*q-r*k*c,0); b.handle_right=(x+r*c-r*k*q,y+r*q+r*k*c,0)
    def rund(x0,y0,x1,y1,r):
        s=cu.splines.new('BEZIER'); P=[(x1,y0+r,0,1),(x1,y1-r,0,1),(x1-r,y1,-1,0),(x0+r,y1,-1,0),(x0,y1-r,0,-1),(x0,y0+r,0,-1),(x0+r,y0,1,0),(x1-r,y0,1,0)]; s.bezier_points.add(len(P)-1); s.use_cyclic_u=True
        for b,(x,y,dx,dy) in zip(s.bezier_points,P): b.co=(x,y,0); b.handle_left=(x-dx*r*k,y-dy*r*k,0); b.handle_right=(x+dx*r*k,y+dy*r*k,0)
    rund(-.14,-.14,7.14,6.14,.32)
    for c in range(7):
        for r in range(6): kreis(c+.5,r+.5,.405)
    o=bpy.data.objects.new('brett',cu); bpy.context.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); return o
def scheibe():
    R,H,b=.495,.075,.03; pr=[(0,H*.80),(.20,H*.80),(.225,H*.66),(.25,H*.66),(.275,H*.86),(.34,H),(R-b,H)]+[(R-b+b*math.sin(a),H-b+b*math.cos(a)) for a in [i*math.pi/10 for i in range(1,6)]]
    pr=pr+[(x,-y) for x,y in reversed(pr)]; S=72; v=[];f=[]
    for x,y in pr[1:-1]: v+= [(x*math.cos(2*math.pi*i/S),y,x*math.sin(2*math.pi*i/S)) for i in range(S)]
    n=len(pr)-2
    for j in range(n-1):
        for i in range(S): f.append((j*S+i,j*S+(i+1)%S,(j+1)*S+(i+1)%S,(j+1)*S+i))
    f.append(tuple(range(S))[::-1]); f.append(tuple((n-1)*S+i for i in range(S)))
    me=bpy.data.meshes.new('scheibe'); me.from_pydata(v,[],f); me.update(); 
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    return me
def quader(n,ort,mass,mat,fase=.05):
    bpy.ops.mesh.primitive_cube_add(size=1,location=ort); o=bpy.context.object; o.name=n; o.scale=mass; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); m=o.modifiers.new('f','BEVEL'); m.width=fase; m.segments=4; o.data.materials.append(mat); 
    for p in o.data.polygons: p.use_smooth=True
    return o
def licht(n,ort,ziel,gr,e,farbe):
    l=bpy.data.lights.new(n,'AREA'); l.energy=e; l.size=gr; l.color=farbe; o=bpy.data.objects.new(n,l); bpy.context.collection.objects.link(o); o.location=ort; o.rotation_euler=(Vector(ziel)-Vector(ort)).to_track_quat('-Z','Y').to_euler(); return o
def baue(boden=-1.0):
    sc=neu(); random.seed(4)
    buche=holz('buche',(.62,.36,.17),(.36,.17,.065)); nuss=holz('nuss',(.17,.075,.032),(.06,.024,.010),mass=.9); tisch=holz('tisch',(.30,.185,.10),(.17,.09,.045),mass=.22,rau=.55,coat=.08)
    rot=lack('rot',(.62,.085,.012)); blau=lack('blau',(.012,.062,.21))
    v=platte(); v.location=(0,-.235,0); v.data.materials.append(buche); h=platte(); h.name='hinten'; h.location=(0,.235,0); h.data=v.data
    for x in (-.32,7.32): quader('pfosten',(x,0,(6.3+boden)/2),(.34,.70,6.3-boden),nuss,.07); quader('fuss',(x,0,boden+.13),(.5,2.5,.26),nuss,.09)
    schieber=quader('schieber',(3.5,0,-.055),(7.0,.16,.09),nuss,.02)
    me=scheibe(); ob=[]
    for c,r,b,s in STEINE:
        o=bpy.data.objects.new(f'stein_{c}_{r}',me.copy()); bpy.context.collection.objects.link(o); o.data.materials.append(blau if b else rot); o.location=(c+.5,0,r*.992+.5); o.rotation_euler=(0,random.uniform(0,6.28),0); ob.append((o,c,r,b,s))
    bpy.ops.mesh.primitive_plane_add(size=60,location=(3.5,0,boden)); bpy.context.object.data.materials.append(tisch)
    m,n,p=knoten('wand'); p.inputs['Base Color'].default_value=(.66,.60,.52,1); p.inputs['Roughness'].default_value=.95; bpy.ops.mesh.primitive_plane_add(size=80,location=(3.5,9,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(m)
    licht('fenster',(-5,-8,10),(3.5,0,2.5),3.0,2600,(1,.90,.78)); licht('fuellung',(12,-9,4),(3.5,0,3),7,330,(.80,.88,1)); licht('kante',(6,5,9),(3.5,0,4),3,420,(1,.82,.6))
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.30,.29,.28,1); w.node_tree.nodes['Background'].inputs[1].default_value=.45
    ca=bpy.data.cameras.new('k'); ca.lens=62; k=bpy.data.objects.new('k',ca); bpy.context.collection.objects.link(k); sc.camera=k; kamera(k,0)
    r=sc.render; r.engine='CYCLES'; r.fps=30; sc.cycles.samples=40; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; r.use_persistent_data=True; r.resolution_x,r.resolution_y=540,600; sc.view_settings.view_transform='AgX'; 
    try: sc.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    return sc,ob,schieber,k
def kamera(k,naeher):
    z=Vector((3.5,0,2.62)); o=Vector((3.1,-17.6+1.1*naeher,4.6)); k.location=o; k.rotation_euler=(z-o).to_track_quat('-Z','Y').to_euler()
if __name__=='__main__':
    import time; sc,ob,s,k=baue(); sc.render.filepath='/home/claude/siegbild/probe.png'; t=time.time(); bpy.ops.render.render(write_still=True); print('Sekunden',time.time()-t)
