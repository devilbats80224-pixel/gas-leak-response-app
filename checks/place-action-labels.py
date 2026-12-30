"""Source-pixel-aware placement of short action words near their exact control."""
from PIL import Image
import numpy as np
from functools import lru_cache
from scipy.ndimage import maximum_filter,minimum_filter

def hit(a,b,pad=0):
 x,y,w,h=a;u,v,W,H=b
 return x<u+W+pad and x+w>u-pad and y<v+H+pad and y+h>v-pad

def place_labels(path,rects,labels,avoid=(),large=False):
 a=np.asarray(Image.open(path).convert('RGB'));H,W=a.shape[:2];placed=[];result=[]
 @lru_cache(None)
 def blank(w,h):
  # exact top-left windows, bright low-contrast/matte uniform tiles only.
  lo=np.stack([minimum_filter(a[:,:,i],size=(h,w),origin=((h-1)//2,(w-1)//2),mode='nearest') for i in range(3)])
  hi=np.stack([maximum_filter(a[:,:,i],size=(h,w),origin=((h-1)//2,(w-1)//2),mode='nearest') for i in range(3)])
  # scipy origin gives the window ending at output pixel; inspect exact tile after coarse mask.
  return lo,hi
 def flat(r):
  x,y,w,h=r
  if x<1 or y<1 or x+w>=W or y+h>=H:return False
  t=a[y:y+h,x:x+w];lo=t.min(axis=(0,1));hi=t.max(axis=(0,1));spread=int((hi.astype(int)-lo).max())
  return spread<=30 or (int(lo.min())>=205 and spread<=54)
 for k,(r,word) in enumerate(zip(rects,labels)):
  x,y,rw,rh=r;h=19 if large else (12 if W<500 else 16);w=max(19,len(word)*(13 if large else (9 if W<500 else 11))+(6 if large else 4))
  forbidden=[q for i,q in enumerate(rects) if i!=k]+list(avoid)+placed
  # Prioritize truly adjacent edge, then nearby source blank; own empty margin allowed.
  options=set()
  for d in (1,2,4,6,9,15,23,34,49,65,86,110):
   for xx in range(max(1,x-w+8),min(W-w-1,x+rw-8)+1,3):
    options.add((xx,y-h-d));options.add((xx,y+rh+d))
   for yy in range(max(1,y-h+5),min(H-h-1,y+rh-5)+1,3):
    options.add((x-w-d,yy));options.add((x+rw+d,yy))
  # own blank extent; never cover other controls, red badges or actual ink
  for xx in range(x+2,x+rw-w-1,3):
   for yy in range(y+2,y+rh-h-1,3):options.add((xx,yy))
  candidates=[]
  for xx,yy in options:
   b=(xx,yy,w,h)
   if xx<1 or yy<1 or xx+w>=W or yy+h>=H or any(hit(b,q,1) for q in forbidden):continue
   over=hit(b,r)
   gap=max(x-(xx+w),xx-(x+rw),y-(yy+h),yy-(y+rh),0)
   # exact shortest-axis leader; require source whitespace and no foreign control
   line=None
   if not over and gap>2:
    if xx+w<x and yy<y+rh and yy+h>y:
     cy=max(y,min(y+rh-1,yy+h//2));line=(xx+w,cy,x-xx-w,2)
    elif xx>x+rw and yy<y+rh and yy+h>y:
     cy=max(y,min(y+rh-1,yy+h//2));line=(x+rw,cy,xx-x-rw,2)
    elif yy+h<y and xx<x+rw and xx+w>x:
     cx=max(x,min(x+rw-1,xx+w//2));line=(cx,yy+h,2,y-yy-h)
    elif yy>y+rh and xx<x+rw and xx+w>x:
     cx=max(x,min(x+rw-1,xx+w//2));line=(cx,y+rh,2,yy-y-rh)
    else:continue
    if any(hit(line,q,1) for q in forbidden) or not flat(line):
     if gap>38:continue
     line=None
   if not flat(b):continue
   # Closest source, prefer top/left, small source footprint.
   candidates.append((gap+18*over,abs(xx-x)+abs(yy-y),xx,yy,line))
  if not candidates:
   # No source-safe local tile. Keep source pixels untouched and add an explicitly
   # individual side callout outside the source, horizontally aligned to its box.
   result.append((None,None,word));continue
  _,_,xx,yy,line=min(candidates,key=lambda q:q[:4]);b=(xx,yy,w,h);placed.append(b)
  if line:placed.append(line)
  result.append((b,line,word))
 return result
