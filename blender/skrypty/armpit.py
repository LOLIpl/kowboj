# Pachy: koszula przechodzi miekko z tulowia na ramie (klin), kamizelka prawie nie slucha ramienia.
import sys,os,pickle,json,heapq,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pack import pack
SP=os.path.dirname(os.path.abspath(__file__)); OUT='C:/Users/tojac/Desktop/strona/assets/models/'
R=pickle.load(open(SP+'/cowboy_bak.pkl','rb')); N=[b[0] for b in [m for m in json.load(open(SP+'/dump/meta.json')) if m['kind']=='bones' and m['name']=='cow'][0]['bones']]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
ARM={s:[i for i,b in enumerate(N) if b[-1]==s and (b.startswith(('uarm','farm','hand','th')) and not b.startswith('thigh') or b[0]=='f' and b[1].isdigit())] for s in 'LR'}; AL=ARM['L']+ARM['R']
g=R['koszula']; p=np.asarray(g['p'],float); t=np.asarray(g['t']); W=np.array(g['W'],float); tag=np.asarray(g['tag']); n=len(p)
adj=[[] for _ in range(n)]
for a,b,c in t:
    for u,v in((a,b),(b,c),(c,a)): L=float(np.linalg.norm(p[u]-p[v])); adj[u].append((v,L)); adj[v].append((u,L))
seam=[i for i in range(n) if tag[i]==1 and any(tag[v]==0 for v,_ in adj[i])]; d=np.full(n,9.); src=np.full(n,-1); H=[]
for i in seam: d[i]=0; src[i]=i; heapq.heappush(H,(0.,i))
while H:
    x,i=heapq.heappop(H)
    if x>d[i] or x>.30: continue
    for v,L in adj[i]:
        if x+L<d[v]: d[v]=x+L; src[v]=src[i]; heapq.heappush(H,(x+L,v))
sd=np.where(tag==1,d,-d); W2=W.copy(); q=np.nonzero((src>=0)&(d<.28)&(tag<2))[0]
chest=N.index('chest'); spine=N.index('spine')
for i in q:
    s='L' if p[i,2]<0 else 'R'; y=p[src[i],1]; low=1-ss(1.33,1.41,y)
    if low<=0: continue
    arm=np.zeros(W.shape[1]); arm[ARM[s]]=W[i,ARM[s]]; arm=arm/arm.sum() if arm.sum()>.2 else np.eye(W.shape[1])[N.index('uarm'+s)]
    tor=W[i].copy(); tor[AL]=0
    if tor.sum()<.25: h=ss(1.12,1.28,p[src[i],1]); tor[:]=0; tor[chest]=h; tor[spine]=1-h
    tor/=tor.sum(); a=ss(-.03,.17,sd[i]); W2[i]=(1-low)*W[i]+low*(a*arm+(1-a)*tor)
for _ in range(6): # wygladzenie przy szwie
    W3=W2.copy()
    for i in q: nb=[v for v,_ in adj[i]]; W3[i]=.5*W2[i]+.5*W2[nb].mean(0)
    W2=W3
g['W']=W2/W2.sum(1,keepdims=True)
ao=np.array(R['koszula']['ao'],float); k=ss(.28,.12,d)*(1-ss(1.36,1.44,p[:,1]))*(tag<2); print('ao',ao[k>.5].min(),ao[k>.5].mean()); R['koszula']['ao']=np.maximum(ao,.72*k) # AOFIX
g=R['kamizelka']; W=np.array(g['W'],float)
for s in 'LR':
    a=W[:,ARM[s]].sum(1); W[:,ARM[s]]*=(.10+.55*ss(1.28,1.40,np.asarray(g['p'])[:,1]))[:,None]; W[:,N.index('clav'+s)]+=a*.25*ss(1.30,1.42,np.asarray(g['p'])[:,1])
bad=W.sum(1)<.15; W[bad,chest]+=.5; W/=W.sum(1,keepdims=True); t=np.asarray(g['t']); e=np.unique(np.sort(np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]],axis=1),axis=0); dg=np.bincount(e.ravel(),minlength=len(W))[:,None]
for _ in range(10): S=np.zeros_like(W); np.add.at(S,e[:,0],W[e[:,1]]); np.add.at(S,e[:,1],W[e[:,0]]); W=.5*W+.5*S/dg
g['W']=W
for k in('koszula','kamizelka'): x=R[k]; pack(OUT+k+'.bin',np.asarray(x['p']),np.asarray(x['t']),x['W'],x['ao'],x['tag'])
pickle.dump(R,open(SP+'/cowboy.pkl','wb'))
