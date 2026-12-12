"""Register pose artwork on the neutral actor's coordinate system.

Usage: python tools/build_encore_art.py PATH_TO_SOURCE_SHEETS
The source folder contains ruby/neko/guizz/zomby.png (2x2 winter sheets)
and coffer.png (closed above open). The original default sheets stay intact.
Requires Pillow, NumPy and SciPy.
"""
from pathlib import Path
import sys

from scipy import ndimage
import numpy as np
from PIL import Image, ImageColor

ROOT = Path(__file__).resolve().parents[1]
EDGE = 440
# Iris centers on the reviewed 220px previews (idle, hit, celebration, miss, greeting).
EYES = {
    "ruby": [(94,85,128,85), (98,83,130,83), (95,82,128,82), (98,82,130,82), (97,83,128,83)],
    "neko": [(94,83,129,83), (99,78,130,78), (95,78,126,78), (98,79,128,79), (97,77,128,77)],
    "guizz": [(95,92,126,92), (107,88,134,88), (96,89,118,89), (108,90,132,90), (95,89,122,89)],
    "zomby": [(103,80,130,83), (104,81,132,83), (100,81,125,83), (105,81,133,83), (103,80,132,81)],
}
EYE_COLORS = {"aqua":"#37c6d8", "amber":"#e9a335", "violet":"#9b62e5", "emerald":"#43c87d", "rose":"#e978ad"}


def bound(image):
    return image.getchannel("A").point(lambda a: 255 if a >= 161 else 0).getbbox()


def clean(image):
    rgba = np.array(image)
    labels, count = ndimage.label(rgba[..., 3] > 20)
    if not count:
        raise ValueError("Source has no opaque artwork")
    largest = 1 + np.argmax(np.bincount(labels.ravel())[1:])
    keep = ndimage.binary_dilation(labels == largest, iterations=2)
    rgba[..., 3] *= keep
    return Image.fromarray(rgba)


def tiles(image):
    w, h = image.size
    return [image.crop((x*w//2, y*h//2, (x+1)*w//2, (y+1)*h//2)) for y in range(2) for x in range(2)]


def register(image, factor, anchor, target):
    resized = image.resize(tuple(round(n*factor) for n in image.size), Image.Resampling.LANCZOS)
    result = Image.new("RGBA", (EDGE, EDGE))
    result.paste(resized, tuple(round(t-a*factor) for a,t in zip(anchor,target)))
    return result


def save_sheet(cels, path, **settings):
    sheet = Image.new(cels[0].mode, (EDGE*2, EDGE*2))
    for n, cel in enumerate(cels):
        sheet.paste(cel, (n%2*EDGE, n//2*EDGE))
    sheet.save(path, method=6, **settings)


def smooth(lo, hi, values):
    t = np.clip((values-lo)/(hi-lo), 0, 1)
    return t*t*(3-2*t)


def iris(shape, eyes, rx, ry):
    y,x = np.mgrid[:shape[0], :shape[1]]
    return np.maximum(*[1-smooth(.58, 1.1, ((x-ex)/rx)**2+((y-ey)/ry)**2) for ex,ey in eyes])


def region_mask(image, character, eyes, floor):
    hsv = np.asarray(image.convert("RGB").convert("HSV")).astype("float32")/255
    h,s,v = hsv.transpose(2,0,1)
    h = h*360
    y,x = np.mgrid[:EDGE,:EDGE]
    eye_y = sum(p[1] for p in eyes)/2
    eye_x = sum(p[0] for p in eyes)/2
    skin = (((h < 45) | (h > 348)) & (s < .64) & (v > .47))
    eyes_region = iris((EDGE, EDGE), eyes, 13 if character == "zomby" else 14, 12 if character == "zomby" else 16)
    red = (h < 42) | (h > 310)
    cold = (h > 177) & (h < 327)
    hair_hue = red if character in ("ruby", "neko") else cold
    eye_hue = red if character in ("ruby", "neko") else cold
    pigment = smooth(.045,.22,s)*smooth(.07,.26,v)
    eyes_weight = eyes_region*eye_hue*pigment*(~skin)
    face_boundary = eye_y + {"ruby":57,"neko":47,"guizz":54,"zomby":34}[character]
    hair_bottom = face_boundary - 18*np.exp(-((x-eye_x)/47)**2)
    hair = (1-smooth(hair_bottom-8,hair_bottom+7,y))*hair_hue*(~skin)*pigment*(1-eyes_region)
    cloth = smooth(hair_bottom-5,hair_bottom+10,y)*(~skin)*smooth(.06,.23,s)*(1-eyes_region)
    if character == "ruby":
        cloth *= 1-smooth(floor-91,floor-77,y)
    if character == "neko":
        cloth *= cold*(1-smooth(floor-91,floor-77,y))
    if character == "zomby":
        hair *= smooth(.16,.29,s)
    alpha = smooth(.04,.7,np.asarray(image)[...,3]/255)
    return Image.fromarray(np.uint8(np.clip(np.dstack((cloth,hair,eyes_weight))*alpha[...,None],0,1)*255))


def wizz_irises():
    """Hue shift the continuous iris gradient, leaving its highlights and pupil intact."""
    folder = ROOT/"assets/rig/ruby"
    image = Image.open(folder/"master.webp").convert("RGBA")
    hsv = np.asarray(image.convert("RGB").convert("HSV")).astype("float32")/255
    h,s,v = hsv.transpose(2,0,1)
    h = h*360
    # Landmarks use the neutral 768px texture. Bright red reflections are
    # inside the iris and must change hue along with the surrounding red.
    scale = image.width/768
    centers = [(340*scale,297*scale),(440*scale,297*scale)]
    y,x = np.mgrid[:image.height,:image.width]
    matte = np.maximum(*[1-smooth(.82,1.15,((x-ex)/(22*scale))**2+((y-ey)/(27*scale))**2) for ex,ey in centers])
    mask = matte*smooth(.13,.51,s)*smooth(.07,.29,v)
    mask *= ((h<42)|(h>310))
    mask *= 1-smooth(.22,.40,h/60)*smooth(.63,.81,v)*(1-smooth(.40,.64,s))*(h<60)
    for name,color in EYE_COLORS.items():
        target = Image.new("RGB", (1,1), ImageColor.getrgb(color))
        th = np.asarray(target.convert("HSV"))[0,0]/255
        tint = hsv.copy()
        tint[...,0] = th[0]
        tint[...,1] = np.clip(s*(.86+.18*th[1]),0,1)
        tint[...,2] = np.clip(v*(.97+.08*th[2]),0,1)
        out = Image.fromarray(np.uint8(np.clip(tint,0,1)*255), mode="HSV").convert("RGBA")
        out.putalpha(Image.fromarray(np.uint8(mask*255)))
        out.resize((768,768),Image.Resampling.LANCZOS).save(folder/f"eyes-{name}.png",optimize=True)
        out.save(folder/f"eyes-{name}-hd.webp",quality=96,method=6)


def main(sources):
    poses = ROOT/"assets/poses"
    for c, landmarks in EYES.items():
        base = Image.open(ROOT/f"assets/rig/{c}/base.png").convert("RGBA").resize((EDGE,EDGE),Image.Resampling.LANCZOS)
        _,top,_,floor = bound(base)
        idle_l,_,idle_r,_ = map(lambda v: v*2,landmarks[0])
        head_x = (idle_l+idle_r)/2
        cels, masks = [], []
        for image, landmark in zip(tiles(Image.open(poses/f"{c}.webp").convert("RGBA")), landmarks[1:]):
            left,y1,right,y2 = [v*2 for v in landmark]
            center = (left+right)/2
            _,image_top,_,image_floor = bound(image)
            height_scale = (floor-top)/(image_floor-image_top)
            head_scale = (idle_r-idle_l)/(right-left)
            scale = height_scale*.86 + np.clip(head_scale, height_scale*.94, height_scale*1.06)*.14
            result = register(image, scale, (center,image_floor), (head_x,floor))
            eyes = [(head_x+(x-center)*scale, floor+(y-image_floor)*scale) for x,y in [(left,y1),(right,y2)]]
            cels.append(result)
            masks.append(region_mask(result,c,eyes,floor))
        save_sheet(cels, poses/f"{c}-encore.webp", quality=91)
        save_sheet(masks, poses/f"{c}-regions.webp", lossless=True)
        bx0,_,bx1,_ = bound(base)
        winter_cels = []
        for raw in tiles(Image.open(sources/f"{c}.png").convert("RGBA")):
            im = clean(raw)
            _,y0,_,y1 = bound(im)
            # Center the head independently of waving hands and keep one ground line.
            upper = im.crop((0,y0,im.width,round(y0+(y1-y0)*.40)))
            hx0,_,hx1,_ = bound(upper)
            height = floor-top
            winter_cels.append(register(im,height/(y1-y0),((hx0+hx1)/2,y1),((bx0+bx1)/2,floor)))
        save_sheet(winter_cels, poses/f"{c}-winter.webp", quality=91)

    wizz_irises()
    sheet = Image.open(sources/"coffer.png").convert("RGBA")
    cut = sheet.height*43//100
    art = ROOT/"assets/ui/encore"
    for name, frame in [
        ("latched",sheet.crop((0,0,sheet.width,cut))),
        ("unsealed",sheet.crop((0,cut,sheet.width,sheet.height)))
    ]:
        crop = clean(frame)
        crop = crop.crop(bound(crop))
        width = 554
        crop = crop.resize((width,round(width*crop.height/crop.width)), Image.Resampling.LANCZOS)
        card = Image.new("RGBA",(600,540))
        card.paste(crop,((card.width-crop.width)//2,card.height-24-crop.height))
        card.save(art/f"coffer-{name}.webp",quality=92,method=6)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
