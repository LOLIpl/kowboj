"""real cloth: pieces cut from the body, made larger than it, and dropped on to it"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; from sculpt import *; from pack import *
import time
BONES=[b if isinstance(b,str) else (b[0] if isinstance(b,list) else b['name']) for b in next(m for m in META if m['name']=='cow' and m['kind']=='bones')['bones']]; BI={b:i for i,b in enumerate(BONES)}
def sub(p,t,keep,*extra):
    m=keep[t].all(1); t=t[m]; u=np.unique(t); r=-np.ones(len(p),int); r[u]=np.arange(len(u)); return (p[u],r[t])+tuple(e[u] for e in extra)
def clip(p,t,f,*A):
    """cut a triangle mesh along f = 0, keep f > 0; attributes follow"""
    s=f>0; n=len(p); e=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1); e=np.unique(e,axis=0); c=e[s[e[:,0]]!=s[e[:,1]]]; k=f[c[:,0]]/(f[c[:,0]]-f[c[:,1]]); mid={(a,b):n+i for i,(a,b) in enumerate(map(tuple,c))}
    P=np.r_[p,p[c[:,0]]*(1-k[:,None])+p[c[:,1]]*k[:,None]]; B=[np.r_[a,(a[c[:,0]].T*(1-k)+a[c[:,1]].T*k).T] for a in A]; o=list(t[s[t].all(1)]); M=lambda a,b: mid[(a,b) if a<b else (b,a)]
    for tr in t[s[t].any(1)&~s[t].all(1)]:
        q=s[tr]; i=np.nonzero(q)[0][0] if q.sum()==1 else np.nonzero(~q)[0][0]; a,b,c_=tr[i],tr[(i+1)%3],tr[(i+2)%3]; x,y=M(a,b),M(a,c_)
        o+= [(a,x,y)] if q.sum()==1 else [(x,b,c_),(x,c_,y)]
    o=np.array(o); u=np.unique(o); r=-np.ones(len(P),int); r[u]=np.arange(len(u)); return (P[u],r[o])+tuple(b[u] for b in B)
def bloops(t,n):
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); b=e[~np.isin(e[:,0]*n+e[:,1],e[:,1]*n+e[:,0])]; nx=dict(map(tuple,b)); out=[]
    while nx:
        a=next(iter(nx)); l=[a]; c=nx.pop(a)
        while c!=a and c in nx: l.append(c); c=nx.pop(c)
        out.append(l)
    return out
def rim(p,t,W,thick=.0022,back=.014,only=None):
    """fold the edge of the cloth inwards so that it has a thickness"""
    C=Clay(p,t); n=C.normals(); P=[p]; T=[t]; WW=[W]; N=len(p)
    for l in bloops(t,len(p)):
        if len(l)<12 or (only and not only(p[l])): continue
        l=np.array(l); q=p[l]; m=n[l]; tan=np.roll(q,-1,0)-np.roll(q,1,0); tan/=np.linalg.norm(tan,axis=1,keepdims=True).clip(1e-9); inn=np.cross(m,tan); L=len(l)
        a=q-m*thick*.5-inn*thick*.35; b=q-m*thick; c=q-m*thick*1.05+inn*back; P+=[a,b,c]; WW+=[W[l]]*3; R=[l,np.arange(L)+N,np.arange(L)+N+L,np.arange(L)+N+2*L]; N+=3*L
        for x,y in zip(R[:-1],R[1:]): T+= [np.c_[x,y,np.roll(x,-1)],np.c_[np.roll(x,-1),y,np.roll(y,-1)]]
    T=np.concatenate(T); return np.concatenate(P),T,np.concatenate(WW)
def sim(name,p,t,pin,colliders,shrink,frames=45,mass=.3,bend=.5,tens=15,quality=7,gap=.003,air=1.,grav=1.):
    """p in game space; pin 0..1; shrink < 0: the cloth is larger than the body under it"""
    t0=time.time(); s=bpy.context.scene; s.use_gravity=True; s.gravity=(0,0,-9.81*grav)
    for i,(q,tt) in enumerate(colliders):
        c=mk(f'{name}_c{i}',g2b(q),tt); m=c.modifiers.new('c','COLLISION'); c.collision.thickness_outer=gap; c.collision.thickness_inner=.02; c.collision.cloth_friction=14; c.collision.damping=.4
    o=mk(name,g2b(p),t); g=o.vertex_groups.new(name='pin'); gs=o.vertex_groups.new(name='grow')
    for b in range(1,21): i=np.nonzero(np.round(pin*20)==b)[0]; len(i) and g.add(i.tolist(),b/20,'REPLACE')
    if np.ndim(shrink): 
        lo=shrink.min(); k=shrink/lo
        for b in range(0,21): i=np.nonzero(np.round(k*20)==b)[0]; len(i) and gs.add(i.tolist(),b/20,'REPLACE')
    m=o.modifiers.new('cl','CLOTH'); c=m.settings; c.quality=quality; c.mass=mass; c.tension_stiffness=tens; c.compression_stiffness=tens; c.shear_stiffness=tens*.4; c.bending_stiffness=bend; c.tension_damping=8; c.compression_damping=8; c.bending_damping=.6; c.air_damping=air; c.vertex_group_mass='pin'; c.pin_stiffness=1.
    if np.ndim(shrink): c.vertex_group_shrink='grow'; c.shrink_min=0; c.shrink_max=float(lo)
    else: c.shrink_min=shrink
    k=m.collision_settings; k.use_collision=True; k.collision_quality=3; k.distance_min=gap; k.use_self_collision=True; k.self_distance_min=.0025; k.self_friction=6
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames; s.frame_start=1; s.frame_end=frames
    for f in range(1,frames+1): s.frame_set(f)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); a=np.empty(len(p)*3,np.float32); e.data.vertices.foreach_get('co',a); q=b2g(a); print('SIM',name,len(p),'moved',np.linalg.norm(q-p,axis=1).mean().round(4),np.linalg.norm(q-p,axis=1).max().round(3),'%.0fs'%(time.time()-t0),np.isfinite(q).all()); sys.stdout.flush()
    for x in list(s.objects):
        if x.name.startswith(name): bpy.data.objects.remove(x)
    return q
def full(W,names):
    F=np.zeros((len(W),len(BONES))); al={'top':'head','tipL':'handL','tipR':'handR'}
    for i,n in enumerate(names): F[:,BI[al.get(n,n)]]+=W[:,i]
    return F
