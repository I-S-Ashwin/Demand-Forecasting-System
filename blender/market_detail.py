# Architectural finish pass. Called from build.py after the building shell.
for key,rough in [('timber',.48),('kraft',.85),('stone',.87),('road',.85),('porcelain',.29)]:
    surface(key,key+'.jpg',rough)
def finish(o):
    mesh=o.data
    uv=mesh.uv_layers.new()
    for p in mesh.polygons:
        axis=max(range(3),key=lambda i:abs(p.normal[i]))
        key=mesh.materials[p.material_index].name
        size={'timber':1.38,'kraft':1,'porcelain':3.2,'stone':4,'road':3}.get(key)
        if not size:continue
        for i in p.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv=((y if axis==0 else x)/size,(y if axis==2 else z)/size)
labels=[];sides=[];printed=[]
def patch(origin,right,h,item):
    a=Vector(origin);u=Vector(right);v=Vector((0,0,h))
    b0=len(labels)
    labels.extend([a,a+u,a+u+v,a+v]);sides.append(tuple(range(b0,b0+4)))
    x=(item%4)*.25;y=(3-item//4)*.25
    printed.extend([(x+.002,y+.002),(x+.248,y+.002),(x+.248,y+.248),(x+.002,y+.248)])
def signs():
    uv_mesh('GroceryPrint',labels,sides,printed,surface('Packaging','goods.jpg',.48))
steel='899294'; rail='364447'; lamp='fff6de+';black='1c2629'
for name,r,metal in [(steel,.26,.89),(rail,.37,.62),(dark,.35,.32),('46606a',.14,.56),('80a3a3',.18,.63)]:
    sh=mat(name).node_tree.nodes.get('Principled BSDF')
    sh.inputs['Metallic'].default_value=metal;sh.inputs['Roughness'].default_value=r
# Cover the plaza, asphalt and all four interior floors.
box(0,-9,-.018,110,6.96,.006,'road')
box(1,-2.62,.001,65,5.23,.01,'stone')
for x,w in [(0,16),(14,10),(-14,10),(25,10)]:
    box(x,6,.003,w,12,.012,'porcelain')
    box(x,11.82,.1,w,.1,.18,steel)
    for i in range(-int(w/2)+1,int(w/2)):
        box(x+i,6,4.714,.035,11.8,.04,steel)
        if abs(i)>1:
            box(x+i,-.125,2.58,1,.07,.04,steel)
            box(x+i,-.16,.62,1,.06,.07,steel)
    for j in range(19):box(x,-1.73+j*.11,3.088,w+.32,.078,.038,'timber')
    for j in range(1,6):
        box(x,j*2,4.68,w,.045,.05,steel)
    for i in [-1,1]:
        box(x+i*1.79,-.1,1.55,.054,.15,3.09,steel)
        box(x+i*1.72,-.21,1.28,.08,.22,.87,steel)
        box(x+i*1.75,-.15,1.52,.16,.08,.18,black)
        box(x+i*1.75,-.205,1.55,.085,.04,.02,'69ffbd+')
        rod((x+i*1.79,-.48,.05),(x+i*1.79,-.48,.85),.056,steel,16)
        rod((x+i*1.79,-.48,.7),(x+i*1.79,-.48,.78),.058,orange,16)
    box(x,-.05,2.98,3.58,.19,.23,rail)
    box(x,-.154,2.924,3.26,.014,.03,lamp)
    box(x,.39,.012,3.25,1.45,.008,black)
    for i in range(23):box(x,-.27+i*.06,.019,3.2,.017,.004,rail)
    for j in range(3):
        z=3.55+j*.48
        box(x,-1.154,z,w+.35,.012,.014,rail)
    for j in [-1,1]:
        for k in range(6):
            box(x+j*(w*.5-k*.18),-1.17,4.03,.047,.055,1.54,steel)
# Perimeter refrigeration, valances, access doors, and cold case stock.
for x in range(-7,8,2):
    box(x,11.6,1.19,1.99,.48,2.38,rail)
    box(x,11.33,1.18,1.88,.08,1.99,'758687')
    for s in [-.92,0,.92]:
        box(x+s,11.05,1.21,.055,.04,2.08,steel)
        box(x+s,11.01,1.25,.021,.02,.55,black)
    for k in range(5):
        z=.24+.4*k
        box(x,11.23,z,1.86,.39,.04,steel)
        box(x,11.12,z+.35,1.83,.06,.019,lamp)
        for j in range(10):
            cx=x-.815+j*.18
            box(cx,11.21,z+.159,.158,.145,.26,cream)
            patch((cx-.079,11.133,z+.029),(.158,0,0),.255,(j//5+3*k+x+8)%16)
    box(x,11.25,2.39,2,.42,.16,pine)
sign(0,11.25,3.28,.82,'FRESCOS   /   QUITO',pine)
for x in [-4,4,-14]:
    box(x,1.442,1.015,1.25,.65,.052,rail)
    box(x-.54,1.22,1.09,.29,.18,.132,black)
    box(x-.54,1.129,1.11,.24,.015,.028,'dc492f+')
    box(x+.49,1.14,1.09,.163,.238,.101,black)
    for j in range(4):
        for k in range(3):box(x+.445+.045*k,1.066+.036*j,1.144,.032,.025,.011,steel if j<3 else pine)
    for k in range(18):box(x-.81+k*.095,1.119,.51,.058,.04,.88,'timber')
    box(x,1.09,.945,1.77,.046,.024,lamp)
    box(x,1.09,.085,1.77,.046,.118,steel)
    box(x,1.383,1.45,.603,.012,.34,'172e32')
    for k in range(6):
        box(x-.23+k*.09,1.37,1.35+.013*k,.053,.005,.066+.026*k,'ffc96e+' if k<3 else '56e7c1+')
    for k in range(4):box(x,1.376,1.316+k*.066,.55,.004,.003,'496466')
# Pallet racks, barcodes, strapping and warehouse safety markings.
for x in [11,17,22,28]:
    for s in [-1,1]:
        for j in [1.94,4.5,7.5,10.06]:
            box(x+1.21*s,j,2.05,.078,.089,4.1,'345371')
            box(x+1.21*s,j,.18,.145,.14,.36,'fbb331')
        box(x+s*1.44,6,.015,.068,9,.007,'f0af26')
        for k in range(4):
            box(x+s*1.21,6,.15+k*1.14,.09,8.16,.12,'d76024')
        for k in range(3):
            for j in range(11):
                box(x+s*.55+.15+j*.018,2.019,.71+k*1.14,.005+j%3*.004,.01,.122,ink)
for x in [-16,-14,-12]:
    for j in [5,9]:
        box(x,j-.33,.887,.57,.174,.023,ink)
        for k in range(9):box(x-.32,j-.122,1.39-k*.046,rng(.18,.64),.01,.012,'c4ebe5')
        rod((x,j-.92,.04),(x,j-.92,.56),.046,steel)
        box(x,j-.92,.53,.52,.5,.112,rail)
        box(x,j-1.15,.81,.49,.075,.6,rail)
        for k in range(5):
            a=k*pi*.4
            rod((x,j-.92,.13),(x+.33*sin(a),j-.92+.33*cos(a),.05),.026,black)
# Produce boxes, price rails, pendant lamps and shopping carts.
for x in [-4,4]:
    for j in [-1,0,1]:
        for k in [-1,1]:
            box(x+j+.45*k,-1.38,.56,.067,.07,.93,'timber')
        box(x+j,-1.411,.85,.38,.033,.17,black)
        sign(x+j,-1.438,.85,.12,['$1.29','$0.89','$1.49'][j])
        box(x+j,-.83,.962,.977,1.079,.12,'timber')
        rod((x+j,-1,2.81),(x+j,-1,2.49),.009,black)
        loft(x+j,-1,[(2.37,.155,.155),(2.465,.061,.061),(2.51,.035,.035)],rail,18)
        ball(x+j,-1,2.36,.091,.091,.038,lamp)
    for i in range(12):
        box(x-1.38+i*.25,-1.693,2.716,.249,.026,.21,cream if i%2 else orange)
for x in [-6.94,6.94]:
    for j in range(3):
        y=-1.71+j*.36
        for s in [-1,1]:
            u=x+s*.26
            rod((u,y,.16),(u,y+.8,.16),.021,steel)
            rod((u,y,.16),(u,y-.18,1.01),.023,steel)
            for k in [0,.8]:rod((u-.036,y+k,.09),(u+.036,y+k,.09),.08,black,12)
            for k in range(7):
                z=.42+k*.062
                rod((u,y-.09,z),(u,y+.79,z),.008,steel)
                rod((x-.26,y+.79,z),(x+.26,y+.79,z),.007,steel)
            for k in range(12):rod((u,y-.09+k*.08,.42),(u,y-.09+k*.08,.8),.006,steel)
        rod((x-.285,y-.18,1.01),(x+.285,y-.18,1.01),.025,pine)

