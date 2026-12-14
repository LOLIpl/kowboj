import { createRequire } from 'module'; import fs from 'fs';
const R='C:/Users/tojac/Desktop/strona/'; const { chromium } = createRequire(R+'package.json')('playwright');
let s=fs.readFileSync(R+'kowboj.html','utf8'); const a='const nV = mesh.nV;\n  const geo = new THREE.BufferGeometry();';
if(s.replaceAll('\r\n','\n').split(a).length!==2) throw 'hook'; s=s.replaceAll('\r\n','\n').replace(a,()=>a+' (window.__D=window.__D||[]).push({geo,p0:mesh.pos.slice(),i0:mesh.idx.slice()});');
fs.writeFileSync(R+'_dump.html',s);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']}); const p=await b.newPage();
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file:///'+R+'_dump.html?q='+(process.argv[2]||'high')); await p.click('#play'); await p.waitForFunction('window.__game&&window.__game.GAME.ready',null,{timeout:300000});
const meta=await p.evaluate(()=>{ const G=window.__game; G.GAME.paused=true; const T=G.THREE, out=[], B=window.__B=[]; const nm=['horse','saddle','shirt','vest','jeans','boots','gloves','head','scarf','holster'];
 const put=(name,kind,arrs,extra)=>{ const m={name,kind,...extra,arr:{}}; for(const k in arrs){ if(!arrs[k]) continue; m.arr[k]=[B.length,arrs[k].constructor.name,arrs[k].length]; B.push(arrs[k]); } out.push(m); };
 window.__D.slice(0,10).forEach((d,i)=>{ const g=d.geo.attributes; put(nm[i],'model',{p0:d.p0,i0:d.i0,pos:g.position.array,nrm:g.normal.array,si:g.skinIndex.array,sw:g.skinWeight.array,col:g.color.array,ao:g.aAO.array}); });
 const done=new Set(window.__D.map(d=>d.geo));
 for(const [who,H] of [['cow',G.COW],['horse',G.HORSE]]){ const bones=who==='cow'?H.bones:Object.values(H.by); for(const b of bones){b.quaternion.identity(); b.scale.set(1,1,1); if(b.userData.rest) b.position.copy(b.userData.rest);} H.group.position.set(0,0,0); H.group.quaternion.identity(); H.group.updateMatrixWorld(true);
  out.push({name:who,kind:'bones',bones:bones.map(b=>[b.name,b.parent&&b.parent.isBone?b.parent.name:null,b.getWorldPosition(new T.Vector3()).toArray()])});
  let n=0; H.group.traverse(m=>{ if(!m.isMesh||done.has(m.geometry)||!m.visible) return; const g=m.geometry.clone(); if(!m.isSkinnedMesh) g.applyMatrix4(m.matrixWorld); const c=m.material.color; put(who+'_x'+(n++),'extra',{pos:g.attributes.position.array,idx:g.index&&g.index.array,col:g.attributes.color&&g.attributes.color.array},{who,color:c?[c.r,c.g,c.b]:[1,1,1],rough:m.material.roughness,cs:g.attributes.color?g.attributes.color.itemSize:0}); }); }
 return out; });
const N=await p.evaluate(()=>window.__B.length); const files=[]; 
for(let i=0;i<N;i++){ const s64=await p.evaluate(i=>{const a=window.__B[i],u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength); let s=''; for(let k=0;k<u.length;k+=32768) s+=String.fromCharCode.apply(null,u.subarray(k,k+32768)); return btoa(s);},i); fs.writeFileSync('dump2/'+i+'.bin',Buffer.from(s64,'base64')); }
fs.writeFileSync('dump2/meta.json',JSON.stringify(meta)); for(const m of meta) if(m.kind==='model') console.log(m.name,m.arr.p0[2]/3,m.arr.i0[2]/3); console.log(meta.length,N);
await b.close(); fs.unlinkSync(R+'_dump.html');
