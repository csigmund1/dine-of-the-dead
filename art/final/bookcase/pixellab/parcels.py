# PixelLab's two parcels -> as big as a book. Plain paper, label and string are repeated; nothing is stretched. Originals stay.
from PIL import Image
def pong(a,b,k):                       # k steps through a..b and back
    n=b-a+1; k%=2*n; return a+(k if k<n else 2*n-1-k)
def grow(src,rowplan,cols,out):
    im=Image.open(src).convert('RGBA');x0,y0,x1,y1=im.getbbox();rows=[]
    for y in range(y0,y1):
        rows.append(y)
        if rowplan and y==rowplan[1]: rows+= [pong(rowplan[0],rowplan[1],2*(rowplan[1]-rowplan[0]+1)-1-k) for k in range(rowplan[2])]
    p=im.load();res=[]
    for y in rows:
        line=[]
        for x in range(x0,x1):
            line.append(p[x,y])
            for a,b,n in cols(y):
                if x==b: line+=[p[pong(a,b,b-a+1+k),y] for k in range(n)]
        res.append(line)
    o=Image.new('RGBA',(len(res[0]),len(res)));o.putdata([c for l in res for c in l]);o.save(out);print(out,o.size)
grow('pixellab/parcel-1.png',(68,80,8),lambda y:[(30,37,12),(87,93,12)] if 29<=y<=57 else [(48,57,12),(65,74,12)],'pixellab/parcel-1-book.png')
# the neat one's string goes behind its label, so words can be read: the label's own columns beside it are carried across
im=Image.open('pixellab/parcel-1-book.png');p=im.load()
for y in range(48,86):
    for x in range(46,54):p[x,y]=p[x-9,y]
im.save('pixellab/parcel-1-book.png')
def widen(src,n,out):
    """Adds n columns along the calmest top-to-bottom paths (each repeats its own pixel), spread apart so none shows."""
    im=Image.open(src).convert('RGBA');im=im.crop(im.getbbox());W,H=im.size;p=im.load()
    d=lambda a,b:sum(abs(u-v) for u,v in zip(a,b))
    E=[[(d(p[x,y],p[min(W-1,x+1),y])+d(p[x,y],p[max(0,x-1),y])+d(p[x,y],p[x,min(H-1,y+1)]))/3+(9999 if x<5 or x>W-6 or(26<=x<=54 and 22<=y<=50) else 0) for x in range(W)] for y in range(H)]
    ins=[[] for _ in range(H)]
    for _ in range(n):
        C=[E[0][:]];B=[]
        for y in range(1,H):
            r=[];b=[]
            for x in range(W):
                k=min((x+o for o in(-1,0,1) if 0<=x+o<W),key=lambda q:C[-1][q]+(q!=x)*6);b.append(k);r.append(E[y][x]+C[-1][k]+(k!=x)*6)
            C.append(r);B.append(b)
        x=min(range(W),key=lambda q:C[-1][q])
        for y in range(H-1,-1,-1):
            ins[y].append(x)
            for o,w in((0,5000),(1,900),(2,300),(3,120)):
                for q in{x-o,x+o}:
                    if 0<=q<W:E[y][q]+=w
            if y:x=B[y-1][x]
    o=Image.new('RGBA',(W+n,H));q=o.load()
    for y in range(H):
        t=0
        for x in range(W):
            for _ in range(1+ins[y].count(x)):q[t,y]=p[x,y];t+=1
    o.save(out);print(out,o.size)
widen('pixellab/parcel-2.png',10,'pixellab/parcel-2-book.png')
