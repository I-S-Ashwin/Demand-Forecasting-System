"""Tile, cloth and timber relief. Generate tangent normals inside Blender for GLB."""
import numpy as np
def relief(name,materials,kind):
    n=512
    y,x=np.mgrid[:n,:n]
    grain=np.random.default_rng(47)
    noise=grain.normal(size=(n,n))
    if kind=='tile':
        seam=np.minimum(abs((x+63)%128-64),abs((y+63)%128-64))
        height=.017*noise-.42*np.exp(-(seam/1.35)**2)
    elif kind=='wood':
        height=.08*noise+.18*np.sin(x*.34+.7*np.sin(y*.036))+.05*np.sin(x*1.25+y*.03)
    elif kind=='fruit':
        height=.12*noise
    else:
        height=.09*noise+.22*np.sin(x*np.pi/2)*np.cos(y*np.pi/2)+.14*np.sin((x+y)*np.pi/4)
    normal=np.stack([np.roll(height,1,a)-np.roll(height,-1,a) for a in (1,0)]+[np.ones_like(height)],axis=2)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    pixels=np.ones((n,n,4),dtype=np.float32)
    pixels[:,:,:3]=normal*.5+.5
    image=b.data.images.new(name,n,n,alpha=False)
    image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    image.pack()
    for code in materials:
        tree=mat(code).node_tree
        tex=tree.nodes.new('ShaderNodeTexImage')
        tex.image=image
        bump=tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(tex.outputs[0],bump.inputs[1])
        tree.links.new(bump.outputs[0],tree.nodes['Principled BSDF'].inputs['Normal'])

def planar(mesh,selected,scale):
    uv=mesh.uv_layers.active or mesh.uv_layers.new()
    slots={i for i,m in enumerate(mesh.materials) if m.name in selected}
    for p in mesh.polygons:
        if p.material_index not in slots:continue
        axis=max(range(3),key=lambda i:abs(p.normal[i]))
        for k in p.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[k].vertex_index].co
            uv.data[k].uv=((y if axis==0 else x)/scale,(y if axis==2 else z)/scale)

def textiles():
    cloth={'127965','00633f','253649','006345'}
    for ob in scene.objects:
        if ob.type=='MESH' and any(m.name in cloth for m in ob.data.materials):
            planar(ob.data,cloth,.42)
    relief('Twill',cloth,'weave')

def retail():
    fruit={'ff9511','ff7410','e62913','bf2014','86b828','b9cb22'}
    for ob in scene.objects:
        if ob.name.startswith('GEO-FreshMarket'):planar(ob.data,fruit,.62)
    relief('Citrus',fruit,'fruit')
    relief('Glazed stone',['porcelain'],'tile')
    relief('Oak grain',['timber'],'wood')
    # Soften hard display edges where highlights catch the wood.
    for ob in scene.objects:
        if ob.name.startswith('GEO-FreshMarket'):
            bevel=ob.modifiers.new('Edge highlights','BEVEL')
            bevel.width=.005
            bevel.segments=2
            bevel.angle_limit=1.51
            bevel.harden_normals=True
            bevel.use_clamp_overlap=True
