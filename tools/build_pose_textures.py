"""Compile the original and winter artwork at standard and HD render sizes.

Provide two folders of original 2×2 source sheets, named by artist ID.
Use the waifu2x VGG7 art model from nagadomi/waifu2x, revision
cc385f97a9debfe611316aabfd5d8bb30ba2dbeb, models/vgg_7/art/scale2.0x_model.json.
SHA-256: 6b36d5673110d4bbe088bb43167f86a3e83c92549f22c7c4d1cff0acc90989ae.
The offline build uses Pillow, NumPy, SciPy, ONNX and ONNX Runtime.
The game only loads the resulting WebP textures.
"""
from argparse import ArgumentParser
from pathlib import Path
from statistics import median
import json

import numpy as np
from PIL import Image
from scipy import ndimage

from build_encore_art import EDGE, EYES, ROOT, bound, clean, region_mask, tiles

HD_EDGE = 1024


def make_refiner(model_path):
    import onnxruntime
    from onnx import TensorProto, helper, numpy_helper

    layers = json.loads(model_path.read_text())
    nodes, weights = [], []
    source = "input"
    for index, layer in enumerate(layers):
        target = f"conv{index}"
        shape = (layer["nOutputPlane"], layer["nInputPlane"], 3, 3)
        weights.extend(numpy_helper.from_array(np.array(layer[field], dtype=np.float32).reshape(dims), target+field)
                       for field,dims in (("weight",shape),("bias",(shape[0],))))
        nodes.append(helper.make_node("Conv", [source,target+"weight",target+"bias"], [target], kernel_shape=[3,3]))
        source = target
        if index<len(layers)-1:
            source = f"relu{index}"
            nodes.append(helper.make_node("LeakyRelu", [target], [source], alpha=.1))
    graph = helper.make_graph(
        nodes,"waifu2x-vgg7",
        [helper.make_tensor_value_info("input",TensorProto.FLOAT,[1,3,"padded_h","padded_w"])],
        [helper.make_tensor_value_info(source,TensorProto.FLOAT,[1,3,"h","w"])],
        weights,
    )
    model = helper.make_model(graph,ir_version=9,opset_imports=[helper.make_opsetid("",17)])
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 2
    session = onnxruntime.InferenceSession(model.SerializeToString(),options,providers=["CPUExecutionProvider"])
    pad = len(layers)

    def refine(image):
        rgba = np.asarray(image)
        # Extrude the nearest solid color before filtering the transparent contour.
        nearest = ndimage.distance_transform_edt(rgba[...,3]<128, return_distances=False, return_indices=True)
        filled = Image.fromarray(rgba[tuple(nearest)][...,:3])
        rgb = np.asarray(filled.resize((2*image.width,2*image.height),Image.Resampling.NEAREST),dtype=np.float32)/255
        result = np.empty_like(rgb)
        padded = np.pad(rgb,((pad,pad),(pad,pad),(0,0)),mode="edge")
        for y in range(0,rgb.shape[0],192):
            for x in range(0,rgb.shape[1],192):
                h,w = min(192,rgb.shape[0]-y),min(192,rgb.shape[1]-x)
                patch = padded[y:y+h+2*pad,x:x+w+2*pad]
                data = np.ascontiguousarray(patch.transpose(2,0,1)[None])
                result[y:y+h,x:x+w] = session.run(None,{"input":data})[0][0].transpose(1,2,0)
        output = Image.fromarray(np.uint8(np.clip(result,0,1)*255))
        output.putalpha(image.getchannel("A").resize(output.size,Image.Resampling.LANCZOS))
        return output
    return refine


def head_span(image):
    alpha = np.asarray(image.getchannel("A"))
    _,top,_,floor = bound(image)
    # This band runs through the hair, above the hands and the mouth.
    spans = [np.flatnonzero(row>160) for row in alpha[round(top+(floor-top)*.20):round(top+(floor-top)*.32)]]
    return median(row[0] for row in spans if len(row)), median(row[-1]+1 for row in spans if len(row))


def registration(image, neutral):
    _,top,_,floor = bound(image)
    _,base_top,_,base_floor = bound(neutral)
    left,right = head_span(image)
    base_left,base_right = head_span(neutral)
    sy = (base_floor-base_top)/(floor-top)
    sx = min(sy*1.16,max(sy*.84,(base_right-base_left)/(right-left)))
    dx = (base_left+base_right)/2 - sx*(left+right)/2
    dy = base_floor - sy*floor
    return sx,sy,dx,dy


def neutral_art(artist, winter):
    base = Image.open(ROOT/f"assets/rig/{artist}/base-hd.webp").convert("RGBA")
    if not winter:
        return base
    source = Image.open(ROOT/f"assets/skins/winter/hd/{artist}.webp").convert("RGBA")
    x0,y0,x1,y1 = bound(source)
    bx0,by0,bx1,by1 = bound(base)
    scale = min((by1-by0)/(y1-y0),base.width*.96/(x1-x0))
    neutral = Image.new("RGBA",base.size)
    neutral.paste(source.resize((round(source.width*scale),round(source.height*scale)),Image.Resampling.LANCZOS),
                  (round((bx0+bx1-scale*(x0+x1))/2),round(by1-scale*y1)))
    return neutral


def prior_eye_points(raws, artist, neutral):
    # Undo the neutral-size registration from the original 440px pose export.
    boxes = [im.getchannel("A").point(lambda a:255 if a>100 else 0).getbbox() for im in raws]
    left,top,right,floor = bound(neutral)
    scale = (floor-top)*EDGE/neutral.height/median(b[3]-b[1] for b in boxes)
    x = round((left+right)*EDGE/(2*neutral.width)-median((b[0]+b[2])/2 for b in boxes)*scale)
    for marks,box in zip(EYES[artist][1:],boxes):
        y = round(floor*EDGE/neutral.height-box[3]*scale)
        yield [((2*ex-x)/scale,(2*ey-y)/scale) for ex,ey in zip(marks[::2],marks[1::2])]


def render_frame(source, refine, transform, size):
    sx,sy,dx,dy = transform
    # Retain the RGBA contour from the original. Trim transparent margins for
    # the filter, and then place art at the neutral-size anchor only once.
    x0,y0,x1,y1 = source.getbbox()
    crop = source.crop((x0,y0,x1,y1))
    paint = refine(crop)
    w,h = round((x1-x0)*sx*size),round((y1-y0)*sy*size)
    result = Image.new("RGBA",(HD_EDGE,HD_EDGE))
    paint = paint.resize((w,h),Image.Resampling.LANCZOS)
    result.paste(paint,(round((x0*sx+dx)*size),round((y0*sy+dy)*size)))
    return result


def write_sheet(frames, path, **settings):
    edge = frames[0].width
    sheet = Image.new(frames[0].mode,(edge*2,edge*2))
    for n,frame in enumerate(frames):
        sheet.paste(frame,(n%2*edge,n//2*edge))
    sheet.save(path,method=6,**settings)


def build(artist, source, winter, refine):
    names = ROOT/"assets/poses"
    kind = "winter" if winter else "encore"
    raws = tiles(Image.open(source/f"{artist}.png").convert("RGBA"))
    neutral = neutral_art(artist,winter)
    eye_points = list(prior_eye_points(raws,artist,neutral)) if not winter else [None]*4
    high, standard, masks = [],[],[]
    for raw,eyes in zip(raws,eye_points):
        raw = clean(raw)
        transform = registration(raw,neutral)
        large = render_frame(raw,refine,transform,HD_EDGE/neutral.width)
        small = large.resize((EDGE,EDGE),Image.Resampling.LANCZOS)
        high.append(large)
        standard.append(small)
        if eyes:
            sx,sy,dx,dy = transform
            eyes = [((sx*x+dx)*EDGE/neutral.width,(sy*y+dy)*EDGE/neutral.height) for x,y in eyes]
            masks.append(region_mask(small,artist,eyes,bound(small)[3]))
    write_sheet(high,names/f"{artist}-{kind}-hd.webp",quality=95,alpha_quality=100)
    write_sheet(standard,names/f"{artist}-{kind}.webp",quality=94,alpha_quality=100)
    if masks:
        write_sheet(masks,names/f"{artist}-regions.webp",lossless=True)
    print(artist,kind,"1024px and 440px per pose",flush=True)


if __name__=="__main__":
    parser=ArgumentParser(description=__doc__)
    parser.add_argument("original",type=Path)
    parser.add_argument("winter",type=Path)
    parser.add_argument("--scale-model",type=Path,required=True)
    parser.add_argument("--artist",choices=EYES,action="append")
    args=parser.parse_args()
    refine=make_refiner(args.scale_model)
    for artist in args.artist or EYES:
        build(artist,args.original,False,refine)
        build(artist,args.winter,True,refine)
