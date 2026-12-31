import math,subprocess,numpy as np,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as T
Z=12;lat,lon=45.99,7.70;n=2**Z;cx=(lon+180)/360*n;cy=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n;x0=int(cx)-4;y0=int(cy)-4;N=9
os.makedirs('t',exist_ok=True)
def g(a):
    x,y=a;f=f't/{x}_{y}.png'
    if not os.path.exists(f): subprocess.run(['curl','-sS','-m','40','--retry','3','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'])
L=[(x0+i,y0+j) for j in range(N) for i in range(N)];list(T(12).map(g,L))
H=np.zeros((N*256,N*256),np.float32)
for x,y in L:
    a=np.asarray(Image.open(f't/{x}_{y}.png').convert('RGB')).astype(np.float32);j,i=y-y0,x-x0;H[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
res=40075016.7/n/256*math.cos(math.radians(lat));np.save('H.npy',H);print(H.shape,res,H.min(),H.max(),'matterhorn px',((7.6585+180)/360*n-x0)*256,((1-math.asinh(math.tan(math.radians(45.9763)))/math.pi)/2*n-y0)*256)
