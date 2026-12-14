import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from drape import *
ONLY=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['vest','boots','scarf']
d=np.load(SP+'/body.npz'); p=d['low']; t=d['lowt']; W=d['W']; names=list(d['names']); reset(); S=np.load(SP+'/w_shirt.npz')
J=lambda W,*n: W[:,[names.index(x) for x in n]].sum(1)
ss=lambda a,b,x: (lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1)); VZ=lambda y: .016+.088*ss(1.245,1.47,y)+.030*ss(1.06,.97,y)
hem=lambda q: .985-.035*ss(.03,.12,q[:,0])*ss(.12,.03,np.abs(q[:,2]))
def blank(amount,vox,it,pre=10):
    C=Clay(p,t); C.smooth(np.ones(len(p)),pre,.6)
    for _ in range(5): C.inflate(np.ones(len(p)),amount/5); C.smooth(np.ones(len(p)),2,.5)
    o=mk('bl',g2b(C.p),t); m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vox; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='r'); q=b2g(co(o)); tt=tris(o); bpy.data.objects.remove(o); C=Clay(q,tt); C.smooth(np.ones(len(q)),it,.6); return C.p,tt,near(p,W,q)
if 'vest' in ONLY:
    y=p[:,1]; arm=J(W,'uarmL','uarmR','farmL','farmR'); am=.0175+.012*np.exp(-((y-1.08)/.10)**2)*(1-np.clip(arm*2,0,1)); q,tt,w=blank(am,.0100,22,26); a=J(w,'uarmL','uarmR','farmL','farmR','handL','handR')
    q,tt,w,a=sub(q,tt,(q[:,1]>.90)&(q[:,1]<1.55)&~((a>.75)&(np.abs(q[:,2])>.215)),w,a); body=Solid(S['p'],S['t'])
    def par(q,w): yy=q[:,1]; return np.repeat([[0.,-1,0]],len(q),0),.012+.05*np.exp(-((yy-1.06)/.05)**2)+.05*noise(q*7,41),.012+.05*noise(q*7,42),.10*noise(q*6,43),np.clip((yy-1.46)/.02,0,1)
    ax,ea,eh,tw,pin=par(q,w); x=relax(q,tt,jit(q,tt,.0025) if 0 else q+Clay(q,tt).normals()*(.005*noise(q*18,44))[:,None],ax,ea,eh,pin,body,.0030,340,.06,tw=tw,g=.7e-5,label='vest 1')
    tt,x,q,w,a=split(tt,len(q),x,q,w,a); C=Clay(x,tt); C.smooth(np.ones(len(x)),2,.5); C0=Clay(q,tt); C0.smooth(np.ones(len(x)),2,.5); ax,ea,eh,tw,pin=par(q,w); x=relax(C0.p,tt,C.p,ax,ea,eh,pin,body,.0030,140,.05,tw=tw,g=.7e-5,label='vest 2')
    def cut(q,a):
        y,az=q[:,1],np.abs(q[:,2]); front=az-VZ(y)+2*np.clip(.03-q[:,0],0,1); neck=1 if 1 else np.sqrt(((q[:,0]+.004)/.083)**2+((y-1.515)/.066)**2+(q[:,2]/.088)**2)*.08-.08
        L=np.interp(y,[1.18,1.25,1.30,1.37,1.43,1.48],[.200,.186,.166,.150,.154,.160]); hole=L-az; sl=(.46-a)*.10+.5*ss(1.25,1.31,y); ring=1.486-.20*q[:,0]+.25*np.clip(az-.06,0,1)+6*np.clip(az-.088,0,1)**1.5-y; return np.minimum.reduce([front,ring,hole,y-hem(q),sl])
    x,tt,w,a=clip(x,tt,cut(x,a),w,a)
    # keep the biggest piece
    import collections
    nb=collections.defaultdict(list); [nb[i].append(j) or nb[j].append(i) for e in (tt[:,[0,1]],tt[:,[1,2]]) for i,j in e]; seen=np.zeros(len(x),int); c=0
    for i in range(len(x)):
        if seen[i]: continue
        c+=1; st=[i]; seen[i]=c
        while st:
            for j in nb[st.pop()]:
                if not seen[j]: seen[j]=c; st.append(j)
    bc=np.bincount(seen); print('pieces',bc[bc>50]); x,tt,w=sub(x,tt,seen==bc.argmax(),w)
    # the two fronts hang open a little and their edges curl
    y,az=x[:,1],np.abs(x[:,2]); e=np.exp(-np.clip(az-VZ(y),0,1)/.022)*(x[:,0]>.02); x=x+np.array([1.,0,0])*(e*(.0030+.0022*np.sin(y*47+np.sign(x[:,2])*1.3)))[:,None]; h=np.exp(-np.clip(y-hem(x),0,1)/.02); n=Clay(x,tt).normals(); x=x+n*(h*(.0030+.0030*np.sin(np.arctan2(x[:,2],x[:,0])*5+1)))[:,None]
    P,T,Wv=rim(x,tt,w,.0034,.007); np.savez(SP+'/w_vest.npz',p=P,t=T,W=Wv,n0=len(x))
def catmull(P,n):
    P=np.asarray(P,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); s=np.linspace(0,len(P)-3-1e-9,n); i=s.astype(int); f=(s-i)[:,None]; a,b,c,e=P[i],P[i+1],P[i+2],P[i+3]; return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-e)*f*f+(3*b-a-3*c+e)*f**3)
def grid(n,m,wrap=True,off=0):
    f=[]; 
    for i in range(n-1):
        for j in range(m if wrap else m-1): a,b=i*m+j,i*m+(j+1)%m; f+=[(a,b,a+m),(b,b+m,a+m)]
    return np.array(f)+off
def orient(P,T,c):
    n=Clay(P,T).normals(); return T if ((P-c)*n).sum()>0 else T[:,::-1]
if 'boots' in ONLY:
    Z0=.1145; N=64; SEC=[ # front x,y  back x,y  half width
     (.070,.432,-.082,.432,.0655),(.068,.395,-.083,.395,.0660),(.062,.34,-.081,.34,.0655),(.054,.28,-.074,.28,.0585),(.047,.225,-.064,.225,.0500),(.044,.18,-.056,.172,.0440),(.0455,.148,-.054,.130,.0410),(.052,.122,-.0590,.096,.0385),(.060,.105,-.0610,.066,.0370),(.072,.092,-.0520,.041,.0360),(.087,.080,-.0150,.034,.0365),(.104,.0685,.035,.0235,.0405),(.123,.0580,.080,.0135,.0455),(.143,.0500,.120,.0105,.0455),(.163,.0435,.152,.0115,.0385),(.181,.0380,.176,.0135,.0270),(.194,.0335,.192,.0160,.0140),(.2000,.0290,.1995,.0190,.0030)]
    R=catmull(SEC,96); ang=np.linspace(0,2*np.pi,N,False); c,s=np.cos(ang),np.sin(ang); P=[]
    for r in R:
        f=np.array(r[:2]); b=np.array(r[2:4]); m=(f+b)/2; h=(f-b)/2; low=np.clip((.16-m[1])/.06,0,1); ex=1-.30*low; cc=np.sign(c)*np.abs(c)**np.where(c<0,ex,1.); sw=np.sign(s)*np.abs(s)**np.where(c<0,ex,1+.10*low); tz=.004*np.clip((m[0]-.06)/.14,0,1)-.0035*np.exp(-((m[0]-.05)/.04)**2)*low
        P.append(np.c_[m[0]+h[0]*cc,m[1]+h[1]*cc,Z0+tz+sw*r[4]])
    P=np.concatenate(P); T=grid(len(R),N); e=(len(R)-1)*N; T=np.r_[T,np.c_[e+np.arange(N),e+(np.arange(N)+1)%N,np.full(N,len(P))]]; P=np.r_[P,[P[e:].mean(0)+[.0012,0,0]]]; T=orient(P,T,np.array([0,.2,Z0])); inner=Clay(P,T); inner.inflate(np.ones(len(P)),-.0022); so=Solid(inner.p,T); yy=P[:,1]; ankle=np.exp(-((yy-.150)/.032)**2)*(P[:,0]<.075); vamp=np.exp(-((P[:,0]-.112)/.020)**2)*(yy>.045)*(yy<.10)
    up=np.clip((.11-yy)/.03,0,1)[:,None]; ax=np.array([0.,-1,0])*(1-up)+np.array([.9,-.35,0])*up; ax/=np.linalg.norm(ax,axis=1,keepdims=True)
    ea=.004+.15*ankle+.085*vamp+.05*np.exp(-((yy-.24)/.05)**2)+.03*noise(P*9,51); pin=np.maximum(np.clip((yy-.385)/.03,0,1),np.clip((.034-yy)/.008,0,1)); x=relax(P,T,P+Clay(P,T).normals()*(.003*noise(P*26,52)*(1-pin))[:,None],ax,ea,.010+.04*noise(P*10,53),pin,so,.0004,320,.022,tw=.10*noise(P*8,54)+.05*ankle,g=.6e-5,label='boot')
    # scalloped mouth
    top=lambda q:.372+.034*(np.abs(q[:,0])/.066)**2; Ws=np.zeros((len(x),3)); k=ss(.150,.085,x[:,1]+.20*np.clip(x[:,0]-.03,0,1)); to=ss(.100,.135,x[:,0])*(x[:,1]<.09); Ws[:,0]=1-k; Ws[:,1]=k*(1-to); Ws[:,2]=k*to
    x,T,Ws=clip(x,T,top(x)-x[:,1],Ws); x,T,Ws=rim(x,T,Ws,.0036,.030,only=lambda l:l[:,1].mean()>.3); nU=len(x)
    # welt and sole: one closed slab under the upper, then the stacked heel
    B=R[R[:,2].argmin():]; B=B[np.argsort(B[:,2])]; B=B[B[:,3]<.045]; xs=np.linspace(-.064,.2045,70); yb=np.interp(xs,B[:,2],B[:,3]); yb[xs<-.045]=.039; yb=np.convolve(np.pad(yb,4,'edge'),np.ones(9)/9,'valid'); hw=np.interp(xs,np.r_[-.066,B[:,2]],np.r_[.02,B[:,4]]); 
    hw=np.where(xs<-.02,.0375*np.sqrt(np.clip(1-((-.02-xs)/.0455)**2,0,1)),np.interp(xs,[-.02,.02,.05,.09,.125,.155,.178,.194,.2045],[.0375,.0345,.0385,.0480,.0485,.0425,.0310,.0180,.0005])); cz=Z0+.004*np.clip((xs-.06)/.14,0,1)
    def slab(xs,yt,yl,hw,cz,m=9):
        v=np.linspace(-1,1,m); up=np.array([[a,y+.0006*(1-e*e),c+e*h] for a,y,h,c in zip(xs,yt,hw,cz) for e in v]); dn=np.array([[a,y,c+e*h*.975] for a,y,h,c in zip(xs,yl,hw,cz) for e in v]); n=len(xs); md=(up+dn)/2; i=np.arange(n*m).reshape(n,m); lp=np.concatenate([i[:,0],i[-1,1:],i[::-1,-1][1:],i[0,::-1][1:-1]]); P=np.concatenate([up,dn,md[lp]+0]); L=len(lp); o=md.mean(0); P[2*n*m:]+= (lambda q:q/np.linalg.norm(q,axis=1,keepdims=True).clip(1e-6)*.0012)((md[lp]-o)*[1,0,1]); A=lp; M=np.arange(L)+2*n*m; D=lp+n*m; F=[grid(n,m,False),grid(n,m,False,n*m)[:,::-1]]
        for a,b in ((A,M),(M,D)): F+=[np.c_[a,np.roll(a,-1),b],np.c_[np.roll(a,-1),np.roll(b,-1),b]]
        F=np.concatenate(F); bm=mk('sl',g2b(P),F); import bmesh; b=bmesh.new(); b.from_mesh(bm.data); bmesh.ops.recalc_face_normals(b,faces=b.faces); bmesh.ops.triangulate(b,faces=b.faces); b.to_mesh(bm.data); b.free(); P=b2g(co(bm)); F=tris(bm); bpy.data.objects.remove(bm); return P,F
    s1,f1=slab(xs,yb+.0015,yb-.0065,hw,cz); hx=np.linspace(0,1,22); H=[]; hp=[]; hf=[]
    for k,(yt,yl) in enumerate([(.034,.0075),(.0070,-.0005)]):
        f=lambda y:(1-y/.034); xt=-.0655+hx*.067; e=lambda y,x0: None
        g0,g1=f(yt),f(max(yl,0)); bx=lambda u,g:(-.0645+.0110*g)+u*(.0655-.018*g); hwid=lambda u,g:(.0365-.0055*g)*np.sqrt(np.clip(1-np.clip((.45-u)/.47,0,1)**2,0,1)); m=9; v=np.linspace(-1,1,m); q,ff=slab(bx(hx,0),np.full(22,yt),np.full(22,yl),hwid(hx,0),np.full(22,Z0)); gg=np.clip(1-q[:,1]/.034,0,1); u=(q[:,0]+.0645)/.0655; q[:,0]=bx(u,gg); q[:,2]=Z0+(q[:,2]-Z0)*(1-.15*gg); hf.append(ff+sum(len(z) for z in hp)); hp.append(q)
    hp=np.concatenate(hp); hf=np.concatenate(hf); P=np.concatenate([x,s1,hp]); T=np.concatenate([T,f1+len(x),hf+len(x)+len(s1)]); k2=ss(.100,.135,s1[:,0]); Ws=np.concatenate([Ws,np.c_[0*k2,1-k2,k2],np.tile([0.,1,0],(len(hp),1))]); tag=np.r_[np.zeros(len(x)),np.full(len(s1),1),np.full(len(hp),2)]; tag[nU-0:nU]=0
    np.savez(SP+'/w_boot.npz',p=P,t=T,W=Ws,tag=tag); print('boot',len(P),P.min(0).round(3),P.max(0).round(3))
if 'scarf' in ONLY:
    V=np.load(SP+'/w_vest.npz'); HH=np.load(SP+'/head_low.npz'); sh=Solid(np.r_[S['p'],V['p'][:int(V['n0'])]],np.r_[S['t'],V['t'][(V['t']<int(V['n0'])).all(1)]+len(S['p'])])
    n,m=110,40; a=np.linspace(0,2*np.pi,n,False); b=np.linspace(0,2*np.pi,m,False); A,Bb=np.meshgrid(a,b,indexing='ij'); cx,cy=.004,1.500; ca,sa=np.cos(A),np.sin(A); fr=np.clip(ca,0,1)**2; rad=.0165+.0035*fr+.0018*np.sin(A*2+1); fold=.0030*np.sin(Bb*3+A*2.0+1.2*np.sin(A*3))+.0018*np.sin(Bb*5-A*3+.7*np.sin(A*2+1))+.0012*np.sin(Bb*8+A*5); r=rad+fold; k=noise(np.c_[(ca*.06*18).ravel(),(sa*.06*18).ravel(),Bb.ravel()*.8],61).reshape(A.shape)*.005
    R0=.0660+.004*ca; hh=r*1.25*np.sin(Bb); rr=R0+(r*.85+k)*np.cos(Bb); P=np.stack([cx+rr*ca,cy-.30*(rr*ca)+hh-.010*fr+.004*np.sin(A*2+.5),rr*sa*1.0],-1).reshape(-1,3); T=grid(n,m); T=np.concatenate([T,np.array([f for j in range(m) for f in (((n-1)*m+j,(n-1)*m+(j+1)%m,j),((n-1)*m+(j+1)%m,(j+1)%m,j))])]); T=orient(P,T,P.mean(0)*[0,1,0]+[cx,0,0]) if 0 else T; n_=Clay(P,T).normals(); cen=np.stack([cx+R0*ca,cy-.3*R0*ca,R0*sa],-1).reshape(-1,3); T=T if ((P-cen)*n_).sum()>0 else T[:,::-1]
    # the triangle that hangs on the chest
    nu,nv=61,45; u=np.linspace(-1,1,nu); v=np.linspace(0,1,nv); Vv,U=np.meshgrid(v,u,indexing='ij'); w=.094*(1-Vv)**.85+.0015; z=U*w; yy=1.492-.030*(U*U)*(1-Vv)*-1-.150*Vv; yy=1.488+.016*U*U*(1-Vv)-.162*Vv; q=np.stack([0*z+.2,yy,z],-1).reshape(-1,3); front=sh.p[(sh.p[:,0]>0)]; fk=KDTree(len(front)); [fk.insert((0,f[1],f[2]),i) for i,f in enumerate(front)]; fk.balance()
    for i,s in enumerate(q): l=fk.find_n((0,s[1],s[2]),6); q[i,0]=max(front[j][0] for _,j,_ in l)+.006
    q[:,0]=np.maximum(q[:,0],(cx+np.sqrt(np.clip(.078**2-q[:,2]**2,0,1)))*(q[:,1]>1.46)); tq=grid(nv,nu,False); k=np.clip((.11-Vv.ravel())/.11,0,1); ph=np.arctan2(q[:,2],.062); q=q*(1-k)[:,None]+np.c_[cx+.070*np.cos(ph),cy-.30*.07*np.cos(ph)+.002-.004*k*0,.070*np.sin(ph)]*k[:,None]; nq=Clay(q,tq).normals(); tq=tq if nq[:,0].sum()>0 else tq[:,::-1]; C=Clay(q,tq); C.smooth(np.ones(len(q)),3,.5); q=C.p; pin=np.clip((.10-Vv.ravel())/.08,0,1); x=relax(q,tq,q+C.normals()*(.007*noise(q*[10,10,30],62)*(1-pin))[:,None],np.repeat([[0.,-1,0]],len(q),0),.05+.08*noise(q*[14,14,14],64),.085+.10*noise(q*[10,10,22],65),pin,sh,.0035,340,.034,tw=.16*noise(q*9,63),g=1.0e-5,tether=.001,label='bib')
    x,tq,w0=rim(x,tq,np.zeros((len(x),1)),.0016,.008); P2=np.concatenate([P,x]); T2=np.concatenate([T,tq+len(P)]); lo=ss(1.485,1.43,P2[:,1])*(np.arange(len(P2))>=len(P)); np.savez(SP+'/w_scarf.npz',p=P2,t=T2,W=np.c_[1-lo,lo],n0=len(P))
stage(); C_={'w_shirt':(.46,.40,.29),'w_jeans':(.035,.06,.12),'w_vest':(.10,.055,.03),'w_boot':(.14,.06,.03),'w_scarf':(.35,.03,.025),'head_low':(.42,.235,.155),'glove':(.30,.15,.065)}
for n,c in C_.items():
    a=np.load(SP+f'/{n}.npz'); q=a['p']; tt=a['t']
    if n=='w_boot': q=np.r_[q,q*[1,1,-1]]; tt=np.r_[tt,tt[:,::-1]+len(a['p'])]
    o=mk(n,g2b(q),tt); o.data.materials.append(mat(n,c,.5 if n in('w_vest','w_boot','head_low','glove') else .9))
shot(SP+'/w2_a.png',(3.6,1.2,1.2),(0,.92,0),29,700,1000); shot(SP+'/w2_b.png',(.4,1.2,3.8),(0,.92,0),29,700,1000); shot(SP+'/w2_c.png',(-3.2,1.2,-2),(0,.92,0),29,700,1000); shot(SP+'/w2_d.png',(1.6,1.45,.6),(0,1.36,0),27,700,700); shot(SP+'/w2_e.png',(.7,.4,1.0),(.04,.2,.06),30,700,700); shot(SP+'/w2_f.png',(1.1,.1,.35),(.04,.15,.05),25,700,700)
