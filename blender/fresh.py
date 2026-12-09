"""Fresh produce and warm suspended lighting. Dimensions in metres."""
fruit_rng=random.Random(58)
def harvest(cx,cy,z,kind,rows):
    palette=[('ff9511','ff7410'),('e62913','bf2014'),('86b828','b9cb22')][kind]
    for color in palette:
        mat(color).node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.33
    for level in range(3):
        for i in range(5-level):
            for j in range(rows-level):
                x=cx+(i-2+level*.5)*.175+fruit_rng.uniform(-.012,.012)
                y=cy+(j-(rows-1-level)*.5)*.17
                h=z+level*.126+fruit_rng.uniform(-.009,.009)
                r=fruit_rng.uniform(.082,.094)
                ball(x,y,h,r,r,r*[1,.86,1.12][kind],fruit_rng.choice(palette),10)
                if level or j==0:
                    rod((x,y,h+.065),(x+.008,y,h+.108),.006,'664122',5)
                    for n in range(3 if kind==1 else 1):
                        a=fruit_rng.random()*6.28
                        l=.052 if kind==1 else .09
                        pts=[(x,y,h+.094),(x+l*.5,y-.021,h+.111),(x+l,y,h+.087),(x+l*.5,y+.021,h+.093)]
                        pts=[(x+(u-x)*cos(a)-(v-y)*sin(a),y+(v-y)*cos(a)+(u-x)*sin(a),w) for u,v,w in pts]
                        geo(pts,[(0,1,2,3),(3,2,1,0)],'398322')

for x in [-4,4]:
    for j in [-1,0,1]:
        harvest(x+j,-.83,1.108,j%3,5)
        for side in [-1,1]:
            box(x+j+side*.465,-.83,1.058,.035,1.04,.11,wood)
            box(x+j,-.83+side*.506,1.058,.95,.032,.11,wood)
# Slatted timber endcaps within the existing collision boundaries.
for k,x in enumerate([-5.7,-2,2,5.7]):
    for tier in range(3):
        z=.39+.342*tier
        box(x,2.68,z,1.16,.31,.042,wood)
        for side in [-1,1]:
            box(x+.56*side,2.68,z+.089,.04,.31,.18,wood)
        box(x,2.52,z+.062,1.15,.04,.106,wood)
        box(x,2.496,z+.062,.35,.013,.076,'ffbe24')
        for j in range(8):
            u=x-.46+j*.132
            color=['e23c21','ffb719','158568','3287a8'][(tier+k)%4]
            loft(u,2.683,[(z+.023,.057,.057),(z+.19,.061,.061),(z+.223,.031,.031)],color,12)
            rod((u,2.683,z+.22),(u,2.683,z+.251),.032,cream)
            box(u,2.624,z+.126,.084,.009,.08,cream)
            box(u,2.618,z+.126,.058,.004,.024,pine)
    box(x,2.762,1.77,1.18,.045,.043,'ffbe24')
    for y in [4,6.1,8.2]:
        for side in [-1,1]:
            box(x+side*.58,y,1.88,.048,2.1,.024,white)
for x in [-3.8,0,3.8]:
    for y in [2.25,5.35,8.45]:
        rod((x,y,3.52),(x,y,4.78),.012,ink)
        loft(x,y,[(3.35,.27,.27),(3.39,.27,.27),(3.55,.093,.093),(3.62,.065,.065)],pine,24)
        rod((x,y,3.332),(x,y,3.355),.257,white,24)
        rod((x,y,3.354),(x,y,3.379),.274,'ffae20',24)
finish(flush('FreshMarket'))
