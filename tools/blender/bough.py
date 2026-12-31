import bpy,numpy as np,time,sys;from scipy.spatial import cKDTree;from mathutils import Matrix
T0=time.time();bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath='dl/mod/fir_sapling_medium/fir_sapling_medium.gltf')
obs=[o for o in bpy.data.objects if o.type=='MESH'];print([(o.name,len(o.data.vertices),[m.name for m in o.data.materials]) for o in obs],round(time.time()-T0,1))
o=max(obs,key=lambda q:len(q.data.vertices));m=o.data;Mw=np.array(o.matrix_world);nv=len(m.vertices);P=np.empty(nv*3,np.float32);m.vertices.foreach_get('co',P);P=P.reshape(-1,3)@Mw[:3,:3].T+Mw[:3,3];nf=len(m.polygons);mi=np.empty(nf,np.int32);m.polygons.foreach_get('material_index',mi);L=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',L);ls=np.empty(nf,np.int32);m.polygons.foreach_get('loop_start',ls);lt=np.empty(nf,np.int32);m.polygons.foreach_get('loop_total',lt);assert (lt==3).all();F=L.reshape(-1,3)
names=[x.name for x in m.materials];br=[i for i,n in enumerate(names) if n.endswith('branches')][0];tw=[i for i,n in enumerate(names) if 'twigs' in n][0]
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
FB=F[mi==br];FT=F[mi==tw];key=np.unique(np.round(P,4),axis=0,return_inverse=True)[1].reshape(-1)
e=np.r_[key[FB][:,[0,1]],key[FB][:,[1,2]]];n=key.max()+1;lab=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)),False)[1][key];vb=np.unique(FB);parts=[]
for l in np.unique(lab[vb]):
    q=vb[lab[vb]==l];r=np.hypot(P[q,0],P[q,1]);parts.append((r.max()-r.min(),l,P[q,2].min(),P[q,2].max(),len(q)))
parts.sort(reverse=True);print(len(parts),[(round(a,2),round(z0,2),round(z1,2),c) for a,l,z0,z1,c in parts[:14]])
sel=[p for p in parts if p[3]-p[2]<2.2][:14];idx=np.concatenate([vb[lab[vb]==p[1]] for p in parts]);own=np.concatenate([np.full((lab[vb]==p[1]).sum(),p[1]) for p in parts]);tr=cKDTree(P[idx]);cen=P[FT].mean(1);d,i=tr.query(cen);ow=own[i]
import rlib;SC=bpy.context.scene;SC.render.engine='CYCLES';SC.cycles.samples=24;SC.cycles.device='CPU';SC.render.film_transparent=True;SC.render.resolution_x=SC.render.resolution_y=512;SC.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w');SC.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[1].default_value=1.0;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
UV=np.empty(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',UV);UV=UV.reshape(-1,3,2)
for x in list(m.materials):
    nt=x.node_tree;b=[q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'][0];out=[q for q in nt.nodes if q.type=='OUTPUT_MATERIAL'][0];l=b.inputs['Base Color'].links
    # śnieg na górnych powierzchniach
    g=nt.nodes.new('ShaderNodeNewGeometry');se=nt.nodes.new('ShaderNodeSeparateXYZ');no=nt.nodes.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=7;tc=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(tc.outputs['Object'],no.inputs['Vector']);r=nt.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.60;r.inputs[2].default_value=.72;nt.links.new(no.outputs[0],r.inputs[0])
    mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[7].default_value=(.80,.86,.95,1);nt.links.new(r.outputs[0],mx.inputs[0]);nt.links.new(l[0].from_socket,mx.inputs[6]);nt.links.new(mx.outputs[2],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.9
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));SC.collection.objects.link(cam);SC.camera=cam;cam.data.type='ORTHO'
o.hide_render=True
for q in obs: q.hide_render=True
def mk(FX,k,mat,R,c):
    u,inv=np.unique(FX,return_inverse=True);me=bpy.data.meshes.new(k);me.from_pydata(((P[u]-c)@R.T).tolist(),[],inv.reshape(-1,3).tolist());me.materials.append(mat);ob=bpy.data.objects.new(k,me);SC.collection.objects.link(ob);return ob,me
pick=[int(a) for a in sys.argv[1:]] or range(8);n=0
for j in pick:
    p=sel[j];q=vb[lab[vb]==p[1]];r=np.hypot(P[q,0],P[q,1]);a=P[q[r<r.min()+.12]].mean(0);b=P[q[r>r.max()-.12]].mean(0);y=(b-a);LN=np.linalg.norm(y);y/=LN;x=np.cross(y,[0,0,1]);x/=np.linalg.norm(x);z=np.cross(x,y);R=np.array([x,y,z]);ft=np.nonzero(mi==tw)[0][ow==p[1]];fb=np.nonzero(mi==br)[0];fb=fb[lab[F[fb][:,0]]==p[1]];ob=[]
    for fx,mat,k in((ft,m.materials[tw],'t'),(fb,m.materials[br],'b')):
        q1,me=mk(F[fx],k,mat,R,a);uv=me.uv_layers.new(name='UVMap');uv.data.foreach_set('uv',UV[fx].ravel());ob.append(q1)
    Q=np.array([v.co for v in ob[0].data.vertices]);lo,hi=np.percentile(Q,.2,axis=0),np.percentile(Q,99.8,axis=0);S_=max(hi[1]+.02,2*max(-lo[0],hi[0])*1.0);cam.data.ortho_scale=S_;cam.location=(0,S_/2-.01,20);cam.data.clip_end=100;SC.render.filepath=f'./out/b{n}.png';bpy.ops.render.render(write_still=True);print(j,'len',round(LN,2),'w',round(hi[0]-lo[0],2),'S',round(S_,2),len(ft),round(time.time()-T0,1));n+=1
    for k in ob: bpy.data.objects.remove(k)
