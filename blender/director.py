"""Shared Blender and browser camera choreography. Coordinates here use Y up and Z toward the street."""
import json
shots=[
 ('Dawn', (7.8,6.7,16.2),(4,4.9,14.7),(-2,3.35,11.95), (0,2.5,0),(0,2.45,0),44,40),
 ('Receiving',(-1.8,1.24,13.6),(1.3,1.44,13.3),(7.9,2.11,12.7),(-6.64,1.38,7),(5.5,1.43,7),41,39),
 ('Doors',(1.15,1.36,4.55),(.24,1.58,2.75),(-.36,1.65,-.82),(3.32,1.3,.84),(0,1.52,-6),49,43),
 ('Choice',(-.56,1.52,-2.25),(-.42,1.34,-4.45),(.02,1.26,-6.12),(1.55,1.15,-5.6),(1.48,1.12,-7.83),42,38),
 ('Reserves',(12.98,1.46,-.15),(13.1,1.72,-3.65),(13.72,2.65,-6.25),(12.3,1.79,-6.65),(12.16,1.24,-9.43),48,46),
 ('Decision',(3.54,1.66,-1.55),(2.91,1.62,-1.16),(3.48,1.54,-.48),(4,1.56,-2.32),(4,1.45,-1.4),32,38),
 ('Your shift',(-1.15,2.48,9.92),(.25,1.74,7.92),(.34,1.53,5.84),(0,1.55,4.84),(0,1.42,.34),44,46)]
camera_data=[]
def native(p):return Vector((p[0],-p[2],p[1]))
scene.frame_end=1470
cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=24
cam.data.dof.use_dof=True;cam.data.dof.aperture_fstop=5.6
cam.rotation_mode='QUATERNION'
for i,(name,a,b0,c,ta,tb,start,end) in enumerate(shots):
    scene.timeline_markers.new(name,frame=1+i*210)
    path=[]
    for j in range(211):
        u=j/210
        q=.32*u+.68*u**3*(10-15*u+6*u*u)
        point=(1-q)**2*Vector(a)+2*(1-q)*q*Vector(b0)+q*q*Vector(c)
        aim=Vector(ta).lerp(Vector(tb),u if i==1 else q)
        # A gentle focus pull from the employee to the sales display.
        if i==5:
            shift=min(1,max(0,(u-.26)/.64))
            aim=Vector(ta).lerp(Vector(tb),shift*shift*(3-2*shift))
        lens=start+(end-start)*q
        path.append([round(k,5) for k in [*point,*aim,lens]])
        if j==210:continue
        frame=1+i*210+j
        cam.location=native(point)
        vec=native(aim)-cam.location
        cam.rotation_quaternion=vec.to_track_quat('-Z','Y')
        cam.data.lens=12/math.tan(lens*pi/360)
        cam.data.dof.focus_distance=vec.length
        if j%3==0 or j==209:
            for attr in ['location','rotation_quaternion']:cam.keyframe_insert(attr,frame=frame)
            cam.data.keyframe_insert('lens',frame=frame)
            cam.data.dof.keyframe_insert('focus_distance',frame=frame)
            truck.location.x=-19+(frame-1)*1.75/30
            truck.keyframe_insert('location',frame=frame)
    camera_data.append(path)
(out/'camera.json').write_text(json.dumps(camera_data,separators=(',',':')))
scene.frame_set(110)
