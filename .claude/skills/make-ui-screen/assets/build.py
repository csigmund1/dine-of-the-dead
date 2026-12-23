# Puts a mockup's scripts, data and pictures into one HTML file that opens anywhere. From the bookcase: adapt a copy.
import base64,json,io,glob,os
from PIL import Image
R=os.getcwd()+'/' # run from the repo root
os.chdir(R+'art/review/bookcase/round9')
data=json.load(open('recipes.json'))
def b64(im,q=0):
    b=io.BytesIO(); im.save(b,'PNG',optimize=True); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
img={}
for f in glob.glob('shots/bg-*-late.png')+glob.glob('shots/jar-*.png')+glob.glob('shots/brain-*.png'):
    img[os.path.basename(f)[:-4]]=b64(Image.open(f).convert('RGB').quantize(200,dither=0))
for b in data['books']:
    img['top-'+b['id']]=b64(Image.open(f"covers/{b['id']}.png").convert('RGBA'))
    img['cover-'+b['id']]=b64(Image.open(R+f"art/final/cookbooks/{b['id']}.png").convert('RGBA'))
    for r in b['recipes']: img['dish-'+r['id']]=b64(Image.open(R+f"public/assets/dishes/{r['id']}.png").convert('RGBA'))
img['hud-bag']=b64(Image.open(R+'art/final/hud-shelf/bag.png').convert('RGBA'))
PAGES=[n for n in range(1,13) if os.path.exists(f'pixellab/page-{n}-clean.png')]
for n in('unwrap','wobble'): img[n]=b64(Image.open(f'pixellab/{n}-strip.png'))
img['page-end']=b64(Image.open('pixellab/page-end-clean.png'))
for n in PAGES: img[f'page-{n}']=b64(Image.open(f'pixellab/page-{n}-clean.png'))
for n in ('case','stand'):
    im=Image.open(f'pixellab/{n}.png').convert('RGBA'); img['made-'+n]=b64(im.crop(im.getbbox()))
for n in(1,2): img[f'parcel-{n}']=b64(Image.open(f'pixellab/parcel-{n}-book.png'))
js='\n'.join(open(f).read() for f in sorted(glob.glob('src/[1-5]*.js')))
js=js.replace('__DATA__',json.dumps(data)).replace('__IMG__',json.dumps(img))+'\nconst LEAF_NO='+json.dumps(PAGES)+';'
open('bookcase.html','w').write(open('src/page.html').read().replace('__JS__',js))
print(os.path.getsize('bookcase.html')//1024,'KB')
