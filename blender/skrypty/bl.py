import bpy, numpy as np, json, math, sys, os
from mathutils import Vector
SP=os.path.dirname(os.path.abspath(__file__)); D=SP+'/dump/'
META=json.load(open(D+'meta.json'))
T={'Float32Array':np.float32,'Uint32Array':np.uint32,'Uint16Array':np.uint16}
def arr(m,k):
    if k not in m['arr']: return None
    i,t,n=m['arr'][k]; return np.fromfile(D+f'{i}.bin',dtype=T[t])
def get(name): return next(m for m in META if m['name']==name)
def g2b(p): p=np.asarray(p,dtype=np.float64).reshape(-1,3); return np.stack([p[:,0],-p[:,2],p[:,1]],1)
def b2g(p): p=np.asarray(p,dtype=np.float64).reshape(-1,3); return np.stack([p[:,0],p[:,2],-p[:,1]],1)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mk(name,co,faces,smooth=True):
    """co in Blender space; faces = (n,3|4) int array"""
    me=bpy.data.meshes.new(name); co=np.asarray(co,dtype=np.float32); f=np.asarray(faces,dtype=np.int32); n=f.shape[1]
    me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,n,dtype=np.int32)); me.polygons.foreach_set('loop_total',np.full(len(f),n,dtype=np.int32))
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(f),dtype=bool))
    me.update(calc_edges=True); me.validate(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def co(o): a=np.empty(len(o.data.vertices)*3,dtype=np.float32); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3).astype(np.float64)
def setco(o,c): o.data.vertices.foreach_set('co',np.asarray(c,dtype=np.float32).ravel()); o.data.update()
def nor(o):
    a=np.empty(len(o.data.vertices)*3,dtype=np.float32); o.data.vertices.foreach_get('normal',a); return a.reshape(-1,3).astype(np.float64)
def tris(o):
    o.data.calc_loop_triangles(); a=np.empty(len(o.data.loop_triangles)*3,dtype=np.int32); o.data.loop_triangles.foreach_get('vertices',a); return a.reshape(-1,3)
def edges(o): a=np.empty(len(o.data.edges)*2,dtype=np.int32); o.data.edges.foreach_get('vertices',a); return a.reshape(-1,2)
def mat(name,c,rough=0.6,vc=None,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c[:3],1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if vc: n=m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name=vc; m.node_tree.links.new(n.outputs['Color'],b.inputs['Base Color'])
    return m
def vcol(o,name,c):
    a=o.data.color_attributes.new(name,'FLOAT_COLOR','POINT'); x=np.ones((len(c),4),dtype=np.float32); x[:,:3]=c[:,:3]; a.data.foreach_set('color',x.ravel())
def model(name,raw=True):
    m=get(name); o=mk(name,g2b(arr(m,'p0' if raw else 'pos')),arr(m,'i0').reshape(-1,3)); return o,m
def extras(who,skip=()):
    out=[]
    for m in META:
        if m['kind']!='extra' or m['who']!=who or m['name'] in skip: continue
        p=g2b(arr(m,'pos')); i=arr(m,'idx'); i=i.reshape(-1,3) if i is not None else np.arange(len(p)).reshape(-1,3)
        if len(p)>250000: continue
        o=mk(m['name'],p,i); c=arr(m,'col')
        if c is not None: vcol(o,'Col',c.reshape(-1,m['cs'])); o.data.materials.append(mat(m['name'],(1,1,1),m['rough'],'Col'))
        else: o.data.materials.append(mat(m['name'],m['color'],m['rough']))
        out.append(o)
    return out
def stage(world=0.55):
    s=bpy.context.scene; w=bpy.data.worlds.new('W'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.62,0.70,0.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=world
    for n,e,c,r in [('Key',3.4,(1,0.90,0.76),(math.radians(48),0,math.radians(50))),('Rim',1.6,(0.75,0.85,1),(math.radians(60),0,math.radians(200)))]:
        l=bpy.data.lights.new(n,'SUN'); l.energy=e; l.color=c; l.angle=0.06; o=bpy.data.objects.new(n,l); o.rotation_euler=r; s.collection.objects.link(o)
    s.render.engine='CYCLES'; s.cycles.samples=48; s.cycles.use_denoising=True; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices()
    for d in p.devices: d.use=d.type=='OPTIX'
    s.cycles.device='GPU'; s.view_settings.view_transform='Filmic'
def shot(path,eye,to,fov=30,w=900,h=700):
    """eye / to in game space"""
    s=bpy.context.scene; c=s.camera
    if not c: c=bpy.data.objects.new('Cam',bpy.data.cameras.new('Cam')); s.collection.objects.link(c); s.camera=c
    e=Vector(g2b([eye])[0]); t=Vector(g2b([to])[0]); c.location=e; c.rotation_euler=(t-e).to_track_quat('-Z','Y').to_euler(); c.data.angle=math.radians(fov); c.data.clip_start=0.01
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.filepath=path; bpy.ops.render.render(write_still=True)
