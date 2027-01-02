# Etap 1: odzież. Bryła z pola odległości wokół ciała narciarza, równa siatka i symulacja tkaniny. Użycie: garment.py jacket|pants [docisk] [sztywność]
import sys;sys.path.insert(0,'.')
import bpy,numpy as np,time;from old import part;from sdf import *;from scipy.spatial import cKDTree;from scipy.ndimage import gaussian_filter,map_coordinates
T0=time.time();WHAT=sys.argv[1];PIN=float(sys.argv[2]) if len(sys.argv)>2 else 1.0;rs=np.random.RandomState(1)
S=np.array([.179,1.399,.031]);E=np.array([.315,1.113,0]);Wr=np.array([.401,.896,-.083]);Hd=np.array([.437,.770,-.120]);HIP=np.array([.096,.9,0]);KN=np.array([.144,.476,.012]);AN=np.array([.177,.088,.057])
def sample(name,n,off):
    P,N,F,_=part(name);a=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1);f=F[rs.choice(len(F),n,p=a/a.sum())];u=rs.dirichlet((1,1,1),n);p=(P[f]*u[...,None]).sum(1);m=(N[f]*u[...,None]).sum(1);m/=np.linalg.norm(m,axis=1)[:,None];return p-m*off,m
H=.008;LO=np.array([-.56,.02,-.34]);HI=np.array([.56,1.80,.34]);n=np.ceil((HI-LO)/H).astype(int)+1;G=np.stack(np.meshgrid(*[LO[i]+np.arange(n[i])*H for i in range(3)],indexing='ij'),-1)
import os
if os.path.exists('out/body_sdf.npy'): D=np.load('out/body_sdf.npy')
else:
    a,b=sample('suit',240000,.0075);c,d=sample('head',60000,0);k=c[:,1]>1.50;BP=np.r_[a,c[k]];BN=np.r_[b,d[k]];T=cKDTree(BP)
    Q=G.reshape(-1,3);half=Q[:,0]>=0;dd,ii=T.query(Q[half],k=4,workers=4);sg=np.sign(((Q[half][:,None]-BP[ii])*BN[ii]).sum(-1).mean(1));D=np.empty(len(Q));D[half]=dd[:,0]*np.where(sg==0,1,sg);D=D.reshape(n);m=n[0]//2;D[:m]=D[:-m-1:-1]
    D=gaussian_filter(np.clip(D,-.05,.25),1.0)
    np.save('out/body_sdf.npy',D)
log=lambda t:print(WHAT,t,round(time.time()-T0,1),flush=True)
log('ciało')
if WHAT=='body': sys.exit()
ab_=np.abs
X=lambda P:np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1)
# zamknięcie nadgarstków, kostek i środka tułowia
def body(P):
    q=X(P);d=D if P is G else map_coordinates(D,((P-LO)/H).T,order=1,mode='nearest');return np.minimum.reduce([d,cap(q,Wr-.1*(Wr-E),Hd,.034,.03),cap(q,AN+.15*(KN-AN),AN,.05,.045),cap(P,(0,.98,-.02),(0,1.38,.0),.085,.08)])
Bd=body(G)
def along(P,a,b): d=b-a;return ((P-a)@d)/(d@d)
def surf(f,lo=None,hi=None,step=1):
    v,fa,_,_=marching_cubes(f[::step,::step,::step],0,spacing=(H*step,)*3);return v+LO,fa[:,::-1]
def obj(name,P,F):
    m=bpy.data.meshes.new(name);m.from_pydata(np.c_[P[:,0],-P[:,2],P[:,1]].tolist(),[],F.tolist());m.update();o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);[setattr(p,'use_smooth',True) for p in m.polygons];return o  # w symulacji z w górę
def co(o): a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3).astype(float);return np.c_[a[:,0],a[:,2],-a[:,1]]
def act(o): bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
import bmesh
def biggest(o):
    bm=bmesh.new();bm.from_mesh(o.data);left=set(bm.verts);best=set()
    while left:
        v0=left.pop();st=[v0];c={v0}
        while st:
            for e in st.pop().link_edges:
                for w in e.verts:
                    if w in left: left.discard(w);c.add(w);st.append(w)
        if len(c)>len(best): best=c
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in best],context='VERTS');bm.to_mesh(o.data);bm.free()
bpy.ops.wm.read_factory_settings(use_empty=True);SC=bpy.context.scene
q=X(G);x,y,z=G[...,0],G[...,1],G[...,2]
if WHAT=='jacket':
    pc=lambda ys,v:np.interp(y,ys,v);ys=[.80,.90,1.0,1.1,1.2,1.3,1.37,1.43];rx=gaussian_filter(pc(ys,[.228,.219,.208,.201,.199,.190,.160,.105]),(0,2,0));rz=gaussian_filter(pc(ys,[.184,.173,.160,.151,.149,.143,.122,.085]),(0,2,0));zc=pc([.8,1.0,1.2,1.4],[-.012,-.022,-.018,.004])
    n_=2.3;tor=((ab_(x/rx)**n_+ab_((z-zc)/rz)**n_+1e-9)**(1/n_)-1)*.145;tor=np.maximum(tor,y-1.44);tor=np.maximum(tor,.70-y)
    slv=su(cap(q,S+[-.015,-.012,0],E,.079,.066),cap(q,E,Wr+.15*(Wr-E),.066,.044),.02)
    a_=Bd-.019;f=su(a_,tor,.03);kk=.006+.040*sstep(1.20,1.33,y);f=su(f,slv,kk)
    cz_=-.046-.30*(y-1.5);nk=(np.sqrt((x/.090)**2+((z-cz_)/.108)**2)-1)*.098;nk=np.maximum(np.maximum(nk,y-1.62),1.43-y);f=su(f,nk,.028) # stójka
    f=gaussian_filter(f,1.0)
    keep=lambda P:(P[:,1]>.834+.0*P[:,2])&(along(X(P),E,Wr)<.965)&(P[:,1]+.27*P[:,2]<1.518)
else:
    leg=su(cap(q,HIP,KN,.100,.088),cap(q,KN,AN+[0,-.05,0],.088,.086),.03)
    f=su(Bd-.017,leg,.03);f=gaussian_filter(f,1.1);f=np.maximum(f,.006-np.abs(x)-.05*sstep(.74,.84,y))
    keep=lambda P:(P[:,1]>.163)&(P[:,1]<1.07)
f=np.maximum(f,cap(q,Wr,Hd,.0,.0)*0-1) if 0 else f
if WHAT=='pants': f=np.maximum(f,-(cap(q,E,Hd,.075,.085)))
f=np.maximum(f,np.maximum(.80-y,y-1.60) if WHAT=='jacket' else np.maximum(.125-y,y-1.11))
v,fa=surf(f);o=obj(WHAT,v,fa);log('bryła')
act(o);bm=__import__('bmesh').new();bm.from_mesh(o.data);__import__('bmesh').ops.remove_doubles(bm,verts=bm.verts[:],dist=.0006);__import__('bmesh').ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free();biggest(o)
bm=bmesh.new();bm.from_mesh(o.data);print('niemanifold',sum(not e.is_manifold for e in bm.edges),sum(not v.is_manifold for v in bm.verts));bm.free()
md=o.modifiers.new('r','REMESH');md.mode='VOXEL';md.voxel_size=.0100 if WHAT=='jacket' else .0112;bpy.ops.object.modifier_apply(modifier='r')
me=o.data;ne=len(me.edges);E_=np.empty(ne*2,np.int32);me.edges.foreach_get('vertices',E_);E_=E_.reshape(-1,2);P=co(o);dg=np.bincount(E_.ravel(),minlength=len(P))[:,None];from scipy.sparse import coo_matrix
M_=coo_matrix((np.ones(2*ne),(np.r_[E_[:,0],E_[:,1]],np.r_[E_[:,1],E_[:,0]])),shape=(len(P),)*2).tocsr();gr=np.gradient(f,H);fl=lambda A,P:map_coordinates(A,((P-LO)/H).T,order=1,mode='nearest')
for it in range(40): # równe oczka, kształt z pola
    P=P*.4+.6*(M_@P)/dg
    for _ in range(2): g_=np.stack([fl(a,P) for a in gr],-1);P=P-g_*(fl(f,P)/np.maximum((g_**2).sum(1),.15))[:,None]*.9
me.vertices.foreach_set('co',np.c_[P[:,0],-P[:,2],P[:,1]].astype(np.float32).ravel());me.update();log(f'siatka {len(P)}')
# odcięcie otworów i równa siatka
import bmesh
def snap(bm,vs,co_,no,r=.0042):
    from mathutils import Vector
    n_=Vector(no).normalized();c_=Vector(co_)
    for v in vs:
        d_=(v.co-c_).dot(n_)
        if abs(d_)<r: v.co-=n_*d_
def cut(o,co_,no):
    bm=bmesh.new();bm.from_mesh(o.data);snap(bm,bm.verts,co_,no);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co_,plane_no=no,clear_outer=True,dist=1e-5);bm.to_mesh(o.data);bm.free()
Z=lambda p:(p[0],-p[2],p[1])
if WHAT=='jacket':
    cut(o,Z((0,.834,0)),(0,0,-1));cut(o,Z((0,1.518,0)),Z((0,1,.27)))
    P=co(o);tt=along(X(P),E,Wr)
    for e in(-1,1):
        bm=bmesh.new();bm.from_mesh(o.data);d=(Wr-E)*[e,1,1];p0=E*[e,1,1]+d*.965;ge=[g for g in bm.faces if g.calc_center_median().x*e>.25];ve={w for g in ge for w in g.verts};ed={w for g in ge for w in g.edges};snap(bm,ve,Z(p0),Z(d/np.linalg.norm(d)));bmesh.ops.bisect_plane(bm,geom=list(ve)+list(ed)+ge,plane_co=Z(p0),plane_no=Z(d/np.linalg.norm(d)),clear_outer=True,dist=1e-5);bm.to_mesh(o.data);bm.free()
else: cut(o,Z((0,.163,0)),(0,0,-1));cut(o,Z((0,1.07,0)),(0,0,1))
biggest(o);o=bpy.context.view_layer.objects.active if 0 else o;print(WHAT,'siatka',len(o.data.vertices),len(o.data.polygons),round(time.time()-T0,1),flush=True)
v,fa=surf(gaussian_filter(Bd+.001,1.0),step=1);bo=obj('body',v,fa)
vv=bo.data;a0=np.array([(p.center.x*p.normal.x+p.center.y*p.normal.y) for p in vv.polygons]);print('ciało: normalne na zewnątrz przed',(a0>0).mean().round(2))
bm=bmesh.new();bm.from_mesh(vv);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(vv);bm.free();a0=np.array([(p.center.x*p.normal.x+p.center.y*p.normal.y) for p in vv.polygons]);print('po',(a0>0).mean().round(2),flush=True);act(bo);md=bo.modifiers.new('d','DECIMATE');md.ratio=min(1,7000/len(bo.data.polygons));bpy.ops.object.modifier_apply(modifier='d');bo.modifiers.new('c','COLLISION');bo.collision.thickness_outer=.005;bo.collision.cloth_friction=10
P=co(o);bm=bmesh.new();bm.from_mesh(o.data);B=[i for i,v in enumerate(bm.verts) if v.is_boundary];bm.free();bd=cKDTree(P[B]).query(P)[0]
q=X(P);zone=lambda c,r:np.exp(-(np.linalg.norm(q-np.array(c),axis=1)/r)**2);ring=np.clip(1.25-bd/.03,0,1)
if WHAT=='jacket':
    a=along(q,E,Wr);loose=np.maximum.reduce([zone(E,.10),zone([.19,1.24,0],.10),zone([.30,1.14,-.05],.09),sstep(.35,.75,a)*(q[:,0]>.27),.75*sstep(1.10,.90,P[:,1])*(q[:,0]<.25),.45*sstep(.10,.18,q[:,0])*(q[:,0]<.25)])
    w=.55*(1-loose)**2+.045;w=np.maximum.reduce([w,sstep(1.42,1.475,P[:,1]),.55*np.clip(1.3-(P[:,1]-.834)/.025,0,1),np.where(a>.8,ring,0)]);ex=-.050
else:
    loose=np.maximum.reduce([zone(KN+[0,0,.03],.13),.9*zone([.02,.80,-.05],.11),sstep(.42,.26,P[:,1]),.5*zone([.12,.66,-.05],.12)]);w=.50*(1-loose)**2+.045;w=np.maximum.reduce([w,.6*ring*(P[:,1]<.5),sstep(.99,1.03,P[:,1])]);ex=-.050
bend=float(sys.argv[3]) if len(sys.argv)>3 else 8;press=.8
g=o.vertex_groups.new(name='pin');[g.add([i],float(u),'REPLACE') for i,u in enumerate(w) if u>.001]
act(o);m=o.modifiers.new('Cloth','CLOTH');s=m.settings;s.quality=6;s.mass=.3;s.tension_stiffness=s.compression_stiffness=18;s.shear_stiffness=6;s.bending_stiffness=bend;s.bending_damping=2;s.vertex_group_mass='pin';s.pin_stiffness=PIN;s.shrink_min=ex;s.air_damping=2;s.use_pressure=True;s.uniform_pressure_force=press
k=m.collision_settings;k.distance_min=.004;k.use_self_collision=True;k.self_distance_min=.004;k.collision_quality=2;FR=36;m.point_cache.frame_end=FR;SC.gravity=(0,0,-3.5)
log('start symulacji')
for fr in range(1,FR+1):
    SC.frame_set(fr)
    if fr%10==0: log(f'klatka {fr}')
me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=me
me.calc_loop_triangles();F=np.array([list(p.vertices) for p in me.polygons if len(p.vertices)==4]);F3=np.array([list(p.vertices) for p in me.polygons if len(p.vertices)==3]).reshape(-1,3)
np.savez('out/'+WHAT+(sys.argv[4] if len(sys.argv)>4 else '')+'.npz',P=co(o),F=F,F3=F3,P0=P);print(WHAT,'gotowe',round(time.time()-T0,1),co(o).min(0).round(3),co(o).max(0).round(3))
