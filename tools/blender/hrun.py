# Liczenie twardych części równolegle: hrun.py [początki nazw...]. Pomija te, których wzór się nie zmienił.
import sys,time,os,hashlib;sys.path.insert(0,'.');import numpy as np;from multiprocessing import Pool;from table import T;from sdf import mc
def go(n):
    t=time.time();sp,f,lo,hi,h,*_=T[n];v,fa=mc(f,lo,hi,h);np.savez('out/h_'+n+'.npz',P=v,F=fa);return n,len(fa),round(time.time()-t,1)
if __name__=='__main__':
    w=[n for n in T if not sys.argv[1:] or any(n.startswith(a) for a in sys.argv[1:])];w.sort(key=lambda n:-np.prod((np.array(T[n][3])-T[n][2])/T[n][4]))
    with Pool(3) as p:
        for r in p.imap_unordered(go,w): print(*r,flush=True)
