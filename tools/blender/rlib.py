import bpy,math
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def setup(res=(900,900),samples=24,world=0.7,engine='CYCLES'):
    s=bpy.context.scene;s.render.engine=engine;s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.device='CPU';s.render.resolution_x,s.render.resolution_y=res;s.view_settings.view_transform='AgX'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.85,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=world
    l=bpy.data.lights.new('sun','SUN');l.energy=3.2;l.angle=.03;o=bpy.data.objects.new('sun',l);o.rotation_euler=(.9,.1,.7);s.collection.objects.link(o)
def shot(path,frm,to,lens=60,ortho=None):
    s=bpy.context.scene;c=bpy.data.cameras.new('c');c.lens=lens
    if ortho: c.type='ORTHO';c.ortho_scale=ortho
    o=bpy.data.objects.new('c',c);s.collection.objects.link(o);o.location=frm;o.rotation_euler=(Vector(to)-Vector(frm)).to_track_quat('-Z','Y').to_euler();s.camera=o;s.render.filepath=path;bpy.ops.render.render(write_still=True)
def mat(name,col,rough=.7,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;return m
