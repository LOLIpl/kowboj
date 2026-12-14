import sys,os,pickle; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *
import bl
M2=json.load(open(SP+'/dump2/meta.json')); D2=SP+'/dump2/'
OUT='C:/Users/tojac/Desktop/strona/blender/'; R=pickle.load(open(SP+'/cowboy.pkl','rb')); h=dict(np.load(SP+'/horse4.npz'))
COL={'koszula':(.42,.37,.28),'dzinsy':(.035,.06,.12),'kamizelka':(.075,.04,.022),'buty':(.12,.05,.025),'chusta':(.33,.025,.02),'glowa':(.40,.225,.15),'rekawice':(.26,.12,.05),'kon':(.24,.14,.06)}; RO={'kamizelka':.55,'buty':.45,'glowa':.48,'rekawice':.6,'kon':.45}
def more(who,skip=()):
    out=[]; arr2=lambda m,k:None if k not in m['arr'] else np.fromfile(D2+f"{m['arr'][k][0]}.bin",dtype=T[m['arr'][k][1]])
    for m in M2:
        if not(m['kind']=='extra' and m['who']==who or m['kind']=='model' and m['name']==('holster' if who=='cow' else 'saddle')) or m['name'] in skip: continue
        p=g2b(arr2(m,'pos')); i=arr2(m,'i0' if m['kind']=='model' else 'idx'); i=i.reshape(-1,3) if i is not None else np.arange(len(p)).reshape(-1,3); c=arr2(m,'col'); o=mk('dodatek',p,i)
        if c is not None: vcol(o,'Col',c.reshape(-1,m.get('cs') or 3)); o.data.materials.append(mat('d',(1,1,1),m.get('rough',.45),'Col'))
        else:
            e=np.ptp(p,axis=0); OKO=who=='horse' and e.max()<.075 and p[:,0].mean()>1.0 and p[:,2].mean()>1.6 and min(m['color'])>.9 and len(p)>150
            print('X',m['name'],len(p),e.round(3),p.mean(0).round(2),np.round(m['color'],2)) if who=='horse' and p[:,0].mean()>.9 else 0
            o.data.materials.append(mat('d',(.012,.006,.003) if OKO else m['color'],.06 if OKO else m['rough']))
        out.append(o)
    return out
def build(who,parts,path,views):
    reset(); stage(); B=next(m for m in META if m['name']==who and m['kind']=='bones')['bones']; names=[b[0] for b in B]; pos={b[0]:np.array(b[2],float) for b in B}; arm=bpy.data.armatures.new('szkielet'); ao=bpy.data.objects.new('Szkielet',arm); bpy.context.scene.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT'); eb={}
    for n,par,p in [(b[0],b[1],b[2]) for b in B]:
        e=arm.edit_bones.new(n); kids=[b[0] for b in B if b[1]==n]; q=pos[kids[0]] if kids else pos[n]+np.array([0,.03,0]); q=q if np.linalg.norm(q-pos[n])>.006 else pos[n]+np.array([0,.03,0]); e.head=Vector(g2b([pos[n]])[0]); e.tail=Vector(g2b([q])[0]); eb[n]=e
        if par is not None: e.parent=eb[par]
    bpy.ops.object.mode_set(mode='OBJECT'); arm['kolejnosc']=names; arm.display_type='STICK'; ao.show_in_front=True
    for k,g in parts.items():
        o=mk(k,g2b(g['p']),g['t']); o['gra']=k; o['cien']=.35 if k=='kon' else .10 if k=='glowa' else .16; m=mat(k,COL[k],RO.get(k,.9)); o.data.materials.append(m); W=g['W']; k4=np.argsort(-W,axis=1)[:,:4]
        for i,n in enumerate(names):
            if i>=W.shape[1]: break
            w=np.where((k4==i).any(1),W[:,i],0); idx=np.nonzero(w>.004)[0]
            if not len(idx): continue
            vg=o.vertex_groups.new(name=n)
            for q in np.unique(np.round(w[idx]*255)): vg.add(idx[np.round(w[idx]*255)==q].tolist(),float(q/255),'REPLACE')
        at=o.data.attributes.new('czesc','INT','POINT'); at.data.foreach_set('value',np.asarray(g.get('tag',np.zeros(len(g['p']))),np.int32)); md=o.modifiers.new('Szkielet','ARMATURE'); md.object=ao; o.parent=ao
    if who=='cow':
        for s in (1,-1):
            for rr,x,c,ro in ((.0122,.0705,(.55,.5,.45),.12),(.0058,.0776,(.05,.075,.085),.1)): bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=24,radius=rr,location=tuple(g2b([[x,1.6985,.0339*s]])[0])); e=bpy.context.object; e.name='oko'; e.data.materials.append(mat('oko',c,ro)); bpy.ops.object.shade_smooth(); e.parent=ao
        for x in more('cow'): x.parent=ao
    else:
        for x in more('horse'): x.parent=ao
    for n,(e,t,f,w,hh) in views.items(): shot(OUT+n+'.png',e,t,f,w,hh)
    bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=OUT+path,compress=True)
for k,g in R.items(): g['p']=np.asarray(g['p'])
build('cow',R,'kowboj.blend',{'kowboj':((3.3,1.35,1.5),(0,.93,0),30,900,1200)})
build('horse',{'kon':h},'kon.blend',{'kon':((4.6,1.7,5.2),(.18,1.05,0),27,1400,1100)})
