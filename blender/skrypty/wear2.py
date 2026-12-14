import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from drape import *
ONLY=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['shirt','jeans']
d=np.load(SP+'/body.npz'); p=d['low']; t=d['lowt']; W=d['W']; names=list(d['names']); reset()
J=lambda W,*n: W[:,[names.index(x) for x in n]].sum(1)
hand=J(W,'handL','handR'); arm=J(W,'uarmL','uarmR','farmL','farmR'); y=p[:,1]; bp,bt=sub(p,t,hand<.85); B=Clay(bp,bt); B.smooth(np.ones(len(bp)),6,.5); body=Solid(B.p,bt)
def blank(amount,vox,it):
    C=Clay(p,t); C.smooth(np.ones(len(p)),10,.6)
    for _ in range(4): C.inflate(np.ones(len(p)),amount/4); C.smooth(np.ones(len(p)),2,.5)
    o=mk('bl',g2b(C.p),t); m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vox; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='r'); q=b2g(co(o)); tt=tris(o); bpy.data.objects.remove(o); C=Clay(q,tt); C.smooth(np.ones(len(q)),it,.6); return C.p,tt,near(p,W,q)
SH,EL,WR=np.array([-.012,1.425,.182]),np.array([-.012,1.15,.262]),np.array([.02,.905,.318]); v=WR-EL; ln=np.linalg.norm(v); uv=v/ln; uu=(EL-SH)/np.linalg.norm(EL-SH)
def along(q): return ((np.c_[q[:,:2],np.abs(q[:,2])]-EL)@uv)/ln
def jitter(q,t,amp,f,s): return q+Clay(q,t).normals()*(amp*2*noise(q*f,s))[:,None]
if 'shirt' in ONLY:
    am=.009+.0085*np.clip(arm,0,1)*np.clip((1.0-along(p))/.1,.1,1)+.010*np.exp(-((y-1.10)/.08)**2)*(1-np.clip(arm*2,0,1)); q,tt,w=blank(am,.0115,4)
    a=J(w,'uarmL','uarmR','farmL','farmR','handL','handR'); s=along(q); armish=(np.abs(q[:,2])>.2)&(a>.3)
    f=np.minimum.reduce([q[:,1]-.935,np.where((np.abs(q[:,2])<.11),1.505-.16*q[:,0]-q[:,1],1),np.where(armish,(.985-s)*ln,1)]); q,tt,w=clip(q,tt,f,w)
    def par(q,w):
        a=J(w,'uarmL','uarmR','farmL','farmR','handL','handR'); s=along(q); armish=(np.abs(q[:,2])>.2)&(a>.3); yy=q[:,1]; a=np.clip(a*1.3,0,1); sg=np.sign(q[:,2])[:,None]
        ax=np.where((s>0)[:,None],uv,uu)*np.c_[np.ones((len(q),2)),sg]*a[:,None]+np.array([0,-1,0])*(1-a[:,None]); ax/=np.linalg.norm(ax,axis=1,keepdims=True)
        pin=np.maximum.reduce([np.clip((.975-yy)/.02,0,1)*~armish,np.clip((yy+.16*q[:,0]-1.480)/.012,0,1)*(np.abs(q[:,2])<.11),np.clip((s-.85)/.04,0,1)*armish])
        ea=a*(.045+.13*np.exp(-((s+.02)/.22)**2)+.20*np.exp(-((s-.74)/.15)**2)+.10*noise(q*9,21))+(1-a)*(.02+.11*np.exp(-((yy-1.03)/.06)**2)+.06*np.exp(-(((yy-1.33)/.07)**2+((np.abs(q[:,2])-.16)/.04)**2))); eh=a*(.035+.05*noise(q*8,22))+(1-a)*.022; tw=(a*(.09+.10*noise(q*7,23))+(1-a)*.10*noise(q*6,24))*np.sign(q[:,2]); return ax,ea,eh,tw,pin,a
    ax,ea,eh,tw,pin,a=par(q,w); x=relax(q,tt,jitter(q,tt,.0035*(1-pin),24,5),ax,ea,eh,pin,body,.0045,420,.034,tw=tw,label='shirt 1')
    tt,x,q,w=split(tt,len(q),x,q,w); ax,ea,eh,tw,pin,a=par(q,w); C=Clay(x,tt); C.smooth(np.ones(len(x)),2,.5); C0=Clay(q,tt); C0.smooth(np.ones(len(x)),2,.5); x=relax(C0.p,tt,jitter(C.p,tt,.0012*(1-pin),70,6),ax,ea*1.02,eh*1.1,pin,body,.0042,220,.014,tw=tw,label='shirt 2')
    np.savez(SP+'/w_shirt.npz',p=x,p0=q,t=tt,W=w,s=along(q),a=a)
if 'jeans' in ONLY:
    am=.0080+.0095*np.clip((.84-y)/.12,0,1)+.004*np.exp(-((y-.43)/.08)**2); q,tt,w=blank(am,.0115,4); a=J(w,'uarmL','uarmR','farmL','farmR','handL','handR')
    q,tt,w=sub(q,tt,(a<.4)|(np.abs(q[:,2])<.16),w); q,tt,w=clip(q,tt,np.minimum(q[:,1]-.25,1.028-q[:,1]),w)
    def par(q,w):
        yy=q[:,1]; leg=np.clip((.88-yy)/.12,0,1); sg=np.sign(q[:,2]); ax=np.repeat([[0.,-1,0]],len(q),0); pin=np.maximum(np.clip((yy-.985)/.015,0,1),np.clip((.285-yy)/.02,0,1))
        ea=.012+.07*np.exp(-((yy-.865)/.035)**2)+leg*(.018+.11*np.exp(-((yy-.49)/.055)**2)+.20*np.exp(-((yy-.375)/.045)**2)+.06*noise(q*8,31)); return ax,ea,.012+leg*(.02+.04*noise(q*7,32)),leg*(.07+.12*noise(q*6,33))*sg,pin
    ax,ea,eh,tw,pin=par(q,w); x=relax(q,tt,jitter(q,tt,.0035*(1-pin),20,8),ax,ea,eh,pin,body,.0045,420,.045,tw=tw,label='jeans 1')
    tt,x,q,w=split(tt,len(q),x,q,w); ax,ea,eh,tw,pin=par(q,w); C=Clay(x,tt); C.smooth(np.ones(len(x)),2,.5); C0=Clay(q,tt); C0.smooth(np.ones(len(x)),2,.5); x=relax(C0.p,tt,jitter(C.p,tt,.0010*(1-pin),60,9),ax,ea*1.02,eh,pin,body,.0042,220,.020,tw=tw,label='jeans 2')
    np.savez(SP+'/w_jeans.npz',p=x,p0=q,t=tt,W=w)
stage(); a=np.load(SP+'/w_shirt.npz'); o=mk('s',g2b(a['p']),a['t']); o.data.materials.append(mat('s',(.46,.40,.29),.9)); a=np.load(SP+'/w_jeans.npz'); o=mk('j',g2b(a['p']),a['t']); o.data.materials.append(mat('j',(.035,.06,.12),.9)); h=np.load(SP+'/head_low.npz'); o=mk('h',g2b(h['p']),h['t']); o.data.materials.append(mat('h',(.42,.235,.155),.5))
shot(SP+'/w1_a.png',(3.6,1.2,1.2),(0,.98,0),27,700,1000); shot(SP+'/w1_b.png',(.4,1.2,3.8),(0,.98,0),27,700,1000); shot(SP+'/w1_c.png',(-3.2,1.2,-2),(0,.98,0),27,700,1000)
