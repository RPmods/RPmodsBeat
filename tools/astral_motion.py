from pathlib import Path
from PIL import Image
import numpy as np
import cv2
A=Path(__file__).resolve().parents[1]/'assets'; chars=['ruby','neko','guizz']; poses=['idle','ready','left','right','up','down','perfect','miss','victory']; Y,X=np.mgrid[:480,:480].astype('float32')
colors={'mint':(91,205,168),'violet':(150,113,230),'gold':(230,180,67),'rose':(225,110,166),'galaxy':(116,150,235)}
for c in chars:
 src=A/'hd'/f'{c}-idle.png'; ar=np.array(Image.open(src).convert('RGBA')); yy,xx=np.where(ar[:,:,3]>40); top,bottom=yy.min(),yy.max(); height=max(1,bottom-top); z=np.clip((bottom-Y)/height,0,1); mid=np.exp(-((Y-(top+height*.48))/(height*.27))**2)
 for j,name in enumerate(['rest-sway','rest-breathe','rest-bow']):
  if j==0: dx=11*z*z;dy=-2*mid
  elif j==1:dx=(X-240)*.022*mid;dy=-4*z+2*mid
  else:dx=-9*z*z;dy=9*z*z
  for f in [src,*sorted((A/'cosmetics').glob(f'{c}-idle-*.png'))]:
   a=cv2.imread(str(f),cv2.IMREAD_UNCHANGED);out=cv2.remap(a,(X-dx).astype('float32'),(Y-dy).astype('float32'),cv2.INTER_LINEAR);target=f.with_name(f.name.replace(f'{c}-idle',f'{c}-{name}',1));cv2.imwrite(str(target),out)
print('rest poses and masks generated')
