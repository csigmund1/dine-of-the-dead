"""Mends PixelLab's originals and brings the frames to their widths by repeating plain columns. Writes art/ and art/frames.json."""
import json
from PIL import Image, ImageOps
O='pixellab/originals/'; load=lambda n:Image.open(O+n+'.png').convert('RGBA')
rgb=lambda h:tuple(int(h[i:i+2],16) for i in(1,3,5))+(255,)
BLUE,CARD,TAN,WHITE,LINE=map(rgb,('#779abd','#e8e4d7','#d3c1ad','#f3f6ef','#b98550'))
def columns(i,xs): o=Image.new('RGBA',(len(xs),i.height)); [o.paste(i.crop((x,0,x+1,i.height)),(k,0)) for k,x in enumerate(xs)]; return o
def fill(i,box,c): i.paste(c,box)
frames={}
def frame(name,i,card):
    p=i.load(); b=[(x,y) for x in range(i.width) for y in range(i.height) if p[x,y]==BLUE]; xs=[x for x,_ in b]; ys=[y for _,y in b]
    for x,y in b: p[x,y]=(0,0,0,0)
    frames[name]=dict(card=card,open=[min(xs),min(ys),max(xs)+1,max(ys)+1]); i.save(f'art/{name}.png')
def card_of(i,row,col):
    p=i.load(); xs=[x for x in range(i.width) if p[x,row][3]]; ys=[y for y in range(i.height) if p[col,y][3]]; return min(xs),min(ys),max(xs)+1,max(ys)+1
# the prints
i=load('print-large'); x0,_,x1,_=card_of(i,80,66); add=132-(x1-x0); i=columns(i,[*range(66),*[66]*add,*range(66,i.width)]); p=i.load()
for x in range(i.width):  # specks beside the tape
    for y in range(i.height):
        if p[x,y][3] and p[x,y]!=rgb('#d8a741') and sum(1 for dx in(-1,0,1) for dy in(-1,0,1) if 0<=x+dx<i.width and 0<=y+dy<i.height and p[x+dx,y+dy][3])<=3: p[x,y]=(0,0,0,0)
b=i.getbbox(); i=i.crop(b); frame('print-large',i,list(card_of(i,60,60)))
i=load('print-small'); x0,_,x1,_=card_of(i,30,10); add=72-(x1-x0); i=columns(i,[*range(12),*[12]*(add//2),*range(12,42),*[42]*(add-add//2),*range(42,i.width)]); b=i.getbbox(); i=i.crop(b); frame('print-small',i,list(card_of(i,30,14)))
# the large mount: see-through slits between the card and its outline
i=load('mount-large'); i=i.crop(i.getbbox()); q=Image.new('RGBA',i.size,TAN); q.alpha_composite(i); i=columns(q,[*range(64),*[64]*(132-i.width),*range(64,i.width)]); frame('mount-large',i,[0,0,i.width,i.height])
# the small mount: its lower corners belong at the foot
i=load('mount-small'); i=i.crop(i.getbbox()); W=i.width; H=i.height; p=i.load(); rows=[]
bottom=next(y for y in range(40,H) if p[W//2,y]==LINE)+1; corner=i.crop((0,bottom-8,W,bottom)); clean=i.crop((0,30,W,31)); last=max(y for y in range(H) if p[W//2,y]==BLUE)
o=Image.new('RGBA',(W,last+1+14))
o.paste(i.crop((0,0,W,40)),(0,0)); [o.paste(clean,(0,y)) for y in range(40,last+1)]
foot=clean.copy(); f=foot.load()
for x in range(1,W-1): f[x,0]=CARD
for y in range(last+1,last+15): o.paste(foot,(0,y))
q=o.load(); left=min(x for x in range(W) if p[x,30]==BLUE); right=max(x for x in range(W) if p[x,30]==BLUE)
for x in range(left,right+1): q[x,last+1]=WHITE
c=corner.load()
for y in range(8):
    for x in range(W):
        if x<8 or x>=W-8:
            if c[x,y] not in(BLUE,WHITE): q[x,o.height-8+y]=c[x,y] if c[x,y]!=TAN else CARD
for x in range(8,W-8): q[x,o.height-1]=LINE
i=columns(o,[*range(W//2),*[W//2]*(72-W),*range(W//2,W)]); frame('mount-small',i,[0,0,i.width,i.height])
# the pages: 184 by 340, taller than any window shows, so rows are left out of the middle and none repeats.
# PixelLab's marks and edge lines on card with a grain drawn here: pale and tan fibres, more of them near the edges.
import random
W,H=184,340; WARM=rgb('#d3c1ad')
def card(seed):
    r=random.Random(seed); i=Image.new('RGBA',(W,H),CARD); p=i.load()
    def fibre(c,n,near):
        for _ in range(n):
            x,y=r.randrange(W),r.randrange(H)
            if near and r.random()>max(0,1-min(W-x,y,H-y)/22): continue
            dx,dy=r.choice(((1,0),(1,0),(0,1),(1,1),(1,-1)))
            for k in range(r.choice((1,1,2,2,3))):
                if 0<=x+dx*k<W and 0<=y+dy*k<H: p[x+dx*k,y+dy*k]=c
    # soft patches where the card is a little paler
    for _ in range(26):
        cx,cy,q=r.randrange(W),r.randrange(H),r.randrange(8,20)
        for _ in range(q*3):
            x,y=int(r.gauss(cx,q/1.6)),int(r.gauss(cy,q/1.6))
            if 0<=x<W and 0<=y<H: p[x,y]=WHITE
    fibre(WHITE,900,False); fibre(WARM,330,False); fibre(WARM,1500,True); return i
def sheet_of(n,art,seed,flat):
    """Lays a PixelLab page's own pixels (all but its plain card) on the grain, its foot at the foot."""
    o=card(seed); q=o.load(); p=art.load(); half=art.height//2
    for x in range(art.width):
        for y in range(art.height):
            if p[x,y] not in flat: q[W-art.width+x, y if y<half else H-art.height+y]=p[x,y]
    for y in range(half,H-half): q[W-1,y]=LINE
    o.save(f'art/page-{n}.png')
i=load('page-1').crop((16,12,177,189)); p=i.load()
for x in range(i.width):
    for y in range(i.height):
        if x<4 and y<170: p[x,y]=CARD
b=Image.new('RGBA',(W,i.height),CARD); b.paste(i,(W-i.width,0))
for x in range(W-i.width+1): b.putpixel((x,i.height-1),LINE)
sheet_of(1,b,11,(CARD,WHITE))
i=load('page-2'); fill(i,(0,0,5,i.height),CARD); sheet_of(2,i,12,(CARD,))
i=load('page-3'); fill(i,(0,0,3,i.height),CARD); stain=i.crop((64,180,92,198)); plain=i.crop((30,176,31,200)); [i.paste(plain,(x,176)) for x in range(60,96)]; sheet_of(4,i,14,(CARD,)); i.paste(stain,(146,178)); sheet_of(3,i,13,(CARD,))
for n in('leather','cloth'): i=load('cover-'+n); i.crop(i.getbbox()).save(f'art/cover-{n}.png')
json.dump(frames,open('art/frames.json','w')); print(frames)
