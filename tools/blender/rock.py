# fotogrametryczne głazy → lekkie siatki + wspólny atlas
import bpy,numpy as np,json,struct
from PIL import Image
bpy.ops.wm.read_factory_settings(use_empty=True);A='../../assets/';L=['boulder_01','namaqualand_boulder_02','namaqualand_boulder_05'];col=Image.new('RGB',(1536,512));nor=Image.new('RGB',(1536,512));ob=[]
for i,k in enumerate(L):
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'dl/mod/{k}/{k}.gltf');o=[q for q in bpy.data.objects if q not in before and q.type=='MESH'][0]
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.transform_apply()
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004);bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.shade_smooth();n=len(o.data.polygons);md=o.modifiers.new('d','DECIMATE');md.ratio=1500/n;bpy.ops.object.modifier_apply(modifier='d')
    t=f'dl/mod/{k}/textures/{k}_';c=np.asarray(Image.open(t+'diff_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS)).astype(float);ao=np.asarray(Image.open(t+'arm_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS)).astype(float)[...,0:1]/255
    g=c.mean(2,keepdims=True);c=(g*.8+c*.2);c=c/c.mean()*86*(.45+.55*ao);c=c*np.array([.97,.99,1.05]);col.paste(Image.fromarray(c.clip(0,255).astype(np.uint8)),(i*512,0));nor.paste(Image.open(t+'nor_gl_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS),(i*512,0));ob.append(o)
col.save(A+'boulder.webp',quality=85,method=6);nor.save(A+'boulder_n.webp',quality=85,method=6)
out={}
for i,o in enumerate(ob):
    m=o.data;m.calc_loop_triangles();V=np.array([v.co for v in m.vertices]);N=np.array([v.normal for v in m.vertices]);uv=np.array([l.uv for l in m.uv_layers[0].data]);F=np.array([list(t.loops) for t in m.loop_triangles]).ravel();vi=np.array([l.vertex_index for l in m.loops]);c=(V.max(0)+V.min(0))/2;s=2/(V.max(0)-V.min(0))[:2].mean();V=(V-c)*s;V[:,2]-=V[:,2].min()+.12
    key=np.c_[vi[F],np.round(uv[F]*8192).astype(int)];u,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);v=u[:,0];f=lambda q:np.c_[q[:,0],q[:,2],-q[:,1]];U=uv[F][ix];U=np.c_[(np.clip(U[:,0],0,1)+i)/3,1-U[:,1]];out[f'rock{i}']=(f(V)[v],f(N)[v],U,inv.reshape(-1))
np.save('out/rocks.npy',out,allow_pickle=True);print({k:(len(v[0]),len(v[3])//3,v[0].min(0).round(2),v[0].max(0).round(2)) for k,v in out.items()})
