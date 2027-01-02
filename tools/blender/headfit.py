# Głowa z rzeźbą z ciała bazowego (human base meshes, CC0) dopasowana do głowy pierwszego modelu: przesunięcie, skala w osiach i łagodna korekta
import bpy,numpy as np,glob,old;from scipy.spatial import cKDTree
bpy.ops.wm.read_factory_settings(use_empty=True);f=glob.glob('dl/human/*/human_base_meshes_bundle.blend')[0]
with bpy.data.libraries.load(f) as (a,b): b.objects=['GEO-body_male_realistic']
o=b.objects[0];bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.objects.active=o;m=o.modifiers['Multires'];print('poziomy',m.total_levels);m.levels=min(2,m.total_levels)
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;e.calc_loop_triangles();P=np.empty(len(e.vertices)*3,np.float32);e.vertices.foreach_get('co',P);P=P.reshape(-1,3).astype(float);F=np.empty(len(e.loop_triangles)*3,np.int32);e.loop_triangles.foreach_get('vertices',F);F=F.reshape(-1,3);P=np.c_[-P[:,0],P[:,2],P[:,1]]
k=P[:,1]>1.40;f=F[k[F].all(1)];u,i=np.unique(f,return_inverse=True);P=P[u];F=i.reshape(-1,3);H,HN,HF,_=old.part('head');rs=np.random.RandomState(0)
up=H[H[:,1]>1.53];g=up.max(0)-up.min(0);print('wzór',up.min(0).round(3),up.max(0).round(3))
q=P.copy();s=np.ones(3);t=np.array([0,H[:,1].max()-P[:,1].max(),0]);T=cKDTree(H)
for it in range(40): # ICP ze skalą w osiach
    A=P*s+t;w=(A[:,1]>1.535)&(A[:,1]<1.76);I=np.nonzero(w)[0];I=rs.choice(I,min(6000,len(I)),replace=False);d,j=cKDTree(A[I]).query(up);X=P[I][j];Y=up;keep=d<np.quantile(d,.9)
    for c in range(3): M=np.c_[X[keep,c],np.ones(keep.sum())];r=np.linalg.lstsq(M,Y[keep,c],rcond=None)[0];s[c],t[c]=(r[0],r[1]) if c else (r[0],0)
A=P*s+t;print('skala',s.round(3),'przesunięcie',t.round(3),'błąd',d.mean().round(4));dd,j=T.query(A,k=8);w=1/(dd+.004)**2;w/=w.sum(1,keepdims=True);off=((H[j]-A[:,None])*w[...,None]).sum(1);nz=(HN[j]*w[...,None]).sum(1);nz/=np.linalg.norm(nz,axis=1)[:,None];off=nz*(off*nz).sum(1)[:,None]
E=np.unique(np.sort(np.r_[F[:,:2],F[:,1:],F[:,[2,0]]],1),axis=0);dg=np.bincount(E.ravel(),minlength=len(A))[:,None];from scipy.sparse import coo_matrix;M=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(A),)*2).tocsr()
for _ in range(60): off=.5*off+.5*(M@off)/dg
A=A+off*np.clip((1.60-A[:,1])/.06,.55,1)[:,None];k=(A[:,1]>1.458);f=F[k[F].all(1)];u,i=np.unique(f,return_inverse=True);A=A[u];F=i.reshape(-1,3)
# największy kawałek (bez gałek i przypadkowych skrawków)
from scipy.sparse.csgraph import connected_components;c=connected_components(coo_matrix((np.ones(len(F)*3),(F.ravel(),np.roll(F,1,1).ravel())),shape=(len(A),)*2),directed=False)[1];b=np.bincount(c).argmax();k=c==b;f=F[k[F].all(1)];u,i=np.unique(f,return_inverse=True);np.savez('out/headfit.npz',P=A[u],F=i.reshape(-1,3));print('głowa',len(u),A[u].min(0).round(3),A[u].max(0).round(3),'odchyłka',cKDTree(A[u]).query(H)[0].mean().round(4))
