"""Run with Blender 5.2 --background --factory-startup --python build.py"""
import bpy as b, math, random, sys
from math import sin,cos,pi
from pathlib import Path
from mathutils import Vector, Euler
out=Path(__file__).resolve().parents[1]/'frontend/public'
random.seed(88)
rng=random.uniform
scene=b.context.scene
scene.render.fps=30
b.ops.object.select_all(action='SELECT')
b.ops.object.delete()
mats={}
source=Path(__file__).resolve().parent
def surface(name,file,rough=.57,alpha=False):
    if name in mats:return mats[name]
    m=b.data.materials.new(name);m.use_nodes=True
    nodes=m.node_tree.nodes;p=nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=rough
    t=nodes.new('ShaderNodeTexImage');t.image=b.data.images.load(str(source/file),check_existing=True)
    t.image.pack()
    m.node_tree.links.new(t.outputs[0],p.inputs['Base Color'])
    if alpha:
        m.node_tree.links.new(t.outputs[1],p.inputs['Alpha'])
        m.surface_render_method='DITHERED'
    mats[name]=m
    return m
def uv_mesh(name,verts,faces,uv,material,parent=None,soft=False):
    mesh=b.data.meshes.new(name);mesh.from_pydata(verts,[],faces)
    mesh.materials.append(material)
    if soft:mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    layer=mesh.uv_layers.new()
    layer.data.foreach_set('uv',[v for pair in uv for v in pair])
    mesh.update()
    return obj(name,mesh,parent)
def mat(code):
    if code not in mats:
        m=b.data.materials.new(code)
        m.use_nodes=True
        p=m.node_tree.nodes.get("Principled BSDF")
        col=tuple((int(code[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        p.inputs['Base Color'].default_value=col
        p.inputs['Roughness'].default_value=.46
        if code.endswith('+'):
            p.inputs['Emission Color'].default_value=col
            p.inputs['Emission Strength'].default_value=1.8
        mats[code]=m
    return mats[code]
def obj(name,data,parent=None,loc=(0,0,0)):
    o=b.data.objects.new('GEO-'+name,data)
    scene.collection.objects.link(o)
    o.parent=parent
    o.location=loc
    return o
def export(name,animate=False):
    b.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_animations=animate,export_animation_mode='SCENE',export_apply=not animate,export_cameras=False,export_lights=False)
def clear():
    b.ops.object.select_all(action='SELECT')
    b.ops.object.delete()
v=[]; f=[]; colors=[]; smooth=[]
def geo(pts,faces,c,soft=False):
    # Back faces use separate vertices so the normals are independent.
    if len(faces)==2 and tuple(faces[0])==tuple(reversed(faces[1])):
        pts=list(pts)+list(reversed(pts))
        faces=[faces[0],tuple(range(len(pts)//2,len(pts)))]
    n=len(v)
    v.extend(pts)
    for face in faces:
        f.append(tuple(n+j for j in face))
        colors.append(c)
        smooth.append(soft)
def flush(name,parent=None,loc=(0,0,0)):
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(v,[],f)
    ids={}
    for i,c in enumerate(dict.fromkeys(colors)):
        mesh.materials.append(mat(c))
        ids[c]=i
    mesh.polygons.foreach_set('material_index',[ids[c] for c in colors])
    mesh.polygons.foreach_set('use_smooth',smooth)
    mesh.update()
    v.clear(); f.clear(); colors.clear(); smooth.clear()
    return obj(name,mesh,parent,loc)
def box(x,y,z,w,d,h,c,a=0):
    pts=[(x+i*w*cos(a)/2-j*d*sin(a)/2,y+j*d*cos(a)/2+i*w*sin(a)/2,z+k*h/2) for k in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    geo(pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
def loft(x,y,rings,c,n=16,soft=True):
    pts=[]; faces=[]
    for k,(z,w,d,*dy) in enumerate(rings):
        for i in range(n):
            a=i*2*pi/n
            pts.append((x+w*cos(a),y+d*sin(a)+(dy or [0])[0],z))
            if k:
                j=(k-1)*n+i; l=(k-1)*n+(i+1)%n
                faces.append((j,l,l+n,j+n))
    end=len(pts)-n
    faces.extend([tuple(reversed(range(n))),tuple(range(end,end+n))])
    geo(pts,faces,c,soft)
def ball(x,y,z,w,d,h,c,n=10):
    loft(x,y,[(z+h*sin(a),w*cos(a),d*cos(a)) for a in [-1.54+i*3.08/(n//2) for i in range(n//2+1)]],c,n)
def rod(a,z,r,c,n=8):
    u=Vector(z)-Vector(a)
    rot=Vector((0,0,1)).rotation_difference(u)
    pts=[Vector(p)+rot@Vector((r*cos(i*2*pi/n),r*sin(i*2*pi/n),0)) for p in [a,z] for i in range(n)]
    geo(pts,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(range(n,2*n)),tuple(reversed(range(n)))],c,True)
cream='fff2d2'; white='ffedd0+'; pine='006345'; dark='19363b'; wood='timber'; orange='f67b27'; ink='192834'
def sign(x,y,z,s,t,c=white):
    font=b.data.curves.new(t,'FONT')
    font.body=t; font.size=s; font.align_x='CENTER'; font.align_y='CENTER'; font.extrude=.014; font.bevel_depth=.004
    path=Path('C:/Windows/Fonts/arialbd.ttf')
    if path.exists():font.font=b.data.fonts.load(str(path),check_existing=True)
    font.materials.append(mat(c))
    o=obj('sign',font,None,(x,y,z)); o.rotation_euler.x=pi/2
# Street and skyline
surface('timber','timber.jpg',.48)
surface('kraft','kraft.jpg',.84)
box(0,0,-.22,180,155,.35,'668061')
box(0,-9,-.1,110,7,.16,'485458')
box(0,5,-.09,68,20,.18,'c9bda6')
box(0,-5.18,-.08,68,.5,.16,cream)
for i in range(-13,14):
    box(i*3,-9,0,1.6,.085,.012,cream)
    box(i*3,-5.35,.003,1.5,.14,.02,orange)
for i in range(9):box(0,-5.9-i*.76,.01,3,.42,.012,cream)
for i in range(60):
    x=rng(-70,70); y=rng(20,48); h=rng(3,15)
    box(x,y,h/2,5.8,6,h,random.choice([cream,'dca574','a86046','cad7c9','cf7958']))
    box(x,y,h,6,6.1,.3,'874738')
    for j in range(1,int(h),3):
        for k in [-2,0,2]:box(x+k,y-3.02,j,1.2,.1,1.25,random.choice([dark,'80a3a3',white]))
for i in range(22):
    h=rng(14,33)
    loft(i*9-95,65,[(-1,28,29),(h*.75,10,14),(h,3,4)],random.choice(['54736b','6c837b','82968b']),8,False)
def tree(x,y,h):
    rod((x,y,0),(x+.12,y,h*.85),.14,'674434')
    for i in range(10):
        a=i*2.4
        u=x+cos(a)*rng(.5,1.5); w=y+sin(a)*rng(.5,1.5); z=h*rng(.73,1.12)
        rod((x,y,h*.5),(u,w,z),.06,'674434')
        for j in range(5):
            center=Vector((u+rng(-.61,.61),w+rng(-.61,.61),z+rng(-.56,.56)))
            rod((u,w,z),center,.024,'674434',5)
            ball(*center,.43,.44,.41,random.choice(['27462a','415d2b','254838']),6)
            for k in range(40):
                a=k*2.39996; nz=rng(-.96,.99)
                h0=math.sqrt(1-nz*nz)
                pt=center+Vector((h0*cos(a),h0*sin(a),nz))*rng(.4,.78)
                wing=Vector((-sin(a),cos(a),rng(-.7,.7)))*rng(.054,.121)
                tip=Vector((cos(a),sin(a),rng(-1,1)))*rng(.124,.265)
                color=random.choice(['6f8b3d','74883a','4b722e','8a9b49'] if nz>0 else ['395824','325128','405d27'])
                geo([pt-tip*.44,pt+wing,pt+tip,pt-wing],[(0,1,2,3)],color)
    flush('Canopy')
for i in [-17,-10,-6,6,11,20,26]:
    tree(i,-4,4.8)
    box(i,-4,.27,1.6,1.4,.54,'a79880')
    for j in range(18):ball(i+rng(-.7,.7),-4+rng(-.5,.5),.64,.22,.21,.29,'538344',6)
for i in [-12,4,16]:
    rod((i,-5,0),(i,-5,5.1),.064,dark)
    box(i,-5.45,5.05,.22,1.1,.12,dark);box(i,-5.7,4.97,.2,.55,.06,white)
# Open market, warehouse and offices
for x,w,t in [(0,16,'favorita'),(14,10,'BODEGA   /   02'),(-14,10,'OFICINA   /   03'),(25,10,'DISTRIBUCION')]:
    box(x,12,2.5,w,.3,5,cream)
    for a in (-1,1):box(x+a*w/2,6,2.4,.22,12,4.8,cream)
    box(x,5.7,4.88,w+.35,13,.26,dark)
    box(x,-.6,4.03,w+.38,1.1,1.55,pine if x==0 else dark)
    box(x,-1.17,3.3,w+.4,.15,.11,orange)
    box(x,-.7,3.18,w+.4,2.2,.14,wood)
    sign(x,-1.18,4.04,1.45 if not x else .52,t)
    if not x:
        ball(-2.58,-1.2,4,.4,.08,.39,orange,24)
        ball(-2.4,-1.21,4.42,.19,.06,.081,'9adc5c')
    for i in range(-int(w/2),int(w/2)+1):
        if abs(i)>=2:
            box(x+i,0,1.55,.11,.24,3.2,dark)
            box(x+i,.01,.3,1,.17,.6,pine)
            box(x+i,-1,3.08,.56,.08,.05,white)
    for j in [2,5,8,11]:
        box(x,j,4.63,w-.6,.18,.08,white)
        box(x,j,4.74,w-.2,.35,.14,ink)


    for i in [-1,1]:
        for j in range(9):box(x+i*(w/2-.14*j),-.23,1.6,.087,.4,3.2,wood)
exec((source/'market_detail.py').read_text())
finish(flush('District'))
for i in [-5.7,-2,2,5.7]:
    box(i,5.9,.91,.12,6,1.82,pine)
    for k in range(5):
        z=.16+.36*k
        box(i,5.9,z,1.22,6,.06,cream)
        for side in [-1,1]:
            x=i+.48*side
            box(i+side*.6,5.9,z,.03,6,.055,orange)
            for j in range(30):
                y=3.04+.195*j
                c=['e65832','ffc346','faf4d4','21576a','59a165','e09c43','b8262d'][(j//4+k+int(i))%7]
                item=({-5.7:[8,15,4,6,12],-2:[0,3,11,0,3],2:[4,8,5,15,4],5.7:[9,13,2,7,14]})[i][(j//6+k)%5]
                if i==2 and side==-1 and j in (15,16,17,18,19) and k==2:continue
                if k%2:
                    loft(x,y,[(z+.033,.078,.078),(z+.052,.083,.083),(z+.219,.082,.082),(z+.256,.046,.046),(z+.288,.037,.037)],c,12)
                    rod((x,y,z+.272),(x,y,z+.306),.041,cream,12)
                    for ix in range(6):
                        a=(ix-3)*pi/9+(pi if side<0 else 0)
                        a2=a+pi/9
                        ox=.085*cos(a);oy=.085*sin(a)
                        start=len(labels)
                        patch((x+ox,y+oy,z+.058),(.085*cos(a2)-ox,.085*sin(a2)-oy,0),.156,item)
                        for idx in range(4):
                            tx,ty=printed[start+idx]
                            printed[start+idx]=((item%4)*.25+.002+.246*(ix+(idx in [1,2]))/6,ty)
                else:
                    box(x,y,z+.162,.24,.17,.256,c)
                    patch((x+.121*side,y-.085*side,z+.034),(0,.17*side,0),.256,item)
                if not j%4:
                    box(x+.143*side,y,z,.025,.139,.05,cream)
                    for tag in range(6):box(x+.157*side,y+.016*tag-.052,z,.006,.009,.024,ink)
    finish(flush('Aisle'))
    box(i,2.86,.98,1.24,.15,1.98,pine)
    sign(i,2.75,1.45,.35,['01','02','03','04'][[-5.7,-2,2,5.7].index(i)])
    for k in range(3):box(i,2.74,.48+.21*k,1.16,.14,.12,wood)
for x,t in [(-5.7,'FRUTAS'),(-2,'LACTEOS'),(2,'BEBIDAS'),(5.7,'CAFE')]:
    box(x,3,2.79,2,.12,.58,pine);sign(x,2.92,2.8,.27,t)
    for i in [-.71,.71]:rod((x+i,3,3),(x+i,3,4.8),.016,dark)
for x in [-4,4]:
    for j in [-1,0,1]:
        box(x+j,-.83,.51,.96,1.04,.91,wood)
        for k in range(5):box(x+j,-1.37,.24+k*.16,.96,.05,.04,'874831')

    for i in range(12):box(x-1.38+i*.25,-.89,2.83,.25,1.62,.18,cream if i%2 else orange)
for x in [-4,4,-14]:
    box(x,1.55,.49,1.7,.84,.98,pine);box(x,1.55,1,1.87,.96,.07,wood)
    box(x,1.5,1.25,.08,.12,.47,dark);box(x,1.47,1.45,.65,.09,.39,ink);box(x,1.41,1.45,.6,.03,.34,'4ae6c4+')
    for k in range(6):box(x-.24+k*.09,1.39,1.35+k*.014,.055,.02,.06+k*.03,pine)
for x in [11,17,22,28]:
    for j in [3,6,9]:
        for k in range(3):
            box(x,j,.13+k*1.14,2.36,2,.17,wood)
            for r in [-.84,-.42,0,.42,.84]:
                box(x+r,j,.055+k*1.14,.14,1.98,.096,'timber')
            for a in [-.55,.55]:
                box(x+a,j,.68+k*1.14,1.06,1.88,.92,'kraft')
                box(x+a,j,.68+k*1.14,.11,1.9,.93,'ebc790')
                box(x+a+.25,j-.96,.7+k*1.14,.29,.03,.2,cream)
                for side in [-1,1]:
                    u=x+a+side*.536
                    box(u,j,.68+k*1.14,.01,1.89,.04,'926134')
                    box(u,j+.36,.83+k*1.14,.013,.48,.25,cream)
                    for q in range(16):box(u+side*.009,j+.18+.022*q,.84+k*1.14,.01,.006+.003*(q%4),.16,ink)
                    box(u,j-.64,.68+k*1.14,.019,.019,.918,'e5cb98')
for x in [14,25]:
    box(x,11.7,1.94,4.32,.18,3.88,rail)
    for k in range(22):box(x,11.58,.11+.158*k,3.91,.12,.142,steel)
    sign(x,11.54,3.68,.29,'CARGA    /    0'+str(x//10))
    for u in [x-2.18,x+2.18]:
        box(u,11.39,.54,.135,.21,1.08,orange)
        for k in range(3):box(u,11.39,.18+k*.29,.138,.22,.087,ink)
for j in [5,9]:
    box(-14,j,.8,6,1,.14,wood)
    for x in [-16,-14,-12]:
        box(x,j,.44,.16,.4,.8,dark);box(x,j,1.17,.91,.17,.62,dark);box(x,j-.09,1.17,.83,.04,.52,'6a979b')
# Opposite block and avenue drawn from the street cameras
box(0,-17,-.07,114,9,.14,'c4b196')
box(0,-12.7,.08,114,.28,.16,cream)
box(0,-9,-.11,235,7,.16,'485458')
for i in range(-10,11):
    if -2 <= i <= 4:continue
    x=i*5
    h=rng(4,12)
    box(x,-21,h/2,4.99,8,h,random.choice(['ba7453','deb986','ae6449','d1b985','d4c9ab']))
    box(x,-21,h,5.12,8.26,.18,'994938')
    box(x,-16.96,1.42,4.25,.12,2.84,dark)
    for j in range(-3,4):
        box(x+j*.65,-16.44,2.89,.64,1.35,.19,cream if j%2 else pine)
    for k in range(4,int(h),3):
        for u in [-1.22,1.22]:
            box(x+u,-16.94,k,1.38,.16,1.84,cream)
            box(x+u,-16.82,k,1.14,.13,1.54,'46606a')
            box(x+u,-16.68,k,.055,.14,1.54,cream)
    if i%3==0:tree(x,-14.1,4)
    if abs(i)>=7:
        box(x,5,h/2,4.95,15,h,'b08058')
        tree(x,-3,rng(3,6))
for x in [-67,67]:
    loft(x,0,[(-1,37,37),(14,16,22),(20,7,9)],'687c70',12)
for i in range(-2,5):
    x=i*5;h=rng(6,12)
    box(x,-26,h/2,4.99,7,h,random.choice(['a56648','d5ab80','cbb99d']))
    box(x,-26,h,5.2,7.3,.24,rail)
    for z in range(2,int(h),3):
        for y in [-1.2,1.2]:
            box(x+y,-22.43,z,1.52,.16,2,cream)
            box(x+y,-22.32,z,1.34,.08,1.8,'46606a')
            box(x+y,-22.28,z,.055,.08,1.8,cream)
            box(x+y,-21.97,z-.94,1.77,1.09,.12,steel)
            for k in range(8):box(x+y-.79+k*.225,-21.47,z-.53,.019,.019,.82,rail)
            box(x+y,-21.47,z-.1,1.73,.036,.044,rail)
finish(flush('Mercado'))
signs()
# Separate truck for delivery animation
box(0,0,.52,5.4,2,.33,dark);box(-.79,0,1.74,3.9,2.18,2.16,cream)
box(1.98,0,1.31,1.55,2.04,1.51,pine);box(1.98,0,1.85,1.42,2.08,.75,dark)
box(1.98,0,2.25,1.66,2.14,.16,pine)
for a in [-1,1]:
    box(-.79,a*1.1,1,3.9,.03,.27,orange)
    box(2.78,a*.72,1,.1,.37,.19,white)
    box(1.99,a*1.052,1.87,1.26,.024,.586,'46606a')
    if a==1:box(2.767,0,1.87,.023,1.92,.652,'46606a')
    for z in ([.59,.71] if a==1 else []):
        box(2.8,0,z,.217,2.16,.109,steel if z>.6 else rail)
    for k in range(2):
        box(2.82,a*.807,.954+.168*k,.072,.36,.13,white if k<1 else orange)
        box(1.86,1.042*a,.96+.21*k,1.62,.041,.028,steel)
    box(-.62,1.022*a,.51,1.06,.156,.29,steel)
    box(-.64,1.103*a,.51,.077,.03,.31,rail)
truck=flush('Truck',loc=(-7,-7,0))
for a in [-1,1]:
    box(-2.755,a*.84,.88,.07,.26,.25,'a83021')
    box(-2.756,a*.056,1.8,.05,.05,1.89,dark)
    box(-2.79,a*.48,1.74,.047,.053,1.65,'8f9493')
    box(2.28,a*1.17,1.73,.26,.18,.31,dark)
    for j in range(15):box(-2.6+j*.25,a*1.095,1.84,.022,.014,1.8,'c6bca7')
    box(2.08,a*1.048,1.82,.055,.044,.73,pine)
    box(1.52,a*1.05,1.42,.21,.043,.055,steel)
    box(.03,a*1.115,1.79,.49,.035,.45,orange)
    for i in range(4):box(-.5-i*.4,a*1.115,1.77,.3,.027,.062+i*.11,pine)
for i in range(4):box(2.774,0,.86+i*.093,.053,.86,.052,ink)
flush('Details',truck)
for i in [-1.67,1.87]:
    for a in [-1,1]:
        for y1,y2,r,code in [(.72,1.124,.43,'19191a'),(1.12,1.128,.389,'232424'),(1.125,1.14,.297,steel),(1.14,1.147,.237,rail),(1.146,1.157,.189,steel),(1.157,1.187,.083,ink)]:
            rod((0,y1*a,0),(0,y2*a,0),r,code,32)
        for k in range(10):
            ang=k*pi/5
            for r,w,c0 in [(.216,.026,ink),(.128,.017,cream)]:
                rod((r*cos(ang),1.147*a,r*sin(ang)),(r*cos(ang),1.171*a,r*sin(ang)),w,c0)
    flush('Axle',truck,(i,0,.414))

for side in [-1,1]:
    sign(-.81,side*1.129,2.36,.55,'favorita',pine)
    logo=scene.collection.objects[-1];logo.parent=truck
    if side>0:logo.rotation_euler.z=pi
exec((source/'fresh.py').read_text())
# Consolidate coplanar signage to reduce draw calls.
b.ops.object.select_all(action='DESELECT')
for o in list(scene.objects):
    if o.type=='FONT' and o.parent is None:
        o.select_set(True);b.context.view_layer.objects.active=o
b.ops.object.convert(target='MESH')
b.ops.object.join()
exec((source/'finishes.py').read_text())
retail()
export('quito')
# Keyframed establishing shot and native source
def light(kind,location,energy):
    data=b.data.lights.new(kind,kind);data.energy=energy
    return obj(kind,data,None,location)
sun=light('SUN',(0,0,12),4);sun.rotation_euler=(.88,-.68,-.32);sun.data.color=(1,.75,.49);sun.data.angle=.12
for x in [-4,0,4]:
    for y in [2.4,7.8]:
        l=light('AREA',(x,y,4.39),290)
        l.data.shape='RECTANGLE';l.data.size=3.2;l.data.size_y=2.2
        l.data.color=(1,.87,.71)
for x in [-4,4]:
    l=light('AREA',(x,-.97,2.28),42)
    l.data.size=1.5;l.data.color=(1,.79,.5)
cam=obj('Director',b.data.cameras.new('Lens'));scene.camera=cam
exec((source/'director.py').read_text())
scene.world.color=(.58,.7,.83)
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.58,.72,.86,1)
sky=scene.world.node_tree.nodes.new('ShaderNodeTexEnvironment')
sky.image=b.data.images.load(str(out/'sun.hdr'));sky.image.pack()
scene.world.node_tree.links.new(sky.outputs[0],scene.world.node_tree.nodes.get('Background').inputs[0])
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.45
scene.render.engine='CYCLES';scene.cycles.samples=5;scene.cycles.use_denoising=True
scene.render.resolution_x=1440;scene.render.resolution_y=810;scene.render.resolution_percentage=100
scene.render.filepath=str(out/'dawn.jpg');scene.render.image_settings.file_format='JPEG'
b.ops.wm.save_as_mainfile(filepath=str(out.parents[1]/'blender/Market.blend'))
if '--still' in sys.argv:b.ops.render.render(write_still=True)

