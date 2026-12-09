from pathlib import Path
exec(Path(__file__).with_name('build.py').read_text().split('# Street and skyline')[0])
# Joint-local meshes. Forward faces -Y. Dimensions in metres.
skin='bb744c'; hair='321e18'; top='127965'; jeans='253649'; shoe='302924'
scene.frame_start=1;scene.frame_end=249
def garment(rings,material,depth=.003):
    start=len(v)
    loft(0,0,rings,material,32)
    # Fine twisting folds at the cuffs, shoulder, waistband and knee.
    for i in range(start,len(v)):
        x,y,z=v[i];a=(i-start)%32*pi/16
        fold=depth*(sin(a*7+z*19)*.48+sin(3*a-z*48)*.5+sin(12*a+z*3)*.23)
        v[i]=(x+fold*cos(a),y+fold*sin(a),z+sin(3*a+z*24)*depth)
for fabric in (jeans,top,pine):
    shader=mat(fabric).node_tree.nodes.get("Principled BSDF")
    shader.inputs['Roughness'].default_value=.78
root=obj('Hips',None)
ball(0,0,0,.178,.118,.126,jeans,20)
loft(0,0,[(.018,.17,.114),(.056,.169,.111)],shoe)
box(0,-.113,.037,.064,.012,.032,'d19d55')
flush('Belt',root)
garment([(-.043,.169,.119),(-.022,.177,.126),(-.007,.181,.13),(.002,.176,.126),(.024,.18,.129),(.035,.174,.121),(.057,.169,.118),(.071,.174,.119),(.086,.164,.114),(.12,.157,.11),(.18,.164,.122),(.232,.177,.13,-.006),(.278,.186,.131,-.007),(.311,.189,.128),(.339,.192,.116),(.358,.19,.104),(.374,.167,.094),(.39,.129,.085),(.407,.077,.071)],top,.0042)
loft(0,0,[(.36,.065,.064),(.41,.05,.055),(.467,.043,.051),(.505,.05,.057)],skin)
loft(0,0,[(.355,.092,.097),(.376,.085,.093),(.396,.077,.084),(.414,.063,.067)],pine)
box(.059,-.15,.265,.061,.004,.024,cream);box(.059,-.153,.266,.043,.003,.004,orange)

body=flush('Chest',root,(0,0,.081))
# Textured anatomical heads and fitted eye and hair meshes (see CREDITS.md).
import json
heads=json.loads((source/'anatomy.json').read_text())
exec((source/'expression.py').read_text())
head=obj('Face',None,body,(0,0,.507))
for gender in ['female','male']:
    variant=obj(gender,None,head)
    for key,filename,rough in [('Face',gender+'.jpg',.57),('low-poly','iris.jpg',.27),('short02','short02.png',.64),('short04','short04.png',.68)]:
        material=surface(filename,filename,rough,key.startswith('short'))
        face=uv_mesh(gender+key,*heads[gender+key],material,variant,True)
        if key=='Face':detail_face(face,gender,variant)
# Tailored polo collar and placket, seam piping and buttons.
for side in [-1,1]:
    pts=[(side*.009,-.105,.355),(side*.064,-.072,.411),(side*.101,-.094,.364),(side*.047,-.135,.322)]
    geo(pts,[(0,1,2,3),(3,2,1,0)],pine)
    rod(pts[2],pts[3],.0026,top)
    for j in range(19):
        a=pi*.66+j*.085
        rod((side*.173*cos(a),.122*sin(a),.027),(side*.173*cos(a+.085),.122*sin(a+.085),.027),.002,pine)
box(0,-.127,.295,.027,.008,.099,top)
for z in [.33,.35]:ball(0,-.134,z,.004,.003,.004,'e8e0c2')
flush('Tailoring',body)
exec((source/'apron.py').read_text())
ball(0,.101,.104,.059,.054,.056,hair,20)
for i in range(9):ball(.046*cos(i*.7),.106,.103+.045*sin(i*.7),.016,.04,.023,hair)
flush('Bun',head)
exec((source/'curls.py').read_text())
loft(0,.006,[(.079,.099,.115),(.091,.101,.117),(.13,.096,.109),(.155,.081,.091),(.173,.056,.065),(.184,.022,.028),(.185,.006,.006)],top,32)
ball(0,-.106,.096,.089,.086,.006,top,32)
ball(0,.006,.18,.009,.009,.004,top)
for j in range(6):
    a=j*pi/3
    rod((.094*cos(a),.006+.111*sin(a),.094),(.086*cos(a),.006+.098*sin(a),.14),.0015,pine)
ball(0,-.104,.124,.014,.006,.014,orange)
flush('Cap',head)
for s in [-1,1]:
    for i in range(18):
        p=lambda a:(s*.036+.03*cos(a),-.108,.046+.022*sin(a))
        rod(p(i*pi/9),p((i+1)*pi/9),.002,ink)
    rod((.065*s,-.11,.05),(.09*s,.006,.047),.002,ink)
rod((-.008,-.109,.05),(.008,-.109,.05),.002,ink)
flush('Specs',head)
legs=[];arms=[]
for s in [-1,1]:
    garment([(-.455,.057,.063),(-.426,.067,.072),(-.392,.062,.069),(-.377,.07,.073),(-.373,.067,.074),(-.345,.069,.075),(-.21,.081,.092),(-.106,.089,.104),(-.012,.088,.111),(.049,.07,.081)],jeans)
    thigh=flush('Thigh',root,(s*.086,0,-.012))
    garment([(-.414,.058,.067),(-.382,.061,.069),(-.376,.063,.067),(-.367,.055,.063),(-.34,.058,.067),(-.33,.056,.062),(-.155,.07,.079,.013),(-.09,.068,.073,.01),(0,.065,.07),(.032,.055,.06)],jeans)
    calf=flush('Calf',thigh,(0,0,-.422))
    loft(0,0,[(-.073,.066,.146,-.067),(-.05,.068,.148,-.067)],cream)
    loft(0,0,[(-.051,.067,.147,-.067),(-.023,.066,.143,-.067),(-.001,.062,.116,-.037),(.041,.059,.072)],shoe)
    for j in range(4):rod((-.034,-.085-.016*j,.024-.009*j),(.034,-.085-.016*j,.024-.009*j),.003,cream)
    foot=flush('Foot',calf,(0,0,-.411));legs.append((thigh,calf,foot))
    loft(0,0,[(-.316,.035,.04),(-.274,.043,.046),(-.13,.05,.054),(-.03,.053,.058)],skin)
    garment([(-.181,.055,.061),(-.153,.059,.067),(-.122,.062,.066),(-.1,.059,.07),(-.078,.061,.072),(-.044,.063,.071),(-.012,.063,.073),(.014,.056,.07),(.032,.047,.055),(.047,.028,.036),(.052,.009,.015)],top,.0022)
    loft(0,0,[(-.177,.059,.066),(-.163,.061,.068)],orange)
    upper=flush('Sleeve',body,(s*.184,0,.312))
    loft(0,0,[(-.265,.026,.032),(-.205,.029,.036),(-.091,.043,.05),(-.028,.044,.048),(.026,.031,.036)],skin)
    if s==1:
        loft(0,0,[(-.237,.035,.042),(-.209,.036,.043)],ink)
        ball(.033,0,-.222,.011,.024,.024,'bdb5a1')
    lower=flush('Elbow',upper,(0,0,-.291))
    hand=obj('Hand',None,lower,(0,0,-.255))
    uv_mesh('Fingers',*heads['femaleHand'+str(s)],mats['female.jpg'],hand,True)
    arms.append((upper,lower,hand))
# Baked idle, walk, run, reach and seated inspection clips
def key(o,angles,frame):
    o.rotation_euler=angles;o.keyframe_insert('rotation_euler',frame=frame)
for start,length,speed in [(1,90,0),(92,30,1),(123,20,2),(144,42,3),(187,31,4),(219,30,5)]:
    for i in range(length+1):
        frame=start+i; t=2*pi*i/length
        walk=speed in [1,2];run=speed==2
        reach=sin(t/2)**2 if speed==3 else 0
        sit=sin(t/2)**2 if speed==4 else 0
        # A one-second pair of small turning steps, separate from straight strides.
        turning=speed==5
        swing=cos(t)*walk
        root.location=(-.018*sin(t)*walk+.005*sin(t)*(not walk),0,(.877-.026*cos(2*t)+.024*run if walk else .915+.002*sin(t))-.052*reach-.398*sit)
        if turning:
            root.location.x=-.026*sin(t)
            root.location.z=.895-.009*cos(2*t)
        root.keyframe_insert('location',frame=frame)
        key(root,(0,.018*sin(t)*walk,.068*swing),frame)
        key(body,(.032+.19*run+.34*reach+.007*sin(t-.32)+.012*walk*sin(2*t),-.025*sin(t)*walk+.01*sin(t)*(not walk),-.129*cos(t-.19)*walk+.18*reach),frame)
        key(head,(-.028-.135*run+.19*reach,0,.055*cos(t-.36)*walk+.096*sin(t+.19)*(not walk)+.013*sin(2*t+.35)),frame)
        for j,s in enumerate([-1,1]):
            phase=t+j*pi
            knee=(.21+(.94+.74*run)*max(0,sin(phase))**2)*walk+.47*reach+1.57*sit
            hip=-(.39+.29*run)*cos(phase)*walk-knee*.51-.14*run-.25*reach-1.57*sit
            # Two-link leg solver. The planted foot travels at the floor speed.
            if walk:
                u=(i/length+j*.5)%1
                stance=.34 if run else .5
                stride=3.4*20/30 if run else 1.34
                half=stride*stance/2
                swing_phase=max(0,(u-stance)/(1-stance))
                q=swing_phase
                # Hermite swing matches the ground velocity at takeoff and landing.
                ankle=-half+u*stride if u<stance else half*(1-2*q*q*(3-2*q))+.53*stride*(1-stance)*q*(1-q)*(1-2*q)
                lift=(.205 if run else .084)*sin(pi*swing_phase)**2
                height=root.location.z-.012-.073-lift
                knee=math.acos(max(-1,min(1,(height**2+ankle**2-.422**2-.411**2)/(2*.422*.411))))
                hip=math.atan2(ankle,height)-math.atan2(.411*sin(knee),.422+.411*cos(knee))
            pivot=0
            if turning:
                phase=(i/length+j*.5)%1
                raise_foot=max(0,-sin(phase*2*pi))**2
                leg_height=root.location.z-.085-.057*raise_foot
                knee=math.acos(max(-1,min(1,(leg_height**2-.422**2-.411**2)/(2*.422*.411))))
                hip=-knee*.493
                pivot=.23*cos(phase*2*pi)
            key(legs[j][0],(hip,.012*s,pivot),frame)
            key(legs[j][1],(knee,0,0),frame)
            key(legs[j][2],(-hip-knee+(.27*sin(2*pi*swing_phase)*sin(pi*swing_phase) if walk else 0),0,0),frame)
            key(arms[j][0],(.105+.015*s+.026*sin(t+s-.27)-s*cos(t-.16)*walk*(.305+.29*run)-(1.02 if j==0 else .25)*reach-.5*sit,-s*(.105+.09*reach+.024*cos(t+s)),0),frame)
            key(arms[j][1],(-.24-.044*sin(t+s)-.93*run-.24*max(0,s*swing)-(.46 if j==0 else .23)*reach-.84*sit,0,0),frame)
            key(arms[j][2],(.08*reach+.037*sin(t+s-.45),s*.09,s*.11),frame)
for o in [b.data.objects['GEO-male'],b.data.objects['GEO-femaleshort02'],b.data.objects['GEO-Cap'],b.data.objects['GEO-Specs']]:
    o.hide_render=True
scene.frame_set(1)

exec((source/'finishes.py').read_text())
textiles()
export('crew',True)
exec((source/'portrait.py').read_text())

