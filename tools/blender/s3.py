# Etap 3: UV, atlas, wypalanie normalnych i AO, LOD, eksport GLB
import bpy,json,sys,time,struct;sys.path.insert(0,'.');import numpy as np
STEP=sys.argv[1];T0=time.time();bpy.ops.wm.open_mainfile(filepath='out/parts.blend' if STEP=='uv' else 'out/uv.blend');SC=bpy.context.scene;PARTS=json.loads(SC['parts']);RIG=json.load(open('out/rig.json'));BI={b:i for i,b in enumerate(RIG['bones'])}
wz=np.load('out/weights.npz');RES=2048
import bmesh
def bis(o,ys): # równa krawędź kolorów także w uproszczonej siatce
    if not ys: return
    bm=bmesh.new();bm.from_mesh(o.data)
    for y in ys:
        for v in bm.verts:
            if abs(v.co.y-y)<.0012: v.co.y=y
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,y,0),plane_no=(0,1,0),dist=1e-5)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
def sel(*o):
    bpy.ops.object.select_all(action='DESELECT');[x.select_set(True) for x in o];bpy.context.view_layer.objects.active=o[-1]
lo=[bpy.data.objects[n] for n in PARTS]
SCALE={'head':1.5,'hair':.45,'pole':.5,'suit':.75,'ski.board':.5,'goggles.lens':.4,'pack':.8,'boot.sole':.5,'helmet.pads':.7,'jacket':1.15}
for o in (lo if STEP=='uv' else []):
    sel(o);m=o.data
    while m.uv_layers: m.uv_layers.remove(m.uv_layers[0])
    m.uv_layers.new(name='UVMap');P=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',P);n=o.name[:-4]
    if n in('jacket','pants','suit','pack.body'): # UV liczone na wygładzonej kopii, żeby fałdy nie cięły wysp
        mm=o.modifiers.new('s','SMOOTH');mm.factor=.5;mm.iterations=25;bpy.ops.object.modifier_apply(modifier='s')
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.004,scale_to_bounds=False);bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
    m.vertices.foreach_set('co',P);m.update()
    # gęstość tekseli proporcjonalna do powierzchni
    uv=np.empty(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);m.calc_loop_triangles();T=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('loops',T);T=T.reshape(-1,3);V=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('vertices',V);V=V.reshape(-1,3);Q=P.reshape(-1,3)[V]
    A3=np.linalg.norm(np.cross(Q[:,1]-Q[:,0],Q[:,2]-Q[:,0]),axis=1).sum()/2;u=uv[T];d1=u[:,1]-u[:,0];d2=u[:,2]-u[:,0];A2=np.abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]).sum()/2;k=np.sqrt(A3/A2)*next((v for a,v in SCALE.items() if n.startswith(a)),1);m.uv_layers[0].data.foreach_set('uv',(uv*k).ravel())
# wspólne pakowanie
if STEP=='uv':
    sel(*lo);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=.0015,scale=True);bpy.ops.object.mode_set(mode='OBJECT');print('UV',round(time.time()-T0,1),flush=True)
    bpy.ops.wm.save_as_mainfile(filepath='./out/uv.blend');sys.exit()
SC.render.engine='CYCLES';SC.cycles.device='CPU';SC.cycles.samples=1;SC.render.bake.margin=6
imgs={k:bpy.data.images.new(k,RES,RES,float_buffer=False) for k in('n','ao')};[setattr(i.colorspace_settings,'name','Non-Color') for i in imgs.values()]
imgs['n'].generated_color=(.5,.5,1,1);imgs['ao'].generated_color=(1,1,1,1)
mt=bpy.data.materials.new('bake');mt.use_nodes=True;nt=mt.node_tree;tn={k:nt.nodes.new('ShaderNodeTexImage') for k in imgs}
for k in tn: tn[k].image=imgs[k]
hm=bpy.data.materials.new('hi');hm.use_nodes=True
CTX={'jacket':['jacket','pants'],'pants':['jacket','pants'],'head':['head','jacket','goggles.frame'],'helmet.pads':['helmet.shell','helmet.pads'],'boot.buckle':['boot.shell','boot.buckle']}
b=SC.render.bake;b.use_selected_to_active=True;b.use_cage=False
for o in lo:
    n=o.name[:-4];h=bpy.data.objects[n+'__hi'];o.data.materials.clear();o.data.materials.append(mt);h.data.materials.clear();h.data.materials.append(hm)
WORK=lo[int(sys.argv[2])::int(sys.argv[3])] if STEP=='bake' else []
for o in WORK:
    n=o.name[:-4];h=bpy.data.objects[n+'__hi'];cl=n in('jacket','pants','suit')
    b.cage_extrusion=.012 if cl else .004;b.max_ray_distance=.03 if cl else .010
    for k in('n','ao'):
        nt.nodes.active=tn[k];ctx=CTX.get(n.rstrip('LR') if n[-1] in 'LR' else n,[n]);
        for q in bpy.data.objects: q.hide_render=not(q is o or q is h or (k=='ao' and q.name.endswith('__hi') and any(q.name.startswith(c) for c in ctx)))
        if k=='ao': o.hide_render=True;o.hide_render=False
        SC.cycles.samples=1 if k=='n' else 24;sel(h,o)
        if k=='n': bpy.ops.object.bake(type='NORMAL',use_clear=False,normal_space='TANGENT')
        else:
            # AO z samej siatki hi: lo nie może zasłaniać
            o.visible_diffuse=False;o.visible_shadow=False;bpy.ops.object.bake(type='AO',use_clear=False)
    print('  wypalone',n,round(time.time()-T0,1),flush=True)
bpy.ops.wm.save_as_mainfile(filepath='./out/mid.blend') if 0 else None;print('bake',round(time.time()-T0,1),flush=True)
def px(i): a=np.empty(RES*RES*4,np.float32);i.pixels.foreach_get(a);return a.reshape(RES,RES,4)[::-1]
from PIL import Image
if STEP=='bake': np.savez('out/bake%s.npz'%sys.argv[2],n=px(imgs['n'])[...,:3],ao=px(imgs['ao'])[...,0]);sys.exit()
N=np.full((RES,RES,3),(.5,.5,1),np.float32);A=np.ones((RES,RES),np.float32) # złożenie części wypalonych osobno
for k in range(int(sys.argv[2])):
    d=np.load(f'out/bake{k}.npz');m=np.abs(d['n']-np.array((.5,.5,1))).max(-1)>.006;N[m]=d['n'][m];A=np.minimum(A,d['ao'])
out=np.dstack([N[...,0],N[...,1],A]);im=Image.fromarray((np.clip(out,0,1)*255+.5).astype(np.uint8));im.save('out/skier.jpg',quality=90,subsampling=0);im.save('out/skier.webp',quality=88,method=6)
# ---------------- eksport
def arrays(o):
    m=o.data;m.calc_loop_triangles();nt_=len(m.loop_triangles);L=np.empty(nt_*3,np.int32);m.loop_triangles.foreach_get('loops',L);V=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',V)
    P=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',P);P=P.reshape(-1,3);No=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('normal',No);No=No.reshape(-1,3);uv=np.empty(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    key=np.c_[V[L],np.round(uv[L]*65535).astype(int)];u,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);v=u[:,0];return P[v],No[v],uv[L][i],inv.reshape(-1).astype(np.uint32),v
g={'asset':{'version':'2.0','generator':'Blender + tools/blender'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'rig','children':[]}],'meshes':[],'skins':[],'accessors':[],'bufferViews':[],'buffers':[],'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization']};BIN=bytearray()
def acc(a,ct,ty,norm=False,target=34962,mm=False,stride=None):
    raw=a.tobytes()
    while len(BIN)%4: BIN.append(0)
    v={'buffer':0,'byteOffset':len(BIN),'byteLength':len(raw)}
    if target: v['target']=target
    if stride: v['byteStride']=stride
    BIN.extend(raw);g['bufferViews'].append(v);x={'bufferView':len(g['bufferViews'])-1,'componentType':ct,'count':len(a) if ty!='SCALAR' else a.size,'type':ty}
    if norm: x['normalized']=True
    if mm: x['min']=a[:,:3].min(0).tolist();x['max']=a[:,:3].max(0).tolist()
    g['accessors'].append(x);return len(g['accessors'])-1
for bn in RIG['bones']: g['nodes'].append({'name':bn,'matrix':RIG['bind'][bn]});g['nodes'][0]['children'].append(len(g['nodes'])-1)
ibm=np.array([np.linalg.inv(np.array(RIG['bind'][bn]).reshape(4,4).T).T.ravel() for bn in RIG['bones']],np.float32);g['skins']=[{'joints':list(range(1,1+len(RIG['bones']))),'inverseBindMatrices':acc(ibm,5126,'MAT4',target=None)}]
tot=[0,0]
for lod in(0,1):
    for o in lo:
        n=o.name[:-4]
        if lod:
            o2=o.copy();o2.data=o.data.copy();SC.collection.objects.link(o2);w=o['weights']
            if w=='skin':
                for q in range(19): o2.vertex_groups.new(name=str(q))
                Wt=wz[n]
                for q in range(19):
                    for i in np.nonzero(Wt[:,q]>.004)[0]: o2.vertex_groups[q].add([int(i)],float(Wt[i,q]),'REPLACE')
            sel(o2);md=o2.modifiers.new('d','DECIMATE');md.ratio=o['lod'];md.delimit={'UV'};bpy.ops.object.modifier_apply(modifier='d');bis(o2,json.loads(o.get('cut','[]')));O=o2
        else: O=o
        P,No,uv,I,vi=arrays(O);n_=len(P);JW=np.zeros((n_,4),np.uint8);WT=np.zeros((n_,4),np.uint8);
        if o['weights']!='skin': JW[:,0]=BI[o['weights']];WT[:,0]=255
        else:
            if lod:
                W=np.zeros((len(O.data.vertices),19))
                for v in O.data.vertices:
                    for q in v.groups: W[v.index,q.group]=q.weight
            else: W=wz[n]
            W=W[vi];ix=np.argsort(-W,1)[:,:4];ww=np.take_along_axis(W,ix,1);ww/=ww.sum(1,keepdims=True);wq=np.round(ww*255).astype(int);wq[:,0]+=255-wq.sum(1);JW=ix.astype(np.uint8);WT=wq.astype(np.uint8)
        uv=np.c_[uv[:,0],1-uv[:,1]]
        nq=np.zeros((n_,4),np.int8);nq[:,:3]=np.round(No*127)
        at={'POSITION':acc(P.astype(np.float32),5126,'VEC3',mm=True),'NORMAL':acc(nq,5120,'VEC3',True,stride=4),'TEXCOORD_0':acc(np.round(np.clip(uv,0,1)*65535).astype(np.uint16),5123,'VEC2',True),'JOINTS_0':acc(JW,5121,'VEC4'),'WEIGHTS_0':acc(WT,5121,'VEC4',True)}
        name=n+('@1' if lod else '');g['meshes'].append({'name':name,'primitives':[{'attributes':at,'indices':acc(I.astype(np.uint16) if n_<65535 else I,5123 if n_<65535 else 5125,'SCALAR',target=34963)}],'extras':{'region':o['region']}});g['nodes'].append({'name':name,'mesh':len(g['meshes'])-1,'skin':0});g['scenes'][0]['nodes'].append(len(g['nodes'])-1);tot[lod]+=len(I)//3
while len(BIN)%4: BIN.append(0)
g['buffers']=[{'byteLength':len(BIN)}];js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open('out/skier.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(BIN))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(BIN),0x004E4942)+BIN)
bpy.ops.wm.save_as_mainfile(filepath='./out/baked.blend');print('GLB',len(BIN)//1024,'KB trójkąty',tot,round(time.time()-T0,1),'s')
