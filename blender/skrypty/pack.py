"""Blender mesh -> small binary for the game: quantised, delta coded, gzip."""
import numpy as np, gzip, struct
from collections import deque
from bl import *
from mathutils.kdtree import KDTree
def near(p0,A,p,k=3):
    kd=KDTree(len(p0)); [kd.insert(q,i) for i,q in enumerate(p0)]; kd.balance(); out=np.zeros((len(p),A.shape[1]),np.float64)
    for i,q in enumerate(p):
        s=0
        for c,j,e in kd.find_n(q,k): v=1/(e+1e-5); out[i]+=A[j]*v; s+=v
        out[i]/=s
    return out
def decimate(o,target):
    n=len(o.data.vertices); m=o.modifiers.new('d','DECIMATE'); m.ratio=target/n; m.use_symmetry=False; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d'); return o
def bake_ao(o,dist=0.45,samples=96):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples
    if not s.world: s.world=bpy.data.worlds.new('W')
    s.world.light_settings.distance=dist
    for x in bpy.context.selected_objects: x.select_set(False)
    if not o.data.materials: o.data.materials.append(mat('tmp',(1,1,1)))
    a=o.data.color_attributes.new('AO','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=a; o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); r=np.empty(len(a.data)*4,np.float32); a.data.foreach_get('color',r); return r.reshape(-1,4)[:,0]
def order(t,n):
    """walk over neighbouring triangles, so that indices and positions change little from one to the next"""
    m=len(t); e=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),axis=1); key=e[:,0].astype(np.int64)*n+e[:,1]; tri=np.tile(np.arange(m),3); s=np.argsort(key,kind='stable'); key=key[s]; tri=tri[s]
    nb=[[] for _ in range(m)]
    for i in np.nonzero(key[1:]==key[:-1])[0]: a,b=tri[i],tri[i+1]; nb[a].append(b); nb[b].append(a)
    seen=np.zeros(m,bool); out=[]
    for s0 in range(m):
        if seen[s0]: continue
        q=deque([s0]); seen[s0]=True
        while q:
            x=q.popleft(); out.append(x)
            for y in nb[x]:
                if not seen[y]: seen[y]=True; q.append(y)
    t=t[np.array(out)]; new=-np.ones(n,np.int64); k=0; seq=[]
    for v in t.ravel():
        if new[v]<0: new[v]=k; k+=1; seq.append(v)
    return new[t],np.array(seq)
def planes(a):  # int array (n x c) -> delta, zigzag, two byte planes per column
    a=a.astype(np.int64); d=np.diff(a,axis=0,prepend=np.zeros((1,a.shape[1]),np.int64)); z=np.where(d>=0,2*d,-2*d-1); assert z.max()<65536*2; 
    z=(a-np.concatenate([np.zeros((1,a.shape[1]),np.int64),a[:-1]]))&0xffff; s=np.where(z<32768,2*z,2*(65535-z)+1)  # 16-bit wrap
    return b''.join((s[:,c]&255).astype(np.uint8).tobytes()+(s[:,c]>>8).astype(np.uint8).tobytes() for c in range(a.shape[1]))
def pack(path,p,t,W=None,ao=None,tag=None):
    """p, normals etc. in game space; W dense weights over the game's bone list"""
    n=len(p); t,seq=order(np.asarray(t,np.int64),n); p=p[seq]; n=len(p); mn=p.min(0); mx=p.max(0); q=np.round((p-mn)/(mx-mn)*65535).astype(np.int64)
    hi=0; code=np.empty(t.size,np.int64); f=t.ravel()
    for i,v in enumerate(f):
        code[i]=hi-v
        if v==hi: hi+=1
    b=struct.pack('<4sIII6f',b'KOWB',n,len(t),(1 if W is not None else 0)|(2 if ao is not None else 0)|(4 if tag is not None else 0),*mn,*mx)+planes(q)
    b+=(code&255).astype(np.uint8).tobytes()+((code>>8)&255).astype(np.uint8).tobytes()+(code>>16).astype(np.uint8).tobytes()
    if W is not None:
        W=W[seq]; k=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,k,1); w/=w.sum(1,keepdims=True); wq=np.round(w*255).astype(int); wq[:,0]=255-wq[:,1:].sum(1); k=np.where(wq>0,k,0)
        b+=b''.join(k[:,c].astype(np.uint8).tobytes() for c in range(4))+b''.join(wq[:,c].astype(np.uint8).tobytes() for c in range(4))
    if ao is not None: b+=np.round(np.clip(ao[seq],0,1)*255).astype(np.uint8).tobytes()
    if tag is not None: b+=np.asarray(tag)[seq].astype(np.uint8).tobytes()
    z=gzip.compress(b,9,mtime=0); open(path,'wb').write(z); print('PACK',os.path.basename(path),n,'v',len(t),'t',len(z)//1024,'KB'); return seq
