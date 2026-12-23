# PixelLab's frames -> two strips for the mockup: snapped to the palette, blue book cut out, shake marks gone. Originals stay.
from PIL import Image
P=[tuple(int(l.strip().lstrip('#')[i:i+2],16) for i in(0,2,4)) for l in open('../../../palette.hex') if l.strip()]
L=lambda f:Image.open(f).convert('RGBA')
B=L('pixellab/unwrap-first.png');near={}
used={B.getpixel((x,y))[:3] for x in range(128) for y in range(128) if B.getpixel((x,y))[3]}
def snap(c):
    if c[3]<128 or (c[2]>c[0]+40 and c[2]>90):return(0,0,0,0)
    if c not in near:near[c]=min([q for q in used if q!=(243,170,117) or q==c[:3]], # new shades never become the bright trim
        key=lambda q:sum((a-b)**2 for a,b in zip(q,c)))+(255,)
    return near[c]
def strip(fs,out):
    s=Image.new('RGBA',(128*len(fs),128))
    for k,f in enumerate(fs):s.paste(f,(128*k,0))
    s.save(out);print(out,s.size)
U=[]
for n in range(15):
    f=L(f'pixellab/unwrap-{n:02}.png');f.putdata([snap(c) for c in f.get_flattened_data()]);U.append(f)
strip(U,'pixellab/unwrap-strip.png')
W=[];off=[]
b=B.load()
for n in range(9):
    f=L(f'pixellab/wobble-{n:02}.png');p=f.load()
    best=min(((sum(p[x+dx,y+dy]!=b[x,y] for x in range(20,108,3) for y in range(60,118,3)),dx,dy) for dx in range(-3,4) for dy in range(-4,5)));_,dx,dy=best;off.append((dx,dy))
    o=Image.new('RGBA',(128,128));o.paste(B,(dx,dy),B);q=o.load()
    for x in range(15+26,15+76):
        for y in range(8+13,8+46):
            c=snap(p[x+dx,y+dy]) if 0<=y+dy<128 else(0,0,0,0)
            if c[3]:q[x+dx,y+dy]=c
    W.append(o)
strip(W,'pixellab/wobble-strip.png');print('offsets',off)
