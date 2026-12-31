# Modele kurortu: budynki, wyciąg, parking, oznaczenia. Wynik: assets/resort.glb
import bpy,bmesh,json,struct,time,numpy as np
from math import *
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
T0=time.time();rng=np.random.default_rng(7)
MAT=['wood','stone','snow','glass','paint','metal','carpaint','lamp'];SC_={'carpaint':1,'lamp':1,'wood':1/2.6,'stone':1/3.2,'snow':1/2.5,'glass':1,'paint':1,'metal':1}
C=lambda h:tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in(1,3,5))
MODELS={}
class M:
    def __init__(s,name): s.V=[];s.F=[];s.m=[];s.c=[];s.rot=[];s.sm=[];MODELS[name]=s
    def add(s,bm,mat,col=(1,1,1),X=None,rot=0,smooth=False):
        if X is not None: bm.transform(X)
        o=len(s.V);bm.verts.index_update();s.V+=[v.co.copy() for v in bm.verts]
        for f in bm.faces: s.F.append([o+v.index for v in f.verts]);s.m.append(MAT.index(mat));s.c.append(col);s.rot.append(rot);s.sm.append(smooth)
        bm.free();return s
    def box(s,x,y,z,w,d,h,mat='wood',col=(1,1,1),bev=.015,R=None,grid=0,rot=0):
        """środek podstawy (x,y,z), wymiary w×d×h"""
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Diagonal((w,d,h,1)))
        if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,w*.3,d*.3,h*.3),segments=1,affect='EDGES')
        if grid:
            for ax,L in((0,w),(1,d),(2,h)):
                n=int(L/grid)
                for i in range(1,n): p=[0,0,0];p[ax]=-L/2+L*i/n;q=[0,0,0];q[ax]=1;bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=p,plane_no=q)
        X=Matrix.Translation((x,y,z+(0 if R else h/2)))
        if R: X=X@R
        return s.add(bm,mat,col,X,rot)
    def beam(s,a,b,w,h=None,mat='wood',col=(1,1,1),bev=.012,rot=0):
        a,b=Vector(a),Vector(b);d=b-a;L=d.length;q=d.to_track_quat('X','Z');bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Diagonal((L,w,h or w,1)))
        if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,w*.3),segments=1,affect='EDGES')
        return s.add(bm,mat,col,Matrix.Translation((a+b)/2)@q.to_matrix().to_4x4(),rot)
    def cyl(s,a,b,r,r2=None,seg=12,mat='metal',col=(1,1,1),cap=True,smooth=True):
        a,b=Vector(a),Vector(b);d=b-a;bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=cap,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length);return s.add(bm,mat,col,Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(),smooth=smooth)
    def ball(s,p,r,mat='snow',col=(1,1,1),sub=2,sc=(1,1,1)):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r);bm.transform(Matrix.Diagonal((*sc,1)));return s.add(bm,mat,col,Matrix.Translation(p),smooth=True)
    def surf(s,fn,nu,nv,mat='snow',col=(1,1,1)):
        bm=bmesh.new();v=[[bm.verts.new(fn(i/nu,j/nv)) for j in range(nv+1)] for i in range(nu+1)]
        for i in range(nu):
            for j in range(nv): bm.faces.new((v[i][j],v[i+1][j],v[i+1][j+1],v[i][j+1]))
        return s.add(bm,mat,col,smooth=True)
    def poly(s,pts,y0,y1,mat='wood',col=(1,1,1),rot=0):
        """wielokąt w płaszczyźnie XZ wyciągnięty wzdłuż Y"""
        bm=bmesh.new();a=[bm.verts.new((x,y0,z)) for x,z in pts];b=[bm.verts.new((x,y1,z)) for x,z in pts];n=len(pts);bm.faces.new(a);bm.faces.new(b[::-1])
        for i in range(n): bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);return s.add(bm,mat,col,rot=rot)
    def snowpad(s,x,y,z,w,d,h=.12,n=6):
        """poducha śniegu na płaskiej powierzchni"""
        ph=rng.uniform(0,9,2)
        def f(u,v):
            U,W=u*2-1,v*2-1;k=(max(0,1-abs(U)**6)*max(0,1-abs(W)**6))**.45;return (x+U*w/2*(1+.02*k),y+W*d/2*(1+.02*k),z-.01+h*k*(1+.18*sin(U*3+ph[0])*cos(W*4+ph[1])))
        return s.surf(f,max(4,int(n*w/max(w,d))+2),max(4,int(n*d/max(w,d))+2))
# paleta
LOG,DARK,TRIM,RED,GRN,WHT,PLA=(1.7,1.25,.95),(1.0,.8,.66),(2.6,2.0,1.5),C('#b3202a'),C('#2f5a41'),C('#ece7dc'),C('#ddd3c2');STN=(.52,.5,.49);IRON=C('#3b4048');STEEL=C('#8d959e')
def window(m,x,y,z,w,h,side,shut=GRN,sill=True):
    """side: f(−y) b(+y) l(−x) r(+x); punkt na licu ściany"""
    ang={'f':0,'r':pi/2,'b':pi,'l':-pi/2}[side];X=Matrix.Translation((x,y,z))@Matrix.Rotation(ang,4,'Z')
    def b(cx,cy,cz,ww,dd,hh,mat='wood',col=TRIM,bev=.01,rot=0):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Diagonal((ww,dd,hh,1)))
        if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,dd*.3),segments=1,affect='EDGES')
        m.add(bm,mat,col,X@Matrix.Translation((cx,cy,cz)),rot)
    b(0,-.02,h/2,w,.03,h,'glass',(1,1,1),0);t=.09
    b(0,-.05,h+t/2,w+2*t,.12,t);b(0,-.05,-t/2,w+2*t,.12,t);[b(e*(w/2+t/2),-.05,h/2,t,.12,h,rot=1) for e in(-1,1)];b(0,-.04,h/2,.05,.06,h,rot=1);b(0,-.04,h*.58,w,.06,.05)
    if sill: b(0,-.13,-t-.03,w+.36,.24,.06,'wood',DARK);bm=None
    if sill: bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1);bm.transform(Matrix.Diagonal((w/2+.15,.13,.075,1)));m.add(bm,'snow',(1,1,1),X@Matrix.Translation((0,-.14,-t+.0)),smooth=True)
    if shut:
        for e in(-1,1):
            sx=e*(w/2+t+w*.25+.03);b(sx,-.045,h/2,w*.5,.045,h+.04,'paint',shut,.008);[b(sx,-.075,h*q,w*.5-.06,.03,.07,'paint',tuple(v*.75 for v in shut),.006) for q in(.18,.82)]
def door(m,x,y,z,w,h,side='f',col=DARK):
    ang={'f':0,'r':pi/2,'b':pi,'l':-pi/2}[side];X=Matrix.Translation((x,y,z))@Matrix.Rotation(ang,4,'Z')
    for cx,cy,cz,ww,dd,hh,mt,cl in((0,-.03,h/2,w,.06,h,'wood',col),(0,-.075,h*.68,w*.5,.02,h*.3,'glass',(1,1,1)),(0,-.06,h+.07,w+.3,.14,.14,'wood',TRIM),(-w/2-.07,-.06,h/2,.14,.14,h,'wood',TRIM),(w/2+.07,-.06,h/2,.14,.14,h,'wood',TRIM),(w*.38,-.1,h*.47,.04,.06,.16,'metal',STEEL)):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Diagonal((ww,dd,hh,1)));m.add(bm,mt,cl,X@Matrix.Translation((cx,cy,cz)),1)
def roof(m,w,d,z,rise,ov=1.0,ovy=1.3,th=.34,cx=0,cy=0):
    """dach dwuspadowy: kalenica wzdłuż Y, szczyt od frontu"""
    k=rise/(w/2);W=w/2+ov;D=d/2+ovy;zr=z+rise;ze=zr-k*W;t=.2
    for e in(-1,1):
        m.poly([(cx,zr),(cx+e*W,ze),(cx+e*W,ze+t),(cx,zr+t)],cy-D,cy+D,'wood',DARK)
        for yy in(cy-D-.02,cy+D+.02): m.beam((cx,yy,zr+.05),(cx+e*W,yy,ze+.05),.07,.34,col=TRIM)
    for f in(0,.42,.82):
        for e in((1,) if f==0 else(-1,1)): m.beam((cx+e*W*f,cy-D+.1,zr-k*W*f-.13),(cx+e*W*f,cy+D-.1,zr-k*W*f-.13),.2,.24,col=LOG)
    ph=rng.uniform(0,9,4)
    def f(u,v):
        U,Vv=u*2-1,v*2-1;ed=(max(0,1-abs(U)**9)*max(0,1-abs(Vv)**12))**.42;q=abs(U)*W*1.015;x=cx+U*W*(1.015+.02*ed);rd=.10*exp(-(U*9)**2);n=.12*sin(Vv*7+ph[0]+U*2)+.1*sin(U*6+ph[1])*cos(Vv*11+ph[2]);return (x,cy+Vv*D*(1.01+.012*ed),zr+t-k*q-rd-.03+th*ed*(1+n)-(.08*(abs(U)>.93)*ed))
    m.surf(f,30,22)
    # sople
    for e in(-1,1):
        y=cy-D+.2
        while y<cy+D-.2:
            L=rng.uniform(.08,.42)*(1 if rng.random()<.7 else .3);m.cyl((cx+e*(W+.01),y,ze+.06),(cx+e*(W+.01),y,ze+.06-L),.022,.002,5,'snow',(.85,.95,1.1),False);y+=rng.uniform(.12,.5)
def gable(m,w,d,z,rise,cx=0,cy=0,mat='wood',col=LOG):
    for y0,y1 in((cy-d/2,cy-d/2+.2),(cy+d/2-.2,cy+d/2)): m.poly([(cx-w/2,z),(cx+w/2,z),(cx,z+rise)],y0,y1,mat,col)
def balcony(m,x0,x1,y0,y1,z,col=DARK,posts=True):
    """balkon od lica y1 do y0 (front), balustrada z trzech stron"""
    m.box((x0+x1)/2,(y0+y1)/2,z-.12,x1-x0,y1-y0,.12,col=LOG)
    for x in np.linspace(x0+.2,x1-.2,max(3,int((x1-x0)/1.6))): m.beam((x,y1+.05,z-.2),(x,y0+.05,z-.2),.14,.18,col=LOG)
    H=1.0
    for a,b in(((x0,y0),(x1,y0)),((x0,y0),(x0,y1)),((x1,y0),(x1,y1))):
        A,B=Vector((*a,0)),Vector((*b,0));L=(B-A).length;m.beam((*a,z+H),(*b,z+H),.12,.09,col=TRIM);m.beam((*a,z+.12),(*b,z+.12),.07,.07,col=TRIM);n=int(L/.17)
        for i in range(n+1): p=A.lerp(B,i/n);dd=(B-A).normalized();bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Diagonal((.115,.022,H-.2,1)));m.add(bm,'wood',col,Matrix.Translation((p.x,p.y,z+.54))@Matrix.Rotation(atan2(dd.y,dd.x),4,'Z'),1)
    m.snowpad((x0+x1)/2,y0,z+H+.04,x1-x0+.1,.16,.09,14)
def chimney(m,x,y,z,h):
    m.box(x,y,z,.85,.85,h,'stone',STN,.03);m.box(x,y,z+h,1.05,1.05,.12,'stone',STN,.03);m.box(x,y,z+h+.12,.5,.5,.25,'metal',IRON);m.snowpad(x+.02,y,z+h+.36,.9,.9,.2,6)
def firewood(m,x,y,z,L,side=0):
    for i in range(int(L/.19)):
        for j in range(5): r=rng.uniform(.075,.1);yy=y+rng.uniform(-.03,.03);m.cyl((x+i*.19+(j%2)*.09,yy-.24,z+.09+j*.165),(x+i*.19+(j%2)*.09,yy+.24,z+.09+j*.165),r,None,7,'wood',tuple(v*rng.uniform(.9,1.3) for v in TRIM),smooth=False)
    m.snowpad(x+L/2-.1,y,z+.92,L+.1,.6,.14,10)
def chalet(name,w,d,h1,h2,rise,shut,logs=True,plaster=PLA):
    m=M(name);B=1.6
    m.box(0,0,-B,w+.1,d+.1,B+.45,'stone',STN,.04,grid=1.2);m.box(0,0,.45,w,d,h1-.45,'stone' if name!='chalet_b' else 'paint',plaster,.02,grid=.9)
    m.box(0,0,h1,w+.24,d+.24,h2,'wood',LOG,.02,grid=.9);gable(m,w+.24,d+.24,h1+h2,rise)
    for x in(-w/2-.1,w/2+.1):
        for y in(-d/2-.1,d/2+.1): m.box(x,y,h1,.26,.26,h2,'wood',DARK,rot=1)
    m.box(0,-d/2-.14,h1-.1,w+.5,.2,.24,'wood',DARK);m.box(0,d/2+.14,h1-.1,w+.5,.2,.24,'wood',DARK)
    f,r=-d/2,w/2;door(m,-w*.27,f,.12,1.1,2.1);m.box(-w*.27,f-.7,-.25,1.8,1.3,.37,'stone',STN,.03);m.snowpad(-w*.27+.7,f-.75,.1,.5,1.1,.1)
    for x in(w*.03,w*.31): window(m,x,f,1.05,.95,1.1,'f',shut)
    for x in(-w*.3,0,w*.3): window(m,x,f-.12,h1+(.12 if x==0 else .85),1.0,2.0 if x==0 else 1.15,'f',None if x==0 else shut,x!=0)
    window(m,0,f-.12,h1+h2+.35,1.1,1.0,'f',shut)
    for y in(-d*.27,d*.22):
        for e,s in((-1,'l'),(1,'r')): window(m,e*r,y,1.05,.9,1.05,s,shut);window(m,e*(r+.12),y,h1+.85,.95,1.15,s,shut)
    for x in(-w*.25,w*.25): window(m,x,-f,1.05,.95,1.05,'b',shut);window(m,x,-f+.12,h1+.85,.95,1.15,'b',shut)
    balcony(m,-w/2+.1,w/2-.1,f-1.35,f-.1,h1+.05)
    roof(m,w+.24,d+.24,h1+h2,rise);chimney(m,w*.22,d*.18,h1+h2+rise*.35,rise*.65+1.15);firewood(m,w*.5-2.6,-f+.45,0,2.3)
    return m
chalet('chalet_a',7.4,8.4,2.7,2.6,2.5,GRN);chalet('chalet_b',8.6,9.0,2.9,2.7,2.7,RED,plaster=WHT);chalet('chalet_c',6.0,6.6,2.6,1.6,2.2,C('#26456e'))
# ---- restauracja z tarasem
m=M('restaurant');w,d,h1,h2,rise=15,11,3.1,2.8,3.7;f=-d/2
m.box(0,0,-2,w+.1,d+.1,2.5,'stone',STN,.04,grid=1.4);m.box(0,0,.5,w,d,h1-.5,'stone',PLA,.02,grid=1.1);m.box(0,0,h1,w+.24,d+.24,h2,'wood',LOG,.02,grid=1.1);gable(m,w+.24,d+.24,h1+h2,rise)
for x in np.linspace(-w/2+.05,w/2-.05,5): m.box(x,f-.1,.2,.3,.3,h1-.2,'wood',DARK,rot=1)
m.box(0,f-.16,h1-.12,w+.6,.24,.3,'wood',DARK)
for x in(-5.6,-2.0,5.6): window(m,x,f,.75,2.3,1.75,'f',None)
door(m,1.85,f,.12,1.9,2.35)
for x in(-5.6,-2.8,2.8,5.6): window(m,x,f-.12,h1+.85,1.1,1.25,'f',RED)
window(m,0,f-.12,h1+.12,1.3,2.1,'f',None,False);window(m,-1.3,f-.12,h1+h2+.7,1.0,1.1,'f',RED);window(m,1.3,f-.12,h1+h2+.7,1.0,1.1,'f',RED)
for y in(-3.2,0,3.2):
    for e,s in((-1,'l'),(1,'r')): window(m,e*w/2,y,1.0,1.3,1.3,s,RED);window(m,e*(w/2+.12),y,h1+.85,1.1,1.25,s,RED)
for x in(-5,-1.7,1.7,5): window(m,x,-f,1.0,1.1,1.1,'b',RED);window(m,x,-f+.12,h1+.85,1.1,1.25,'b',RED)
balcony(m,-w/2+.1,w/2-.1,f-1.5,f-.1,h1+.05);roof(m,w+.24,d+.24,h1+h2,rise,1.2,1.7,.4);chimney(m,3.4,1.4,h1+h2+rise*.4,rise*.6+1.4);chimney(m,-4.6,2.4,h1+h2+rise*.3,rise*.3+1.6)
TZ=.12;m.box(0,f-4.3,TZ-2.2,w+2,7.4,2.05,'stone',STN,.04,grid=1.6);m.box(0,f-4.3,TZ-.15,w+2.2,7.6,.15,'wood',TRIM,grid=1.8)
for a,b in(((-w/2-1,f-8),(-2,f-8)),((2,f-8),(w/2+1,f-8)),((-w/2-1,f-8),(-w/2-1,f-.7)),((w/2+1,f-8),(w/2+1,f-.7))):
    A,B=Vector((*a,0)),Vector((*b,0));n=max(2,int((B-A).length/1.5));m.beam((*a,TZ+1),(*b,TZ+1),.13,.09,col=TRIM);[m.beam((*a,TZ+q),(*b,TZ+q),.05,.1,col=LOG) for q in(.35,.65)]
    for i in range(n+1): p=A.lerp(B,i/n);m.box(p.x,p.y,TZ,.12,.12,1,'wood',DARK,rot=1);m.ball((p.x,p.y,TZ+1.05),.09,sc=(1,1,.7),sub=1)
for i in range(6): m.box(0,f-8.2-i*.32,TZ-.17*(i+1)-.02,3.6,.36,.17,'wood',TRIM)
for i,(x,y) in enumerate(((-6.2,-3),(-6.2,-6),(-2.9,-3.2),(-2.9,-6.1),(4.6,-3),(4.6,-6.1),(7,-4.6))):
    y=f+y;m.box(x,y,TZ+.72,1.7,.8,.06,'wood',TRIM);[m.beam((x+e*.6,y-.3,TZ),(x+e*.6,y+.3,TZ+.72),.08,col=LOG) for e in(-1,1)];[m.beam((x+e*.6,y+.3,TZ),(x+e*.6,y-.3,TZ+.72),.08,col=LOG) for e in(-1,1)]
    for e in(-1,1): m.box(x,y+e*.75,TZ+.42,1.7,.3,.05,'wood',TRIM);[m.box(x+q*.65,y+e*.75,TZ,.07,.25,.42,'wood',LOG) for q in(-1,1)]
    if i in(1,3,5):
        cl=RED if i!=3 else WHT;m.cyl((x,y,TZ),(x,y,TZ+2.75),.035,mat='metal',col=STEEL,seg=8);bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=False,segments=8,radius1=1.75,radius2=.04,depth=.62);m.add(bm,'paint',cl,Matrix.Translation((x,y,TZ+2.5)));bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=8,radius1=1.45,radius2=.3,depth=.4);m.add(bm,'snow',(1,1,1),Matrix.Translation((x,y,TZ+2.72)),smooth=True)
    else: m.snowpad(x+.4,y,TZ+.77,.7,.6,.07)
m.box(0,f-1.72,h1+.28,5.4,.08,.85,'paint',C('#3a2416'))   # szyld (napis dokłada gra)
# ---- stacja wyciągu (kolej wzdłuż Y, wjazd od −y); koło napędowe w (0,2,4.6)
def station(name,top):
    m=M(name);cw=(1,1,1)
    for e in(-1,1): m.box(e*1.0,2.2,-2,.75,1.1,6.4,'paint',C('#c9ced4'),.05,rot=1)
    m.box(0,2.2,4.35,3.2,1.6,.55,'metal',IRON,.05);m.cyl((0,2,4.0),(0,2,5.2),.35,seg=16,mat='metal',col=STEEL)
    for e in(-1,1): m.beam((e*2.35,-7.4,4.95),(e*2.35,4.6,4.95),.3,.42,'metal',RED);[m.box(e*2.35,y,4.35,.16,.5,.5,'metal',IRON) for y in(-6.4,-5,-3.6,-2.2)]
    for y in(-6.2,-2.6,1.0,4.0): m.box(0,y,5.15,6.6,.2,.28,'metal',IRON,.03)
    # wiata
    pr=[(-4.1,5.35),(-3.7,6.3),(-2.4,6.9),(0,7.05),(2.4,6.9),(3.7,6.3),(4.1,5.35)];inn=[(x*.965,z-.13) for x,z in pr];m.poly(pr+inn[::-1],-7.8,6.2,'paint',C('#d9dde1'));m.poly([(x*1.004,z+.012) for x,z in pr[:2]]+[(x*.99,z) for x,z in pr[:2]][::-1],-7.85,6.25,'paint',RED);m.poly([(x*1.004,z+.012) for x,z in pr[-2:]]+[(x*.99,z) for x,z in pr[-2:]][::-1],-7.85,6.25,'paint',RED)
    m.poly([(x*.96,z-.02) for x,z in pr],-7.55,-7.5,'glass');m.poly([(x*.96,z-.02) for x,z in pr],5.9,5.95,'glass');m.snowpad(0,-.8,6.93,6.2,13.6,.42,18)
    # budynek obsługi w drewnie
    x=6.2;m.box(x,1.2,-2,3.9,7.2,2.3,'stone',STN,.04,grid=1.4);m.box(x,1.2,.3,3.7,7.0,3.0,'wood',LOG,.02,grid=.9);[m.box(x+a*1.85,1.2+b*3.5,.3,.22,.22,3,'wood',DARK,rot=1) for a in(-1,1) for b in(-1,1)]
    door(m,x-1.85,3.0,.3,1.0,2.1,'l');window(m,x-1.85,-.6,1.2,2.1,1.2,'l',None);window(m,x,-2.3,1.2,1.7,1.2,'f',None);window(m,x+1.85,1.2,1.2,1.3,1.1,'r',GRN);window(m,x,4.7,1.2,1.3,1.1,'b',GRN)
    m.box(x,1.2,3.3,4.7,8.2,.22,'wood',DARK);m.snowpad(x,1.2,3.5,4.75,8.25,.45,14)
    # bramki i barierki
    if not top:
        for e in(-1.5,-.5,.5,1.5): m.box(e,-9.4,-.3,.14,.5,1.35,'metal',C('#f4b400'),.03);m.beam((e,-9.4,.8),(e+.42,-9.4,.8),.05,.05,'metal',STEEL)
    for e in(-1,1): m.beam((e*3.5,-13 if not top else -11,.95),(e*3.5,-8,.95),.06,.06,'metal',C('#f4b400'));[m.cyl((e*3.5,y,-.6),(e*3.5,y,.95),.035,mat='metal',col=C('#f4b400'),seg=6) for y in((-13,-10.5,-8) if not top else(-11,-8))]
    m.box(0,-7.86,5.75,3.4,.05,.62,'paint',C('#15324f'))  # tablica (napis dokłada gra)
    return m
station('station',False)
m=M('bullwheel');n=40
for r,z,t in((2.32,0,.16),): 
    for i in range(n): a,b=2*pi*i/n,2*pi*(i+1)/n;m.beam((r*cos(a),r*sin(a),z),(r*cos(b),r*sin(b),z),.16,.2,'metal',C('#e7a800'),0)
for i in range(6): a=pi*i/3;m.beam((0,0,0),(2.25*cos(a),2.25*sin(a),0),.16,.12,'metal',C('#e7a800'),.02)
m.cyl((0,0,-.2),(0,0,.22),.42,seg=18,mat='metal',col=IRON)
# ---- krzesełko: lina w (0,0,0), siedzisko niżej; pasażer patrzy w −Y
m=M('chair');G=C('#565d66');S=C('#1d2126');m.box(0,0,-.12,.16,.6,.2,'metal',IRON,.03);m.cyl((0,0,-.1),(0,.06,-.55),.045,mat='metal',col=G,seg=8)
pts=[(0,.06,-.55),(0,.42,-1.0),(0,.55,-1.7),(0,.42,-2.05)];[m.cyl(a,b,.042,mat='metal',col=G,seg=8) for a,b in zip(pts,pts[1:])]
m.cyl((-1.05,.42,-2.05),(1.05,.42,-2.05),.035,mat='metal',col=G,seg=8)
for e in(-1,1):
    for a,b in(((e*1.05,.42,-2.05),(e*1.05,.36,-2.75)),((e*1.05,.36,-2.75),(e*1.05,-.24,-2.8)),((e*1.05,.3,-2.45),(e*1.05,-.2,-2.48))): m.cyl(a,b,.032,mat='metal',col=G,seg=8)
for i in range(4):
    x=-.78+i*.52;m.box(x,.02,-2.8,.48,.5,.09,'paint',S,.035);m.box(x,.33,-2.42,.48,.08,.56,'paint',S,.03,R=Matrix.Rotation(-.16,4,'X'))
m.cyl((-1.0,-.42,-2.35),(1.0,-.42,-2.35),.028,mat='metal',col=RED,seg=8);[m.cyl((e*1.0,.36,-2.12),(e*1.0,-.42,-2.35),.024,mat='metal',col=G,seg=6) for e in(-1,1)]
for e in(-.5,.5): m.cyl((e,-.42,-2.35),(e,-.52,-3.12),.02,mat='metal',col=G,seg=6);m.cyl((e-.4,-.55,-3.14),(e+.4,-.55,-3.14),.026,mat='metal',col=G,seg=6)
m.snowpad(0,.06,-.0,.14,.5,.05,4)
# ---- słup: głowica (lina na wysokości 0 w x=±2.35) i trzon o wysokości 1
m=M('pylon_head');m.box(0,0,-.75,5.6,.42,.42,'metal',STEEL,.04);m.box(0,0,-.95,.9,.9,.7,'metal',STEEL,.05);m.snowpad(0,0,-.33,5.4,.42,.14,16)
for e in(-1,1):
    x=e*2.35;m.box(x,0,-.36,.14,2.9,.16,'metal',IRON,.03)
    for i in range(6): y=-1.25+i*.5;m.cyl((x-.05,y,-.16),(x+.05,y,-.16),.17,seg=14,mat='metal',col=C('#20242a'))
    m.box(x+e*.62,0,-.5,.5,3.1,.05,'metal',IRON);[m.cyl((x+e*.85,y,-.5),(x+e*.85,y,.5),.022,mat='metal',col=C('#f4b400'),seg=6) for y in(-1.5,0,1.5)];m.cyl((x+e*.85,-1.5,.5),(x+e*.85,1.5,.5),.022,mat='metal',col=C('#f4b400'),seg=6)
m=M('pylon_tube');m.cyl((0,0,0),(0,0,1),.48,.33,16,'metal',STEEL)
# ---- auta
import sys;sys.path.insert(0,'.');import car as CAR
CAR.car(M,'car_a',rng,CAR.SUV,box=True);CAR.car(M,'car_b',rng,CAR.WAG,skis=True)
# ---- drobiazgi
m=M('rack')
for z in(.45,1.05): m.beam((-1.5,0,z),(1.5,0,z),.09,col=TRIM)
for x in(-1.4,1.4): m.beam((x,-.35,0),(x,0,1.15),.09,col=LOG);m.beam((x,.35,0),(x,0,1.15),.09,col=LOG)
for i,c in enumerate(('#b3202a','#1769d2','#f4b400','#e9edf2','#2f8f5b','#22262f')):
    x=-1.15+i*.44
    for q in(0,.1): m.beam((x+q,-.42,.0),(x+q+.03,.02,1.72),.075,.018,'paint',C(c),.004);
m.snowpad(0,0,1.08,3,.12,.06,14)
m=M('cannon');Y_=C('#e7a800');m.cyl((0,0,0),(0,0,1.5),.09,mat='metal',col=IRON);[m.beam((0,0,.5),(.9*cos(a),.9*sin(a),0),.09,mat='metal',col=IRON) for a in(0.5,2.6,4.7)]
m.cyl((0,.55,1.75),(0,-.75,2.05),.46,.40,20,'paint',Y_,False);m.cyl((0,.5,1.76),(0,-.6,2.01),.36,.33,20,'paint',C('#15181f'));m.cyl((0,-.62,2.02),(0,-.78,2.057),.43,.43,20,'metal',STEEL,False);m.cyl((0,.62,1.73),(0,.5,1.76),.50,.47,20,'metal',IRON,False);m.box(.62,.1,1.1,.5,.7,.8,'paint',Y_,.04);m.snowpad(.62,.1,1.9,.5,.7,.1);m.ball((0,-.05,2.36),.3,sc=(1,1.6,.35))
m=M('signpost');m.box(0,0,-.8,.16,.16,4.3,'wood',LOG,.02,rot=1);m.ball((0,0,3.52),.16,sc=(1,1,.7))
m=M('bench');[m.box(0,y,.42,1.8,.11,.05,'wood',TRIM) for y in(-.14,0,.14)];[m.beam((-.9,.24,z),(.9,.24,z+.0),.04,.11,col=TRIM) for z in(.62,.8)];[m.box(e*.7,.02,0,.08,.4,.42,'wood',LOG) for e in(-1,1)];[m.beam((e*.7,.2,.4),(e*.7,.27,.9),.07,col=LOG) for e in(-1,1)];m.snowpad(.3,0,.46,1.1,.4,.1)
# ratrak
m=M('groomer');R1=C('#c1272d');K=C('#15181c');m.box(.0,.3,.55,2.5,4.0,.6,'paint',R1,.08);m.box(0,-.75,1.1,2.1,1.7,1.35,'glass',(1,1,1),.12);m.box(0,-.75,2.4,2.2,1.8,.12,'paint',R1,.05);m.box(0,1.2,1.1,2.3,1.9,.75,'paint',R1,.08);[m.box(e*1.03,y,1.1,.09,.09,1.35,'paint',K,.02) for e in(-1,1) for y in(-1.56,.08)]
for e in(-1,1):
    n=26
    for i in range(n):
        t=i/n*2*pi;ex=3.0;cy=.35+copysign(abs(cos(t))**.5,cos(t))*2.15;cz=.5+copysign(abs(sin(t))**.7,sin(t))*.42;m.box(e*1.72,cy,cz-.05,1.05,.13,.12,'paint',K,.02)
    m.box(e*1.72,.35,.18,.95,3.7,.64,'paint',C('#2a2e34'),.1)
m.beam((-2.35,-2.75,.55),(2.35,-2.75,.55),.12,1.0,'paint',R1,.03);[m.beam((e*.7,-1.6,.6),(e*.7,-2.7,.5),.14,mat='metal',col=IRON) for e in(-1,1)];m.cyl((-2.2,3.0,.35),(2.2,3.0,.35),.24,seg=12,mat='metal',col=IRON);m.box(0,2.75,.55,4.4,.6,.1,'paint',R1,.03);m.snowpad(0,1.2,1.83,2.2,1.8,.16)
# ================================================================= eksport
g={'asset':{'version':'2.0','generator':'Blender (tools/blender/resort.py)'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[{'name':k} for k in MAT],'accessors':[],'bufferViews':[],'buffers':[],'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization']};BIN=bytearray()
def acc(a,ct,ty,norm=False,target=34962,mm=False,stride=None):
    raw=a.tobytes()
    while len(BIN)%4: BIN.append(0)
    v={'buffer':0,'byteOffset':len(BIN),'byteLength':len(raw),'target':target}
    if stride: v['byteStride']=stride
    BIN.extend(raw);g['bufferViews'].append(v);x={'bufferView':len(g['bufferViews'])-1,'componentType':ct,'count':len(a) if ty!='SCALAR' else a.size,'type':ty}
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist();x['max']=a.max(0).tolist()
    g['accessors'].append(x);return len(g['accessors'])-1
def emit(name,prims):
    ps=[]
    for mt,P,N,U,Cc,I in prims:
        n=len(P);nq=np.zeros((n,4),np.int8);nq[:,:3]=np.round(N*127);a={'POSITION':acc(P.astype(np.float32),5126,'VEC3',mm=True),'NORMAL':acc(nq,5120,'VEC3',True,stride=4),'TEXCOORD_0':acc(U.astype(np.float32),5126,'VEC2')}
        if Cc is not None: c4=np.zeros((n,4),np.uint8);c4[:,:3]=np.round(np.sqrt(np.clip(Cc/3,0,1))*255);c4[:,3]=255;a['COLOR_0']=acc(c4,5121,'VEC4',True)
        p={'attributes':a,'indices':acc(I.astype(np.uint16) if n<65535 else I.astype(np.uint32),5123 if n<65535 else 5125,'SCALAR',target=34963)}
        if mt is not None: p['material']=mt
        ps.append(p)
    g['meshes'].append({'name':name,'primitives':ps});g['nodes'].append({'name':name,'mesh':len(g['meshes'])-1});g['scenes'][0]['nodes'].append(len(g['nodes'])-1)
LODR={'chalet_a':.2,'chalet_b':.2,'chalet_c':.2,'restaurant':.2,'car_a':.16,'car_b':.16}
def lod(p,r):
    mt,P,N,U,Cc,I=p;F=I.reshape(-1,3);k=np.round(P*2000).astype(int);_,ix,iv=np.unique(k,axis=0,return_index=True,return_inverse=True);iv=iv.reshape(-1);FF=iv[F];ok=(FF[:,0]!=FF[:,1])&(FF[:,1]!=FF[:,2])&(FF[:,0]!=FF[:,2]);F=F[ok];FF=FF[ok]
    _,fi=np.unique(np.sort(FF,1),axis=0,return_index=True);F=F[fi];FF=FF[fi];me=bpy.data.meshes.new('l');me.from_pydata(P[ix].tolist(),[],FF.tolist());me.update()
    uv=me.uv_layers.new(name='u');uv.data.foreach_set('uv',U[F.ravel()].astype(np.float32).ravel());ca=me.color_attributes.new('c','FLOAT_COLOR','CORNER');ca.data.foreach_set('color',np.c_[Cc[F.ravel()]/3,np.ones(F.size)].astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));o=bpy.data.objects.new('l',me);bpy.context.scene.collection.objects.link(o);d=o.modifiers.new('d','DECIMATE');d.ratio=r if len(FF)>300 else min(1,r*3);dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg);m2=bpy.data.meshes.new_from_object(e);bpy.data.objects.remove(o)
    m2.set_sharp_from_angle(angle=radians(38));m2.calc_loop_triangles();n=len(m2.loops);cn=np.zeros(n*3,np.float32);m2.corner_normals.foreach_get('vector',cn);cn=cn.reshape(-1,3);vi=np.zeros(n,np.int32);m2.loops.foreach_get('vertex_index',vi);V=np.zeros(len(m2.vertices)*3,np.float32);m2.vertices.foreach_get('co',V);V=V.reshape(-1,3)[vi]
    u=np.zeros(n*2,np.float32);m2.uv_layers[0].data.foreach_get('uv',u);u=u.reshape(-1,2);c=np.zeros(n*4,np.float32);m2.color_attributes['c'].data.foreach_get('color',c);c=c.reshape(-1,4)[:,:3]*3;T=np.zeros(len(m2.loop_triangles)*3,np.int32);m2.loop_triangles.foreach_get('loops',T)
    key=np.round(np.c_[V*500,cn*40,u*200,c*60]).astype(int);_,i2,v2=np.unique(key,axis=0,return_index=True,return_inverse=True);v2=v2.reshape(-1);return (mt,V[i2],cn[i2],u[i2],np.clip(c[i2],0,3),v2[T])
dirs=[];k=0
for i in range(40): z=(i+.5)/40;a=i*2.39996;r=sqrt(1-z*z);dirs.append((r*cos(a),r*sin(a),z))
dirs=np.array(dirs)
for name,s in MODELS.items():
    me=bpy.data.meshes.new(name);me.from_pydata([v[:] for v in s.V],[],s.F);me.validate();me.update();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob);assert len(me.polygons)==len(s.F),name
    me.materials.clear();[me.materials.append(bpy.data.materials.get(k) or bpy.data.materials.new(k)) for k in MAT];me.polygons.foreach_set('material_index',s.m);me.polygons.foreach_set('use_smooth',s.sm);at=me.attributes.new('tint','FLOAT_COLOR','CORNER')
    me.calc_loop_triangles();V=np.array([v.co for v in me.vertices]);vn=np.array([v.normal for v in me.vertices]);fn=np.array([p.normal for p in me.polygons]);tl=np.array([t.loops for t in me.loop_triangles]);tp=np.array([t.polygon_index for t in me.loop_triangles]);lv=np.array([l.vertex_index for l in me.loops]);tv=lv[tl]
    bv=BVHTree.FromPolygons([tuple(v) for v in V],[list(f) for f in s.F]);small=name in('pylon_tube',);cn=vn[tv].reshape(-1,3).copy();fl=~np.array(s.sm)[tp];cn[np.repeat(fl,3)]=np.repeat(fn[tp][fl],3,0);P=V[tv].reshape(-1,3);key=np.c_[tv.reshape(-1),np.round(cn*8).astype(int)];u,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);ao=np.ones(len(u));R_={'restaurant':3.2,'station':3.2}.get(name,2.4 if name.startswith('chalet') else .8);grd=name.startswith(('chalet','rest','station','car','groomer','bench','rack','cannon'))
    if not small:
        for i,j in enumerate(ix):
            N=Vector(cn[j]);p=Vector(P[j])+N*.02;h=0;t=N.to_track_quat('Z','Y').to_matrix()
            for dd in dirs[::1 if len(u)<9000 else 2]:
                q=t@Vector(dd)
                hit=bv.ray_cast(p,q,R_)
                if hit[0] is not None: h+=1-(hit[3]/R_)*.6
                elif grd and q.z<0 and p.z>0 and p.z/-q.z<R_: h+=.35*(1-(p.z/-q.z)/R_)
            ao[i]=1-h/len(dirs[::1 if len(u)<9000 else 2])
    ao=np.clip(.18+.92*ao,0,1)[inv]
    mt=np.repeat(np.array(s.m)[tp],3);tc=np.repeat(np.array(s.c)[tp],3,0)*ao[:,None];rt=np.repeat(np.array(s.rot)[tp],3);A=np.abs(np.repeat(fn[tp],3,0));ax=A.argmax(1);U=np.where((ax==0)[:,None],P[:,[1,2]],np.where((ax==1)[:,None],P[:,[0,2]],P[:,[0,1]]));U=np.where((rt==1)[:,None],U[:,::-1],U);U=U*np.array([SC_[k] for k in MAT])[mt][:,None]
    E3=lambda q:np.c_[q[:,0],q[:,2],-q[:,1]];prims=[]
    for k in range(len(MAT)):
        q=np.nonzero(mt==k)[0]
        if not len(q): continue
        key=np.round(np.c_[P[q]*500,cn[q]*60,U[q]*400,tc[q]*200]).astype(int);_,i2,v2=np.unique(key,axis=0,return_index=True,return_inverse=True);j=q[i2];prims.append((k,E3(P[j]),E3(cn[j]),U[j],tc[j],v2.reshape(-1)))
    emit(name,prims)
    if name in LODR: emit(name+'@1',[lod(p,LODR[name]) for p in prims if MAT[p[0]] not in ('lamp',) or 1])
    print(name,len(tp),'tris',[MAT[p[0]] for p in prims],V.min(0).round(1),V.max(0).round(1),round(time.time()-T0,1),flush=True)
    al=np.zeros(len(me.loops)*4,np.float32);al=al.reshape(-1,4);al[tl.reshape(-1),:3]=tc;al[:,3]=1;at.data.foreach_set('color',al.ravel())
# ---- ludzie: zapieczone pozy narciarza, mocno uproszczone (tłum, pasażerowie wyciągu)
import json as _j
for k,q in _j.load(open('out/people.json')).items():
    P=np.array(q['P'],np.float32).reshape(-1,3);C_=np.array(q['C'],np.float32).reshape(-1,3);R_=np.array(q['R']).astype(int);I=np.array(q['I']).reshape(-1,3);B=np.c_[P[:,0],-P[:,2],P[:,1]];pr=[]
    for mt,sel in((MAT.index('carpaint'),lambda r:np.isin(r,(0,))),(MAT.index('paint'),lambda r:~np.isin(r,(0,)))):
        F=I[sel(R_[I[:,0]])];c=C_.copy();c[sel(R_)]=(1,1,1) if mt==MAT.index('carpaint') else c[sel(R_)]
        x=lod((mt,B,None,np.zeros((len(B),2)),c,F),.17 if mt!=MAT.index('carpaint') else .22);pr.append((mt,np.c_[x[1][:,0],x[1][:,2],-x[1][:,1]],np.c_[x[2][:,0],x[2][:,2],-x[2][:,1]],x[3],x[4],x[5]))
    emit('person_'+k,pr);print('person_'+k,sum(len(x[5])//3 for x in pr))
for k,(P,N,U,I) in np.load('out/rocks.npy',allow_pickle=True).item().items(): emit(k,[(None,P,N,U,None,I)])
while len(BIN)%4: BIN.append(0)
g['buffers']=[{'byteLength':len(BIN)}];js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open('../../assets/resort.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(BIN))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(BIN),0x004E4942)+BIN)
bpy.ops.wm.save_as_mainfile(filepath='./out/resort.blend');print('GLB',len(BIN)//1024,'KB',round(time.time()-T0,1))
