"""the cowboy's head: CC0 realistic base, re-sculpted into a lean, weathered man"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; from sculpt import *; from pack import *
OUT='C:/Users/tojac/Desktop/strona/assets/models/'; DRAFT='draft' in sys.argv
d=np.load(SP+'/body.npz'); p=d['hi']; t=d['hit']; names=list(d['names']); k=(p[:,1]>1.435)&(np.abs(p[:,2])<.105); m=k[t].all(1); t=t[m]; u=np.unique(t); r=-np.ones(len(p),int); r[u]=np.arange(len(u)); p=p[u]; t=r[t]; W=near(d['low'],d['W'],p)
C=Clay(p,t); w=C.w
def crease(pts,sig,deep,ridge=0,side=1.6,flat=False,taper=.3):
    a=C.line(pts,sig,flat,taper); C.inflate(a,-deep)
    if ridge: b=C.line(pts,sig*side*1.7,flat,taper)-C.line(pts,sig*side,flat,taper)*.9; C.inflate(np.clip(b,0,1),ridge)
# --- big forms
C.move(w((.004,1.622,.058),(.024,.020,.022)),(.001,-.002,.0048))             # angle of the jaw
C.move(w((.055,1.596,.040),(.026,.014,.018)),(.001,-.0012,.0026))             # body of the jaw
C.move(w((.104,1.584,.010),(.014,.011,.016)),(.0030,-.0018,.0022))            # a square chin
C.move(w((.060,1.640,.054),(.021,.017,.018)),(-.001,0,-.0050))                # hollow cheeks
C.move(w((.066,1.674,.056),(.018,.010,.014)),(.0010,.0005,.0022))             # cheekbones
C.move(w((.048,1.738,.066),(.022,.018,.014)),(0,0,-.0026))                    # temples
C.move(w((.090,1.7155,.024),(.014,.0065,.019)),(.0032,-.0016,0))              # brow ridge, low over the eyes
C.move(w((.082,1.7115,.046),(.012,.0065,.011)),(.0020,-.0026,.0012))          # outer brow hoods the eye
C.move(w((.104,1.690,0),(.010,.0080,.0065)),(.0030,0,0))                      # hump of the nose
C.move(w((.1145,1.660,0),(.012,.0085,.010)),(.0006,-.0022,0))                 # tip, a little drooped
C.move(w((.103,1.655,.015),(.009,.007,.006)),(0,.0005,.0011))                 # wings
C.move(w((.094,1.700,.008),(.010,.010,.006)),(.0006,0,.0010))                 # broad root
C.move(w((.1115,1.627,0),(.007,.0048,.022)),(-.0020,-.0006,0))                # thinner lips
C.move(w((.1150,1.609,0),(.007,.0055,.020)),(-.0024,.0008,0))
C.move(w((.094,1.6185,.026),(.008,.004,.006)),(-.0010,-.0016,.0010))          # corners turned down
C.move(w((.052,1.538,0),(.016,.013,.010)),(.0048,0,0))                        # Adam's apple
C.inflate(C.line([(-.018,1.640,.058),(.010,1.560,.044),(.050,1.470,.014)],.010,False,.25),.0030)     # sternomastoid
C.smooth(np.ones(len(C.p)),6,.5)
lid=np.exp(-((np.abs(C.p[:,2])-.0335)/.0115)**4)*np.exp(-((C.p[:,1]-1.7040)/.0030)**2)*(C.p[:,0]>.070); C.move(lid,(.0009,-.0021,0))      # tired upper lids
lid=np.exp(-((np.abs(C.p[:,2])-.0335)/.0115)**4)*np.exp(-((C.p[:,1]-1.6930)/.0022)**2)*(C.p[:,0]>.070); C.move(lid,(.0004,.0007,0))
# --- age and weather
crease([(.1035,1.6590,.0185),(.0985,1.6440,.0265),(.0900,1.6270,.0335),(.0850,1.6150,.0350)],.0021,.0019,.0012)     # nasolabial fold
crease([(.0935,1.6160,.0290),(.0930,1.6030,.0300)],.0016,.0009,.0005)                                                    # from the corners of the mouth
crease([(.0925,1.6900,.0180),(.0905,1.6835,.0260),(.0850,1.6815,.0370),(.0760,1.6850,.0470)],.0017,.0011,.0011)        # bags under the eyes
crease([(.0850,1.6760,.0230),(.0790,1.6700,.0350)],.0018,.0006)                                                          # tear trough
for i,(y,a) in enumerate([(1.7270,.00055),(1.7345,.0008),(1.7425,.0007)]):                                              # forehead
    q=C.p; C.inflate(np.exp(-((q[:,1]-y-.0012*np.sin(q[:,2]*95+i*2)-.9*q[:,2]**2)/.00085)**2)*np.clip((.046-np.abs(q[:,2]))/.02,0,1)*(q[:,0]>.03),-a)
for z,h in ((.0058,1.),(.0105,.45)): crease([(.099,1.7040,z),(.0985,1.7125,z*1.06),(.0965,1.7220,z*1.15)],.0011,.0011*h,.0004*h)   # frown
for a,l in ((.55,.015),(.18,.018),(-.18,.017),(-.55,.014)): crease([(.0655,1.6980+.004*a,.0500),(.0655-l*.80,1.6980+.004*a+l*a*.8,.0500+l*.42)],.00075,.00060,.0002,taper=.4)   # crow's feet
for x in (.086,.098): crease([(x-.004,1.5765,.018),(x-.002,1.5745,0)],.0012,.0003)
for y in (1.520,1.497): q=C.p; C.inflate(np.exp(-((q[:,1]-y+.25*q[:,0]+.0015*np.sin(q[:,2]*70))/.0013)**2)*(q[:,0]>0),-.0007)
# skin that is not a perfect ball: low bumps
def vn(x,s): rs=np.random.RandomState(s); g=rs.rand(64,64,64); i=np.floor(x).astype(int); f=x-i; f=f*f*(3-2*f); o=0
def noise(x,s=0):
    rs=np.random.RandomState(s); g=rs.rand(64,64,64); i=np.floor(x).astype(int); f=x-i; f=f*f*(3-2*f); o=np.zeros(len(x))
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o+=g[(i[:,0]+a)&63,(i[:,1]+b)&63,(i[:,2]+c)&63]*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return o-.5
q=C.p; face=np.clip((q[:,0]-.01)/.03,0,1); lips=np.exp(-((q[:,1]-1.618)/.010)**2)*np.exp(-(q[:,2]/.024)**2)*(q[:,0]>.09); C.inflate(face*(1-lips),0); C.p+=C.normals()*((noise(q*170,1)*.0005+noise(q*420,2)*.00022)*face*(1-lips)+noise(q[:,[0,1,2]]*60,3)*.0016*face)[:,None]
C.p+=C.normals()*((.02*0+np.array([.0012*np.sin(v) for v in C.p[:,1]*50]))*np.clip(C.p[:,2]/.05,-1,1)*.5*face)[:,None]   # a face is never symmetrical
C.smooth(np.exp(-((C.p[:,1]-1.619)/.007)**2)*np.exp(-(C.p[:,2]/.027)**4)*(C.p[:,0]>.09),14,.5)
np.savez(SP+'/head2.npz',p=C.p,t=t,W=W)
reset(); stage(); o=mk('h',g2b(C.p),t); 
if not DRAFT:
    q=C.p; kf=((q[:,0]>.028)&(q[:,1]>1.568)&(q[:,1]<1.758))|((np.abs(q[:,2])>.066)&(q[:,1]>1.635)&(q[:,1]<1.735)&(q[:,0]>-.05)); g=o.vertex_groups.new(name='k'); g.add(np.nonzero(~kf)[0].tolist(),1.,'REPLACE'); print('face',kf.sum(),'of',len(q))
    bpy.context.view_layer.objects.active=o; mo=o.modifiers.new('d','DECIMATE'); mo.ratio=(kf.sum()+6500)/len(q); mo.vertex_group='k'; mo.vertex_group_factor=1.; bpy.ops.object.modifier_apply(modifier='d')
    decimate(o,30000)
p=b2g(co(o)); tt=tris(o); W2=near(C.p,W,p); ao=bake_ao(o,.12); o.data.materials.clear(); o.data.materials.append(mat('s',(.42,.235,.155),.46)); print('n',len(p),'ao',np.percentile(ao,[1,10,50,90]).round(2))
bones=[b if isinstance(b,str) else (b[0] if isinstance(b,list) else b['name']) for b in next(m for m in META if m['name']=='cow' and m['kind']=='bones')['bones']]; BI={b:i for i,b in enumerate(bones)}
full=np.zeros((len(p),len(bones)))
for i,n in enumerate(names): full[:,BI[n] if n in BI else BI['head']]+=W2[:,i]
if not DRAFT: pack(OUT+'glowa.bin',p,tt,full,ao)
np.savez(SP+'/head_low.npz',p=p,t=tt,W=full,ao=ao)
for s in (1,-1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=.0123,location=tuple(g2b([[.0705,1.6985,.0339*s]])[0])); e=bpy.context.object; e.data.materials.append(mat('e',(.62,.58,.53),.12)); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.0058,location=tuple(g2b([[.0777,1.6985,.0335*s]])[0])); e=bpy.context.object; e.data.materials.append(mat('i',(.05,.075,.085),.1)); bpy.ops.object.shade_smooth()
c=(.02,1.665,0); shot(SP+'/f2_a.png',(.75,1.68,.38),c,25,800,900); shot(SP+'/f2_b.png',(.85,1.67,0),c,25,800,900); shot(SP+'/f2_c.png',(.0,1.67,.85),c,25,800,900)
