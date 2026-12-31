import numpy as np;from PIL import Image;from scipy.ndimage import gaussian_filter,map_coordinates,uniform_filter
A='../../assets/';H=np.load('../dem/H.npy');R=26.5536;x0,y0,N=352,232,1536;C=H[y0:y0+N,x0:x0+N]
h=np.asarray(Image.fromarray(C).resize((768,768),Image.BOX));q=np.clip(np.round((h-300)*8),0,65535).astype(np.uint16);im=np.dstack([q>>8,q&255,np.zeros_like(q)]).astype(np.uint8);Image.fromarray(im).save(A+'alps_h.webp',lossless=True,method=6,exact=True)
# drobne żleby i grzędy, których nie ma w siatce 26 m
rng=np.random.default_rng(4);gy,gx=np.gradient(C,R)
sl=np.hypot(gx,gy);det=np.zeros_like(C)
for s,a in((1.0,9),(2.2,16),(5,26)): n=gaussian_filter(rng.standard_normal(C.shape),s,mode='wrap');n/=n.std();det+=np.abs(n)*-a*.5
D=C+det*np.clip((sl-.45)/.6,0,1);gy,gx=np.gradient(D,R);L=np.sqrt(gx**2+gy**2+1);nx,nz=-gx/L,-gy/L
ao=np.zeros_like(C)
for s in(3,9,24): ao+=np.clip((C-gaussian_filter(C,s))/(s*R*.55),-1,1)
ao=np.clip(.62+ao/3*.75,0,1)
Image.fromarray((np.dstack([nx*.5+.5,nz*.5+.5,ao])*255+.5).clip(0,255).astype(np.uint8)).save(A+'alps_n.webp',quality=90,method=6)
def L_(f,s): return np.asarray(Image.open(f).convert('RGB').resize((s,s),Image.LANCZOS)).astype(np.float32)/255
def pack(n,l,out,s,q=90):
    n=L_(n,s);l=L_(l,s).mean(2);l=(l-gaussian_filter(l,s/10,mode='wrap'));l=np.clip(.5+l/(l.std()*5),0,1);Image.fromarray((np.dstack([n[...,0],n[...,1],l])*255+.5).astype(np.uint8)).save(A+out,quality=q,method=6)
pack('dl/tex/snow_03_nor_gl.jpg','dl/tex/snow_03_Diffuse.jpg','snow.webp',1024);pack('dl/tex/cliff_side_nor_gl.jpg','dl/tex/cliff_side_Diffuse.jpg','rock.webp',1024,88)
# deski: kolor + normalne
Image.open('dl/tex/wood_plank_wall_Diffuse.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS).save(A+'wood.webp',quality=86,method=6)
Image.open('dl/tex/wood_plank_wall_nor_gl.jpg').convert('RGB').resize((512,512),Image.LANCZOS).save(A+'wood_n.webp',quality=86,method=6)
W=[Image.open(f'dl/tex/{f}').convert('RGB').resize((420,420)) for f in('snow_02_nor_gl.jpg','snow_02_Diffuse.jpg','snow_field_aerial_Diffuse.jpg','cliff_side_Diffuse.jpg','cliff_side_nor_gl.jpg','rock_face_03_Diffuse.jpg','wood_plank_wall_Diffuse.jpg','snow_03_nor_gl.jpg')]
c=Image.new('RGB',(1680,840));[c.paste(w,(i%4*420,i//4*420)) for i,w in enumerate(W)];c.save('out/tx.png')
