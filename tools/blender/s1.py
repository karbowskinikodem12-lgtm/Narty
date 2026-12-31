# Etap 1: ciało, szkielet, odzież z symulacji tkaniny
import bpy,bmesh,glob,sys,time;sys.path.insert(0,'.');import rlib as R,numpy as np
from mathutils import Vector
R.reset();SC=bpy.context.scene;S=1.04
f=glob.glob('dl/human/*/human_base_meshes_bundle.blend')[0]
with bpy.data.libraries.load(f) as (a,b): b.objects=['GEO-body_male_realistic']
body=b.objects[0];SC.collection.objects.link(body);body.location=(0,0,0);body.name='body'
def act(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
act(body);[body.modifiers.remove(m) for m in list(body.modifiers)]
if body.data.shape_keys: body.shape_key_clear()
for v in body.data.vertices: v.co=v.co*S
J={'pelvis':((0,.0,.90),(0,.0,1.02)),'spine':((0,.0,1.02),(0,.01,1.17)),'chest':((0,.01,1.17),(0,.03,1.40)),'neck':((0,.03,1.40),(0,-.01,1.50)),'head':((0,-.01,1.50),(0,-.02,1.70)),
 'thigh':((.092,.0,.865),(.138,.012,.458)),'shin':((.138,.012,.458),(.17,.055,.085)),'arm':((.172,.03,1.345),(.303,.0,1.07)),'fore':((.303,.0,1.07),(.386,-.08,.862)),'hand':((.386,-.08,.862),(.42,-.115,.74))}
import json;json.dump({k:[[c*S for c in p] for p in v] for k,v in J.items()},open('out/joints.json','w'))
ad=bpy.data.armatures.new('rig');arm=bpy.data.objects.new('rig',ad);SC.collection.objects.link(arm);act(arm);bpy.ops.object.mode_set(mode='EDIT')
for k,(p,q) in J.items():
    for s,n in ((1,'.L'),(-1,'.R')) if k in('thigh','shin','arm','fore','hand') else ((1,''),):
        e=ad.edit_bones.new(k+n);e.head=Vector((p[0]*s,p[1],p[2]))*S;e.tail=Vector((q[0]*s,q[1],q[2]))*S
par={'spine':'pelvis','chest':'spine','neck':'chest','head':'neck','thigh.L':'pelvis','thigh.R':'pelvis','shin.L':'thigh.L','shin.R':'thigh.R','arm.L':'chest','arm.R':'chest','fore.L':'arm.L','fore.R':'arm.R','hand.L':'fore.L','hand.R':'fore.R'}
for a_,b_ in par.items(): ad.edit_bones[a_].parent=ad.edit_bones[b_]
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);arm.select_set(True);bpy.context.view_layer.objects.active=arm;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
print('wagi',len(body.vertex_groups),sum(1 for v in body.data.vertices if not v.groups))
def co(o): 
    a=np.empty(len(o.data.vertices)*3);o.data.vertices.foreach_get('co',a);return a.reshape(-1,3)
def setco(o,a): o.data.vertices.foreach_set('co',a.ravel());o.data.update()
def seg(P,a,b):
    a=np.array(a)*S;b=np.array(b)*S;d=b-a;t=((P-a)@d)/(d@d);return t,np.linalg.norm(P-(a+np.outer(np.clip(t,0,1),d)),axis=1)
def garment(name,keep,off,vox,smooth_it):
    o=body.copy();o.data=body.data.copy();o.name=name;SC.collection.objects.link(o);o.parent=None;[o.modifiers.remove(m) for m in list(o.modifiers)];o.vertex_groups.clear();act(o)
    P=co(o);N=np.array([v.normal for v in o.data.vertices]);setco(o,P+N*off(P)[:,None])
    m=o.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=vox;bpy.ops.object.modifier_apply(modifier='r')
    m=o.modifiers.new('s','LAPLACIANSMOOTH') if False else o.modifiers.new('s','SMOOTH');m.factor=.5;m.iterations=smooth_it;bpy.ops.object.modifier_apply(modifier='s')
    k=keep(co(o));bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[v for v,q in zip(bm.verts,k) if not q],context='VERTS')
    # tylko największy kawałek, wygładzony brzeg
    bm.verts.ensure_lookup_table();seen=set();best=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v];seen.add(v);c=[]
        while st:
            q=st.pop();c.append(q)
            for e in q.link_edges:
                w=e.other_vert(q)
                if w not in seen: seen.add(w);st.append(w)
        if len(c)>len(best): best=c
    bs=set(best);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in bs],context='VERTS')
    for _ in range(12):
        be=[v for v in bm.verts if v.is_boundary];new={}
        for v in be:
            n=[e.other_vert(v).co for e in v.link_edges if e.is_boundary]
            if len(n)==2: new[v]=(v.co*2+n[0]+n[1])/4
        for v,c in new.items(): v.co=c
    bm.to_mesh(o.data);bm.free();return o
A=lambda P,k:seg(P*np.array([1,1,1])*np.c_[np.sign(P[:,0]+1e-9),np.ones(len(P)),np.ones(len(P))],*J[k])
def armish(P): # odległość od osi ręki
    return np.minimum(A(P,'arm')[1],A(P,'fore')[1])
wrist=lambda P:A(P,'fore')[0]
def jk(P): t,d=A(P,'fore');inh=(t>.955)&(d<.12);h=A(P,'hand')[1]<.075;return (P[:,2]>.79*S)&(P[:,2]+.25*P[:,1]<1.462*S)&~inh&~((t>.8)&h&(t>.955))
def pk(P): t,d=A(P,'fore');return (P[:,2]<1.03*S)&(P[:,2]>.155*S)&(np.abs(P[:,0])<.26*S)&~((armish(P)<.07)|(A(P,'hand')[1]<.12))
def joff(P): 
    t=np.clip((armish(P)-.05)/.08,0,1);hem=np.clip((1.02*S-P[:,2])/.14,0,1)*t;return .021+.016*t*np.clip((1.32*S-P[:,2])/.2,0,1)+.022*hem
def poff(P): return .019+.012*np.clip((.62*S-P[:,2])/.3,0,1)
# do odzieży bez dłoni w talii: usuwamy ręce z ciała dla spodni
jac=garment('jacket',jk,joff,.0105,16);pan=garment('pants',pk,poff,.0115,8)
print('jacket',len(jac.data.vertices),'pants',len(pan.data.vertices))
def cloth(o,pin,shrink,frames,press=0.0,stiff=12,bend=.25):
    g=o.vertex_groups.new(name='pin');w=pin(co(o))
    for i,x in enumerate(w):
        if x>0.001: g.add([i],float(x),'REPLACE')
    m=o.modifiers.new('Cloth','CLOTH');c=m.settings;c.quality=7;c.mass=.25;c.tension_stiffness=c.compression_stiffness=stiff;c.shear_stiffness=stiff*.5;c.bending_stiffness=bend;c.vertex_group_mass='pin';c.shrink_min=shrink;c.air_damping=2
    if press: c.use_pressure=True;c.uniform_pressure_force=press
    k=m.collision_settings;k.distance_min=.004;k.use_self_collision=True;k.self_distance_min=.003;k.collision_quality=3;m.point_cache.frame_start=1;m.point_cache.frame_end=frames
act(body);cm=body.modifiers.new('col','COLLISION');body.collision.thickness_outer=.006;body.collision.cloth_friction=12
def bpin(o,near):
    # pełne przypięcie przy krawędziach
    bm=bmesh.new();bm.from_mesh(o.data);B=np.array([v.co for v in bm.verts if v.is_boundary]);bm.free()
    from mathutils.kdtree import KDTree
    kd=KDTree(len(B));[kd.insert(p,i) for i,p in enumerate(B)];kd.balance();d=np.array([kd.find(p)[2] for p in co(o)]);return np.clip(1-d/near,0,1)
FR=44
SC.gravity=(0,0,-3.2)
def bake(o):
    t=time.time()
    for fr in range(1,FR+1): SC.frame_set(fr)
    act(o);dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me;SC.frame_set(1);print(o.name,'symulacja',round(time.time()-t,1),'s')
jac.hide_viewport=True
cloth(pan,lambda P:np.clip(bpin(pan,.03)*1.4,0,1),-.05,FR,press=.25,stiff=15,bend=1.4);bake(pan)
pan.modifiers.new('col','COLLISION');pan.collision.thickness_outer=.005;jac.hide_viewport=False
cloth(jac,lambda P:np.clip(bpin(jac,.022)*1.4,0,1),-.052,FR,press=.5,stiff=15,bend=1.6);bake(jac);pan.modifiers.clear()
bpy.ops.wm.save_as_mainfile(filepath='./out/s1.blend')
