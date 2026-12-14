"""position based cloth in numpy, coarse folds first, then finer ones; the cloth is longer than the limb inside it, so it buckles the way a sleeve does"""
from cloth import *
def noise(x,s=0):
    rs=np.random.RandomState(s); g=rs.rand(64,64,64); i=np.floor(x).astype(int); f=x-i; f=f*f*(3-2*f); o=np.zeros(len(x))
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o+=g[(i[:,0]+a)&63,(i[:,1]+b)&63,(i[:,2]+c)&63]*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return o-.5
class Solid:
    def __init__(s,p,t): s.p=p; s.n=Clay(p,t).normals(); s.kd=KDTree(len(p)); [s.kd.insert(q,i) for i,q in enumerate(p)]; s.kd.balance()
    def near(s,q): return np.array([s.kd.find(x)[1] for x in q])
def split(t,n,*A):
    """1 -> 4 triangles; attributes are averaged along the edges"""
    e=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1); u,inv=np.unique(e[:,0]*n+e[:,1],return_inverse=True); a,b=u//n,u%n; m=inv.reshape(3,-1).T+n; T=np.concatenate([np.c_[t[:,0],m[:,0],m[:,2]],np.c_[m[:,0],t[:,1],m[:,1]],np.c_[m[:,2],m[:,1],t[:,2]],m]); return (T,)+tuple(np.r_[x,(x[a]+x[b])/2] for x in A)
def relax(p0,t,x,axis,ea,eh,pin,solid,gap,it,kb,g=1.1e-5,tw=0.,damp=.90,every=8,label='',tether=.0022,fric=.22):
    """p0: cut (rest shape); x: start; axis: fibre direction per vertex; ea, eh: extra length along and across it; pin 0..1 keeps the start position"""
    t0=time.time(); n=len(p0); C=Clay(p0,t); k=C.a<C.b; i,j=C.a[k],C.b[k]; d=p0[j]-p0[i]; L=np.linalg.norm(d,axis=1); u=d/L[:,None]; ax=axis[i]+axis[j]; ax/=np.linalg.norm(ax,axis=1,keepdims=True).clip(1e-9)
    nr=C.normals(); nn=nr[i]+nr[j]; nn/=np.linalg.norm(nn,axis=1,keepdims=True).clip(1e-9); hp=np.cross(nn,ax); c,s=(u*ax).sum(1),(u*hp).sum(1); A,H,Tw=[(v[i]+v[j])/2 if np.ndim(v) else v for v in (ea,eh,tw)]; R=L*np.sqrt(((1+A)*c)**2+((1+H)*s+Tw*c)**2+np.clip(1-c*c-s*s,0,1)); deg=C.deg[:,None]
    x=x.copy(); v=np.zeros_like(x); home=x.copy(); free=(1-pin)[:,None]; off=gap
    for q in range(it):
        old=x.copy(); x=x+v*damp; x[:,1]-=g
        for _ in range(3):
            e=x[j]-x[i]; l=np.linalg.norm(e,axis=1).clip(1e-9); f=(e*((l-R)/l*.5)[:,None])*np.where(l>R,1.,.75)[:,None]; D=np.stack([np.bincount(i,weights=f[:,z],minlength=n)-np.bincount(j,weights=f[:,z],minlength=n) for z in range(3)],1); x+=D/deg*1.7
        for _ in range(3): c_=C.lap(x)-x; x-=(C.lap(c_)-c_)*kb
        if q%every==0: at=solid.near(x); bp,bn=solid.p[at],solid.n[at]
        h=((x-bp)*bn).sum(1); o=np.maximum(off-h,0); x+=bn*o[:,None]; hit=o>0
        x=home+(x-home)*free*(1-tether); m=x-old; mt=m-bn*(m*bn).sum(1)[:,None]; x=x-mt*(fric*hit)[:,None]; v=x-old; v[hit]*=.2
    print('RELAX',label,n,'moved',np.linalg.norm(x-home,axis=1).mean().round(4),np.linalg.norm(x-home,axis=1).max().round(4),'%.0fs'%(time.time()-t0),np.isfinite(x).all()); sys.stdout.flush(); return x
