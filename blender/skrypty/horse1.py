import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bl import *; from sculpt import *
m=get('horse') if get('horse')['kind']=='model' else next(x for x in META if x['name']=='horse' and x['kind']=='model')
base=arr(m,'p0').reshape(-1,3).astype(float); I=arr(m,'i0').reshape(-1,3); C=Clay(base,I); w,L=C.w,C.line
S=lambda c,r,it,k=1.6: C.smooth(np.clip(w(c,r)*k,0,1),it)
# --- soften what the distance field left too bony
S((0.40,1.50,0.16),(0.17,0.16,0.14),140); S((0.52,1.36,0.2),(0.16,0.18,0.14),60); S((-0.36,1.45,0.2),(0.12,0.10,0.14),90); S((-0.32,0.99,0.2),(0.13,0.14,0.14),110)
S((0.76,1.15,0.16),(0.11,0.13,0.14),60); S((-0.66,0.78,0.17),(0.10,0.14,0.12),40); S((-0.42,1.42,0.10),(0.2,0.12,0.2),40); S((0.50,0.98,0.2),(0.10,0.09,0.10),50)
# --- volumes
def add(c,r,a,o=True): C.inflate(w(c,r),a,o)
add((0.74,1.52,0.07),(0.17,0.17,0.12),0.020); add((0.88,1.70,0.06),(0.11,0.14,0.10),0.010); add((0.80,1.36,0.06),(0.09,0.14,0.10),0.014,False)           # neck, broader at its base
add((0.44,1.13,0.21),(0.13,0.12,0.12),0.016); add((0.63,1.30,0.18),(0.11,0.13,0.12),0.008)                                                             # triceps, shoulder
add((0.80,1.08,0.10),(0.09,0.10,0.07),0.010,False); C.inflate(np.exp(-(C.p[:,2]/0.018)**2)*np.exp(-((C.p[:,1]-1.12)/0.11)**2)*(C.p[:,0]>0.68),-0.016)   # breast: two pectorals and the groove between
add((0.565,0.83,0.18),(0.05,0.10,0.09),0.010,False); add((0.46,0.84,0.18),(0.045,0.09,0.09),0.009,False)                                                # forearm
add((-0.42,1.16,0.22),(0.14,0.14,0.12),0.016); add((-0.60,1.22,0.22),(0.14,0.18,0.12),0.012); add((-0.74,1.14,0.14),(0.07,0.16,0.12),0.010,False)        # quadriceps, biceps femoris, hamstrings
add((-0.52,0.84,0.20),(0.09,0.11,0.11),0.020,False); add((-0.64,0.80,0.17),(0.05,0.10,0.10),0.010,False)                                                # gaskin
add((-0.30,1.06,0.18),(0.05,0.07,0.10),-0.004,False)
add((1.00,1.74,0.07),(0.085,0.085,0.08),0.007)                                                                                                         # jaw muscle
# --- lines between the muscles: broad and shallow, like skin over them
def cut(pts,s,a): C.inflate(L(pts,s),a,True)
cut([(0.98,1.66),(0.90,1.48),(0.80,1.30)],0.026,-0.010)                                  # jugular groove
cut([(0.48,1.56),(0.66,1.47),(0.80,1.55),(0.93,1.80)],0.030,-0.005)                      # trapezius / brachiocephalicus
cut([(0.40,1.47),(0.53,1.30),(0.64,1.17)],0.020,0.0050); cut([(0.35,1.42),(0.46,1.24),(0.58,1.12)],0.022,-0.0075); cut([(0.47,1.52),(0.60,1.36),(0.70,1.24)],0.020,-0.0060)   # spine of the scapula
cut([(0.33,1.28),(0.31,1.10),(0.40,0.98)],0.026,-0.0080)                                 # behind the triceps
cut([(0.46,1.10),(0.52,1.02),(0.53,0.95)],0.018,-0.0055)
cut([(-0.63,1.50),(-0.69,1.28),(-0.68,1.06),(-0.60,0.88)],0.020,-0.0100); cut([(-0.52,1.44),(-0.55,1.22),(-0.47,1.02)],0.026,-0.0055)      # hamstring groove
cut([(-0.34,1.38),(-0.36,1.22),(-0.31,1.10)],0.034,-0.0070); cut([(-0.46,0.96),(-0.56,0.80),(-0.66,0.66)],0.016,-0.0050); cut([(-0.67,0.84),(-0.715,0.70)],0.014,-0.0075)   # flank, gaskin, above the hock
cut([(0.515,0.86),(0.52,0.62)],0.012,-0.0055); cut([(0.512,0.44),(0.506,0.24)],0.0080,-0.0045); cut([(-0.715,0.48),(-0.712,0.24)],0.0080,-0.0045)      # forearm, tendons of the cannons
for i in range(9): x=0.20-i*0.060; cut([(x+0.02,1.36),(x-0.005,1.17),(x-0.05,1.03)],0.017,0.0016)   # ribs: barely there
cut([(1.22,1.685),(1.14,1.735),(1.04,1.73)],0.010,0.0030)
C.smooth(np.clip((C.p[:,1]-0.75)*6,0,1)*np.clip((0.98-C.p[:,0])*8,0.0,1),5)
# --- skin weights: the hard seams at stifle, elbow, shoulder, loin and throat become long soft blends
names=[b[0] for b in next(x for x in META if x['name']=='horse' and x['kind']=='bones')['bones']]
si=arr(m,'si').reshape(-1,4).astype(int); sw=arr(m,'sw').reshape(-1,4).astype(float); nb=si.max()+1; W=np.zeros((len(base),nb))
for k in range(4): np.add.at(W,(np.arange(len(base)),si[:,k]),sw[:,k])
h=np.maximum.reduce([w((-0.36,1.02,0.2),(0.22,0.22,0.3)),w((-0.50,1.20,0.2),(0.30,0.30,0.4)),w((0.48,1.08,0.2),(0.24,0.20,0.3)),w((0.45,1.40,0.15),(0.25,0.20,0.3)),w((0.62,1.42,0.05),(0.2,0.25,0.3)),0.8*w((0.0,1.30,0.1),(0.4,0.4,0.5)),0.7*w((0.92,1.80,0.05),(0.12,0.14,0.2))])
W=spread(C,W,np.clip(h*1.5,0,1),320); W=spread(C,W,np.full(len(base),0.5)*(C.p[:,1]>0.25),6)
np.savez(SP+'/horse1.npz',p=C.p,t=I,W=W.astype(np.float32),base=base)
print('max move',np.abs(C.p-base).max(), 'nb',nb,len(names))
reset(); stage(); clay=mat('clay',(0.45,0.40,0.36),0.5); o=mk('kon',g2b(C.p),I); o.data.materials.append(clay)
shot(SP+'/h2_a.png',(0.15,1.1,9),(0.15,1.05,0),17,1400,1050); shot(SP+'/h2_b.png',(8,1.4,0.0),(0,1.05,0),16,700,1050); shot(SP+'/h2_c.png',(-6.5,1.6,4.0),(0,1.05,0),16,700,1050); shot(SP+'/h2_d.png',(5.5,1.8,5.0),(0.15,1.1,0),19,1400,1050)
