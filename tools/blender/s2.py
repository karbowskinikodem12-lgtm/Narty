# Etap 2: wszystkie części w układzie gry (y w górę, przód −z). Zapis: out/parts.blend
import bpy,bmesh,json,sys,time;sys.path.insert(0,'.');import numpy as np;from sdf import *
T0=time.time()
bpy.ops.wm.open_mainfile(filepath='out/s1.blend');SC=bpy.context.scene
def co(o): a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);return a.reshape(-1,3).astype(float)
def fc(o): 
    m=o.data;m.calc_loop_triangles();a=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('vertices',a);return a.reshape(-1,3)
B2E=lambda P:np.c_[-P[:,0],P[:,2],P[:,1]]
body=bpy.data.objects['body'];BP=B2E(co(body));BF=fc(body);GN=[g.name for g in body.vertex_groups]
W=np.zeros((len(BP),len(GN)))
for v in body.data.vertices:
    for g in v.groups: W[v.index,g.group]=g.weight
J={k:[np.array([-p[0],p[2],p[1]]) for p in v] for k,v in json.load(open('out/joints.json')).items()}  # strona .L Blendera => x ujemne => L w grze
jac=bpy.data.objects['jacket'];pan=bpy.data.objects['pants'];GAR={'jacket':(B2E(co(jac)),fc(jac)),'pants':(B2E(co(pan)),fc(pan))}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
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
# wagi ciała w kolejności BONES
WB=np.zeros((len(BP),len(BONES)))
for i,g in enumerate(GN):
    n=g.replace('.L','L').replace('.R','R')
    if n in BI: WB[:,BI[n]]+=W[:,i]
WB/=np.maximum(WB.sum(1,keepdims=True),1e-9)
from mathutils.kdtree import KDTree
kd=KDTree(len(BP));[kd.insert(p,i) for i,p in enumerate(BP)];kd.balance()
def skinw(P,F,it=14,fix=None):
    R=np.zeros((len(P),len(BONES)))
    for i,p in enumerate(P):
        for _,j,d in kd.find_n(p,6): R[i]+=WB[j]/(d+.004)**2
    R/=R.sum(1,keepdims=True)
    if fix: fix(R,P)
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
    o=mesh(name+'__hi',P,F)
    if smooth: mod(o,'SMOOTH',factor=.5,iterations=smooth)
    if sub: mod(o,'SUBSURF',levels=sub,render_levels=sub)
    l=o.copy();l.data=o.data.copy();l.name=name+'__lo';SC.collection.objects.link(l)
    if tris: dec(l,tris)
    l['region']=region;l['lod']=lod;l['weights']=weights if isinstance(weights,str) else 'skin'
    PARTS.append(l.name);print(f'{name:14s} hi {len(fc(o)):7d} lo {len(fc(l)):6d}  {time.time()-T0:5.1f}s',flush=True);return l
RG={n:i for i,n in enumerate(['jacket','pants','gaiter','skin','glove','gloveAcc','boot','bootAcc','ski','skiEdge','binding','pole','grip','basket','helmet','helmetAcc','pad','lens','frame','strap','hair','pack','packAcc','sole','suit','knit','knitAcc','cuff'])}
json.dump(RG,open('out/regions.json','w'))
# ---------------- odzież
def cutmesh(P,F,k):
    f=F[k[F].all(1)];u,i=np.unique(f,return_inverse=True);return P[u],i.reshape(-1,3)
P,F=GAR['jacket'];top=P[:,1]+.0*P[:,2]
cl=lambda P:P[:,1]>1.47+.25*(-P[:,2]-.06)*0+.0
part('jacket',P,F,9000,RG['jacket'],np.zeros(1),sub=1,smooth=5)
P,F=GAR['pants']
for sd,e in(('L',-1),('R',1)):
    a=J['shin'][0]*[-e,1,1];b=J['shin'][1]*[-e,1,1];d=(b-a)/np.linalg.norm(b-a);t=(P-a)@d;q=P-a-np.outer(t,d);r=np.linalg.norm(q,axis=1);w=sstep(.16,.26,t)*(P[:,0]*e>0);need=np.maximum(r,.079+.004*np.sin(t*90));P=P+q/np.maximum(r,1e-6)[:,None]*((need-r)*w)[:,None]
part('pants',P,F,5200,RG['pants'],np.zeros(1),sub=1,smooth=4)
# strój wyścigowy z ciała
ob=mesh('tmp',BP,BF);N=np.array([v.normal[:] for v in ob.data.vertices]);bpy.data.objects.remove(ob)
Q=BP+N*.0075;arm=lambda s:((BP-J['fore'][0]*[s,1,1])@((J['fore'][1]-J['fore'][0])*[s,1,1]))/((J['fore'][1]-J['fore'][0])@(J['fore'][1]-J['fore'][0]))
hand=np.where(BP[:,0]<0,arm(1),arm(-1))>.97;hand&=np.abs(BP[:,0])>.33
k=(~hand)&(BP[:,1]>.155)&(BP[:,1]<1.50-.45*(BP[:,2]+.02));a,b=cutmesh(Q,BF,k);part('suit',a,b,7600,RG['suit'],np.zeros(1),smooth=2,sub=1)
# głowa: twarz, uszy, szyja
k=(BP[:,1]>1.46);a,b=cutmesh(BP,BF,k);part('head',a,b,3000,RG['skin'],np.zeros(1),lod=.3)
# ---------------- głowa: gogle i nakrycia. Środek czaszki
C=np.array([0,1.652,-.043])
def polar(P): return np.arctan2(P[...,0],-(P[...,2]-C[2]+.0)),P[...,1]
def gog(P,dr,h,w=1.02,notch=True):
    a,y=polar(P);u=a/w;hh=h*np.sqrt(np.clip(1-np.abs(u)**5,0,1))+1e-4;v=(y-1.640)
    rad=np.hypot(P[...,0]*.98,(P[...,2]-C[2])*.90);R=.104-.10*np.maximum(np.abs(v),0)**2*9
    if notch: hh=np.where(v<0,hh-.017*np.exp(-(a/.17)**2),hh)
    edge=np.abs(v)-hh;side=(np.abs(u)-1)*.09;out=np.maximum(edge,side);return rad-R-dr,out
def lens(P): r,o=gog(P,.0125,.0375,.93);return np.maximum(np.abs(r+.006)-.006,o)-.0012
def frame(P):
    r,o=gog(P,.0,.049,1.06);r2,o2=gog(P,0,.0365,.92);ring=np.maximum(o,-o2);fr=np.maximum(np.abs(r-.0045)-.0105,ring);return fr-.002
v_,f_=mc(lens,(-.12,1.57,-.19),(.12,1.71,-.02),.0021);part('g_lens',v_,f_,900,RG['lens'],'raw',lod=.35) if 0 else None
def raw(name,f,lo,hi,h,tris,reg,bone='head',lod=.3,smooth=1):
    v,fa=mc(f,lo,hi,h);m=np.linalg.inv(bind[bone]);v=v@m[:3,:3].T+m[:3,3];return part(name,v,fa,tris,reg,bone,smooth=smooth,lod=lod)
def loc(name,f,lo,hi,h,tris,reg,bone,lod=.3,smooth=1):
    v,fa=mc(f,lo,hi,h);return part(name,v,fa,tris,reg,bone,smooth=smooth,lod=lod)
raw('goggles.lens',lens,(-.125,1.57,-.19),(.125,1.71,-.02),.0021,900,RG['lens'],lod=.35)
raw('goggles.frame',frame,(-.13,1.57,-.19),(.13,1.71,-.02),.0021,1500,RG['frame'],lod=.25)
HC=np.array([0,1.652,-.038])
def shell(P,g=0,race=False):
    r=np.array([.1165,.128,.142])+g
    if race: r=r+np.array([-.002,.002,.006])
    return ell(P,HC,r)
def under(P,front=1.697,side=1.592): 
    z=P[...,2];return front+(side-front)*sstep(-.115,-.04,z)+.012*sstep(.03,.11,z)
def helm(P,race=False):
    d=shell(P,0,race);inn=shell(P,-.017);cut=under(P,1.693)-P[...,1];s=ss(np.maximum(d,-inn),-cut*-1 if 0 else -cut,.004) if 0 else np.maximum(np.maximum(d,-inn),cut*.92)
    if race: return s-.001
    for x in (-.052,0,.052):   # otwory wentylacyjne
        for z0,z1,y0,y1 in ((-.115,-.075,1.742,1.768),(-.045,.01,1.784,1.786),(.045,.082,1.768,1.735)):
            s=ss(s,cap(P,(x*(1.12 if z0>-.05 else .9),y0,z0),(x*(1.05),y1,z1),.0085 if x==0 else .0095),.005)
    rid=np.minimum(np.abs(np.abs(P[...,0])-.026),1);s=np.minimum(s,np.maximum(np.maximum(d-.0035,-(d+.004)),np.maximum(rid-.004,cut+.012)));return s-.001
def pads(P):
    s=9
    for e in(-1,1): s=np.minimum(s,su(ell(P,(e*.101,1.618,-.028),(.021,.05,.043)),ell(P,(e*.093,1.573,-.045),(.015,.032,.028)),.02))
    neck=np.maximum(np.maximum(ell(P,HC,(.114,.128,.139)),-ell(P,HC,(.099,.112,.124))),np.maximum(np.abs(P[...,1]-1.588)-.014,-P[...,2]+.0));return su(s,neck,.012)
def strap(off):
    def f(P):
        d=shell(P,off);t=np.abs(d-.002)-.0022;y0=1.640+.02*sstep(-.08,.06,P[...,2]);return np.maximum(np.maximum(t,np.abs(P[...,1]-y0)-.018),(-P[...,2]-.082))-.0008
    return f
LO,HI=(-.15,1.52,-.21),(.15,1.80,.13)
raw('helmet.shell',helm,LO,HI,.0026,2600,RG['helmet'],smooth=2);raw('helmet.pads',pads,LO,HI,.003,900,RG['pad'],smooth=2);raw('helmet.strap',strap(.001),LO,HI,.0022,900,RG['strap'])
raw('race.shell',lambda P:helm(P,True),LO,HI,.0026,1700,RG['helmet'],smooth=2)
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
# ---------------- rękawice
def glove(e):
    X=lambda p:(p[0]*e,p[1],p[2])
    def f(P):
        s=box(P,X((.010,.0,-.052)),(.019,.043,.043),.017)
        for y,l in((.032,1),(.0108,1.06),(-.0108,1.02),(-.032,.9)):
            k=[(.020,y,-.088),(.004,y,-.127*l),(-.040,y,-.122*l),(-.052,y,-.088),(-.036,y,-.066)];d=9
            for a,b,r0,r1 in zip(k,k[1:],(.0158,.0152,.0146,.0138),(.0152,.0146,.0138,.012)): d=su(d,cap(P,X(a),X(b),r0,r1),.006)
            s=su(s,d,.005)
        t=su(su(cap(P,X((-.004,.026,-.022)),X((-.034,.052,-.052)),.0185,.017),cap(P,X((-.034,.052,-.052)),X((-.058,.050,-.088)),.017,.0155),.008),cap(P,X((-.058,.05,-.088)),X((-.050,.046,-.112)),.0155,.013),.008);s=su(s,t,.009)
        return su(s,cap(P,X((.004,0,-.02)),(0,0,.02),.036,.036),.02)
    def pad(P):  # ochraniacz na kostkach
        return np.maximum(su(box(P,X((.0315,.0,-.074)),(.0065,.039,.020),.006),9,.001),-1)
    def cuff(P):
        t=np.clip((P[...,2]+.012)/.125,0,1);r=np.hypot(P[...,0],P[...,1]*.93);R_=.0415+.0165*t+.0016*np.sin(P[...,2]*260)*sstep(.0,.03,P[...,2]);return np.maximum(np.maximum(r-R_,-(r-R_+.006)),np.abs(P[...,2]-.05)-.062)-.0012
    def band(P):
        r=np.hypot(P[...,0],P[...,1]*.93);return np.maximum(np.abs(r-.0445)-.0035,np.abs(P[...,2]-.006)-.0125)-.001
    return f,pad,cuff,band
for e,s in((-1,'L'),(1,'R')):
    f,pd_,cf,bn=glove(e);b='hand'+s;loc('glove.hand'+s,f,(-.10,-.08,-.17),(.10,.09,.05),.0026,2300,RG['glove'],b,lod=.2,smooth=2);loc('glove.pad'+s,pd_,(-.10,-.08,-.12),(.10,.09,-.05),.0026,260,RG['gloveAcc'],b)
    loc('glove.cuff'+s,cf,(-.08,-.08,-.02),(.08,.08,.12),.0028,800,RG['glove'],b);loc('glove.band'+s,bn,(-.08,-.08,-.02),(.08,.08,.03),.0024,360,RG['gloveAcc'],b)
# ---------------- buty i wiązania (układ kości narty: spód narty y=0)
def bshell(P):
    s=su(cap(P,(0,.094,-.118),(0,.112,-.03),.0435,.05),cap(P,(0,.112,-.03),(0,.118,.055),.05,.050),.02);s=su(s,cap(P,(0,.135,.03),(0,.215,.045),.053,.053),.03);s=np.maximum(s,.060-P[...,1])
    s=ss(s,np.abs(P[...,0]-.012-.0*P[...,2])*1.0-.0012+np.maximum(0,.115-P[...,1])*4+np.maximum(0,P[...,2]+.01)*4,.002);return s
def bsole(P): return np.minimum(np.maximum(box(P,(0,.052,-.005),(.0345,.0125,.165),.006),-box(P,(0,.044,.0),(.05,.008,.055),.004)),box(P,(0,.062,.150),(.030,.014,.02),.005))
def buck(P):
    s=9
    for z,y,w in((-.095,.128,.046),(-.045,.150,.047)):
        s=np.minimum(s,np.maximum(np.abs(su(cap(P,(0,.094,-.118),(0,.112,-.03),.0435,.05),cap(P,(0,.112,-.03),(0,.118,.055),.05,.05),.02)-.003)-.0022,np.maximum(np.abs(P[...,2]-z+.25*(P[...,1]-y))-.0065,.100-P[...,1]))-.0006);s=np.minimum(s,box(P,(.040,y-.012,z+.0),(.0055,.022,.0085),.003,rot('z',.55)))
    return s
def cuffb(P):  # w układzie goleni: kostka y=-.392
    y=P[...,1]+.392;z=P[...,2]+.10*0;r=np.hypot(P[...,0]*1.05,(z-.004)*.90);R_=.0595+.014*np.clip(y/.2,0,1);s=np.maximum(np.maximum(r-R_,-(r-R_+.008)),np.maximum(-.012-y+.0*z,y-.205))-.0015;return s
def cbuck(P):
    y=P[...,1]+.392;r=np.hypot(P[...,0]*1.05,(P[...,2]-.004)*.9);s=9
    for q,h in((.045,.0065),(.10,.0065),(.165,.019)): s=np.minimum(s,np.maximum(np.abs(r-(.0595+.014*np.clip(y/.2,0,1))-.002)-.0024,np.abs(y-q)-h)-.0006)
    for q in(.045,.10): s=np.minimum(s,box(P,(.055,q-.392,-.022),(.006,.0075,.026),.003,rot('y',-.45)))
    return s
def bindg(P):
    s=box(P,(0,.030,-.205),(.031,.013,.042),.006);s=su(s,box(P,(0,.052,-.215),(.024,.018,.026),.009),.008);s=np.minimum(s,np.minimum(cap(P,(-.034,.058,-.176),(-.018,.066,-.21),.0075),cap(P,(.034,.058,-.176),(.018,.066,-.21),.0075)))
    s=np.minimum(s,box(P,(0,.029,.205),(.030,.011,.062),.005));s=np.minimum(s,su(box(P,(0,.052,.195),(.025,.022,.026),.009),cap(P,(0,.066,.205),(0,.092,.245),.013,.010),.012));s=np.minimum(s,np.minimum(box(P,(0,.028,-.01),(.017,.0075,.17),.004),box(P,(0,.036,-.115),(.030,.006,.022),.004)));
    for e in(-1,1): s=np.minimum(s,cap(P,(e*.036,.040,.13),(e*.044,.050,.215),.0042))
    return s
for e,s in((-1,'L'),(1,'R')):
    b='ski'+s;loc('boot.shell'+s,bshell,(-.075,.05,-.18),(.075,.24,.13),.0028,1500,RG['boot'],b,lod=.2);loc('boot.sole'+s,bsole,(-.06,.03,-.18),(.06,.08,.18),.0028,420,RG['sole'],b);loc('boot.buckle'+s,lambda P,e=e:buck(P*[e,1,1]),(-.075,.08,-.13),(.075,.18,-.01),.0019,900,RG['bootAcc'],b,lod=.2)
    loc('boot.cuff'+s,cuffb,(-.085,-.41,-.09),(.085,-.15,.10),.003,900,RG['boot'],'shin'+s);loc('boot.strap'+s,lambda P,e=e:cbuck(P*[e,1,1]),(-.09,-.37,-.10),(.09,-.19,.10),.0021,1000,RG['bootAcc'],'shin'+s,lod=.2)
    loc('ski.bind'+s,bindg,(-.055,.012,-.26),(.055,.115,.275),.0026,1900,RG['binding'],b,lod=.18)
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
    def grip(P):
        y=P[...,1];r=np.hypot(P[...,0],P[...,2]*.86);R_=.0155+.0022*np.sin((y+.01)*150)*(np.abs(y)<.05)+.004*sstep(.045,.07,y);return su(np.maximum(r-R_,np.abs(y-.0)-.075)*.8,ell(P,(0,.077,-.002),(.021,.013,.026)),.008)
    loc('pole.grip'+s,grip,(-.035,-.09,-.04),(.035,.10,.04),.0022,700,RG['grip'],'pole'+s)
    def bask(P):
        r=np.hypot(P[...,0],P[...,2]);a=np.arctan2(P[...,0],P[...,2]);d=np.maximum(np.abs(P[...,1]+.985-.10*(r-.0)*.35)-.0028,r-(.046+.003*np.cos(a*6)));hole=9
        for i in range(6): q=i/6*6.283;hole=np.minimum(hole,L(P*[1,0,1]-np.array([np.sin(q)*.029,0,np.cos(q)*.029]))-.0085)
        return np.minimum(np.maximum(d,-hole),np.maximum(r-.012,np.abs(P[...,1]+.98)-.018))-.0006
    loc('pole.basket'+s,bask,(-.055,-1.01,-.055),(.055,-.95,.055),.002,620,RG['basket'],'pole'+s,lod=.25)
# ---------------- plecak
JP,JF=GAR['jacket'];kj=KDTree(len(JP));[kj.insert(p,i) for i,p in enumerate(JP)];kj.balance()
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
# ---------------- wagi
def wj(R,P):
    for s in 'LR':
        i=BI['thigh'+s];mv=R[:,i]*.45;R[:,i]-=mv;R[:,BI['pelvis']]+=mv
        j=BI['hand'+s];R[:,BI['fore'+s]]+=R[:,j];R[:,j]=0
    R[:,BI['neck']]+=R[:,BI['head']]*.6;R[:,BI['head']]*=.4
def ws(R,P):
    for s in 'LR': j=BI['hand'+s];R[:,BI['fore'+s]]+=R[:,j];R[:,j]=0
def wp(R,P):
    ws(R,P)
    for b in('spine','chest','armL','armR','foreL','foreR'): R[:,BI['pelvis']]+=R[:,BI[b]];R[:,BI[b]]=0
np.savez('out/weights.npz',**{n:skinw(co(bpy.data.objects[n+'__lo']),fc(bpy.data.objects[n+'__lo']),it,fx) for n,it,fx in(('jacket',10,wj),('pants',8,wp),('suit',4,ws),('head',2,None))})
SC['parts']=json.dumps(PARTS);bpy.ops.wm.save_as_mainfile(filepath='./out/parts.blend');print('OK',len(PARTS),round(time.time()-T0,1),'s, trójkąty lo',sum(len(fc(bpy.data.objects[n])) for n in PARTS))
