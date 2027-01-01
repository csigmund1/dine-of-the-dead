"""Draws the quest board's placeholder pictures: Digby Graves and his top hat (README.md).

Bodies are lit ellipsoids in the palette's colours; faces and trimmings are put on by hand. Run it
in this folder: python3 draw.py
"""
import numpy as np
from PIL import Image
W,H=112,136
hexs=set(l.strip() for l in open('../../palette.hex') if l.strip())
INK='0e0b14'
R=dict(
 shirt=['4c545d','8b9ab1','abbecf','d9e0e4','f3f6ef'], vest=['1d1b1f','2a1f33','47304f','6b4473','9a6a9e'],
 apron=['1f3324','235a62','4f7f7a','4f7f7a','9aa67b'], visor=['1f3324','35552f','5a7f3a','8aaa4a','c1d26a'],
 hair=['4c545d','6c7992','8b9ab1','d9e0e4','f3f6ef'], dark=['0e0b14','1d1b1f','3a3632','595347','667077'],
 cardi=['5c1420','6e222a','9e2834','d8504a','f09990'], pink=['54203f','7b365c','b42a68','eb9cb4','f09990'], pearl=['888373','a7a5a3','d3c1ad','e8e4d7','f3f6ef'],
 pale=['6e3f2e','b55c32','de7d53','f3aa75','fde3a0'], coat=['0e0b14','191c37','272f3b','4c545d','6c7992'],
 brown=['3b2418','5e3a22','8a5a32','b98550','d8a741'])
for r in R.values():
    for c in r: assert c in hexs,c
L=np.array([-.5,-.62,.6]); L/=np.linalg.norm(L)
class P:
    def __init__(s): s.z=np.full((H,W),-1e9); s.id=np.zeros((H,W),int); s.t=np.zeros((H,W)); s.r={} ; s.n=0; s.dots=[]
    def e(s,x,y,z,rx,ry,rz,ramp,clip=None,bias=0,rot=0):
        s.n+=1; s.r[s.n]=ramp; Y,X=np.mgrid[0:H,0:W]+.5
        dx,dy=X-x,Y-y; c,k=np.cos(rot),np.sin(rot); u=(dx*c+dy*k)/rx; v=(-dx*k+dy*c)/ry
        q=1-u*u-v*v; ok=q>0
        if clip: ok&=clip(X,Y)
        w=np.sqrt(np.maximum(q,0)); zz=z+w*rz
        nx,ny,nz=u/rx,v/ry,w/rz; m=np.sqrt(nx*nx+ny*ny+nz*nz)+1e-9; nx,ny=nx*c-ny*k,nx*k+ny*c
        t=(nx*L[0]+ny*L[1]+nz*L[2])/m+bias; put=ok&(zz>s.z)
        s.z[put]=zz[put]; s.id[put]=s.n; s.t[put]=t[put]
    def limb(s,a,b,r0,r1,ramp,n=9):
        for i in range(n):
            f=i/(n-1); r=r0+(r1-r0)*f; s.e(*(a[j]+(b[j]-a[j])*f for j in range(3)),r,r,r,ramp); 
            if i: s.id[s.id==s.n]=s.first; s.r.pop(s.n)
            else: s.first=s.n
    def px(s,c,*pts): s.dots+=[(c,p) for p in pts]
    def out(s):
        o=np.zeros((H,W,4),np.uint8); rgb=lambda c:[int(c[i:i+2],16) for i in(0,2,4)]+[255]
        for y in range(H):
            for x in range(W):
                i=s.id[y,x]
                if not i: continue
                ramp=s.r[i]; t=s.t[y,x]; k=0 if t<-.05 else 1 if t<.28 else 2 if t<.62 else 3 if t<.93 else 4
                for a,b in((0,1),(1,0),(0,-1),(-1,0)): # a line where one part passes in front of another
                    yy,xx=y+a,x+b
                    if 0<=yy<H and 0<=xx<W and s.id[yy,xx] and s.id[yy,xx]!=i and s.z[yy,xx]-s.z[y,x]>2.2: k=0
                o[y,x]=rgb(ramp[k])
        for c,(x,y,*wh) in s.dots:
            w,h=wh or(1,1); o[y:y+h,x:x+w]=rgb(c)
        a=o[...,3]>0; p=np.pad(a,1); near=p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]; o[near&~a]=rgb(INK); return Image.fromarray(o)
def digby(eyes='open',mouth='shut'):
    p=P(); k=R['pale']
    # narrow shoulders in a long black coat, shirt and black tie
    p.e(56,130,0,30,36,16,R['coat']); p.e(35,112,2,11,14,11,R['coat']); p.e(77,112,2,11,14,11,R['coat'])
    p.e(56,132,5,14,38,14,R['shirt'],lambda X,Y:abs(X-56)<2+(122-Y)*.34)
    p.limb((29,114,8),(26,134,16),7,6,R['coat']); p.limb((83,114,8),(86,134,16),7,6,R['coat'])
    p.e(56,92,4,8,12,8,k,bias=-.25)
    # a long, hollow face
    p.e(56,58,14,17,22,16,k); p.e(56,75,15,12,15,13,k); p.e(56,86,17,7,6,9,k)
    p.e(38,62,10,3.5,7,4,k); p.e(74,62,10,3.5,7,4,k)
    p.e(56,66,29,3.6,8,5,k); p.e(44,69,23,4.5,2.6,4,k); p.e(68,69,23,4.5,2.6,4,k)
    # grey side whiskers down to the jaw
    for s in(-1,1): p.e(56+s*16,70,20,3.4,12,5,R['hair'],rot=s*.16); p.e(56+s*13,81,20,3.4,6,4,R['hair'],rot=s*.5)
    # top hat with a mourning band
    p.e(56,45,18,27,5,19,R['dark']); 
    for y in range(12,43,2): p.e(56,y,14,16.5-(y-12)*.03,4,15,R['dark']); p.id[p.id==p.n]=p.first if y>12 else p.n; p.first=p.n if y==12 else p.first
    p.px('54203f',(40,35,33,6)); p.px('7b365c',(40,35,24,1),(41,36,9,4)); p.px('2a1f33',(40,40,33,1))
    p.px('3a3632',(43,12,2,22)); p.px('595347',(44,14,1,18))
    # heavy eyes, dark all round
    for x in(45,61):
        p.px('b55c32',(x-1,58,8,7)); p.px('6e3f2e',(x-1,58,8,2)); p.px('de7d53',(x,65,6,1))
        if eyes=='open': p.px('f3f6ef',(x,60,6,4)); p.px('455f87',(x+2,60,3,4)); p.px('0e0b14',(x+3,61,1,2))
        else: p.px('de7d53',(x,60,6,3)); p.px('6e3f2e',(x,63,6,1))
    p.px('8b9ab1',(43,54,5,2),(48,55,4,2),(64,54,5,2),(60,55,4,2)); p.px('d9e0e4',(43,54,4,1),(64,54,4,1))
    if mouth=='shut': p.px('6e3f2e',(50,80,12,1),(49,79),(62,79)); p.px('b55c32',(52,82,8,1))
    else: p.px('6e3f2e',(51,79,10,1),(51,84,10,1)); p.px('5c1420',(51,80,10,4)); p.px('f3f6ef',(52,80,8,1)); p.px('d8504a',(53,83,6,1))
    # stiff collar, tie, a white lily
    p.px('f3f6ef',(47,97,6,8),(59,97,6,8)); p.px('abbecf',(47,105,6,1),(59,105,6,1),(52,98,1,6),(59,98,1,6))
    p.px('0e0b14',(53,101,6,5),(54,106,4,30)); p.px('4c545d',(54,102,2,2),(55,108,1,20))
    p.px('5a7f3a',(77,113,1,9)); p.px('f3f6ef',(74,107,7,4),(76,105,3,8)); p.px('f5a947',(77,108,1,3)); p.px('abbecf',(74,110,2,1),(79,110,2,1))
    return p.out()
for name,a in(('digby',('open','shut')),('digby-blink',('shut','shut')),('digby-talk',('open','talk'))):
    digby(*a).save(name+'.png')

# --- the hat on the HUD's shelf ---
def small(k,w,h,ox,oy,f,cut=None):
    """parts given in the big bust's numbers, k times as large, with the face drawn by hand after"""
    global W,H
    W0,H0=W,H; W,H=w,h; p=P(); e=p.e
    def E(x,y,z,rx,ry,rz,ramp,clip=None,bias=0,rot=0): e(ox+(x-56)*k,oy+(y-58)*k,z*k,max(1,rx*k),max(1,ry*k),max(1,rz*k),ramp,clip,bias,rot)
    p.E=E; f(p); im=p.out(); W,H=W0,H0; return im
def hatparts(p,ox,oy,k,band=True):
    p.E(56,45,18,27,5,19,R['dark'])
    first=None
    for y in range(12,43,2):
        p.E(56,y,14,16.5,4,15,R['dark'])
        if first is None: first=p.n
        else: p.id[p.id==p.n]=first
def hat(p):
    hatparts(p,19,31,.66); t=22
    p.px('7b365c',(9,t,21,5)); p.px('54203f',(20,t,10,5)); p.px('0e0b14',(21,9,10,17)); p.px('e8e4d7',(22,10,8,15)); p.px('d3c1ad',(22,24,8,1))
    for y in(13,15,17,19): p.px('888373',(24,y,4 if y<19 else 2,1))
small(.66,40,36,20,37,hat).save('top-hat.png')
