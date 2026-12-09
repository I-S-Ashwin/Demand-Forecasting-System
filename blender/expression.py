"""Fit facial features directly to each head in local metres."""
from mathutils.bvhtree import BVHTree
from math import exp
def detail_face(face,gender,variant):
    female=gender=='female'
    def bell(t):return exp(-t*t)
    # Lift the mouth corners and the cheek pads, preserving the lips' UVs.
    for vertex in face.data.vertices:
        p=vertex.co
        if p.y>-.064:continue
        corner=bell((abs(p.x)-.024)/.014)*bell((p.z+.022)/.017)
        cheek=bell((abs(p.x)-.041)/.023)*bell((p.z-.014)/.018)
        p.z+=.0046*corner+.0018*cheek
        p.y+=.002*corner-.0014*cheek
    b.context.view_layer.objects.active=face
    mod=face.modifiers.new('Smooth contours','SUBSURF')
    mod.levels=1
    b.ops.object.modifier_apply(modifier=mod.name)
    mesh=face.data
    tree=BVHTree.FromPolygons([p.co for p in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
    rng0=random.Random(54)
    def surface_point(x,z,offset):
        hit=tree.ray_cast(Vector((x,-.2,z)),Vector((0,1,0)))[0]
        return (x,hit.y-offset if hit else -.09,z)
    for side in [-1,1]:
        def brow(t,delta=0):
            x=side*(.013+t*.044)
            z=.064+.006*sin(pi*t)-.003*t+.001*side+delta
            return surface_point(x,z,.00065)
        for i in range(24):
            t=i/24
            width=(.00255 if female else .00335)*(1-t*t)*min(1,.54+t*5)
            rod(brow(t),brow(t+1/24),width,'472b21',6)
        for i in range(65):
            t=rng0.uniform(0,.93)
            w=.0038*(1-t*t)
            rod(brow(t,-rng0.random()*w),brow(t+.07,w*rng0.random()),.00024,hair,4)
        # Individual fine hairs along the temple.
        for i in range(18):
            t=i/18
            x=side*(.061+.008*t)
            rod(surface_point(x,.108-.019*t,.0006),surface_point(x,.101-.021*t,.0006),.00034,hair,4)
        if female:
            def hoop(a):return (side*(.081+.006*cos(a)),-.012+.004*cos(a),-.004+.010*sin(a))
            for k in range(24):rod(hoop(k*pi/12),hoop((k+1)*pi/12),.00105,'d79b40',6)
    flush(gender+'Detail',variant)
    # Independent blink blend shape. The brow stays still.
    face.shape_key_add(name='Basis')
    blink=face.shape_key_add(name='Blink')
    for vert in blink.data:
        p=vert.co
        dx=abs(p.x)-(.031 if female else .032)
        if abs(dx)>.019 or p.y>-.078:continue
        center=.046+dx*.035
        dz=p.z-center
        if abs(dz)>.015:continue
        weight=min(1,max(0,(.018-abs(dx))/.006))*min(1,max(0,(.015-abs(dz))/.008))
        p.z-=weight*(dz+.002)
        p.y-=weight*.004
    blink.value=0.0
    shader=mesh.materials[0].node_tree.nodes['Principled BSDF']
    shader.inputs['Subsurface Weight'].default_value=.085
    shader.inputs['Subsurface Scale'].default_value=.003
    shader.inputs['Roughness'].default_value=.5

