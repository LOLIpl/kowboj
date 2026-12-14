"""leather gauntlet gloves from the scanned-looking hand; right hand, mirrored for the left"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; from sculpt import *; from pack import *
OUT='C:/Users/tojac/Desktop/strona/assets/models/'
d=np.load(SP+'/hand_src.npz'); q=d['q']; t=d['t']
F=[[(.1300,.7986,.4121),(.1495,.7795,.4196),(.1600,.7602,.4198),(.1675,.7395,.4178)],[(.1135,.7855,.4215),(.1287,.7570,.4311),(.1373,.7370,.4320),(.1438,.7163,.432)],[(.0925,.7815,.4200),(.0997,.7530,.4295),(.1070,.7320,.4275),(.1122,.7108,.4265)],[(.0662,.7785,.4145),(.0640,.7640,.4190),(.0624,.7425,.4232),(.0636,.7195,.4252)]]
TH=[(.1155,.8400,.3700),(.1500,.8270,.3690),(.1770,.8035,.3660)]; WR=(.062,.885,.368)
HX=[.052,.030,.008,-.013]; KY=[.816,.811,.815,.823]; LN=[.074,.081,.076,.060]; G=[]
for f in range(4): x=.030+HX[f]; G.append([(x,KY[f],.338),(x+HX[f]*.06,KY[f]-LN[f]*.46,.338),(x+HX[f]*.1,KY[f]-LN[f]*.76,.338),(x+HX[f]*.14,KY[f]-LN[f]*1.06,.338)])
GT=[(.060,.873,.318),(.092,.838,.312),(.108,.803,.311)]; GW=(.02,.905,.318)
# the hand as one rigid piece (least squares over wrist, knuckles and the root of the thumb)
A=np.array([WR]+[f[0] for f in F]+[TH[0]]); B=np.array([GW]+[g[0] for g in G]+[GT[0]]); w=np.array([2,1.5,1.5,1.5,1.5,.5])[:,None]; a0=(A*w).sum(0)/w.sum(); b0=(B*w).sum(0)/w.sum(); U,S,Vt=np.linalg.svd(((A-a0)*w).T@(B-b0)); D=np.diag([1,1,np.sign(np.linalg.det(Vt.T@U.T))]); R=Vt.T@D@U.T; sc=1.02
H=lambda v:(np.asarray(v)-a0)@R.T*sc+b0
print('fit err',np.linalg.norm(H(A)-B,axis=1).round(4)); q=H(q); F=[H(f) for f in F]; TH=H(TH); WR=H(WR)
C=Clay(q,t)
# weights by distance to the bones while the fingers are still spread
def seg(p,a,b): v=b-a; s=np.clip(((p-a)@v)/(v@v),0,1); return np.linalg.norm(p-a-s[:,None]*v,axis=1)
names=['handR','thaR','thbR']+[f'f{f}{k}R' for f in range(4) for k in 'abc']; E=[]
palm=np.min([seg(q,WR,F[f][0]) for f in range(4)],axis=0)-0.006; E.append(palm); E.append(seg(q,TH[0],TH[1])); E.append(seg(q,TH[1],TH[2]))
for f in range(4):
    for k in range(3): E.append(seg(q,F[f][k],F[f][k+1]))
E=np.stack(E,1); W=np.exp(-((E-E.min(1,keepdims=True))/0.0022)); W/=W.sum(1,keepdims=True)
Cw=spread(C,W,np.ones(len(q)),14); W=Cw
def turn(u,v): u=u/np.linalg.norm(u); v=v/np.linalg.norm(v); c=u@v; k=np.cross(u,v); K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+K+K@K/(1+c)
out=W[:,0:1]*q; P=[(TH[0],TH[1],GT[0],GT[1]),(TH[1],TH[2],GT[1],GT[2])]+[(F[f][k],F[f][k+1],G[f][k],G[f][k+1]) for f in range(4) for k in range(3)]
for i,(a,b,c,e) in enumerate(P):
    a,b,c,e=[np.array(x,float) for x in (a,b,c,e)]; u=(b-a)/np.linalg.norm(b-a); k=np.linalg.norm(e-c)/np.linalg.norm(b-a); M=turn(b-a,e-c)@(np.eye(3)+(k-1)*np.outer(u,u)); out+=W[:,i+1:i+2]*((q-a)@M.T+c)
C.p=out; C.smooth(np.ones(len(q)),4,0.5); C.inflate(np.ones(len(q)),0.0014); C.smooth(np.ones(len(q)),10,0.5,-0.52)
# fingertips of a glove: blunt, seam on the side
def cap(p,t):
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); k=e[:,0]*len(p)+e[:,1]; kr=e[:,1]*len(p)+e[:,0]; b=e[~np.isin(k,kr)]; c=p[np.unique(b)].mean(0)+[0,.004,0]; print('boundary',len(b)); return np.r_[p,[c]],np.r_[t,np.c_[b[:,1],b[:,0],np.full(len(b),len(p))]]
pc,tc=cap(C.p,t); reset(); stage(); o=mk('g',g2b(pc),tc); m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=0.00085; m.use_smooth_shade=True; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='r'); p=b2g(co(o)); tt=tris(o); keep=p[:,1]>0; print('remesh',len(p))
C2=Clay(p,tt); C2.smooth(np.ones(len(p)),8,0.5,-0.53); W2=near(C.p,W,C2.p); p=C2.p; n=C2.normals()
# creases: three stitched ribs on the back, folds at the knuckles and round the thumb
def noise(x): return np.sin(x[:,0])*np.sin(x[:,1]*1.3+1.7*np.sin(x[:,0]*.7))*np.sin(x[:,2]*.9+x[:,0]*.4)
D=np.zeros(len(p))
for f in range(4):
    for k,s in ((1,1.0),(2,.8)):
        j=np.array(G[f][k]); r=np.linalg.norm((p-j)*[1.2,1,1],axis=1); D+=np.exp(-(r/0.011)**2)*(np.cos((p[:,1]-j[1])*2*np.pi/0.0042+noise(p*300)*.9)*0.00032*s)
D+=np.exp(-(((p-[.066,.858,.316])/[.020,.018,.02])**2).sum(1))*np.cos((p[:,0]*.75+p[:,1]*.66)*2*np.pi/0.0085+noise(p*140)*1.3)*0.0007
D+=np.exp(-((p[:,1]-.900)/.013)**2)*np.cos(p[:,1]*2*np.pi/0.0085+noise(p*90)*1.6)*0.0009
for x0 in (.046,.028,.010): D+=np.exp(-((p[:,0]-x0-(p[:,1]-.85)*(x0-.026)*6)/0.0011)**2)*np.clip((n[:,2]-.3)*3,0,1)*np.clip((p[:,1]-.828)/.006,0,1)*np.clip((.882-p[:,1])/.006,0,1)*0.0011
p=p+n*D[:,None]; setco(o,g2b(p)); hand_n=8200; decimate(o,hand_n); p=b2g(co(o)); tt=tris(o); W2=near(C2.p,W2,p); up=p[:,1]<0.935; m=up[tt].all(1); tt=tt[m]; u=np.unique(tt); r=-np.ones(len(p),int); r[u]=np.arange(len(u)); p=p[u]; W2=W2[u]; tt=r[tt]
# gauntlet: a flared cuff with its own thickness, split a little on the outside
n_a,rows=72,[]; c0=np.array([.0185,.916,.3155]); c1=np.array([.0085,1.004,.2958]); ax=(c1-c0)/np.linalg.norm(c1-c0); ex=np.array([1,0,0])-ax*ax[0]; ex/=np.linalg.norm(ex); ez=np.cross(ex,ax)
def cuff(v,a,inner):
    r=0.0335+0.0235*v**0.75+0.0016*np.sin(a*3+1.1)*v+0.0022*np.sin(a*2-.6+v*2)*v+0.0007*np.sin(v*21+np.sin(a*2)*1.5)*(1-v)-(0.0021 if inner else 0); rz=r*(0.90+0.06*v); top=v*(1+0.05*np.cos(a-np.pi/2)+0.025*np.sin(a*3))
    return c0+(c1-c0)*top+ex*np.cos(a)*r+ez*np.sin(a)*rz
for v in np.linspace(0,1,15): rows.append([cuff(v,a,False) for a in np.linspace(0,2*np.pi,n_a,False)])
rows.append([(cuff(1,a,False)*.5+cuff(1,a,True)*.5)+ax*.0011 for a in np.linspace(0,2*np.pi,n_a,False)])
for v in np.linspace(1,.25,9): rows.append([cuff(v,a,True) for a in np.linspace(0,2*np.pi,n_a,False)])
cp=np.array(rows).reshape(-1,3); ct=[]
for i in range(len(rows)-1):
    for j in range(n_a): a,b,c,e=i*n_a+j,i*n_a+(j+1)%n_a,(i+1)*n_a+j,(i+1)*n_a+(j+1)%n_a; ct+= [(a,c,b),(b,c,e)]
ct=np.array(ct); nn=Clay(cp,ct).normals(); cen=c0+np.outer((cp[:15*n_a]-c0)@ax,ax); 
if ((cp[:15*n_a]-cen)*nn[:15*n_a]).sum(1).mean()<0: ct=ct[:,::-1]
wc=np.zeros((len(cp),len(names)+1)); k=np.clip(((cp-c0)@ax)/.035,0,1); k=k*k*(3-2*k); wc[:,0]=(1-k)*.85; wc[:,-1]=1-wc[:,0]
W2=np.c_[W2,np.zeros(len(W2))]; k=np.clip((p[:,1]-.905)/.04,0,1); W2*=(1-k[:,None]); W2[:,-1]+=k
h=(p-c0)@ax; k=np.clip((p[:,1]-.893)/.016,0,1); rad=p-c0-np.outer(h,ax); rr=np.linalg.norm(rad,axis=1); lim=.0318; f=np.where(rr>lim,lim/rr.clip(1e-6),1); p=p-rad*((1-f)*k)[:,None]
P=np.concatenate([p,cp]); T=np.concatenate([tt,ct+len(p)]); WW=np.concatenate([W2,wc])
bones=[b for b in next(m for m in META if m['name']=='cow' and m['kind']=='bones')['bones']]; bones=[b if isinstance(b,str) else (b[0] if isinstance(b,list) else b['name']) for b in bones]; print(len(bones),bones[:12]); BI={b:i for i,b in enumerate(bones)}
full=np.zeros((2*len(P),len(bones)))
for i,nm in enumerate(names+['farmR']): full[:len(P),BI[nm]]+=WW[:,i]; full[len(P):,BI[nm[:-1]+'L']]+=WW[:,i]
P2=np.concatenate([P,P*[1,1,-1]]); T2=np.concatenate([T,T[:,::-1]+len(P)]); o=mk('gl',g2b(P2),T2); bpy.data.objects.remove(bpy.data.objects['g']); ao=bake_ao(o,.2); o.data.materials.clear(); o.data.materials.append(mat('l',(.25,.115,.045),.55))
pack(OUT+'rekawice.bin',P2,T2,full,ao); np.savez(SP+'/glove.npz',p=P2,t=T2,W=full,ao=ao)
c=(0.04,0.87,0.33); shot(SP+'/hg_a.png',(0.04,0.9,1.15),c,18,700,700); shot(SP+'/hg_b.png',(0.85,0.95,0.6),c,18,700,700); shot(SP+'/hg_c.png',(0.1,0.9,-0.45),c,18,700,700)
