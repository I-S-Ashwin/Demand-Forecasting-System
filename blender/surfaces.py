"""Generate original print and construction textures. Run with Python, Pillow and numpy."""
from PIL import Image, ImageDraw, ImageFont
import numpy as np, random, math
from pathlib import Path
root=Path(__file__).resolve().parent
random.seed(9)
rng=np.random.default_rng(93)
n=1024
def noise(x,y):
    return np.array(Image.fromarray(rng.normal(size=(y,x)).astype('f')).resize((n,n),Image.Resampling.BICUBIC))
for kind,base,signal in [
 ('porcelain',[201,196,183],noise(6,7)*4+noise(128,128)*3+noise(n,n)*5),
 ('stone',[159,150,138],noise(6,7)*8+noise(50,50)*6+noise(n,n)*16),
 ('timber',[166,108,62],noise(4,68)*10+noise(7,213)*9+noise(60,852)*7+noise(n,n)*5),
 ('kraft',[184,140,94],noise(42,40)*3+noise(n,n)*9+noise(120,8)*3),
 ('road',[66,68,69],noise(7,7)*4+noise(250,250)*8+noise(n,n)*18)]:
    if kind in ['porcelain','stone']:
        for i in range(0,n,256):
            signal[i:i+3,:]-=45;signal[:,i:i+3]-=45
            signal[i+3,:]+=16;signal[:,i+3]+=16
    Image.fromarray(np.clip(signal[:,:,None]+base,0,255).astype('uint8')).save(root/(kind+'.jpg'),quality=91)
atlas=Image.new("RGB",(2048,2048))
for i,(name,detail,color,fruit) in enumerate([
 ('Sierra','LECHE ENTERA','154578','ffffff'),('Verde','AVENA','367752','e8b051'),('Cacao','CHOCOLATE','602a20','e58940'),('Mora','YOGUR','661c48','a65795'),
 ('Sol','NARANJA','f58a19','ffb331'),('Pura','AGUA MINERAL','14829f','a6deef'),('Rojo','TOMATE','ae2721','eb3624'),('Trigo','CEREAL','b96b15','e3b544'),
 ('Valle','MANZANA','528034','94bc48'),('Andes','CAFE MOLIDO','331e17','984928'),('Rio','ARROZ','186259','ffffff'),('Luna','CREMA','355283','e0e9e0'),
 ('Campo','MAIZ','b83424','ffdd55'),('Finca','CAFE ORGANICO','122d28','b96639'),('Vital','GRANOLA','c06c3c','993c26'),('Fruta','FRESA','cb3d53','fa5458')]):
    im=Image.new('RGB',(512,512),'#'+color);d=ImageDraw.Draw(im)
    def label(y,t,s,c='white',face='arialbd'):
        d.text((256,y),t,font=ImageFont.truetype('C:/Windows/Fonts/'+face+'.ttf',s),fill=c,anchor='mm')
    d.ellipse((-250,218,750,729),fill='#fff5df')
    d.rectangle((0,452,512,512),fill='#'+color)
    label(48,'•   E C U A D O R   •',23)
    label(138,name,118,'#fffaf1','georgiab')
    label(259,detail,37,'#'+color)
    for x,y,r in [(183,380,66),(312,371,77),(249,387,67)]:
        for a in range(12):
            co=tuple(min(255,int(fruit[q:q+2],16)*(70+3*a)//100) for q in [0,2,4])
            d.ellipse((x-r+a,y-r+a,x+r-4*a,y+r-5*a),fill=co)
        d.ellipse((x-29,y-r+10,x+1,y-r+21),fill='#fff4cc')
        d.polygon([(x,y-r),(x+33,y-r-19),(x+53,y-r-16),(x+23,y-r+2)],fill='#3e782c')
    label(482,'SELECCION  ESPECIAL    •    500 g',22)
    atlas.paste(im,(512*(i%4),512*(i//4)))
atlas.save(root/'goods.jpg',quality=94)
