# Traces brain.png into folds.png, the smooth fields the game colours at any zoom (src/game/ui/brain/flesh.ts), two samples to a unit:
# R light, G distance to the nearest crease (x12) or, outside the brain, to the brain (x5), B which patch (0 outside); and folds.json,
# each patch's node or, for a plain one, the nodes round it.
# Every place belongs to the cell that is nearest going over the flesh, where crossing a
# crease costs a lot: so a waking patch ends at a crease where there is one, and in a soft line where there is none. python3 trace.py
import numpy as np, json, heapq
from PIL import Image
from scipy import ndimage as nd
S,PAD,hw,hh=2,40,122,158; W,H=2*(hw+PAD)*S,2*(hh+PAD)*S
nodes=json.load(open('nodes.json'))['real']; ids=[n[0] for n in nodes]; P=[(n[1],n[2]) for n in nodes]
SMALL=np.array(Image.open('small-brain.png').convert('L'))>0 # where the small brain shows under the back
C=lambda h:np.array([int(h[i:i+2],16) for i in(0,2,4)]); VAL={'9e2834':38,'d8504a':83,'9a6a9e':83,'eb9cb4':140,'f09990':140,'e8e4d7':330,'f3f6ef':330}
J,I=np.mgrid[0:H,0:W]; gx=(I+.5)/S-hw-PAD; gy=(J+.5)/S-hh-PAD
def trace(im,z,ox,oy,specks):
    """z pixels to a unit; (ox, oy) is the pixel under the brain's middle."""
    a=np.array(im.convert('RGBA')).astype(int); h,w=a.shape[:2]; solid=a[...,3]>0
    is_=lambda c:(a[...,:3]==C(c)).all(-1)&solid
    crease=is_('0e0b14')|is_('5c1420')|is_('2a1f33')
    l,n=nd.label(crease,np.ones((3,3))); crease&=np.bincount(l.ravel())[l]>=specks
    X=(np.arange(w)-ox)/z; l,n=nd.label(is_('9a6a9e'),np.ones((3,3))) # purple between the halves is the gap
    for k,sl in enumerate(nd.find_objects(l),1):
        m=l[sl]==k; xs=X[sl[1]][np.nonzero(m)[1]]
        if np.abs(xs).max()<6 and np.ptp(np.nonzero(m)[0])>12: solid[sl]&=~m
    fissure=np.abs(X)[None].repeat(h,0)<5; solid|=nd.binary_fill_holes(solid)&~fissure # holes elsewhere are mistakes
    v=np.full((h,w),np.nan)
    for c,x in VAL.items(): v[is_(c)]=x
    v[crease|~solid]=np.nan; i=nd.distance_transform_edt(np.isnan(v),return_distances=False,return_indices=True); v=nd.median_filter(v[tuple(i)],3)
    px,py=gx*z+ox-.5,gy*z+oy-.5; up=lambda q,s: nd.map_coordinates(nd.gaussian_filter(q.astype(float),s),[py,px],order=1,cval=0)
    light=np.clip(up(v,.6),0,255); whole=up(solid,.5)>.5; line=(up(crease,.45)>.40)&whole
    l,n=nd.label(whole); whole&=np.bincount(l.ravel())[l]>300; line&=whole
    cere=whole&(gy>hh-14)&(np.abs(gx)<52)&(nd.uniform_filter(SMALL.astype(float),7)>.35)
    # Walk outwards from every cell at once, on a grid of one unit.
    rnd=np.random.default_rng(6); q=lambda b:b[::2,::2]; rough=nd.gaussian_filter(rnd.normal(size=(H//2,W//2)),4); rough/=rough.std()
    cost=np.where(q(line),7,1+.28*np.clip(rough,-2,2)); ok=q(whole&~cere); hh2,ww2=ok.shape; at=lambda p:(int(p[1]+hh+PAD),int(p[0]+hw+PAD)); seeds=[at(p) for p in P]
    def walk(seeds):
        D=np.full(ok.shape,1e9); own=np.zeros(ok.shape,int); heap=[]
        for k,s in enumerate(seeds):
            if not ok[s]: i=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True); s=(i[0][s],i[1][s])
            start=6. if k==0 else 0.; D[s]=start; own[s]=k+1; heapq.heappush(heap,(start,s))
        while heap:
            d,(j,i)=heapq.heappop(heap)
            if d>D[j,i]: continue
            for dj,di,e in((0,1,1),(1,0,1),(0,-1,1),(-1,0,1),(1,1,1.414),(1,-1,1.414),(-1,1,1.414),(-1,-1,1.414)):
                y,x=j+dj,i+di
                if 0<=y<hh2 and 0<=x<ww2 and ok[y,x]:
                    t=d+e*cost[y,x]
                    if t<D[y,x]: D[y,x]=t; own[y,x]=own[j,i]; heapq.heappush(heap,(t,(y,x)))
        return D,own
    for turn in range(4): # plain patches where every cell is far away
        D,own=walk(seeds); far=np.where(ok&(D<1e8)&~q(line),D,0); more=[]
        while True:
            s=np.unravel_index(np.argmax(far),far.shape)
            if far[s]<30 or len(seeds)+len(more)>170: break
            more.append((int(s[0]),int(s[1]))); yy,xx=np.ogrid[:hh2,:ww2]; far[(yy-s[0])**2+(xx-s[1])**2<30**2]=0
        if not more: break
        seeds+=more
    N=len(ids); i=nd.distance_transform_edt(own==0,return_distances=False,return_indices=True); own=own[tuple(i)]
    big=np.zeros((H,W)); best=np.full((H,W),-1.)
    for k in range(1,len(seeds)+1): # smooth every patch's edge at the finer size
        m=own==k
        if not m.any(): continue
        sl=nd.find_objects(m)[0]; b=[slice(max(0,t.start-6),t.stop+6) for t in sl]; f=nd.zoom(nd.gaussian_filter(m[tuple(b)].astype(float),1.3),2,order=1,grid_mode=True,mode='nearest'); y0,x0=b[0].start*2,b[1].start*2; f=f[:H-y0,:W-x0]; t=best[y0:y0+f.shape[0],x0:x0+f.shape[1]]; g=f>t; big[y0:y0+f.shape[0],x0:x0+f.shape[1]][g]=k; t[g]=f[g]
    out=big.astype(int); names=[{'node':i} for i in ids]
    for k in range(N+1,len(seeds)+1):
        m=own==k; near=[int(t)-1 for t in np.unique(own[nd.binary_dilation(m,iterations=4)&~m]) if 1<t<=N]; s=seeds[k-1]
        names.append({'near':[ids[j] for j in (near or [1+int(np.argmin([np.hypot(p[0]+hw+PAD-s[1],p[1]+hh+PAD-s[0]) for p in P[1:]]))])]})
    names.append({'near':['dining-bridgeA','dining-bridgeB','dining-9']}); out[cere]=len(names); assert len(names)<255
    near=np.where(whole,np.where(line,0,nd.distance_transform_edt(~line)/S+.1),0)
    strip=cere&(near<.55); light=np.where(strip,38,np.where(cere,np.maximum(light,115),light)); near=np.where(cere,np.maximum(near,3),near); off=nd.distance_transform_edt(~whole)/S
    o=np.zeros((H,W,3),'uint8'); o[...,0]=light; o[...,1]=np.where(whole,np.clip(near*12,0,255),np.clip(off*5,0,255)); o[...,2]=np.where(whole,out,0); Image.fromarray(o).save('../folds.png',optimize=True); json.dump([n.get('node') or n['near'] for n in names],open('../folds.json','w'),indent=2); open('../folds.json','a').write('\n')
    print('patches',len(names),'cells on a crease',[ids[i] for i,p in enumerate(P) if near[int((p[1]+hh+PAD)*S),int((p[0]+hw+PAD)*S)]<.6])
K=np.arange(1.52,1.76,.01)[18] # how much larger brain-8 is than brain-2 (1.70), as join.py finds it
trace(Image.open('../brain.png'),.76*K,100*K,(128-6*.76)*K,9)
