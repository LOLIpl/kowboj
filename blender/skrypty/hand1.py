import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; import heapq
d=np.load(SP+'/hb.npz'); p=d['GEO-body_male_realistic|p']; cx=-2.26432; q=np.stack([-p[:,1],p[:,2],-(p[:,0]-cx)],1); t=d['GEO-body_male_realistic|t']
a=np.array([0.062,0.868,0.374]); keep=(q[:,2]>0.30)&(q[:,1]<0.93); m=keep[t].all(1); t=t[m]; u=np.unique(t); r=-np.ones(len(q),int); r[u]=np.arange(len(u)); q=q[u]; t=r[t]; print(len(q))
e=np.unique(np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),axis=1),axis=0); nb=[[] for _ in q]; L=np.linalg.norm(q[e[:,0]]-q[e[:,1]],axis=1)
for (i,j),l in zip(e,L): nb[i].append((j,l)); nb[j].append((i,l))
D=np.full(len(q),9.); h=[]
for i in np.nonzero(q[:,1]>0.925)[0]: D[i]=0; heapq.heappush(h,(0.,i))
while h:
    x,i=heapq.heappop(h)
    if x>D[i]: continue
    for j,l in nb[i]:
        if x+l<D[j]: D[j]=x+l; heapq.heappush(h,(x+l,j))
# tips: local maxima in a 2 cm ball
tips=[]
for i in np.argsort(-D):
    if D[i]<0.10 or D[i]>8: continue
    if all(np.linalg.norm(q[i]-q[k])>0.018 for k in tips) and D[i]>=D[np.linalg.norm(q-q[i],axis=1)<0.012].max()-1e-9: tips.append(i)
    if len(tips)>8: break
for k in tips:
    print('tip',q[k].round(4),'D',D[k].round(3))
    # centre line of that finger: rings of equal distance
    def dj(src):
        E=np.full(len(q),9.); h=[(0.,src)]; E[src]=0
        while h:
            x,i=heapq.heappop(h)
            if x>E[i] or x>0.13: continue
            for j,l in nb[i]:
                if x+l<E[j]: E[j]=x+l; heapq.heappush(h,(x+l,j))
        return E
    E=dj(k); o=[]
    for s in np.arange(0.006,0.105,0.008):
        g=q[np.abs(E-s)<0.0015]; c=g.mean(0); o.append('%.3f:(%.4f %.4f %.4f)w%.3f'%(s,*c,np.linalg.norm(g-c,axis=1).max()))
    print('   ','  '.join(o))
np.savez(SP+'/hand_src.npz',q=q,t=t)
reset(); stage(); o=mk('h',g2b(q),t); o.data.materials.append(mat('s',(0.5,0.33,0.25)))
c=(0.08,0.82,0.40); shot(SP+'/hh_a.png',(0.08,0.82,1.2),c,16,700,700); shot(SP+'/hh_b.png',(0.9,0.82,0.40),c,16,700,700); shot(SP+'/hh_c.png',(0.08,0.82,-0.4),c,16,700,700)
