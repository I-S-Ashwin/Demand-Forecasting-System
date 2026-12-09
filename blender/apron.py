# Curved canvas bib with pockets, straps, topstitching and a fruit pin.
canvas='00633f'
thread='e2b65c'
mat(canvas).node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.83
def panel(width,z0,z1,offset):
    for i in range(16):
        points=[]
        for u,h in [(i,z0),(i+1,z0),(i+1,z1),(i,z1)]:
            x=(u-8)*width/8
            points.append((x,-.15+1.87*x*x-offset,h))
        geo(points,[(0,1,2,3),(3,2,1,0)],canvas)
        rod(points[3],points[2],.0015,thread,5)
panel(.107,.024,.305,0)
panel(.149,-.041,.095,.004)
panel(.083,.034,.124,.009)
for s in [-1,1]:
    points=[(s*.076,-.14,.302),(s*.087,-.137,.302),(s*.101,-.073,.387),(s*.084,-.074,.39)]
    geo(points,[(0,1,2,3),(3,2,1,0)],canvas)
    ball(s*.082,-.143,.292,.005,.003,.005,thread)
ball(0,-.155,.228,.022,.005,.021,orange,16)
ball(.013,-.156,.252,.012,.004,.005,'ace443')
flush('CanvasApron',body)
# Back straps follow the curve of the rib cage and cross between the shoulders.
for s in [-1,1]:
    path=[(.092,-.077,.388),(.091,.018,.394),(.087,.088,.373),(.067,.121,.321),
          (.032,.138,.263),(-.019,.141,.207),(-.072,.119,.146),(-.119,.099,.087)]
    for a,b1 in zip(path,path[1:]):
        points=[(s*(x+dx),y+.003*s,z) for (x,y,z),dx in
                [(a,-.014),(a,.014),(b1,.014),(b1,-.014)]]
        geo(points,[(0,1,2,3),(3,2,1,0)],canvas)
        rod(points[0],points[3],.0012,thread,5)
    rod((0,.142,.076),(.061*s,.149,.007),.008,canvas)
    rod((.061*s,.149,.007),(.044*s,.151,-.049),.008,canvas)
loft(0,0,[(.059,.182,.138),(.095,.179,.136)],canvas,32)
ball(0,.144,.077,.022,.013,.016,canvas)
flush('Crossback',body)
