import numpy as np
from skimage.measure import marching_cubes
def L(v): return np.linalg.norm(v,axis=-1)
def cap(P,a,b,r0,r1=None):
    r1=r0 if r1 is None else r1;a=np.array(a,float);b=np.array(b,float);d=b-a;t=np.clip(((P-a)@d)/max(d@d,1e-12),0,1);return L(P-a-t[...,None]*d)-(r0+(r1-r0)*t)
def box(P,c,h,r=.004,R=None):
    q=P-np.array(c); 
    if R is not None: q=q@R
    q=np.abs(q)-(np.array(h)-r);return L(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def ell(P,c,r):
    r=np.array(r,float);q=P-np.array(c);k0=L(q/r);k1=L(q/r/r);return k0*(k0-1)/np.maximum(k1,1e-9)
def su(a,b,k=.01):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k=.004): return -su(-a,b,k)
def rot(ax,a):
    c,s=np.cos(a),np.sin(a);return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def sstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mc(f,lo,hi,h):
    lo=np.array(lo,float);hi=np.array(hi,float);n=np.ceil((hi-lo)/h).astype(int)+1;ax=[lo[i]+np.arange(n[i])*h for i in range(3)];P=np.stack(np.meshgrid(*ax,indexing='ij'),-1)
    D=np.empty(n)
    for i in range(0,n[0],24): D[i:i+24]=f(P[i:i+24])
    v,fa,_,_=marching_cubes(D,0,spacing=(h,)*3);return v+lo,fa[:,::-1]
