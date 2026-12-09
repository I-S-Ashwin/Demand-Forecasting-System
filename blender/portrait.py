"""Set up the editable Crew file after web export, keeping every variant available."""
from pathlib import Path
import bpy as b
from mathutils import Vector
scene=b.context.scene
# Match the default manager skin swatch in the native portrait as well.
for filename in ['female.jpg','male.jpg']:
    shader=b.data.materials[filename].node_tree
    base=shader.nodes['Principled BSDF'].inputs['Base Color']
    tex=base.links[0].from_socket
    tint=shader.nodes.new('ShaderNodeMixRGB')
    tint.blend_type='MULTIPLY'
    tint.inputs[0].default_value=1
    tint.inputs[2].default_value=(.71,.41,.28,1)
    shader.links.new(tex,tint.inputs[1])
    shader.links.new(tint.outputs[0],base)
for o in scene.objects:
    if o.name.startswith(('GEO-male','GEO-femaleshort02','GEO-Cap','GEO-Specs')):
        o.hide_set(True)
        o.hide_render=True
for name in ['short02.png','short04.png']:
    material=b.data.materials.get(name)
    if material: material.surface_render_method='DITHERED'
def studio(name,data,point,aim):
    o=b.data.objects.new(name,data)
    scene.collection.objects.link(o)
    o.location=point
    o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
scene.camera=studio('Portrait',b.data.cameras.new('Portrait'),(1.32,-4.51,1.34),(0,0,.93))
scene.camera.data.lens=74
scene.render.resolution_x=900
scene.render.resolution_y=1200
scene.render.resolution_percentage=100
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.use_denoising=True
for name,pos,watts,color in [('Softbox',(-2,-3,3),260,(1,.82,.66)),('Fill',(2,-2,1.7),94,(.67,.83,1)),('Rim',(.6,1,2.3),110,(1,.92,.79))]:
    lamp=b.data.lights.new(name,'AREA');lamp.energy=watts;lamp.size=2.3;lamp.color=color
    studio(name,lamp,pos,(0,0,1.25))
for name,fr in [('Breathe',1),('Walk',92),('Run',123),('Reach',144),('Inspect',187),('Turn',219)]:
    scene.timeline_markers.new(name,frame=fr)
scene.frame_set(1)
for screen in b.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='TEXTURE'
b.ops.wm.save_as_mainfile(filepath=str(Path(__file__).resolve().parent/'Crew.blend'))
