"""Compile native cosmetic masks at master resolution, preserving skin and ink.

Contours follow the current HD art. No old 480px horizontal hair/skirt cutoffs.
Run after editing a master or the region contours, with Pillow, NumPy and OpenCV.
"""
from pathlib import Path
import ast, json, argparse
from PIL import Image, ImageDraw, ImageColor, ImageFilter
import numpy as np
import cv2

ROOT = Path(__file__).resolve().parents[1]
source = (ROOT/'tools/build_rig.py').read_text(encoding='utf-8')
def literal(name, end):
    return ast.literal_eval(source.split('\n'+name+'=',1)[1].split(end,1)[0].strip())
meta = {c:json.loads((ROOT/'assets/rig'/c/'rig.json').read_text()) for c in ['ruby','neko','guizz','meli','zomby']}
palettes = {name: literal(name, end) for name,end in [('hair','\neyes='),('eyes','\ncloth='),('cloth','\nY,X=')]}
# Lower contours include the hanging locks while avoiding necklines and sleeves.
contours = {
 'ruby': [(0,0),(480,0),(480,252),(305,255),(286,254),(279,242),(263,237),(240,233),(219,237),(203,251),(183,256),(0,252)],
 'neko': [(0,0),(480,0),(480,263),(305,265),(281,256),(270,243),(253,230),(229,230),(211,241),(199,257),(175,265),(0,263)],
 'guizz':[(0,0),(480,0),(480,277),(303,280),(279,268),(265,256),(250,244),(231,244),(216,258),(198,276),(172,281),(0,277)],
 'meli': [(0,0),(480,0),(480,254),(289,256),(266,253),(255,241),(242,239),(229,241),(217,252),(194,256),(0,254)],
 'zomby':[(0,0),(480,0),(480,211),(310,214),(288,214),(277,214),(259,217),(239,213),(220,210),(201,207),(182,204),(0,204)]
}
def polygon(points,size):
    im=Image.new('L',size)
    ImageDraw.Draw(im).polygon([(round(x*size[0]/480),round(y*size[1]/480)) for x,y in points],fill=255)
    return np.array(im.filter(ImageFilter.GaussianBlur(.55)),dtype=np.float32)/255

parser=argparse.ArgumentParser();parser.add_argument('--character',choices=list(meta));args=parser.parse_args()
for c,m in meta.items():
    if args.character and c!=args.character: continue
    folder=ROOT/'assets/rig'/c
    master=Image.open(folder/'master.webp').convert('RGBA')
    a=np.array(master); rgb=a[:,:,:3].astype(np.float32)/255; alpha=a[:,:,3].astype(np.float32)/255
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV); h,s,v=hsv.transpose(2,0,1)
    yy,xx=np.mgrid[:master.height,:master.width]; x=xx*480/master.width; y=yy*480/master.height
    skin=((h<48)|(h>345))&(s>.055)&(s<.68)&(v>.52)
    hair_region=polygon(contours[c],master.size)
    iris=np.maximum.reduce([np.clip((1-((x-ex)/rx)**2-((y-ey)/ry)**2)*9,0,1) for ex,ey,rx,ry in m['eyes']])
    hue={'ruby':(h<28)|(h>315),'neko':(h>285)|(h<28),'guizz':(h>190)&(h<320),'meli':(h>45)&(h<180),'zomby':(h>185)&(h<330)}[c]
    hair=hair_region*hue*(~skin)*(1-iris)*np.clip((s-.055)*14,0,1)
    if c=='meli': hair*=np.clip((y-95)/9,0,1)
    # White and silver strands are intrinsic identity details, never recolored.
    hair*=np.clip((s-.075)*12,0,1)
    if c=='zomby': hair*=np.clip((s-.24)*10,0,1)
    if c=='neko':
        # Inner ear triangles only. The old broad polygons crossed the fringe.
        for ear in [[(166,62),(197,81),(180,91)],[(282,79),(310,61),(305,92)]]:
            hair*=1-polygon(ear,master.size)
    eye_hue={'ruby':(h<45)|(h>315),'neko':(h<45)|(h>315),'guizz':(h>235)&(h<320),'meli':(h>40)&(h<190),'zomby':(h>175)&(h<290)}[c]
    eyes=iris*eye_hue*np.clip((s-.09)*9,0,1)*np.clip((v-.16)*9,0,1)*np.clip((.98-v)*12,0,1)
    garment=(1-hair_region)*(~skin)*(1-iris)*np.clip((s-.065)*10,0,1)*np.clip((.94-v)*12,0,1)
    if c in ('ruby','neko'):
        hem=[(480,325),(314,325),(301,337),(279,347),(257,351),(240,353),(217,351),(196,345),(178,336),(165,325),(0,325)]
        garment*=polygon([(0,0),(480,0),*hem],master.size)
    if c=='neko':
        # Navy jacket and charcoal skirt are separate from burgundy stockings.
        garment*=((h>185)&(h<315))
    if c=='guizz':
        for leg in [[(206,343),(239,345),(232,377),(208,377)],[(247,343),(281,335),(276,377),(243,377)]]:
            garment*=1-polygon(leg,master.size)
    if c=='meli':
        garment*=((h<35)|(h>310))
        garment=np.maximum(garment,((y<154)&((h<30)|(h>320)))*np.clip((s-.18)*8,0,1))
    masks={'hair':hair,'eyes':eyes,'cloth':garment}
    master.resize((768,768),Image.Resampling.LANCZOS).save(folder/'base.png',optimize=True)
    master.save(folder/'base-hd.webp',quality=96,method=3)
    for slot,palette in palettes.items():
        mask=np.clip(masks[slot]*alpha,0,1)
        Image.fromarray(np.uint8(mask*255)).resize((480,480),Image.Resampling.LANCZOS).save(folder/(slot+'-mask.png'))
        for name,color in palette.items():
            if name.startswith('zomby-') and c!='zomby': continue
            target=np.array(ImageColor.getrgb(color),dtype=np.float32).reshape(1,1,3)/255
            th=cv2.cvtColor(target,cv2.COLOR_RGB2HSV)[0,0]
            recolor=hsv.copy();recolor[:,:,0]=th[0];recolor[:,:,1]=np.clip(s*.43+th[1]*.65,0,.92);recolor[:,:,2]=np.clip(v*(.82+.35*th[2])+(.07 if slot=='eyes' else .015),0,1)
            if name=='silver': recolor[:,:,1]=s*.12;recolor[:,:,2]=np.clip(v*1.35+.12,0,1)
            out=Image.fromarray(np.uint8(np.clip(cv2.cvtColor(recolor,cv2.COLOR_HSV2RGB),0,1)*255)).convert('RGBA')
            out.putalpha(Image.fromarray(np.uint8(mask*255)))
            out.resize((768,768),Image.Resampling.LANCZOS).save(folder/f'{slot}-{name}.png',optimize=True)
            out.save(folder/f'{slot}-{name}-hd.webp',quality=95,method=3)
    print('Compiled continuous HD masks',c,flush=True)

# Contours are also the single source for rigid animation attachments.
(ROOT/'character-regions.js').write_text('window.RPBCharacterRegions='+json.dumps(contours,separators=(',',':'))+';\n',encoding='utf-8')
