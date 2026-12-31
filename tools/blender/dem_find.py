import numpy as np;from scipy.ndimage import map_coordinates,gaussian_filter
H=np.load('H.npy');R=26.55;S=gaussian_filter(H,3);n=H.shape[0];rng=np.random.default_rng(1);out=[]
f=lambda x,y:map_coordinates(S,[y,x],order=1,mode='nearest')
B=np.radians(np.arange(-28,29,2));D=np.arange(1500,11500,150)
for k in range(60000):
    x,y=rng.uniform(500,n-500,2);th=rng.uniform(0,2*np.pi);h0=f([x],[y])[0]
    if not 1700<h0<3000: continue
    u=np.array([np.sin(th),-np.cos(th)]);a=f(x+u[0]*np.array([300,700,1100,1700])/R,y+u[1]*np.array([300,700,1100,1700])/R)
    dr=h0-a
    if dr[1]<120 or dr[2]<250 or dr[2]>650 or a[3]>a[2]+60: continue
    bx=np.sin(th+B)[:,None]*D/R+x;by=-np.cos(th+B)[:,None]*D/R+y;e=(f(bx.ravel(),by.ravel()).reshape(bx.shape)-(h0-200))/D;ang=e.max(1)
    c=abs(((np.array([1108-0,0])))[0])
    s=ang[8:21].max()*1.0+ang.std()*1.6
    up=f([x-u[0]*1200/R],[y-u[1]*1200/R])[0]-h0
    if up<150: continue
    out.append((s+min(up,900)/6000,x,y,np.degrees(th),h0,ang.max(),up,dr[2]))
out.sort(reverse=True);sel=[]
for o in out:
    if all(np.hypot(o[1]-p[1],o[2]-p[2])>60 or abs((o[3]-p[3]+180)%360-180)>50 for p in sel): sel.append(o)
    if len(sel)==12: break
for o in sel: print([round(float(v),3) for v in o])
np.save('sel.npy',np.array(sel))
from PIL import Image
W=520;im=[]
for o in sel:
    x,y,th,h0=o[1],o[2],np.radians(o[3]),o[4];eye=h0-60;az=np.linspace(-.65,.65,W);d=np.geomspace(250,24000,700);X=np.sin(th+az)[:,None]*d/R+x;Y=-np.cos(th+az)[:,None]*d/R+y;h=map_coordinates(H,[Y.ravel(),X.ravel()],order=1,mode='nearest').reshape(X.shape)
    gy,gx=np.gradient(H);sh=map_coordinates(np.clip((-gx*.6-gy*.5+R*.7)/np.sqrt(gx**2+gy**2+R*R),0,1),[Y.ravel(),X.ravel()],order=1).reshape(X.shape);el=(h-eye)/d
    img=np.zeros((230,W,3),np.uint8)+np.array([110,160,220],np.uint8);v=(150-el*360).astype(int)
    for c in range(W):
        top=230
        for j in range(len(d)):
            q=max(0,v[c,j])
            if q<top: s=sh[c,j]*255;f_=1-np.exp(-d[j]/16000);img[q:top,c]=[s*(1-f_)+190*f_,s*(1-f_)+210*f_,s*(1-f_)+235*f_];top=q
    im.append(img)
Image.fromarray(np.vstack([np.hstack(im[i:i+3]) for i in range(0,12,3)])).save('pan.png')
