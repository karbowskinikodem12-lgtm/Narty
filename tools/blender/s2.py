# Etap 2: wszystkie części w układzie gry (y w górę, przód −z). Zapis: out/parts.blend
import bpy,bmesh,json,sys,time;sys.path.insert(0,'.');import numpy as np;from sdf import *
T0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);SC=bpy.context.scene;import old;from table import T as HARD;from scipy.spatial import cKDTree
from sew import jacket_h,pants_h,suit_h
def co(o): a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);return a.reshape(-1,3).astype(float)
def fc(o): 
    m=o.data;m.calc_loop_triangles();a=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('vertices',a);return a.reshape(-1,3)
J={k:[np.array([-p[0],p[2],p[1]]) for p in v] for k,v in json.load(open('joints.json')).items()}  # strona .L Blendera => x ujemne => L w grze
GAR={k:(np.load(f'out/{k}.npz')['P'],None) for k in('jacket','pants')}
BONES=['pelvis','spine','chest','neck','head','armL','armR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR','skiL','skiR','poleL','poleR'];BI={b:i for i,b in enumerate(BONES)}
def aim(A,M,front):
    y=A-M;y=y/np.linalg.norm(y);z=-np.array(front,float);z=z-y*(z@y);z/=np.linalg.norm(z);x=np.cross(y,z);m=np.eye(4);m[:3,0]=x;m[:3,1]=y;m[:3,2]=z;m[:3,3]=A;return m
mir=lambda p,e:np.array([p[0]*(-e),p[1],p[2]])  # J ma x<0 (lewa, e=-1)
bind={}
for k in ['pelvis','spine','chest','neck','head']: m=np.eye(4);m[:3,3]=J[k][0];bind[k]=m
for e,s in((-1,'L'),(1,'R')):
    for k,fr in (('arm',(e*.3,0,1)),('fore',(e*.3,0,1)),('thigh',(0,0,-1)),('shin',(0,0,-1))): bind[k+s]=aim(mir(J[k][0],e),mir(J[k][1],e),fr)
    # dłoń: −z wzdłuż przedramienia, y = kciuk do góry/przodu
    A=mir(J['fore'][1],e);d=A-mir(J['fore'][0],e);d/=np.linalg.norm(d);z=-d;y=np.array([0,0.2,-1.]);y=y-z*(y@z);y/=np.linalg.norm(y);x=np.cross(y,z);m=np.eye(4);m[:3,0]=x;m[:3,1]=y;m[:3,2]=z;m[:3,3]=A;bind['hand'+s]=m
    m=np.eye(4);m[:3,3]=(e*.17*1.04,-.047,0);bind['ski'+s]=m
    m=np.eye(4);m[:3,3]=(e*.6,.9,0);bind['pole'+s]=m
json.dump({'bones':BONES,'bind':{k:v.T.ravel().tolist() for k,v in bind.items()},'J':{k:[p.tolist() for p in v] for k,v in J.items()}},open('out/rig.json','w'))
# wagi kości: z najbliższych punktów pierwszego modelu, wygładzone po siatce
def skinw(P,F,src,it=6):
    OP,_,_,OW=old.part(src);d,j=cKDTree(OP).query(P,k=6);w=1/(d+.006)**2;R=(OW[j]*w[...,None]).sum(1);R/=R.sum(1,keepdims=True)
    E=np.unique(np.sort(np.r_[F[:,:2],F[:,1:],F[:,[2,0]]],1),axis=0);dg=np.bincount(E.ravel(),minlength=len(P))[:,None]
    for _ in range(it):
        S=np.zeros_like(R);np.add.at(S,E[:,0],R[E[:,1]]);np.add.at(S,E[:,1],R[E[:,0]]);R=.5*R+.5*S/np.maximum(dg,1)
    return R/R.sum(1,keepdims=True)
PARTS=[]
def mesh(name,P,F):
    m=bpy.data.meshes.new(name);m.from_pydata(P.tolist(),[],F.tolist());m.update();o=bpy.data.objects.new(name,m);SC.collection.objects.link(o)
    for p in m.polygons:p.use_smooth=True
    return o
def act(o): 
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def mod(o,t,**k):
    act(o);m=o.modifiers.new('m',t);[setattr(m,a,b) for a,b in k.items()];bpy.ops.object.modifier_apply(modifier='m')
def dec(o,n):
    t=len(fc(o));
    if t>n: mod(o,'DECIMATE',ratio=n/t)
def part(name,P,F,tris,region,weights,sub=0,smooth=0,lod=.24,hi=True,bone=None):
    """weights: tablica lub nazwa kości (część sztywna podana w układzie kości)"""
    P=np.asarray(P,float);F=np.asarray(F)
    if isinstance(weights,str):
        m=bind[weights];P=P@m[:3,:3].T+m[:3,3]
    a=P[F];vol=np.einsum('ij,ij->i',np.cross(a[:,0],a[:,1]),a[:,2]).sum()
    if name.startswith('hair'): vol=1 # otwarte pasma: objętość nic nie mówi, a kierunek jest dobry
    if vol<0: F=F[:,::-1] # ścianki zawsze na zewnątrz
    o=mesh(name+'__hi',P,F)
    if smooth: mod(o,'SMOOTH',factor=.5,iterations=smooth)
    if sub: mod(o,'SUBSURF',levels=sub,render_levels=sub)
    l=o.copy();l.data=o.data.copy();l.name=name+'__lo';SC.collection.objects.link(l)
    if tris: dec(l,tris)
    if name.startswith(('boot.cuff','boot.shell')): bis(l,[.115,.1425,.17]) # wierzchołki na zgięciu kostki, żeby obie strony cholewki uginały się tak samo
    l['region']=region;l['lod']=lod;l['weights']=weights if isinstance(weights,str) else 'skin'
    q=co(l)[fc(l)];nn=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);vn=np.empty(len(l.data.vertices)*3,np.float32);l.data.vertices.foreach_get('normal',vn);ok=(np.einsum('ij,ij->i',nn,vn.reshape(-1,3)[fc(l)].mean(1))>0).mean()
    PARTS.append(l.name);print(f'{name:14s} {"ODWROCONE " if vol<0 else ""}zgodne {ok:.2f} hi {len(fc(o)):7d} lo {len(fc(l)):6d}  {time.time()-T0:5.1f}s',flush=True);return l
RG={n:i for i,n in enumerate(['jacket','pants','gaiter','skin','glove','gloveAcc','boot','bootAcc','ski','skiEdge','binding','pole','grip','basket','helmet','helmetAcc','pad','lens','frame','strap','hair','pack','packAcc','sole','suit','knit','knitAcc','cuff'])}
json.dump(RG,open('out/regions.json','w'))
# ---------------- odzież: fałdy z symulacji (garment.py) i szwy, kieszenie, zamki (sew.py)
def normals(o): a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('normal',a);return a.reshape(-1,3).astype(float)
def setco(o,P): o.data.vertices.foreach_set('co',P.astype(np.float32).ravel());o.data.update()
def bis(o,ys): # równa krawędź kolorów: siatka przecięta dokładnie na linii
    bm=bmesh.new();bm.from_mesh(o.data)
    for y in ys:
        for v in bm.verts:
            if abs(v.co.y-y)<.0008: v.co.y=y
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,y,0),plane_no=(0,1,0),dist=1e-5)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
def reg(h,l,tris,region,lod,ys):
    if ys: bis(l,ys)
    l['region']=region;l['lod']=lod;l['weights']='skin';l['cut']=json.dumps(ys);PARTS.append(l.name);print(f'{h.name:14s} hi {len(h.data.polygons)*2:7d} lo {len(fc(l)):6d}  {time.time()-T0:5.1f}s',flush=True)
def sewn(name,src,hf,lv,tris,region,lod,ys,soft=2):
    P,Q=src;m=bpy.data.meshes.new(name);m.from_pydata(P.tolist(),[],Q);m.update();h=bpy.data.objects.new(name+'__hi',m);SC.collection.objects.link(h)
    for p in m.polygons: p.use_smooth=True
    if soft: mod(h,'SMOOTH',factor=.5,iterations=soft)
    l=h.copy();l.data=h.data.copy();l.name=name+'__lo';SC.collection.objects.link(l)
    for o,k in((h,lv),(l,1)): mod(o,'SUBSURF',levels=k,render_levels=k);P=co(o);setco(o,P+normals(o)*hf(P,normals(o))[:,None])
    mod(l,'TRIANGULATE');dec(l,tris);reg(h,l,tris,region,lod,ys)
def npz(n): d=np.load(f'out/{n}.npz');return d['P'],d['F'].tolist()+d['F3'].tolist()
def tuck(P,Q): # spodnie schowane pod kurtką
    k=sstep(.855,.90,P[:,1]);c=np.array([0,0,-.018]);R=P-c;P=c+R*np.c_[1-.07*k,np.ones(len(P)),1-.10*k]+np.c_[0*k,c[1]+0*k,0*k];P[:,1]=R[:,1];return P,Q
def soften(P,Q,w,it): # wygładzenie drobnych zmarszczek z wagą w
    E=np.array([(q[i],q[(i+1)%len(q)]) for q in Q for i in range(len(q))]);E=np.unique(np.sort(E,1),axis=0);dg=np.bincount(E.ravel(),minlength=len(P))[:,None];b=np.zeros(len(P),bool)
    from collections import Counter
    c=Counter(tuple(sorted((q[i],q[(i+1)%len(q)]))) for q in Q for i in range(len(q)));[b.__setitem__(list(e),True) for e,k in c.items() if k==1];w=np.where(b,0,w)[:,None]
    for _ in range(it): S=np.zeros_like(P);np.add.at(S,E[:,0],P[E[:,1]]);np.add.at(S,E[:,1],P[E[:,0]]);P=P+w*(dg>0)*.5*(S/np.maximum(dg,1)-P)
    return P
def jack(P,Q):
    x,y,z=P.T;ax=np.abs(x);P=soften(P,Q,.15+.45*sstep(.21,.15,ax)*sstep(.93,1.06,y),9)
    for e in(-1,1): # koniec rękawa mieści się w mankiecie rękawicy
        m=bind['hand'+('L' if e<0 else 'R')];q=(P-m[:3,3])@m[:3,:3];k=(P[:,0]*e>.24)&(q[:,2]<.13)&(q[:,2]>-.05);r=np.hypot(q[:,0],q[:,1]*.93);t=np.clip((q[:,2]+.012)/.125,0,1);R_=.0450+.0205*t+.003*np.sin(np.pi*t)-.0092;R_=R_+.03*sstep(.100,.130,q[:,2]);f=np.where(k&(r>R_),R_/np.maximum(r,1e-6),1);q[:,0]*=f;q[:,1]*=f;P=q@m[:3,:3].T+m[:3,3]
    return P,Q
def leg(P,Q): # nogawka zawsze na zewnątrz cholewki buta
    from hard import leg_
    P,Q=tuck(soften(P,Q,np.full(len(P),.3),8),Q)
    for e in(-1,1):
        m=bind['shin'+('L' if e<0 else 'R')]
        for _ in range(6): q=(P-m[:3,3])@m[:3,:3];y=q[:,1]+.392;k=(P[:,0]*e>0)*sstep(.34,.25,y);back=sstep(.012,.055,q[:,2]-.006);need=np.maximum(.0165+.015*back*sstep(.30,.20,y)-leg_(np.c_[q[:,0],np.minimum(q[:,1],-.392+.215),q[:,2]]),0)*k;r=np.hypot(q[:,0],q[:,2]-.006)+1e-6;q[:,0]+=q[:,0]/r*need;q[:,2]+=(q[:,2]-.006)/r*need;P=q@m[:3,:3].T+m[:3,3]
    return soften(P,Q,np.full(len(P),.25),3),Q
sewn('jacket',jack(*npz('jacket')),jacket_h,3,9000,RG['jacket'],.24,[1.475]);sewn('pants',leg(*npz('pants')),pants_h,3,5600,RG['pants'],.24,[])
P,N,F,_=old.part('suit');sewn('suit',(P,F.tolist()),suit_h,2,7600,RG['suit'],.24,[.935,1.45],soft=3)
# głowa: siatka z rzeźbą dopasowana do pierwszego modelu
d=np.load('out/headfit.npz');o=mesh('head__hi',d['P'],d['F']);l=o.copy();l.data=o.data.copy();l.name='head__lo';SC.collection.objects.link(l);dec(l,3400);reg(o,l,3400,RG['skin'],.3,[])
# ---------------- głowa: gogle i nakrycia. Środek czaszki
C=np.array([0,1.652,-.043])
def raw(name,f,lo,hi,h,tris,reg,bone='head',lod=.3,smooth=1):
    v,fa=mc(f,lo,hi,h);m=np.linalg.inv(bind[bone]);v=v@m[:3,:3].T+m[:3,3];return part(name,v,fa,tris,reg,bone,smooth=smooth,lod=lod)
def loc(name,f,lo,hi,h,tris,reg,bone,lod=.3,smooth=1):
    v,fa=mc(f,lo,hi,h);return part(name,v,fa,tris,reg,bone,smooth=smooth,lod=lod)
for n,(sp,_,_,_,_,tr,rg,ld,sm) in HARD.items():
    d=np.load('out/h_'+n+'.npz');P=d['P']
    if sp.startswith('raw'): sp=sp[4:];m=np.linalg.inv(bind[sp]);P=P@m[:3,:3].T+m[:3,3]
    part(n,P,d['F'],tr,RG[rg],sp,smooth=sm,lod=ld)
HC=np.array([0,1.652,-.038])
from hard import shell,under,strap
LO,HI=(-.15,1.52,-.21),(.15,1.80,.13)
def chin(P):
    s=9;pt=[(-.106,1.60,-.07),(-.09,1.568,-.145),(-.045,1.553,-.196),(0,1.55,-.21),(.045,1.553,-.196),(.09,1.568,-.145),(.106,1.60,-.07)]
    for a,b in zip(pt,pt[1:]): s=su(s,cap(P,a,b,.0062),.006)
    return s
raw('race.chin',chin,(-.15,1.52,-.24),(.15,1.63,-.04),.0024,700,RG['helmetAcc'])
raw('brim.visor',lambda P:np.maximum(np.maximum(np.abs(ell(P,(0,1.60,-.05),(.135,.125,.21))-.0)-.0035,1.700-P[...,1]),np.maximum(P[...,2]+.10,P[...,1]-1.735))-.001,(-.15,1.66,-.29),(.15,1.76,-.06),.0022,700,RG['helmetAcc'])
def moh(P):
    s=9
    for i in range(9):
        a=-1.0+i*.30;d=np.array([0,np.cos(a),np.sin(a)]);c=HC+d*np.array([0,.122,.136]);s=su(s,cap(P*[1.0,1,1],c,c+d*.062,.017,.004),.012)
    return s
raw('mohawk.fin',moh,(-.04,1.6,-.27),(.04,1.88,.2),.003,900,RG['helmetAcc'],smooth=2)
def bea(P,rib=True):
    a=np.arctan2(P[...,0],P[...,2]-HC[2]);r=np.array([.103,.126,.123]);c=HC+[0,.004,-.004];d=ell(P,c,r)+(.0016*np.sin(a*46)*sstep(.0,.05,np.hypot(P[...,0],P[...,2]-HC[2])) if rib else 0);inn=ell(P,c,r-.011);cut=under(P,1.688,1.612)-P[...,1];return np.maximum(np.maximum(d,-inn),cut)
def cuf(P):
    a=np.arctan2(P[...,0],P[...,2]-HC[2]);u=under(P,1.688,1.612);c=HC+[0,.004,-.004];d=np.abs(ell(P,c,(.106,.129,.126)))-.0052-.0013*np.sin(a*46);return np.maximum(d,np.abs(P[...,1]-u-.021)-.021)-.002
raw('beanie.top',bea,LO,(.15,1.80,.13),.0022,1700,RG['knit'],smooth=1);raw('beanie.cuff',cuf,LO,HI,.0022,1300,RG['knitAcc'],smooth=1)
rs=np.random.RandomState(4);dirs=rs.normal(size=(260,3));dirs/=np.linalg.norm(dirs,axis=1)[:,None]
def pom(P):
    c=np.array([0,1.803,-.028]);q=P-c;r=L(q);u=q/np.maximum(r,1e-6)[...,None];k=(u@dirs.T).max(-1);return (r-(.031+.012*sstep(.955,.997,k)))*.7
raw('beanie.pom',pom,(-.06,1.74,-.09),(.06,1.86,.03),.0022,700,RG['knitAcc'],smooth=0)
raw('beanie.strap',strap(-.009),LO,HI,.0022,800,RG['strap'])
# ---------------- włosy
def tubes(paths,seg=7):
    V=[];F_=[]
    for pts,rad in paths:
        pts=np.array(pts,float);n=len(pts);b=len(V);t=np.gradient(pts,axis=0);t/=np.linalg.norm(t,axis=1)[:,None]
        for i in range(n):
            x=np.cross(t[i],[0,0,1.]);x/=max(np.linalg.norm(x),1e-6);y=np.cross(t[i],x)
            for k in range(seg): a=k/seg*2*np.pi;V.append(pts[i]+(x*np.cos(a)+y*np.sin(a))*rad[i])
        for i in range(n-1):
            for k in range(seg): p=b+i*seg+k;q=b+i*seg+(k+1)%seg;F_+=[[p,q,p+seg],[q,q+seg,p+seg]]
    return np.array(V),np.array(F_)
def hair(kind):
    r=np.random.RandomState(7);out=[]
    n={'pony':30,'long':70,'none':54}[kind]
    for i in range(n):
        if kind=='pony':
            a=r.uniform(0,6.28);q=np.sqrt(r.uniform())*.022;ln=r.uniform(.26,.36);s=np.linspace(0,1,9);x=np.cos(a)*q*(1+1.0*np.sin(s*2.6))+np.sin(s*5+a)*.004;y=1.60-ln*s**1.15;z=.098+np.sin(a)*q*(1+.9*np.sin(s*2.6))+.055*np.sin(np.minimum(s*2.2,1.57))+.0*s;R_=.0085*np.sqrt(np.clip(1-s**4,0.02,1));out.append((np.c_[x,y,z],R_))
        else:
            a=r.uniform(-1.95,1.95) if kind=='long' else r.uniform(-1.75,1.75);s=np.linspace(0,1,8);ln=(.25+r.uniform(-.03,.03)) if kind=='long' else r.uniform(.045,.075);rx,rz=.092,.112;y0=1.625
            spread=1+(.10+.12*s) if kind=='long' else 1.0+0*s;x=np.sin(a)*rx*spread;z=HC[2]+np.cos(a)*rz*spread+(.03*s if kind=='long' else -.012*s);x=x+np.sin(s*4+i)*.004;y=y0-ln*s;R_=(.0125 if kind=='long' else .0095)*np.sqrt(np.clip(1-s**5,.02,1));out.append((np.c_[x,y,z],R_))
    return tubes(out)
for k,n in(('none',1000),('pony',1500),('long',2400)):
    a,b=hair(k);m=np.linalg.inv(bind['head']);part('hair_'+k,a@m[:3,:3].T+m[:3,3],b,n,RG['hair'],'head',lod=.3)
# ---------------- narta: profil z taliowaniem, camberem i rockerem
def ski(e):
    n=72;zs=np.linspace(-1.0,.78,n);V=[];F_=[]
    for z in zs:
        t=(z+1)/1.78;w=.0335+.0145*(abs(t-.54)/.46)**2.0;tip=np.clip(t/.055,0,1);tail=np.clip((1-t)/.03,0,1);w*=np.sqrt(np.clip(1-(1-tip)**2,.0,1))*.999+.001;w*=np.sqrt(np.clip(1-(1-tail)**2.4,.15,1))
        y=.165*np.clip((.17-t)/.17,0,1)**1.9+.035*np.clip((t-.95)/.05,0,1)**1.6;th=.007+.011*np.exp(-((t-.53)/.23)**2)
        for x,h in((-1,0),(-1,.0025),(-.985,.55*th),(-.86,th),(0,th+.0012),(.86,th),(.985,.55*th),(1,.0025),(1,0)): V.append((x*w,y+h,z))
    k=9
    for i in range(n-1):
        for j in range(k): a=i*k+j;b=i*k+(j+1)%k;F_+=[[a,a+k,b],[b,a+k,b+k]]
    for i,r in((0,False),(n-1,True)):
        for j in range(1,k-1): q=[i*k,i*k+j,i*k+j+1];F_.append(q if not r else q[::-1])
    return np.array(V),np.array(F_)
for e,s in((-1,'L'),(1,'R')):
    a,b=ski(e);part('ski.board'+s,a,b,0,RG['ski'],'ski'+s,lod=.35)
    # kijek: oś y, chwyt w 0
    v_,f_=tubes([([(0,.02,0),(0,-.3,0),(0,-.7,0),(0,-1.02,0),(0,-1.06,0)],[.0082,.0082,.0072,.0056,.003])],10);part('pole.shaft'+s,v_,f_,0,RG['pole'],'pole'+s,lod=.6)
    def bask(P):
        r=np.hypot(P[...,0],P[...,2]);a=np.arctan2(P[...,0],P[...,2]);d=np.maximum(np.abs(P[...,1]+.985-.10*(r-.0)*.35)-.0028,r-(.046+.003*np.cos(a*6)));hole=9
        for i in range(6): q=i/6*6.283;hole=np.minimum(hole,L(P*[1,0,1]-np.array([np.sin(q)*.029,0,np.cos(q)*.029]))-.0085)
        return np.minimum(np.maximum(d,-hole),np.maximum(r-.012,np.abs(P[...,1]+.98)-.018))-.0006
    loc('pole.basket'+s,bask,(-.055,-1.01,-.055),(.055,-.95,.055),.002,620,RG['basket'],'pole'+s,lod=.25)
# ---------------- plecak
from mathutils.kdtree import KDTree
JP=co(bpy.data.objects['jacket__lo']);kj=KDTree(len(JP));[kj.insert(p,i) for i,p in enumerate(JP)];kj.balance()
def pk(P):
    s=su(box(P,(0,1.245,.205),(.135,.195,.062),.05),box(P,(0,1.385,.195),(.125,.075,.058),.045),.03);return s-.0025*np.sin(P[...,1]*70+np.sin(P[...,0]*30)*1.5)*sstep(.0,.05,np.abs(P[...,0])+.02)
def pk2(P): 
    s=box(P,(0,1.20,.272),(.098,.105,.025),.022)
    for x in(-.075,.075): s=np.minimum(s,box(P,(x,1.29,.268),(.010,.165,.004),.003,rot('x',-.05)))
    s=np.minimum(s,box(P,(0,1.40,.2705),(.118,.006,.006),.004));return s
raw('pack.body',pk,(-.17,1.0,.10),(.17,1.5,.31),.0045,1500,RG['pack'],bone='chest',smooth=2);raw('pack.pocket',pk2,(-.14,1.05,.22),(.14,1.48,.32),.003,900,RG['packAcc'],bone='chest')
V=[];F_=[]
for e in(-1,1):
    path=[(e*.085,1.43,.16),(e*.092,1.475,.09),(e*.098,1.475,.03),(e*.105,1.43,-.05),(e*.115,1.34,-.12),(e*.125,1.24,-.14),(e*.15,1.14,-.10),(e*.19,1.09,0),(e*.16,1.10,.12)]
    pth=np.array(path);tt=np.linspace(0,len(pth)-1,40);q=np.c_[[np.interp(tt,np.arange(len(pth)),pth[:,i]) for i in range(3)]].T
    for _ in range(6): q[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4
    t=np.gradient(q,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];cen=np.array([0,1.28,.02]);out=[]
    for i,p in enumerate(q):
        nn=np.zeros(3);pp=np.zeros(3)
        for c,j,d in kj.find_n(p,6): pp+=np.array(c)
        pp/=6;n=pp-np.array([e*.06,pp[1]-.02,.0]);n-=t[i]*(n@t[i]);n/=np.linalg.norm(n);x=np.cross(n,t[i]);c=pp if 3<i<36 else p;b=len(V)
        for u,h in((-1,-.004),(-.9,.018),(.9,.018),(1,-.004)): V.append(c+x*u*.024+n*h)
        if i: 
            for k in range(4): a_=b-4+k;b_=b-4+(k+1)%4;F_+=[[a_,b_,a_+4],[b_,b_+4,a_+4]]
V=np.array(V);m=np.linalg.inv(bind['chest']);part('pack.straps',V@m[:3,:3].T+m[:3,3],np.array(F_),0,RG['packAcc'],'chest',lod=.4)
np.savez('out/weights.npz',**{n:skinw(co(bpy.data.objects[n+'__lo']),fc(bpy.data.objects[n+'__lo']),n,it) for n,it in(('jacket',5),('pants',5),('suit',1),('head',2))})
SC['parts']=json.dumps(PARTS);bpy.ops.wm.save_as_mainfile(filepath='./out/parts.blend');print('OK',len(PARTS),round(time.time()-T0,1),'s, trójkąty lo',sum(len(fc(bpy.data.objects[n])) for n in PARTS))
