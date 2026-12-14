import sys,os,re; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; from sculpt import *; import bmesh
from mathutils.kdtree import KDTree
A=np.array([0.93,1.97]); E=np.array([1.40,1.535]); HL=np.linalg.norm(E-A); U=(E-A)/HL; V=np.array([-U[1],U[0]]); 
if V[1]<0: V=-V
hp=lambda t,v,z: (*(A+U*HL*t+V*v),z)
d=np.load(SP+'/horse1.npz'); p=d['p']; tr=d['t']; W=d['W']
reset()
def dens(p,tr,fn):   # finer triangles where fn says so
    o=mk('t',g2b(p),tr); bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); m=fn(p); ed=[e for e in bm.edges if m[e.verts[0].index] and m[e.verts[1].index]]
    bmesh.ops.subdivide_edges(bm,edges=ed,cuts=1,use_grid_fill=True); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); r=b2g(co(o)),tris(o); bpy.data.objects.remove(o); return r
T=lambda p:((p[:,:2]-A)@U/HL)
p0=p.copy(); p,tr=dens(p,tr,lambda p:(T(p)>0.12)&(p[:,0]>1.0)); p,tr=dens(p,tr,lambda p:(T(p)>0.80)&(p[:,0]>1.2))
kd=KDTree(len(p0)); [kd.insert(q,i) for i,q in enumerate(p0)]; kd.balance(); Wn=np.zeros((len(p),W.shape[1]),np.float32)
for i,q in enumerate(p):
    for c,j,e in kd.find_n(q,3): Wn[i]+=W[j]/(e+1e-5)
W=Wn/Wn.sum(1,keepdims=True)
C=Clay(p,tr); w,L=C.w,C.line; n0=len(p)
def S(c,r,it,k=1.8): C.smooth(np.clip(w(c,r)*k,0,1),it)
# the old muzzle is wiped flat, then drawn again
S(hp(0.905,0.012,0.055),(0.05,0.05,0.05),260,3); S(hp(0.93,-0.034,0.06),(0.075,0.04,0.08),260,3); S(hp(1.0,-0.03,0.0),(0.05,0.05,0.09),200,3); S(hp(0.885,-0.085,0.0),(0.06,0.05,0.08),160,2)
S(hp(0.47,-0.01,0.085),(0.07,0.06,0.07),220,2); S((-0.52,0.82,0.2),(0.12,0.14,0.14),60)
tt=T(C.p)
# nostril: a comma-shaped opening with a raised wing above it
def nostril():
    q=C.p.copy(); sg=np.sign(q[:,2]); q[:,2]=np.abs(q[:,2]); c=np.array(hp(0.912,0.016,0.0)); n=C.normals(); n[:,2]*=np.where(sg==0,1,sg)
    a=(q[:,:2]-c[:2])@U; b=(q[:,:2]-c[:2])@V; side=np.clip(n[:,2]*2.5+0.35,0,1)*(q[:,2]>0.018)
    u=0.80*b-0.60*a; v=0.60*b+0.80*a; v=v+0.0055*np.clip(u/0.018,-1.3,1.3)**2          # u along the slit: wide below, narrow above, curved like a comma
    r=np.sqrt((u/0.0215)**2+(v/(0.0100-0.0028*np.clip(u/0.0215,-1,1)))**2); return r,u,v,side
r,u,v,side=nostril()
C.inflate(np.exp(-((r-1.9)/0.75)**2)*side,0.0042)
for k in range(6): r,u,v,side=nostril(); C.move(np.clip(1.10-r,0,1)**0.8*side,(-U[0]*0.0011,-U[1]*0.0011,-0.0034)); C.smooth(np.clip(np.exp(-((r-0.9)/0.7)**2),0,0.45),2)
# lips
LP=[hp(0.865,-0.052,0),hp(0.90,-0.044,0),hp(0.95,-0.037,0),hp(1.02,-0.032,0)]
lw=lambda s:L(LP,s,True,0.10)*np.clip((T(C.p)-0.855)*30,0,1)
C.inflate(L([hp(0.89,-0.030,0),hp(0.95,-0.018,0),hp(1.02,-0.012,0)],0.014),0.0035); C.inflate(L([hp(0.89,-0.066,0),hp(0.95,-0.058,0),hp(1.0,-0.050,0)],0.013),0.0030)
for _ in range(3): C.inflate(lw(0.0042),-0.0015); C.smooth(lw(0.010)*0.35,1)
C.inflate(w(hp(0.868,-0.052,0.055),(0.012,0.012,0.03)),-0.003)
C.inflate(np.exp(-(C.p[:,2]/0.006)**2)*w(hp(1.0,0.0,0.0),(0.05,0.035,0.02)),-0.0025)                              # philtrum
# eye: brow and lids stand out, hollow above
e=hp(0.315,0.045,0.085); S(hp(0.22,0.055,0.07),(0.03,0.03,0.05),30); C.inflate(w(hp(0.235,0.066,0.07),(0.026,0.022,0.05)),-0.0065,True)
C.inflate(L([hp(0.27,0.060,0),hp(0.31,0.078,0),hp(0.355,0.068,0)],0.012),0.0032,True); C.inflate(L([hp(0.285,0.026,0),hp(0.33,0.018,0),hp(0.37,0.030,0)],0.011),0.0014,True)
C.inflate(L([hp(0.40,0.002,0),hp(0.50,-0.004,0),hp(0.60,-0.006,0)],0.013),0.0028,True); S(hp(0.42,-0.015,0.085),(0.06,0.05,0.07),40)   # facial crest
C.inflate(L([hp(0.36,0.030,0),hp(0.50,0.020,0),hp(0.66,0.012,0),hp(0.80,0.018,0)],0.009),0.0016,True)                                               # facial vein / levator
C.smooth(np.clip((tt-0.1)*8,0,0.7),2)
np.savez(SP+'/horse2.npz',p=C.p,t=tr,W=W); print('verts',n0,'tris',len(tr))
stage(); clay=mat('clay',(0.45,0.40,0.36),0.45); o=mk('kon',g2b(C.p),tr); o.data.materials.append(clay); eye=mat('eye',(0.02,0.01,0.008),0.1)
for m in META:
    if m['kind']=='extra' and m['name'] in('horse_x0','horse_x1'): q=mk(m['name'],g2b(arr(m,'pos')),arr(m,'idx').reshape(-1,3)); q.data.materials.append(eye)
shot(SP+'/h3_a.png',(1.7,1.75,1.5),(1.17,1.75,0),24,900,800); shot(SP+'/h3_b.png',(1.75,1.55,0.8),(1.32,1.62,0),18,900,800); shot(SP+'/h3_c.png',(2.4,1.6,0.25),(1.2,1.72,0),24,900,800)
