# Samochody: karoseria z siatki przekrojów i powierzchni podziałowej, wycięte nadkola, detale rzutowane na blachę.
import bpy,bmesh,numpy as np
from math import *
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
DARKP=(.012,.013,.015);TYRE=(.010,.010,.011);RIM=(.42,.44,.47);CHROME=(.62,.64,.67);LAMP=(2.4,2.5,2.6);TAIL=(.55,.012,.015);AMB=(1.6,.45,.03);REDP=(.46,.02,.03);WHITEP=(.8,.8,.78)
def car(M,name,rng,p,skis=False,box=False):
    m=M(name);L,W,H=p['L'],p['W'],p['H'];hw=W/2;wb=p['wb'];xf=-wb/2+p.get('ax',0);xr=xf+wb;R=p['R'];gc=p['gc']
    # stacje: x, półszerokość, dół, barki, dach(None=brak kabiny), półszerokość dachu
    st=p['st'];ni=len(st);bm=bmesh.new();V=[]
    for x,w,b,s,r,rw in st:
        cab=r-s>.12;w*=hw;rw=rw*hw
        q=[(0,b),(w*.80,b),(w*.965,b+.07),(w*1.0,b+.24),(w*1.0,(b+.24)*.45+s*.55),(w*.985,s-.045),(w*.93,s+.004)]
        q+=[(w*.90,s+.02),(rw*1.03,r-.075),(rw*.90,r-.008),(rw*.5,r+.012),(0,r+.018)] if cab else [(w*.86,s+.018),(w*.74,s*.45+r*.55),(w*.55,r*.8+s*.2+.004),(w*.3,r),(0,r+.006)]
        V.append([bm.verts.new((x,y,z)) for y,z in q])
    nj=len(V[0]);mats={'body':0,'glass':1,'dark':2,'lamp':3,'tail':4,'grille':5}
    F={}
    for i in range(ni-1):
        for j in range(nj-1): f=bm.faces.new((V[i][j],V[i][j+1],V[i+1][j+1],V[i+1][j]));F[i,j]=f;f.material_index=0
    # przód i tył zamknięte pasami między przekrojem a osią (siatka czworokątów)
    for i,side in((0,'f'),(ni-1,'r')):
        r=V[i];x=st[i][0];cz=[(v.co.z) for v in r];mid=[bm.verts.new((x-(.035 if side=='f' else -.03)*(1-abs(k-2)/3.2),0,z)) for k,z in enumerate(np.linspace(cz[0]+.0,cz[-1],5))]
        mid[0].co.x=mid[4].co.x=x;E=[r[1:4],r[4:7]]
        # kolumny: brzeg (j=1..10) → oś
        rim=[r[1],r[3],r[5],r[8],r[10]] if False else None
        ed=[bm.edges.get((r[j],r[j+1])) for j in range(nj-1)];bmesh.ops.delete(bm,geom=mid,context='VERTS')
        inn=[bm.verts.new((x+(-.03 if side=='f' else .028),v.co.y*.80,v.co.z*.80+.20*(cz[0]+cz[-1])/2+.0)) for v in r]
        for j in range(nj-1): f=bm.faces.new((r[j],r[j+1],inn[j+1],inn[j]) if side=='r' else (r[j+1],r[j],inn[j],inn[j+1]));F[side,j]=f
        z0=(inn[0].co.z+inn[-1].co.z)/2;c=[bm.verts.new((x+(-.045 if side=='f' else .04),0,z)) for z in(inn[0].co.z*.6+inn[-1].co.z*.4,inn[0].co.z*.3+inn[-1].co.z*.7)]
        loop=inn;
        for a,b_,c_,d in((loop[0],loop[1],loop[2],c[0]),(c[0],loop[2],loop[3],loop[4]),(c[0],loop[4],loop[5],c[1]),(c[1],loop[5],loop[6],loop[7]),(c[1],loop[7],loop[8],loop[9]),(c[1],loop[9],loop[10],loop[11])): bm.faces.new((a,b_,c_,d) if side=='r' else (d,c_,b_,a))
    glassx=p['glass']
    for (i,j),f in list(F.items()):
        if isinstance(i,str): continue
        if j<=1: f.material_index=2
        if p['clad'] and j==2: f.material_index=2
        if 5<=i<=11 and j==7: f.material_index=1 if i in(5,6,7,9,11) else 2
        if i in glassx['wind'] and j in(8,9,10): f.material_index=1
    cr=bm.edges.layers.float.new('crease_edge');
    for i in range(ni-1):
        for j,k in((5,.55),(6,.55),(7,.45),(8,.25)): e=bm.edges.get((V[i][j],V[i+1][j]));e[cr]=k
    for i in glassx['edges']:
        for j in range(7,nj-1): e=bm.edges.get((V[i][j],V[i][j+1]));e[cr]=.65
    for i in(0,ni-1):
        for j in range(nj-1): e=bm.edges.get((V[i][j],V[i][j+1]));e[cr]=.35
    me=bpy.data.meshes.new('car');bm.to_mesh(me);bm.free();[me.materials.append(bpy.data.materials.get(k) or bpy.data.materials.new(k)) for k in('cbody','cglass','cdark')]
    o=bpy.data.objects.new('car',me);bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
    a=o.modifiers.new('m','MIRROR');a.use_axis=(False,True,False);a.use_clip=True;a.merge_threshold=.002;a=o.modifiers.new('s','SUBSURF');a.levels=2
    # nadkola
    for x in(xf,xr):
        for e in(-1,1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=R*1.16,depth=.52,location=(x,e*(hw-.10),R*1.0),rotation=(pi/2,0,0));c=bpy.context.object;c.data.materials.append(bpy.data.materials['cdark']);c.name='cut';bpy.context.view_layer.objects.active=o;a=o.modifiers.new('b','BOOLEAN');a.object=c;a.operation='DIFFERENCE';a.solver='EXACT';a.material_mode='TRANSFER'
    dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);b2=bmesh.new();b2.from_mesh(ev.to_mesh());names=[x.name.split('.')[0] for x in ev.data.materials] or [x.name for x in me.materials];bmesh.ops.triangulate(b2,faces=[f for f in b2.faces if len(f.verts)>4]);bv=BVHTree.FromBMesh(b2)
    for mt,kind,cl in((0,'carpaint',(1,1,1)),(1,'glass',(1,1,1)),(2,'paint',DARKP)):
        b3=b2.copy();bmesh.ops.delete(b3,geom=[f for f in b3.faces if names[f.material_index]!=('cbody','cglass','cdark')[mt]],context='FACES');bmesh.ops.recalc_face_normals(b3,faces=[]) if 0 else None;m.add(b3,kind,cl,smooth=True)
    b2.free()
    for c in [q for q in bpy.data.objects if q.name.startswith('cut') or q is o]: bpy.data.objects.remove(c)
    def side(x,z,e,off=.003):
        h=bv.ray_cast(Vector((x,e*3,z)),Vector((0,-e,0)));return (h[0]+h[1]*off,h[1]) if h[0] is not None else (None,None)
    def ray(o_,d,off=.003):
        h=bv.ray_cast(Vector(o_),Vector(d).normalized());return (h[0]+h[1]*off,h[1]) if h[0] is not None else (None,None)
    def strip(P,w,mat,col,flat=False):
        """wstęga na powierzchni; P: lista (punkt, normalna)"""
        P=[q for q in P if q[0] is not None]
        if len(P)<2: return
        b=bmesh.new();rows=[]
        for i,(c,n) in enumerate(P): t=(P[min(i+1,len(P)-1)][0]-P[max(i-1,0)][0]).normalized();s=t.cross(n).normalized()*w/2;rows.append((b.verts.new(c+s),b.verts.new(c-s)))
        for A,B in zip(rows,rows[1:]): b.faces.new((A[0],A[1],B[1],B[0]))
        m.add(b,mat,col,smooth=True)
    def patch(fn,nu,nv,mat,col,lift=.004):
        """łatka rzutowana na karoserię: reflektory, grill, tablica"""
        b=bmesh.new();G=[]
        for i in range(nu+1):
            row=[]
            for j in range(nv+1): o_,d=fn(i/nu,j/nv);q,n=ray(o_,d,lift);row.append(b.verts.new(q) if q is not None else None)
            G.append(row)
        for i in range(nu):
            for j in range(nv):
                q=(G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1])
                if None not in q and max((a.co-c.co).length for a in q for c in q)<.35: b.faces.new(q)
        bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);c=sum((f.normal*f.calc_area() for f in b.faces),Vector());d=Vector(fn(.5,.5)[1])
        if c.dot(d)>0: bmesh.ops.reverse_faces(b,faces=b.faces[:])
        m.add(b,mat,col,smooth=True)
    zs=p['zs']
    for e in(-1,1):
        for x,z0,z1,sl in p['doors']: strip([side(x+sl*k*k,z0+(z1-z0)*k,e) for k in np.linspace(0,1,14)],.009,'paint',(.004,.004,.005))
        a=p['doors'];strip([side(x,a[0][1],e) for x in np.linspace(a[0][0],a[-1][0],16)],.009,'paint',(.004,.004,.005))
        for x in p['handles']: strip([side(x+k*.17,zs-.115,e,.022) for k in np.linspace(0,1,5)],.026,'carpaint',(1,1,1))
        # lusterka
        x=p['mir'];q,n=side(x,zs+.02,e)
        if q is not None: m.ball((x-.01,e*(hw+.075),zs+.085),.1,'carpaint',(1,1,1),2,(.62,.95,.68));m.beam((x+.02,e*(hw-.09),zs+.03),(x,e*(hw+.03),zs+.06),.045,.03,'paint',DARKP);m.box(x+.052,e*(hw+.075),zs+.03,.012,.145,.105,'glass',(1,1,1),.02)
        # osłony nadkoli
        for wx in(xf,xr):
            k=[side(wx+cos(t)*R*1.20,R+sin(t)*R*1.20,e,.006) for t in np.linspace(-.12,pi+.12,26)];strip(k,.06 if p['clad'] else .022,'paint',DARKP if p['clad'] else (.02,.02,.022))
        # reflektory, kierunkowskazy, tylne lampy
        fx=st[0][0];zh=p['zh'];patch(lambda u,v,e=e:((fx-1.0+.0,e*(hw*(.46+.52*u)),zh+(v-.5)*(.105-.05*(1-u))+.035*u),(1,-e*.10,0)),14,6,'paint',(.02,.022,.026),.002);patch(lambda u,v,e=e:((fx-1.0,e*(hw*(.52+.44*u)),zh+(v-.5)*(.055-.03*(1-u))+.035*u),(1,-e*.10,0)),12,4,'lamp',LAMP,.007)
        patch(lambda u,v,e=e:((fx-1.0,e*(hw*(.56+.36*u)),zh-.036-.008*u+(v-.5)*.009+.035*u),(1,-e*.10,0)),10,1,'paint',CHROME,.010);patch(lambda u,v,e=e:((fx-1.0,e*(hw*(.66+.2*u)),p['gc']+.17+(v-.5)*.09),(1,0,0)),6,4,'paint',DARKP,.003);patch(lambda u,v,e=e:((fx-1.0,e*(hw*(.72+.09*u)),p['gc']+.17+(v-.5)*.05),(1,0,0)),4,3,'lamp',LAMP,.008)
        rx=st[-1][0];zt=p['zt'];patch(lambda u,v,e=e:((rx+1.0,e*(hw*(.50+.48*u)),zt+(v-.5)*(.17 if u>.35 else .10)),(-1,-e*.08,0)),14,6,'paint',TAIL,.004);patch(lambda u,v,e=e:((rx+1.0,e*(hw*(.62+.28*u)),zt-.035+(v-.5)*.03),(-1,-e*.08,0)),6,1,'paint',(.75,.72,.7),.009)
        near=lambda q,o=.006:(lambda h:(h[0]+h[1]*o,h[1]))(bv.find_nearest(Vector(q)))
        a,b_=st[5],st[6];A=Vector((a[0]-.02,e*hw*.90,a[3]+.03));B=Vector((b_[0]+.05,e*b_[5]*hw*.99,b_[4]-.045));strip([near(A.lerp(B,k)+Vector((0,0,.035*sin(pi*k)))) for k in np.linspace(0,1,12)],.075,'carpaint',(1,1,1))
        # chromowana linia pod szybami i czarna uszczelka
        z=lambda x:np.interp(x,[q[0] for q in st],[q[3] for q in st]);strip([side(x,z(x)+.012,e,.006) for x in np.linspace(st[5][0]+.06,st[12][0]-.02,20)],.014,'metal',CHROME)
    gh=p['zg'];fx=st[0][0];patch(lambda u,v:((fx-1,hw*(u*2-1)*.50,gh+(v-.5)*.16-.012*(abs(u*2-1)**3)),(1,0,0)),18,5,'paint',(.010,.011,.012),.004)
    for k in(-.5,0,.5): patch(lambda u,v:((fx-1,hw*(u*2-1)*.47,gh+k*.09+(v-.5)*.012),(1,0,0)),16,1,'paint',CHROME if k==0 else (.12,.125,.13),.009)
    patch(lambda u,v:((fx-1,hw*(u*2-1)*.56,p['gc']+.13+(v-.5)*.12),(1,0,0)),16,4,'paint',(.010,.011,.012),.003)
    for x,s_ in((fx,-1),(st[-1][0],1)): patch(lambda u,v:((x+s_,(u-.5)*.50,(p['gc']+.235 if s_<0 else p['zp'])+(v-.5)*.11),(-s_,0,0)),4,2,'paint',WHITEP,.012)
    patch(lambda u,v:((fx-1,(u-.5)*.12,gh+.005+(v-.5)*.09),(1,0,0)),4,4,'metal',CHROME,.016)
    # maska: przetłoczenia
    for e in(-1,1): strip([ray((x,e*hw*(.52+.10*(k/9)),3),(0,0,-1)) for k,x in enumerate(np.linspace(fx+.16,p['mir']-.12,10))],.008,'paint',(.004,.004,.005))
    # koła
    for wx in(xf,xr):
        for e in(-1,1):
            y=e*(hw-.115);b=bmesh.new();prof=[(.62,-.095),(.70,-.112),(.86,-.112),(.955,-.10),(1,-.07),(1,.07),(.955,.10),(.86,.112),(.70,.112),(.62,.095)];n=40;G=[[b.verts.new((cos(2*pi*i/n)*r*R,yy,sin(2*pi*i/n)*r*R)) for r,yy in prof] for i in range(n)]
            for i in range(n):
                for j in range(len(prof)-1): b.faces.new((G[i][j],G[(i+1)%n][j],G[(i+1)%n][j+1],G[i][j+1]))
            bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);X=Matrix.Translation((wx,y,R));m.add(b,'paint',TYRE,X,smooth=True)
            m.cyl((wx,y+e*.0,R),(wx,y+e*.02,R),R*.62,seg=24,mat='paint',col=(.006,.006,.007));m.cyl((wx,y+e*.03,R),(wx,y+e*.045,R),R*.36,seg=20,mat='metal',col=(.2,.2,.21))
            b=bmesh.new();n=40;G=[[b.verts.new((cos(2*pi*i/n)*r*R,yy*e,sin(2*pi*i/n)*r*R)) for r,yy in((.665,.095),(.655,.108),(.615,.104),(.59,.06),(.585,.0))] for i in range(n)]
            for i in range(n):
                for j in range(4): b.faces.new((G[i][j],G[(i+1)%n][j],G[(i+1)%n][j+1],G[i][j+1]))
            bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);[f.normal_flip() for f in b.faces] if b.faces[0].normal.y*e<0 else None;m.add(b,'metal',RIM,X,smooth=True)
            for k in range(5):
                t=2*pi*k/5+.3
                for s_ in(-.13,.13):
                    b=bmesh.new();pts=[(.10,.085,.028),(.30,.092,.026),(.60,.098,.021)];rr=[]
                    for r,yy,hw_ in pts: c=Vector((cos(t+s_*(r+.1)*.9)*r*R,yy*e,sin(t+s_*(r+.1)*.9)*r*R));tn=Vector((-sin(t),0,cos(t)))*hw_*R*3.2*.35;rr.append([b.verts.new(c-tn),b.verts.new(c+tn),b.verts.new(c+tn-Vector((0,.035*e,0))),b.verts.new(c-tn-Vector((0,.035*e,0)))])
                    for A,B in zip(rr,rr[1:]):
                        for q in range(4): b.faces.new((A[q],A[(q+1)%4],B[(q+1)%4],B[q]))
                    bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);m.add(b,'metal',RIM,X)
            m.cyl((wx,y+e*.06,R),(wx,y+e*.102,R),R*.13,R*.11,16,'metal',RIM)
    # relingi, śnieg dopasowany do dachu i maski, narty albo boks
    zr=max(s[4] for s in st);x0,x1=p['rail'];ry=p['ry']*hw
    for e in(-1,1):
        P=[ray((x,e*ry,3),(0,0,-1),.0)[0] for x in np.linspace(x0,x1,9)];Q=[q+Vector((0,0,.045 if 0<i<8 else .005)) for i,q in enumerate(P)];[m.cyl(a,b_,.016,seg=8,mat='metal',col=(.25,.26,.28)) for a,b_ in zip(Q,Q[1:])]
    def cover(xa,xb,wy,h,nu,nv,ph):
        def f(u,v):
            U,Vv=2*u-1,2*v-1;x=xa+(xb-xa)*u;y=wy*Vv*(1+.03*sin(u*9+ph));q,_=ray((x,y,3),(0,0,-1));k=(max(0,1-abs(U)**7)*max(0,1-abs(Vv)**7))**.45;z=q.z if q is not None else 0;return (x,y,z-.012+h*k*(1+.22*sin(u*7+ph)*cos(v*5+ph)))
        m.surf(f,nu,nv)
    cover(x0+.03,x1+.03,ry*.90,.085 if not box else .05,22,14,1.3)
    if p['hood']: a,b_=p['hood'];cover(a,b_,hw*.62,.05,12,12,2.1)
    if skis or box:
        for x in(x0+.32,x1-.35): z=ray((x,ry,3),(0,0,-1))[0].z+.075;m.beam((x,-ry-.04,z),(x,ry+.04,z),.055,.028,'paint',DARKP)
        z=ray((x0+.4,ry,3),(0,0,-1))[0].z+.095
    if skis:
        for y,c in((-.38,(.46,.02,.03)),(-.28,(.46,.02,.03)),(-.02,(.02,.14,.5)),(.08,(.02,.14,.5)),(.32,(.75,.5,.02)),(.42,(.75,.5,.02))): m.beam((x0+.02,y,z+.012),(x1-.12,y,z+.012),.078,.018,'paint',c,.004);m.beam((x0+.02,y,z+.012),(x0-.16,y,z+.10),.074,.014,'paint',c,.004);m.box((x0+x1)/2,y,z+.02,.24,.07,.045,'paint',DARKP,.01)
    if box:
        b=bmesh.new();N=[(0,.10,.06),(.08,.26,.13),(.3,.34,.20),(.62,.36,.215),(.9,.35,.20),(1,.28,.12)];G=[]
        for u,w,h in N: G.append([b.verts.new((x0-.05+u*(x1-x0-.02),-.12+w*a,z+.02+h*c)) for a,c in((-1,0),(-1.03,.45),(-.86,.92),(0,1.04),(.86,.92),(1.03,.45),(1,0))])
        for A,B in zip(G,G[1:]):
            for q in range(6): b.faces.new((A[q],B[q],B[q+1],A[q+1]))
            b.faces.new((A[6],B[6],B[0],A[0]))
        b.faces.new(G[0]);b.faces.new(G[-1][::-1]);bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);bmesh.ops.subdivide_edges(b,edges=b.edges[:],cuts=2,use_grid_fill=True,smooth=.6);m.add(b,'paint',(.018,.019,.021),smooth=True);m.snowpad((x0+x1)/2+.05,-.12,z+.185,x1-x0-.45,.5,.085,14)
    return m
SUV=dict(L=4.62,W=1.90,H=1.68,wb=2.70,ax=-.02,R=.37,gc=.26,clad=True,zs=1.02,zh=.80,zg=.70,zt=.98,zp=.86,mir=-.92,rail=(-.42,1.72),ry=.62,hood=(-2.02,-1.22),
 st=[(-2.28,.80,.34,.70,.72,.6),(-2.20,.93,.28,.82,.86,.6),(-1.95,.985,.26,.90,.965,.6),(-1.50,1.0,.25,.965,1.045,.6),(-1.10,1.0,.24,1.0,1.10,.6),(-.98,1.0,.24,1.005,1.125,.80),(-.38,1.0,.24,1.02,1.60,.76),(-.28,1.0,.24,1.022,1.625,.755),(.42,1.0,.24,1.03,1.675,.75),(.50,1.0,.24,1.032,1.676,.75),(1.18,1.0,.25,1.045,1.655,.735),(1.27,1.0,.25,1.047,1.65,.73),(1.76,.995,.27,1.06,1.60,.70),(1.88,.99,.28,1.063,1.575,.69),(2.16,.965,.32,1.065,1.12,.80),(2.24,.93,.36,1.00,1.03,.80),(2.30,.84,.42,.92,.95,.75)],
 glass=dict(side=(6,8,10,11),wind=(5,13),wq=(),edges=(5,6,13,14)),doors=[(-1.02,.36,1.0,.0),(.03,.36,1.0,.03),(.98,.36,1.0,.10)],handles=[-.28,.72])
SUV['glass']['side']=(7,9,11);SUV['glass']['wind']=(5,13)
WAG=dict(L=4.62,W=1.82,H=1.49,wb=2.72,ax=-.06,R=.335,gc=.17,clad=False,zs=.91,zh=.68,zg=.57,zt=.86,zp=.72,mir=-.86,rail=(-.32,1.74),ry=.60,hood=(-2.0,-1.16),
 st=[(-2.30,.78,.24,.56,.58,.6),(-2.22,.92,.19,.68,.715,.6),(-1.95,.98,.17,.765,.835,.6),(-1.48,1.0,.16,.845,.925,.6),(-1.06,1.0,.16,.89,.985,.6),(-.94,1.0,.16,.895,1.01,.78),(-.24,1.0,.16,.915,1.425,.73),(-.14,1.0,.16,.917,1.445,.725),(.50,1.0,.16,.925,1.485,.72),(.58,1.0,.16,.927,1.485,.72),(1.20,1.0,.17,.94,1.465,.705),(1.29,1.0,.17,.942,1.46,.70),(1.80,.99,.20,.955,1.405,.665),(1.90,.985,.21,.957,1.385,.655),(2.20,.955,.27,.96,1.02,.78),(2.27,.92,.31,.90,.93,.78),(2.32,.83,.37,.82,.85,.74)],
 glass=dict(side=(7,9,11),wind=(5,13),wq=(),edges=(5,6,13,14)),doors=[(-.98,.28,.88,.0),(.08,.28,.88,.03),(1.02,.28,.88,.12)],handles=[-.22,.78])
