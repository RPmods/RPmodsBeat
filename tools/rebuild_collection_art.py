"""Rebuild registered cosmetic layers from the five generated, aligned HD masters.

ImageGen was used once per original character with the existing base.png as reference.
Shared prompt
Use case: identity-preserve. Redraw this original game character from scratch as
exceptionally crisp production-quality HD 2D anime chibi animation master. Preserve
identity, exact neutral front-facing pose, costume design and colors, proportions,
hair silhouette, eye positions, head/neck/shoulder locations, accessories and mechanical
raven if present. Match reference positioning within a square transparent canvas,
feet aligned, entire body visible. Clean fine ink contours, polished cel shading,
carefully drawn hands, face, clothing seams and hair strands. Fix disconnected neck,
doubles at skirt, white fringe and noisy transparent edges. Keep shoulders and collar
complete and symmetrical. True transparent background, no shadow, text or watermark.
The results were aligned to the canonical bounding boxes before palette regeneration.
"""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=(root/'tools/build_rig.py').read_text(encoding='utf-8')
source=source.replace("r/'tools/rig-source'/f'{c}-idle.png'","r/'assets/rig'/c/'master.webp'")
source=source.replace(".convert('RGBA');a=np.array(base)",".convert('RGBA').resize((480,480),Image.Resampling.LANCZOS);a=np.array(base)")
a=source.index('def save(im,path):');b=source.index('for c,m in meta.items():',a)
source=source[:a]+'''def save(im,path):
 master=Image.open(r/'assets/rig'/path.parent.name/'master.webp').convert('RGBA')
 if path.name=='base.png':
  master.resize((768,768),Image.Resampling.LANCZOS).save(path,optimize=True)
  master.save(path.parent/'base-hd.webp',quality=95,method=3)
  print('Rebuilding',path.parent.name,flush=True)
  return
 slot,variant=path.stem.split('-',1)
 palette={'hair':hair,'eyes':eyes,'cloth':cloth}[slot]
 col=palette[variant]
 source=np.array(master)[:,:,:3]/255.
 fullhsv=cv2.cvtColor(source.astype('float32'),cv2.COLOR_RGB2HSV)
 fh,fs,fv=fullhsv.transpose(2,0,1)
 target=np.array(ImageColor.getrgb(col))/255.
 th=cv2.cvtColor(target.reshape(1,1,3).astype('float32'),cv2.COLOR_RGB2HSV)[0,0]
 recolor=fullhsv.copy();recolor[:,:,0]=th[0];recolor[:,:,1]=np.clip(fs*.43+th[1]*.65,0,.92);recolor[:,:,2]=np.clip(fv*(.82+.35*th[2])+(.07 if slot=='eyes' else .015),0,1)
 if variant=='silver':recolor[:,:,1]=fs*.12;recolor[:,:,2]=np.clip(fv*1.35+.12,0,1)
 rgb=np.uint8(np.clip(cv2.cvtColor(recolor,cv2.COLOR_HSV2RGB),0,1)*255)
 mask=im.getchannel('A').resize(master.size,Image.Resampling.BICUBIC)
 mask=Image.fromarray(np.minimum(np.array(mask),np.array(master.getchannel('A'))))
 layer=Image.fromarray(rgb).convert('RGBA');layer.putalpha(mask)
 layer.resize((768,768),Image.Resampling.LANCZOS).save(path,optimize=True)
 layer.save(path.with_name(path.stem+'-hd.webp'),quality=94,method=3)
''' +source[b:]
exec(compile(source,'tools/build_rig.py','exec'),{'__file__':str(root/'tools/build_rig.py')})
print('HD art and all registered cosmetic layers rebuilt',flush=True)
