import numpy as np;from PIL import Image;from scipy.ndimage import gaussian_filter
rng=np.random.default_rng(11);src=[]
for i in range(8):
    a=Image.open(f'out/b{i}.png').convert('RGBA');A=np.asarray(a);al=A[...,3];rows=np.nonzero((al>40).sum(1)>14)[0];top,bot=rows.min(),rows.max();src.append(a.crop((96,top,416,min(512,bot+10))))
S=1024
def bough(seed):
    rng=np.random.default_rng(seed);im=Image.new('RGBA',(S,S))
    def put(x,y,ang,ln,sh,flip):
        s=src[rng.integers(len(src))];k=ln/s.height;t=s.resize((max(8,int(s.width*k*1.35)),int(ln)),Image.LANCZOS)
        if flip: t=t.transpose(Image.FLIP_LEFT_RIGHT)
        c=np.asarray(t).astype(np.float32);c[...,:3]*=sh;t=Image.fromarray(c.clip(0,255).astype(np.uint8));W=int(ln*2.4);b=Image.new('RGBA',(W,W));b.paste(t,(W//2-t.width//2,W//2-t.height));b=b.rotate(ang,Image.BICUBIC);ox,oy=int(x-W/2),int(y-W/2)
        full=Image.new('RGBA',(S,S));full.paste(b,(ox,oy));im.alpha_composite(full)
    for layer,(sh,off) in enumerate(((.55,18),(.8,8),(1.08,0))):
        for i in range(17):
            t=(i+rng.uniform(-.3,.3)+layer*.33)/17;t=min(max(t,0),.97);y=S-18-t*(S-190);w=(1-t**1.35*.80)*(.55+.45*min(1,t*4+.25))*470
            for s in(-1,1): put(S/2+rng.uniform(-8,8),y+off*rng.uniform(-1,1),-s*(62-22*t+rng.uniform(-9,9)),w*rng.uniform(.82,1.08),sh*rng.uniform(.85,1.12),rng.random()<.5)
        put(S/2,S-12,rng.uniform(-3,3),S*.62,sh,False);put(S/2,S*.52,rng.uniform(-3,3),S*.5,sh,True)
    A=np.asarray(im).astype(np.float32)/255;al=A[...,3];rgb=A[...,:3]
    dens=gaussian_filter(al,14);n=sum(gaussian_filter(rng.standard_normal((S,S)),s)*w*s for s,w in((7,1),(15,1.2),(34,.8)));n/=n.std()
    yy,xx=np.mgrid[0:S,0:S]/S;edge=gaussian_filter(al,26);h=n*.6+(edge-.62)*1.3-.20;m=np.clip(h/.5,0,1);m=m*m*(3-2*m);fine=gaussian_filter(rng.standard_normal((S,S)),1.6);fine/=fine.std();H=gaussian_filter(np.clip(h,0,1.4),3)+fine*.006;gy,gx=np.gradient(H);lit=np.clip(.88+(-gx*4-gy*8),.66,1.04)
    snow=np.dstack([lit*.93,lit*.965,np.clip(lit*1.0+.03,0,1)]);cov=m*np.clip((dens-.18)*3,0,1);na=np.maximum(al,np.where((m>.8)&(dens>.6),cov,0));k=(cov*(.55+.45*np.clip(m*1.6-.6,0,1)))[...,None];rgb=rgb*(1-k)+snow.clip(0,1)*k
    # kolor pod przezroczystością, żeby mipmapy nie ciemniały na brzegach
    w=al[...,None]+1e-4;f=np.dstack([gaussian_filter(rgb[...,c]*na,10)/(gaussian_filter(na,10)+1e-4) for c in range(3)]);rgb=np.where(na[...,None]>.08,rgb,f);out=np.dstack([rgb,na]);return Image.fromarray((out*255).clip(0,255).astype(np.uint8)).resize((512,512),Image.LANCZOS)
im=Image.new('RGBA',(1024,512));im.paste(bough(5),(0,0));im.paste(bough(8),(512,0));im.save('../../assets/bough.webp',quality=88,method=6,exact=True)
b=Image.new('RGBA',im.size,(70,110,170,255));b.alpha_composite(im);b.save('out/bough.png')
