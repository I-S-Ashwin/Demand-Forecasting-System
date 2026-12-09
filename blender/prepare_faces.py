"""Optional CC0 source conversion. Run in a folder containing the downloads listed in CREDITS.md."""
from pathlib import Path
from PIL import Image
import numpy as np, json, gzip, io, zipfile
out=Path(__file__).resolve().parent
pack=zipfile.ZipFile('system.zip')
def image(path,dest,n):
    im=Image.open(io.BytesIO(pack.read(path)))
    im.thumbnail((n,n),Image.Resampling.LANCZOS)
    if dest.endswith('.jpg'): im=im.convert('RGB')
    im.save(out/dest,quality=94)
def parse(src):
    v=[];uv=[];faces=[]
    for line in src.splitlines():
        if line.startswith('v '):v.append(list(map(float,line.split()[1:4])))
        if line.startswith('vt '):uv.append(list(map(float,line.split()[1:3])))
        if line.startswith('f '):faces.append([[int(n)-1 for n in word.split('/')[:2]] for word in line.split()[1:]])
        if line.startswith('g helper-tights'):break
    return np.array(v),np.array(uv),faces
base,coords,polys=parse(Path('base.obj').read_text(encoding='utf8'))
image('eyes/materials/brown_eye.png','iris.jpg',512)
data={}
for gender,cy,cz,cut in [('male',8.2164,1.30435,6.98),('female',6.7949,1.11485,5.61)]:
    v=base.copy()
    for row in gzip.open(gender+'.gz','rt'):
        i,*p=row.split();v[int(i)]+=np.array(p,float)
    image('skins/young_caucasian_'+gender+'/young_lightskinned_'+gender+'_diffuse.png',gender+'.jpg',2048)
    def part(name,pts,uv,faces):
        verts={};indices=[];tex=[]
        for face in faces:
            indices.append([verts.setdefault(i,len(verts)) for i,t in face])
            tex.extend(uv[t] for i,t in face)
        a=pts[list(verts)]-[0,cy,cz]
        a=a[:,[0,2,1]]*[.106,-.106,.106]+[0,-.078,.046]
        print(name,len(a),a.min(0),a.max(0))
        data[gender+name]=[a.round(6).tolist(),indices,np.array(tex).round(6).tolist()]
    part('Face',v,coords,[f for f in polys if min(v[i,1] for i,t in f)>cut])
    if gender=='female':
        # Express the hands in the local wrist frame. The fingers point down.
        origin=np.array([4.2381,1.6218125,1.60755])
        z=origin-[4.729,.46,2.735];z/=np.linalg.norm(z)
        y=np.array([.23,-.228,-.506]);x=np.cross(y,z);x/=np.linalg.norm(x);y=np.cross(z,x)
        for direction in [1,-1]:
            local=(v*[direction,1,1]-origin)@np.column_stack((x,y,z))*.094
            local[:,0]*=direction
            faces=[f for f in polys if all(v[i,0]*direction>3.19 and local[i,2]<.017 for i,t in f)]
            adjusted=(local-[0,-.078,.046])/[.106,-.106,.106]
            part('Hand'+str(direction),adjusted[:,[0,2,1]]+[0,cy,cz],coords,faces)
    for item in ['eyes/low-poly','hair/short02','hair/short04']:
        label=item.split('/')[-1];path=item+'/'+label
        obj,tex,fs=parse(pack.read(path+'.obj').decode('utf8'))
        mapping=pack.read(path+'.mhclo').decode('utf8').splitlines()
        start=mapping.index('verts 0')+1
        factors=np.ones(3)
        for l in mapping[:start]:
            if '_scale ' in l:
                axis,p,q,w=l.split();k='xyz'.index(axis[0]);factors[k]=abs(v[int(p),k]-v[int(q),k])/float(w)
        for i,row in enumerate([r for r in mapping[start:] if r.strip() and r.strip()[0].isdigit()][:len(obj)]):
            a=row.split()
            obj[i]=v[int(a[0])] if len(a)==1 else np.array(a[3:6],float)@v[np.array(a[:3],int)]+factors*np.array(a[6:9],float)
        part(label,obj,tex,fs)
        if label.startswith('short'):image(path+'_diffuse.png',label+'.png',1024)
(out/'anatomy.json').write_text(json.dumps(data,separators=(',',':')))

