# Joins PixelLab's two pictures into brain.png: brain-8 is larger and crisper, but was drawn up to the canvas edge, so its top, foot
# and right side are cut off. Those come from brain-2 (the picture brain-8 was made from), larger with smooth edges, joined along the
# line where the two agree best. python3 join.py
import numpy as np
from PIL import Image
from scipy import ndimage as nd
old=Image.open('brain-2.png').convert('RGBA'); new=Image.open('brain-8.png').convert('RGBA')
# How the new, larger picture lies over the old one: the scale and shift where their outlines and shades agree best.
g=lambda im:np.where(np.array(im)[...,3]>0,np.array(im.convert('RGB').convert('L')).astype(float),0)
A=g(old); best=None
for k in np.arange(1.52,1.76,.01):
    b=g(new.resize((round(300/k),round(400/k)),Image.BOX)); hb,wb=b.shape
    for dy in range(0,14):
        for dx in range(2,20):
            t=A[dy:dy+hb,dx:dx+wb]
            if t.shape!=b.shape: continue
            e=((t-b)**2).mean()
            if best is None or e<best[0]: best=(e,k,dx,dy)
e,k,dx,dy=best; print('new over old: scale %.2f shift %d,%d, difference %.0f'%(k,dx,dy,e))
# PixelLab drew it up to the canvas edge, so its top, foot and right side are cut off. They come from the old picture, made larger with
# smooth edges, and join along the line where the two pictures agree best.
size=(round(200*k),round(256*k)); src=np.array(old); cols=[tuple(c) for c in np.unique(src.reshape(-1,4),axis=0)]
jj,ii=np.mgrid[0:size[1],0:size[0]]; at=[(jj+.5)/k-.5,(ii+.5)/k-.5]
score=np.stack([nd.map_coordinates(nd.gaussian_filter((src==np.array(c)).all(-1).astype(float),.45),at,order=1,mode='nearest') for c in cols]); large=np.array(cols,'uint8')[score.argmax(0)]
nw=np.array(new); X0,Y0=round(dx*k),round(dy*k); both=large.copy(); gray=lambda q:np.where(q[...,3]>0,q[...,:3].astype(float)@[.3,.59,.11],0)
diff=nd.gaussian_filter(np.abs(gray(large[Y0:Y0+394,X0:X0+300])-gray(nw[:394])[:,:size[0]-X0]),1.2)
def seam(d): # the cheapest way across, moving at most one step up or down each time
    c=d.copy()
    for x in range(1,c.shape[1]): p=np.pad(c[:,x-1],1,constant_values=1e9); c[:,x]+=np.minimum(np.minimum(p[:-2],p[1:-1]),p[2:])
    y=int(c[:,-1].argmin()); out=[y]
    for x in range(c.shape[1]-1,0,-1): t=[(c[q,x-1],q) for q in(y-1,y,y+1) if 0<=q<c.shape[0]]; y=min(t)[1]; out.append(y)
    return np.array(out[::-1])
top=6+seam(diff[6:58]); right=seam(diff[:,-34:].T) # the right side is short of a sliver too
m=np.zeros((394,diff.shape[1]),bool)
for x in range(m.shape[1]): m[top[x]:,x]=True
for y in range(394): m[y,m.shape[1]-34+right[y]:]=False
m&=nw[:394,:m.shape[1],3]>0; region=both[Y0:Y0+394,X0:X0+m.shape[1]]; inner=np.zeros_like(m)
for x in range(m.shape[1]): inner[top[x]:,x]=True
for y in range(394): inner[y,m.shape[1]-34+right[y]:]=False
region[inner]=nw[:394,:m.shape[1]][inner]; both=Image.fromarray(both); both.save('../brain.png')
print('top joined between rows',top.min(),'and',top.max(),'mean difference along it',round(float(diff[top,np.arange(len(top))].mean()),1))
