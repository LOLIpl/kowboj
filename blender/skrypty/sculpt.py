"""Brushes on numpy meshes, in game space (x forward, y up, z right); every stroke works on both sides at once."""
import numpy as np
class Clay:
    def __init__(s,p,tri):
        s.p=np.asarray(p,dtype=np.float64).reshape(-1,3).copy(); s.t=np.asarray(tri,dtype=np.int64).reshape(-1,3); s.n0=len(s.p)
        e=np.concatenate([s.t[:,[0,1]],s.t[:,[1,2]],s.t[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); k=np.unique(e[:,0]*s.n0+e[:,1]); s.a=k//s.n0; s.b=k%s.n0
        s.deg=np.bincount(s.a,minlength=s.n0).clip(1)
    def normals(s):
        p,t=s.p,s.t; f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); n=np.zeros_like(p)
        for k in range(3):
            for c in range(3): n[:,c]+=np.bincount(t[:,k],weights=f[:,c],minlength=s.n0)
        return n/np.linalg.norm(n,axis=1,keepdims=True).clip(1e-12)
    def lap(s,q):
        q=q if q.ndim==2 else q[:,None]; return np.stack([np.bincount(s.a,weights=q[s.b,c],minlength=s.n0) for c in range(q.shape[1])],1)/s.deg[:,None]
    def w(s,c,r):
        q=s.p.copy(); q[:,2]=np.abs(q[:,2]) if c[2]>=0 else q[:,2]; r=np.broadcast_to(np.asarray(r,float),3); return np.exp(-(((q-np.asarray(c))/r)**2).sum(1))
    def line(s,pts,sig,flat=True,taper=0.18):
        """weight around a polyline; flat: distance measured on the side view only (x, y)"""
        q=s.p.copy(); q[:,2]=np.abs(q[:,2]); P=np.asarray(pts,float); d=2 if flat else 3; q=q[:,:d]; P=P[:,:d]; best=np.full(len(q),9.); at=np.zeros(len(q)); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
        for i in range(len(P)-1):
            v=P[i+1]-P[i]; t=np.clip(((q-P[i])@v)/(v@v),0,1); e=np.linalg.norm(q-P[i]-t[:,None]*v,axis=1); m=e<best; best[m]=e[m]; at[m]=(L[i]+t[m]*np.linalg.norm(v))/L[-1]
        return np.exp(-(best/sig)**2)*np.clip(np.minimum(at,1-at)/taper+0.25,0,1)
    def inflate(s,w,amt,outer=False):
        n=s.normals(); w=w*(np.clip(np.abs(n[:,2])*1.6-0.15,0,1) if outer else 1); s.p+=n*(w*amt)[:,None]
    def move(s,w,d):
        d=np.asarray(d,float); m=np.repeat(d[None],len(s.p),0); m[:,2]*=np.sign(s.p[:,2])*np.clip(np.abs(s.p[:,2])/0.006,0,1); s.p+=m*w[:,None]
    def smooth(s,w,it,lam=0.6,mu=None):
        w=np.clip(w,0,1)[:,None]
        for _ in range(it):
            s.p+=(s.lap(s.p)-s.p)*w*lam
            if mu: s.p+=(s.lap(s.p)-s.p)*w*mu
def spread(clay,W,w,it):
    """diffuse skin weights (dense n x bones) over the surface where w is high"""
    w=np.clip(w,0,1)[:,None]
    for _ in range(it): W=W+(clay.lap(W)-W)*w*0.8
    return W/W.sum(1,keepdims=True)
