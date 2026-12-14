"""Blender Studio's realistic male (CC0) -> the game's skeleton and proportions"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; from sculpt import *; from pack import near; import glob
f=glob.glob(SP+'/dl_human/x/**/*.blend',recursive=True)[0]; bpy.ops.wm.open_mainfile(filepath=f,use_scripts=False); CX=-2.26432
def lev(nm,lv):
    o=bpy.data.objects[nm]
    for m in o.modifiers:
        if m.type=='MULTIRES': m.levels=lv; m.render_levels=lv
    if o.name not in bpy.context.view_layer.objects: bpy.context.scene.collection.objects.link(o)
    o.hide_viewport=False; o.hide_set(False); bpy.context.view_layer.update(); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=e.to_mesh(); a=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',a); M=np.array(o.matrix_world); p=a.reshape(-1,3).astype(float)@M[:3,:3].T+M[:3,3]
    q=np.array([list(x.vertices) for x in me.polygons if len(x.vertices)==4]); me.calc_loop_triangles(); t=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t); e.to_mesh_clear()
    return np.stack([-p[:,1],p[:,2],-(p[:,0]-CX)],1),q,t.reshape(-1,3)
low,lowq,lowt=lev('GEO-body_male_realistic',1); hi,_,hit=lev('GEO-body_male_realistic',3); print('low',len(low),'hi',len(hi))
# joints: in the source pose and in the game's rest pose
SRC={'hips':(-0.005,0.90,0),'spine':(-0.005,1.05,0),'chest':(-0.005,1.22,0),'neck':(-0.018,1.405,0),'head':(0.012,1.500,0),'top':(0.012,1.68,0)}
TGT={'hips':(0,0.97,0),'spine':(0,1.12,0),'chest':(0,1.30,0),'neck':(-0.012,1.50,0),'head':(0,1.61,0)}
for S,s in (('L',-1),('R',1)):
    SRC.update({'clav'+S:(0.0,1.375,0.03*s),'uarm'+S:(-0.005,1.348,0.180*s),'farm'+S:(0.000,1.072,0.300*s),'hand'+S:(0.062,0.868,0.374*s),'tip'+S:(0.078,0.770,0.425*s),'thigh'+S:(-0.005,0.868,0.088*s),'shin'+S:(-0.008,0.475,0.133*s),'foot'+S:(-0.060,0.080,0.172*s),'toe'+S:(0.09,0.02,0.215*s)})
    TGT.update({'uarm'+S:(-0.012,1.425,0.182*s),'farm'+S:(-0.012,1.15,0.262*s),'hand'+S:(0.02,0.905,0.318*s),'tip'+S:(0.045,0.80,0.335*s),'thigh'+S:(0,0.94,0.095*s),'shin'+S:(0.02,0.51,0.105*s),'foot'+S:(0,0.09,0.11*s),'toe'+S:(0.13,0.02,0.118*s)})
reset(); body=mk('cialo',g2b(low),lowq)
arm=bpy.data.armatures.new('a'); ao=bpy.data.objects.new('a',arm); bpy.context.scene.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
CH=[('hips','spine',None),('spine','chest','hips'),('chest','neck','spine'),('neck','head','chest'),('head','top','neck')]+[x for S in 'LR' for x in (('clav'+S,'uarm'+S,'chest'),('uarm'+S,'farm'+S,'clav'+S),('farm'+S,'hand'+S,'uarm'+S),('hand'+S,'tip'+S,'farm'+S),('thigh'+S,'shin'+S,'hips'),('shin'+S,'foot'+S,'thigh'+S),('foot'+S,'toe'+S,'shin'+S))]
eb={}
for a,b,par in CH:
    e=arm.edit_bones.new(a); e.head=Vector(g2b([SRC[a]])[0]); e.tail=Vector(g2b([SRC[b]])[0]); eb[a]=e
    if par: e.parent=eb[par]
bpy.ops.object.mode_set(mode='OBJECT'); body.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active=ao; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names=[c[0] for c in CH]; W=np.zeros((len(low),len(names))); gi={g.index:names.index(g.name) for g in body.vertex_groups}
for v in body.data.vertices:
    for g in v.groups: W[v.index,gi[g.group]]=g.weight
print('unweighted',(W.sum(1)<0.01).sum()); W/=W.sum(1,keepdims=True).clip(1e-6)
# every bone gets its own similarity: turn, stretch along the bone, girth across it
def frame(a,b): a,b=np.array(a,float),np.array(b,float); return a,(b-a)/np.linalg.norm(b-a),np.linalg.norm(b-a)
def turn(u,v): c=u@v; k=np.cross(u,v); K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+K+K@K/(1+c)
G={'uarm':1.04,'farm':1.04,'hand':1.04,'thigh':1.03,'shin':1.03,'foot':1.05}; HS=1.03; eyeS=np.array([0.1222,1.5737,0.0]); eyeT=np.array([0.0705,1.6985,0.0]); A={}
for a,b,par in CH:
    k=a.rstrip('LR')
    if k in G: p0,u,l=frame(SRC[a],SRC[b]); q0,v,m=frame(TGT[a],TGT[b]); R=turn(u,v); A[a]=(p0,R@(G[k]*np.eye(3)+(m/l-G[k])*np.outer(u,u)) if k!='hand' else G[k]*R,q0)
    elif k=='head': A[a]=(eyeS,np.eye(3)*HS,eyeT)
    elif k!='neck': A[a]=(np.array([-0.005,0.868,0]),np.diag([1.03,(1.425-0.94)/(1.348-0.868),1.02]),np.array([0.0,0.94,0]))
pa,Ma,qa=A['chest']; pb,Mb,qb=A['head']; A['neck']=(np.zeros(3),(Ma+Mb)/2,((qa-Ma@pa)+(qb-Mb@pb))/2)
def fit(p,W): 
    out=np.zeros_like(p)
    for i,n in enumerate(names): a,M,q=A[n]; out+=W[:,i:i+1]*((p-a)@M.T+q)
    return out
C=Clay(low,lowt); W=spread(C,W,np.full(len(low),0.6),4); lf=fit(low,W); Wh=near(low,W,hi); hf=fit(hi,Wh)
print('fit',lf.min(0).round(3),lf.max(0).round(3),'eyes',(eyeS+[0,0,0.0329]-eyeS)*HS+eyeT)
np.savez(SP+'/body.npz',low=lf,lowq=lowq,lowt=lowt,W=W,hi=hf,hit=hit,names=np.array(names))
reset(); stage(); o=mk('b',g2b(lf),lowq); o.data.materials.append(mat('s',(0.5,0.33,0.25)))
ov=[]
for n in ('gloves','boots'): q,_=model(n,False); q.data.materials.append(mat('g',(0.2,0.3,0.5)))
shot(SP+'/i_a.png',(4.5,1.1,0.4),(0,0.9,0),26,700,1000); shot(SP+'/i_b.png',(0.3,1.1,4.5),(0,0.9,0),26,700,1000); shot(SP+'/i_c.png',(-3.2,1.1,-3.2),(0,0.9,0),26,700,1000)
