# Pinholes and the gutter are filled too, so only real tears let the next leaf show.
# PixelLab's pages -> page-N-clean.png: no binding strip, tans instead of gray specks, lone specks gone. Originals stay.
from PIL import Image
h=lambda s:tuple(int(s[i:i+2],16) for i in(1,3,5))+(255,)
M={h('#a7a5a3'):h('#d3c1ad'),h('#888373'):h('#b98550')}
import os
def fill(im):
    p=im.load();W,H=im.size;seen=set();k=0
    def patch(cells):
        cells=set(cells)
        while cells:
            done={}
            for x,y in cells:
                near=[p[a,b] for a,b in((x+1,y),(x-1,y),(x,y+1),(x,y-1)) if 0<=a<W and 0<=b<H and p[a,b][3]]
                if near:done[x,y]=max(near,key=sum)
            if not done:return
            for c,v in done.items():p[c]=v
            cells-=set(done)
    for x in range(W):
        for y in range(H):
            if p[x,y][3] or (x,y) in seen:continue
            q=[(x,y)];seen.add((x,y));c=[]
            while q:
                a,b=q.pop();c.append((a,b))
                for i in(-1,0,1):
                    for j in(-1,0,1):
                        t=(a+i,b+j)
                        if 0<=t[0]<W and 0<=t[1]<H and t not in seen and not p[t][3]:seen.add(t);q.append(t)
            if len(c)<30:patch(c);k+=len(c)
    g=[(x,y) for x in range(12) for y in range(H) if not p[x,y][3]]
    for c in g:p[c]=h('#d3c1ad')
    return k+len(g)
def line(pts,y):                      # x of a line through the points at height y
    for (y0,x0),(y1,x1) in zip(pts,pts[1:]):
        if y0<=y<=y1:return x0+(x1-x0)*(y-y0)/(y1-y0)
    return 1e9
def corners(im,n):
    '''Cuts away what was painted behind a torn edge (flat brown or tan), along the edge the page already has.'''
    p=im.load();W,H=im.size;out=set()
    if n==5:
        tr=[(0,147),(3,149.5),(8,154),(12,155.5),(14,157),(17,157.5),(19,159),(22,161),(27,163)];br=[(155,163),(164,162),(170,160),(174,159),(180,160),(186,160),(188,155),(193,152),(198,147),(201,143),(204,137)]
        out|={(x,y) for y in range(H) for x in range(W) if x>min(line(tr,y),line(br,y))}
        q=[(W-1,y) for y in range(27,156) if p[W-1,y]==h('#8a5a32')];seen=set(q)      # between them, the flat brown up to the dark edge
        while q:
            x,y=q.pop();out.add((x,y))
            for t in((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                if W-20<=t[0]<W and 27<=t[1]<156 and t not in seen and p[t]==h('#8a5a32'):seen.add(t);q.append(t)
    if n==7:out|={(x,y) for x in range(102,W) for y in range(143,H) if x-102+y-143>=83}
    if n==11:
        out|={(x,y) for x in range(90,W) for y in range(12) if x-90-y>=39}
        br=[(153,139),(156,136),(159,133.5),(167,133),(172,132),(175,131),(178,131)];out|={(x,y) for y in range(153,H) for x in range(W) if x>=line(br,y)}
    for c in out:p[c]=(0,0,0,0)
    for x,y in {(x+a,y+b) for x,y in out for a,b in((1,0),(-1,0),(0,1),(0,-1))}-out:
        if 0<=x<W and 0<=y<H and p[x,y][3] and sum(p[x,y][:3])>300:p[x,y]=h('#8a5a32') # the torn edge itself
    return len(out)
LEFT={1:9,4:4,6:5,8:15};CUT={8:8} # page 8 came as a whole book: only its page is kept
for n in [n for n in range(1,13) if os.path.exists(f'pixellab/page-{n}.png')]:
    left=LEFT.get(n,0)
    im=Image.open(f'pixellab/page-{n}.png').convert('RGBA');im=im.crop((8,7,160,200)) if n==7 else im.crop(im.getbbox());im=im.crop((left,0,im.width,im.height-CUT.get(n,0)))
    p=im.load();W,H=im.size
    for y in range(H):
        for x in range(W):
            p[x,y]=M.get(p[x,y],p[x,y])
    src=im.copy().load();k=0
    for y in range(4,H-4):
        for x in range(4,W-4):
            near=[src[x+a,y+b] for a in(-1,0,1) for b in(-1,0,1) if a or b]
            if src[x,y] not in near and (0,0,0,0) not in near:
                p[x,y]=max(set(near),key=near.count);k+=1
    filled=fill(im);cut=corners(im,n);im.save(f'pixellab/page-{n}-clean.png');print(n,im.size,k,'filled',filled,'cut',cut)
# the blank end leaf: page 7 with its folded corner replaced by its own other bottom corner, so it has no hole at all
im=Image.open('pixellab/page-7-clean.png');W,H=im.size;c=im.crop((0,H-64,64,H)).transpose(Image.FLIP_LEFT_RIGHT);im.paste(c,(W-64,H-64))
assert im.getextrema()[3][0]==255;im.save('pixellab/page-end-clean.png')
