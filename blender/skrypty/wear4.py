"""layers fitted into one another, then written for the game"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from drape import *
OUT='C:/Users/tojac/Desktop/strona/assets/models/'; reset(); d=np.load(SP+'/body.npz'); names=list(d['names']); ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1)); L=lambda n:dict(np.load(SP+f'/{n}.npz'))
shirt,jeans,vest,boot,scarf,glove,body=[L(n) for n in ('w_shirt','w_jeans','w_vest','w_boot','w_scarf','glove','body')]
def radial(P,o,u,ex,ez,hs,na,keep):
    """largest / smallest radius of a tube by height and angle"""
    r=P-o; h=r@u; a=np.arctan2(r@ez,r@ex); R=np.hypot(r@ex,r@ez); i=np.clip(((h-hs[0])/(hs[1]-hs[0])).round().astype(int),0,len(hs)-1); j=((a+np.pi)/(2*np.pi)*na).astype(int)%na; T=np.full((len(hs),na),np.nan)
    for x,y,v in zip(i[keep],j[keep],R[keep]): T[x,y]=np.nanmin([T[x,y],v])
    for _ in range(12):
        m=np.isnan(T); 
        if not m.any(): break
        import warnings; warnings.simplefilter('ignore'); T[m]=np.nanmean(np.stack([np.roll(T,1,1),np.roll(T,-1,1),np.roll(T,1,0),np.roll(T,-1,0)]),0)[m]
    return T
def inside(P,T,o,u,ex,ez,hs,na,gap,f):
    """push points inside the tube where f = 1"""
    r=P-o; h=r@u; x,z=r@ex,r@ez; a=np.arctan2(z,x); R=np.hypot(x,z); fi=np.clip((h-hs[0])/(hs[1]-hs[0]),0,len(hs)-1.001); fa=((a+np.pi)/(2*np.pi)*na-.5)%na; i=fi.astype(int); j=fa.astype(int); u1=fi-i; v1=fa-j; g=lambda a,b:T[np.minimum(a,len(hs)-1),b%na]; lim=(g(i,j)*(1-v1)+g(i,j+1)*v1)*(1-u1)+(g(i+1,j)*(1-v1)+g(i+1,j+1)*v1)*u1-gap; k=np.where(R>lim*.80,(lim*.80+(lim*.20)*(1-np.exp(-np.clip(R-lim*.80,0,1)/(lim*.20))))/R.clip(1e-6),1); k=1+(k-1)*f; return P+(ex*(x*(k-1))[:,None]+ez*(z*(k-1))[:,None])
E=np.eye(3)
# legs into the boots
P=jeans['p']; hs=np.arange(.24,.44,.008); c=np.array([-.008,0,.114])
T=radial(boot['p'][boot['tag']==0],c,E[1],E[0],E[2],hs,48,(boot['p'][boot['tag']==0][:,1]>.23))
for s in (1,-1):
    m=P[:,2]*s>0; q=P[m]*[1,1,s]; top=.372+.034*(np.abs(q[:,0])/.066)**2; q=inside(q,T,c,E[1],E[0],E[2],hs,48,.0035,ss(.030,-.004,q[:,1]-top)); P[m]=q*[1,1,s]
jeans['p']=P
# sleeves into the gauntlets
c0=np.array([.0185,.916,.3155]); c1=np.array([.0085,1.004,.2958]); u=(c1-c0)/np.linalg.norm(c1-c0); ex=E[0]-u*u[0]; ex/=np.linalg.norm(ex); ez=np.cross(ex,u); G=glove['p']; G=G[(G[:,2]>0)&(G[:,1]>.925)]; hs=np.arange(.012,.092,.008); r=G-c0; T=radial(G,c0,u,ex,ez,hs,40,np.hypot(r@ex,r@ez)>.030)
P=shirt['p']; 
for s in (1,-1):
    m=(P[:,2]*s>.2)&(shirt['a']>.3); q=P[m]*[1,1,s]; h=(q-c0)@u; q=inside(q,T,c0,u,ex,ez,hs,40,.0045,ss(.112,.080,h)); P[m]=q*[1,1,s]
# shirt into the trousers
hs=np.arange(.93,1.035,.008); J=jeans['p']; T=radial(J,np.array([.02,0,0]),E[1],E[0],E[2],hs,72,J[:,1]>.92); ar=(np.abs(P[:,2])>.2)&(shirt['a']>.3); P=inside(P,T,np.array([.02,0,0]),E[1],E[0],E[2],hs,72,.0045,ss(1.030,1.008,P[:,1])*~ar); shirt['p']=P
def out(n,p,t,F,tag,target,dist=.12,crease=False):
    o=mk(n,g2b(p),t); 
    if target<len(p): decimate(o,target)
    q=b2g(co(o)); tt=tris(o); 
    if len(q)!=len(p): F=near(p,F,q); tag=tag[np.array(KDN(p,q))]
    res=dict(p=q,t=tt,W=F,tag=tag); bpy.data.objects.remove(o); return res
def KDN(p,q): k=KDTree(len(p)); [k.insert(x,i) for i,x in enumerate(p)]; k.balance(); return [k.find(x)[1] for x in q]
R={}
F=full(shirt['W'],names); 
p_,t_,F,a_=clip(shirt['p'],shirt['t'],shirt['p'][:,1]-.972+np.where((np.abs(shirt['p'][:,2])>.2)&(shirt['a']>.3),1,0),F,shirt['a']); p_,t_,F,a_=clip(p_,t_,np.where((np.abs(p_[:,2])>.2)&(a_>.3),.095-(((p_*[1,1,0]+np.c_[0*p_[:,:2],np.abs(p_[:,2])])-c0)@u)*-1-.10,1),F,a_) if 0 else (p_,t_,F,a_)
# collar: a standing band with a soft fold
na=96; A=np.linspace(.10,2*np.pi-.10,na); rows=[]; ca,sa=np.cos(A),np.sin(A)
for h,dr in [(-.010,.0035),(0,.0010),(.010,0),(.020,.0004),(.030,.0016),(.0325,.0008),(.0318,-.0016),(.028,-.0030),(.012,-.0034),(-.006,-.0030)]: w=1+.02*np.sin(A*3+h*60); rows.append(np.c_[.004+(.0655+dr)*ca*w,1.492-.17*(.0655*ca)+h+.0015*np.sin(A*4+1),(.0640+dr)*sa*w])
cp=np.concatenate(rows); ct=[]; nr=len(rows)
for i in range(nr-1):
    for j in range(na-1): a,b=i*na+j,i*na+j+1; ct+=[(a,b,a+na),(b,b+na,a+na)]
ct=np.array(ct); n=Clay(cp,ct).normals()[:4*na]; ct=ct if (n*(cp[:4*na]-[.004,1.5,0])*[1,0,1]).sum()>0 else ct[:,::-1]; cF=np.zeros((len(cp),len(BONES))); k=ss(1.488,1.530,cp[:,1]+.17*cp[:,0]); cF[:,BI['neck']]=.35+.5*k; cF[:,BI['chest']]=1-cF[:,BI['neck']]
g=out('s',p_,t_,F,np.clip(a_*2,0,1).round().astype(int),13500); R['koszula']=dict(p=np.r_[g['p'],cp],t=np.r_[g['t'],ct+len(g['p'])],W=np.r_[g['W'],cF],tag=np.r_[g['tag'],np.full(len(cp),2)])
R['dzinsy']=out('j',jeans['p'],jeans['t'],full(jeans['W'],names),np.zeros(len(jeans['p']),int),13000)
R['kamizelka']=out('v',vest['p'],vest['t'],full(vest['W'],names),np.r_[np.zeros(int(vest['n0'])),np.ones(len(vest['p'])-int(vest['n0']))].astype(int),10500)
def two(p,t,W,bn,tag): # right -> both sides
    F=np.zeros((2*len(p),len(BONES)))
    for i,b in enumerate(bn): F[:len(p),BI[b+'R']]+=W[:,i]; F[len(p):,BI[b+'L']]+=W[:,i]
    return np.r_[p,p*[1,1,-1]],np.r_[t,t[:,::-1]+len(p)],F,np.r_[tag,tag]
R['buty']=dict(zip('ptW',two(boot['p'],boot['t'],boot['W'],['shin','foot','toe'],boot['tag'])[:3]),tag=np.r_[boot['tag'],boot['tag']].astype(int))
F=np.zeros((len(scarf['p']),len(BONES))); F[:,BI['neck']]=scarf['W'][:,0]*.7; F[:,BI['chest']]=1-F[:,BI['neck']]; R['chusta']=dict(p=scarf['p'],t=scarf['t'],W=F,tag=(np.arange(len(F))>=int(scarf['n0'])).astype(int))
h=L('head_low'); R['glowa']=dict(p=h['p'],t=h['t'],W=h['W'],tag=np.zeros(len(h['p']),int)); R['rekawice']=dict(p=glove['p'],t=glove['t'],W=glove['W'],tag=np.zeros(len(glove['p']),int))
# ambient occlusion with everything in place
col={'koszula':(.46,.40,.29),'dzinsy':(.035,.06,.12),'kamizelka':(.10,.055,.03),'buty':(.14,.06,.03),'chusta':(.35,.03,.025),'glowa':(.42,.235,.155),'rekawice':(.30,.15,.065)}; O={}
for k,g in R.items(): O[k]=mk(k,g2b(g['p']),g['t'])
import pickle
for k,g in R.items(): g['ao']=bake_ao(O[k],.16 if k!='glowa' else .10); pack(OUT+k+'.bin',g['p'],g['t'],g['W'],g['ao'],g['tag'])
pickle.dump(R,open(SP+'/cowboy.pkl','wb')); stage()
for k,o in O.items(): o.data.materials.clear(); o.data.materials.append(mat(k,col[k],.5 if k in('kamizelka','buty','glowa','rekawice') else .9))
shot(SP+'/w2_a.png',(3.6,1.2,1.2),(0,.92,0),29,700,1000); shot(SP+'/w2_b.png',(.4,1.2,3.8),(0,.92,0),29,700,1000); shot(SP+'/w2_c.png',(-3.2,1.2,-2),(0,.92,0),29,700,1000); shot(SP+'/w2_d.png',(1.6,1.45,.6),(0,1.36,0),27,700,700); shot(SP+'/w2_e.png',(.7,.4,1.0),(.04,.2,.06),30,700,700); shot(SP+'/w2_f.png',(.3,1.15,1.6),(.02,1.0,.1),25,700,700)
