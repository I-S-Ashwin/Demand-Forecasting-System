"""Swept locks along hairline and behind ears, tapered at the ends."""
def lock(points,radius,color):
    pts=[];faces=[]
    n=6
    for j,p in enumerate(points):
        axis=(points[min(len(points)-1,j+1)]-points[max(0,j-1)]).normalized()
        u=axis.cross(Vector((1,0,0))).normalized()
        w=axis.cross(u)
        r=radius*(1-.96*(j/(len(points)-1))**2)
        for k in range(n):
            a=2*pi*k/n
            pts.append(p+r*(cos(a)*u+sin(a)*w))
            if j:
                i=j*n+k;l=j*n+(k+1)%n
                faces.append((i-n,l-n,l,i))
    geo(pts,faces,color,True)
for side in [-1,1]:
    for j in range(7):
        strand=[]
        for k in range(24):
            t=k/23
            strand.append(Vector((side*(.053+.021*sin(t*2.3)+.004*sin(11*t+j*.33)+j*.001),
                                   -.053-.019*sin(8*t+.18*j)+j*.002,
                                   .111-.136*t+.003*j)))
        lock(strand,.0018 if j<5 else .0008,hair if j%3 else '49291e')
    # Hair roots start inside the scalp and taper into loose locks at the temples.
    for j in range(13):
        strand=[]
        for k in range(29):
            t=k/28
            x=.036+.033*(1-math.exp(-4*t))+.005*sin(14*t+.11*j)+j*.00035
            y=-.064-.018*sin(7*t+.24*j)+.055*t*t
            z=.126+.016*sin(4*t)-.116*t**1.55+.002*cos(j)
            strand.append(Vector((side*x,y,z)))
        lock(strand,.0015 if j%3 else .00068,hair if j%3 else '49291e')
flush('BunWaves',head)
