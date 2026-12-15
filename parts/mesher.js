/* =====================================================================
   Shared helpers for the game
   ===================================================================== */
const C = (hex) => new THREE.Color(hex);
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const TAU = Math.PI * 2;
const _v1 = new V3(), _v2 = new V3(), _v3 = new V3(), _q1 = new Q4(), _q2 = new Q4(), _q3 = new Q4(), _e1 = new THREE.Euler();
const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const wrapA = a => angDiff(a, 0);
const fwd = yaw => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
const wob = (t, s) => Math.sin(t * 0.37 + s * 12.9) * 0.5 + Math.sin(t * 0.71 + s * 4.1) * 0.3 + Math.sin(t * 1.33 + s * 7.3) * 0.2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const fbmJS = (x, y, z, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 3.1; } return s / n; };

/* =====================================================================
   Distance field -> grid, on the CPU. Only blocks near the surface are
   sampled, so this is far quicker than compiling a huge shader on Windows.
   ===================================================================== */
async function sampleField(mn, NX, NY, NZ, h, onP) {
  const B = 4, G = new Float32Array(NX * NY * NZ), NXY = NX * NY, range = 3 * h;
  const cx = Math.ceil((NX - 1) / B) + 1, cy = Math.ceil((NY - 1) / B) + 1, cz = Math.ceil((NZ - 1) / B) + 1;
  const H = h * B, co = new Float32Array(cx * cy * cz);
  for (let k = 0, i0 = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++, i0++) co[i0] = sdfJS(mn[0] + i * H, mn[1] + j * H, mn[2] + k * H, H * 2);
  G.fill(255);
  let last = performance.now();
  const lst = [];
  for (let k = 0; k < cz - 1; k++) {
    for (let j = 0; j < cy - 1; j++) for (let i = 0; i < cx - 1; i++) {
      let neg = 0, near = 1e9;
      for (let c = 0; c < 8; c++) { const v = co[(k + (c >> 2)) * cx * cy + (j + ((c >> 1) & 1)) * cx + i + (c & 1)]; if (v < 0) neg++; near = Math.min(near, Math.abs(v)); }
      const i0 = i * B, j0 = j * B, k0 = k * B, i1 = Math.min(i0 + B, NX - 1), j1 = Math.min(j0 + B, NY - 1), k1 = Math.min(k0 + B, NZ - 1);
      if ((neg === 0 || neg === 8) && near > 4.2 * h) {
        if (neg === 8) for (let c = k0; c <= k1; c++) for (let b = j0; b <= j1; b++) { const o = c * NXY + b * NX; for (let a = i0; a <= i1; a++) G[o + a] = 0; }
        continue;
      }
      const x0 = mn[0] + i0 * h, y0 = mn[1] + j0 * h, z0 = mn[2] + k0 * h;
      lst.length = 0;
      for (const P of prims) { const b = P.bb, m = range; if (x0 + H < b[0] - m || y0 + H < b[1] - m || z0 + H < b[2] - m || x0 > b[3] + m || y0 > b[4] + m || z0 > b[5] + m) continue; lst.push(P); }
      for (let c = k0; c <= k1; c++) for (let b = j0; b <= j1; b++) for (let a = i0; a <= i1; a++) {
        const x = mn[0] + a * h, y = mn[1] + b * h, z = mn[2] + c * h; let d = 1e3;
        for (let q = 0; q < lst.length; q++) { const P = lst[q], e = P.js(x, y, z); d = P.op === 0 ? smin(d, e, P.k) : smax(d, -e, P.k); }
        G[c * NXY + b * NX + a] = clamp(d / range * 0.5 + 0.5, 0, 1) * 255;
      }
    }
    if (performance.now() - last > 120) { onP(k / cz); await nextFrame(); last = performance.now(); }
  }
  return G;
}
function bakeAO(pos, nrm, nV, scale) {
  const ao = new Float32Array(nV), st = [0.012, 0.045, 0.10, 0.17];
  for (let v = 0; v < nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
    let occ = 0, sca = 1;
    for (const s of st) { const t = s * scale, yy = y + ny * t, d = Math.min(sdfJS(x + nx * t, yy, z + nz * t, t), scale > 0.9 ? yy + 0.02 : 1); occ += Math.max(t - d, 0) / scale * sca; sca *= 0.66; }
    ao[v] = clamp(1 - 3.1 * occ, 0.12, 1);
  }
  return ao;
}

/* =====================================================================
   3D noise texture shared by every procedural material
   ===================================================================== */
const N3 = (() => {
  const S = 64, d = new Uint8Array(S * S * S * 2), r = mulberry32(99);
  for (let i = 0; i < d.length; i++) d[i] = r() * 255;
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
})();
// nz(p, f): value noise with f features per metre; nz2 gives two independent channels
const NOISE_GLSL = `
uniform highp sampler3D uN3;
vec2 nz2(vec3 p, float f){ return texture(uN3, p * (f / 64.0)).rg; }
float nz(vec3 p, float f){ return texture(uN3, p * (f / 64.0)).r; }
float fbm3(vec3 p, float f){ return nz(p, f) * 0.5 + nz(p + 3.1, f * 2.1) * 0.27 + nz(p + 7.7, f * 4.3) * 0.15 + nz(p + 1.9, f * 8.9) * 0.08; }
vec3 bumpN(vec3 n, vec3 vpos, float Hb){
  vec3 dpx = dFdx(vpos), dpy = dFdy(vpos);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
  vec3 g = sign(det) * (dFdx(Hb) * r1 + dFdy(Hb) * r2);
  return normalize(abs(det) * n - g);
}
`;

/* =====================================================================
   Creature material: physical shading, per-vertex roughness / sheen / metal,
   baked AO and procedural micro-relief.
   aBump: 0 coat, 1 cotton, 2 leather, 3 skin, 4 smooth, 5 denim, 6 felt, 7 hoof / horn, 8 wool blanket
   aPat (coat): white hair, black hair, bare skin;  aPat (cloth, leather): wear, dust, distance to a seam
   ===================================================================== */
const BLOOD_PARS = 'uniform vec4 uBlood[6]; uniform float uRun[6]; uniform int uBloodN;\n', BLOOD_GLSL = `
float nzl(vec3 p, float f) { return textureLod(uN3, p * (f / 64.0), 0.0).r; }
float bloodAt(vec3 P) { // blots with ragged edges, and runs trickling down from each
  float b = 0.0;
  for (int i = 0; i < 6; i++) {
    vec3 e = P - uBlood[i].xyz; float r = uBlood[i].w, L = uRun[i]; float on = i < uBloodN ? 1.0 : 0.0;
    float w = nzl(P + float(i), 0.9 / r) * 0.7 + nzl(P, 3.2 / r) * 0.5, fine = nzl(P, 9.0 / r), q = length(e) / (r * (0.30 + w * 0.95 + (fine - 0.5) * 0.55)), blot = smoothstep(1.0, 0.80, q) * (0.72 + 0.28 * smoothstep(0.9, 0.45, q));
    float y = -e.y, s = nzl(vec3(P.x, P.y * 0.06, P.z) + float(i) * 3.0, 2.6 / r), run = smoothstep(0.50, 0.58, s) * step(0.0, y) * smoothstep(1.0, 0.8, y / max(L * (0.35 + s * 0.9), 1e-4)) * smoothstep(r * 0.95, r * 0.55, length(e.xz)); b = max(b, max(blot, run) * on);
  }
  return b; }`;
const noBlood = { uBlood: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uRun: { value: new Float32Array(6) }, uBloodN: { value: 0 } };
const noTint = { value: new THREE.Color(1, 1, 1) }, denimFade = { value: new THREE.Color(0.150, 0.200, 0.265) };
function makeCreatureMaterial(uniforms) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(1, 1, 1), specularIntensity: 0.6 });
  const scarfG = uniforms.uScarfA ? [C('#8e1d17').g, C('#cdbf9f').g] : null;
  m.onBeforeCompile = (sh) => {
    for (const u in noBlood) sh.uniforms[u] = uniforms[u] || noBlood[u]; sh.uniforms.uBreath = uniforms.uBreath; if (uniforms.uHem) sh.uniforms.uHem = uniforms.uHem; sh.uniforms.uN3 = { value: N3 };
    sh.uniforms.uTint = uniforms.uTint || noTint; sh.uniforms.uFade = uniforms.uFade || denimFade; if (uniforms.uScarfA) { sh.uniforms.uScarfA = uniforms.uScarfA; sh.uniforms.uScarfB = uniforms.uScarfB; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aAO; attribute vec4 aMat; attribute float aBump; attribute vec3 aFlow; attribute vec3 aPat; uniform float uBreath;
${uniforms.uHem ? `attribute vec2 aCloth; uniform vec3 uHem[${uniforms.uHem.value.length}];` : ''}
varying float vAO; varying vec4 vMat; varying float vBump; varying vec3 vRest; varying vec3 vFlow; varying vec3 vPat;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed += normal * aMat.w * uBreath;
${uniforms.uHem ? `if (aCloth.x > 0.0) { // loose cloth: parts/outfit.js
  float ci = floor(aCloth.y), cf = aCloth.y - ci; vec3 co = aCloth.y < 12.0 ? mix(uHem[int(ci)], uHem[int(mod(ci + 1.0, 12.0))], cf) : aCloth.y < 15.5 ? uHem[int(aCloth.y + 0.5)] : mix(uHem[int(min(ci, 23.0))], uHem[16 + int(mod(ci - 15.0, 8.0))], cf);
  if (aCloth.y < 12.0) co -= normal * min(dot(co, normal), 0.0) * step(0.0, dot(normal.xz, position.xz)); transformed += co * aCloth.x; }` : ''}
vAO = aAO; vMat = aMat; vBump = aBump; vRest = position; vFlow = aFlow; vPat = aPat;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vAO; varying vec4 vMat; varying float vBump; varying vec3 vRest; varying vec3 vFlow; varying vec3 vPat;
uniform vec3 uTint; uniform vec3 uFade;
${uniforms.uScarfA ? 'uniform vec3 uScarfA; uniform vec3 uScarfB;' : ''}
${NOISE_GLSL}
${BLOOD_PARS}${BLOOD_GLSL}
float gHb; float gRough; float gSkin;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${scarfG ? `diffuseColor.rgb = mix(uScarfA, uScarfB, clamp((diffuseColor.g - ${scarfG[0].toFixed(5)}) / ${(scarfG[1] - scarfG[0]).toFixed(5)}, 0.0, 0.75) / 0.75);` : 'diffuseColor.rgb *= uTint;'}
int bt = int(vBump + 0.5);
vec3 P = vRest; gHb = 0.0; gRough = vMat.x; gSkin = 0.0;
float fw = length(fwidth(P));
float big = fbm3(P, 9.0), mid = nz(P, 55.0);
if (bt == 0) {                                                  // short coat: strands follow the lie of the hair
  vec3 fl = normalize(vFlow + vec3(1e-4));
  vec3 w = (vec3(nz(P, 60.0), nz(P + 5.0, 60.0), nz(P + 9.0, 60.0)) - 0.5) * 0.5;
  fl = normalize(fl + w);
  float lic = 0.0, licB = 0.0;
  for (int i = 0; i < 7; i++) { vec3 q = P + fl * (float(i) - 3.0) * 0.0016; lic += nz(q, 1500.0); licB += nz(q * 1.0 + fl * (float(i) - 3.0) * 0.004, 420.0); }
  lic /= 7.0; licB /= 7.0;
  float s = (lic - 0.5) * 2.6, sb = (licB - 0.5) * 2.2;         // fine hairs and clumps
  float edge = s * 0.55 + sb * 0.55 + (mid - 0.5) * 0.5;
  float bare = smoothstep(0.35, 0.75, vPat.z + (mid - 0.5) * 0.25);
  float blk = smoothstep(0.30, 0.70, vPat.y + edge * 0.30), wht = smoothstep(0.38, 0.62, vPat.x + edge * 0.26);
  vec3 c = diffuseColor.rgb * mix(0.86, 1.13, big) * (1.0 + s * 0.42 + sb * 0.20);
  c = mix(c, c * vec3(1.18, 1.0, 0.82), smoothstep(0.45, 0.75, nz(P, 17.0)) * 0.35);
  c = mix(c, vec3(0.0105, 0.0085, 0.0078) * (1.0 + s * 0.5 + big * 0.4), blk);
  c = mix(c, vec3(0.66, 0.60, 0.52) * (1.0 + s * 0.22 + sb * 0.1) * mix(0.85, 1.05, big), wht);
  vec3 skinC = vec3(0.040, 0.030, 0.028) * mix(0.75, 1.5, fbm3(P, 160.0));
  c = mix(c, skinC, bare);
  float dust = smoothstep(0.42, 0.0, P.y) * smoothstep(0.35, 0.7, big + (mid - 0.5) * 0.3) * 0.45;
  c = mix(c, vec3(0.30, 0.215, 0.13), dust);
  diffuseColor.rgb = c;
  gHb = (s * 0.00013 + sb * 0.00026) * (1.0 - bare) * (1.0 - smoothstep(0.0012, 0.006, fw)) + bare * (nz(P, 900.0) * 0.00016 + nz(P, 330.0) * 0.00035) * (1.0 - smoothstep(0.001, 0.004, fw)) + (big - 0.5) * 0.0011;
  gRough = mix(gRough - s * 0.10 + (big - 0.5) * 0.12, 0.5, bare) + dust * 0.4;
} else if (bt == 1) {                                           // washed cotton
  float fa = 1.0 - smoothstep(0.0006, 0.0022, fw);
  float warp = sin(P.y * 5200.0), weft = sin((P.x + P.z) * 5200.0);
  float th = nz(P * vec3(1.0, 0.08, 1.0), 900.0) * 0.5 + nz(P * vec3(0.1, 1.0, 0.1), 900.0) * 0.5;
  diffuseColor.rgb *= mix(0.80, 1.08, big) * (1.0 + (th - 0.5) * 0.28) * (1.0 + warp * weft * 0.06 * fa);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.20, 0.125), vPat.y * smoothstep(0.35, 0.75, big + mid * 0.2) * 0.75);
  float sm = abs(vPat.z); diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0004, 0.0016, sm));
  gHb = warp * weft * 0.00005 * fa + nz(P, 70.0) * 0.0009 + nz(P, 190.0) * 0.0003 - (1.0 - smoothstep(0.0, 0.0022, sm)) * 0.0006;
} else if (bt == 2) {                                           // worn leather
  float g1 = nz(P, 520.0), g2 = nz(P, 210.0); vec2 cr = nz2(P, 300.0);
  float crack = (1.0 - smoothstep(0.0, 0.11, abs(cr.x - cr.y))) * smoothstep(0.45, 0.7, mid * 0.5 + big * 0.5) * (1.0 - smoothstep(0.001, 0.003, fw));
  float wear = clamp(vPat.x + (big - 0.5) * 0.7 + (mid - 0.5) * 0.3, 0.0, 1.0);
  diffuseColor.rgb *= mix(0.68, 1.18, big) * mix(0.92, 1.06, g2);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 1.75, 1.55) + 0.012, wear * 0.55);
  diffuseColor.rgb *= 1.0 - crack * 0.32;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.215, 0.135), vPat.y * smoothstep(0.3, 0.7, big + mid * 0.25) * 0.65);
  float sm = abs(vPat.z), st = step(0.35, fract((P.y + P.x * 0.6 + P.z * 0.6) * 260.0)) * (1.0 - smoothstep(0.0005, 0.0010, abs(sm - 0.0042)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.32, 0.19), st * (1.0 - smoothstep(0.0008, 0.003, fw)) * 0.8);
  gHb = (g1 * 0.00010 + g2 * 0.00022) * (1.0 - smoothstep(0.0007, 0.003, fw)) + nz(P, 48.0) * 0.0007 - crack * 0.00018 + st * 0.0003;
  gRough = gRough + wear * 0.18 + (g2 - 0.5) * 0.14 + vPat.y * 0.25 + crack * 0.1;
} else if (bt == 3) {                                           // human skin
  gSkin = 1.0;
  float pore = nz(P, 1350.0), pb = nz(P, 520.0), blot = fbm3(P, 48.0);
  diffuseColor.rgb *= mix(0.86, 1.12, blot) * mix(0.93, 1.05, pore);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 0.83, 0.74), smoothstep(0.45, 0.75, nz(P, 85.0)) * 0.5);
  float stub = vPat.x * smoothstep(0.50, 0.64, nz(P, 1500.0)) * (1.0 - smoothstep(0.0005, 0.0016, fw)) + vPat.x * 0.34 * smoothstep(0.0005, 0.0016, fw);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.040, 0.029, 0.022), stub * 0.42);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.60, 0.62), vPat.x * 0.5);
  float lines = vPat.z;                                         // forehead / crow's feet furrows
  gHb = ((pore * 0.00007 + pb * 0.00011) * (1.0 - smoothstep(0.0005, 0.002, fw))) + nz(P, 150.0) * 0.00028 + lines * 0.0011;
  diffuseColor.rgb *= 1.0 - max(0.0, -lines) * 0.35;
  gRough = gRough + (pore - 0.5) * 0.22 + (pb - 0.5) * 0.12;
} else if (bt == 5) {                                           // denim: twill, slubs, fades
  float fa = 1.0 - smoothstep(0.0005, 0.0020, fw);
  float an = atan(P.z - sign(P.z) * 0.105, P.x) * 0.075;
  float tw = sin((P.y * 0.8 + an) * 4200.0), slub = nz(vec3(P.x, P.y * 0.07, P.z), 1000.0), sl2 = nz(vec3(P.x, P.y * 0.15, P.z), 300.0);
  float fade = clamp(vPat.x + (big - 0.5) * 0.9 + (sl2 - 0.5) * 0.12, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uFade, fade * 0.58);
  diffuseColor.rgb *= (1.0 + tw * 0.16 * fa) * (1.0 + (slub - 0.5) * 0.45 * mix(0.4, 1.0, fa)) * (1.0 + (sl2 - 0.5) * 0.10);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.195, 0.12), vPat.y * smoothstep(0.32, 0.72, big + mid * 0.22) * 0.7);
  float sm = abs(vPat.z); float st = step(0.3, fract(P.y * 300.0)) * (1.0 - smoothstep(0.0005, 0.0011, abs(sm - 0.0040)));
  diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.0003, 0.0018, sm));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.29, 0.11), st * (1.0 - smoothstep(0.0008, 0.003, fw)) * 0.75);
  gHb = tw * 0.00005 * fa + slub * 0.00016 * fa + nz(P, 80.0) * 0.0008 + nz(P, 260.0) * 0.00025 - (1.0 - smoothstep(0.0, 0.0025, sm)) * 0.0008;
} else if (bt == 6) {                                           // felt
  float f1 = nz(P, 1100.0), f2 = nz(P, 340.0);
  diffuseColor.rgb *= mix(0.78, 1.12, big) * mix(0.86, 1.1, f1) * mix(0.94, 1.05, f2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.235, 0.15), vPat.y * smoothstep(0.35, 0.75, big + mid * 0.2) * 0.6);
  diffuseColor.rgb *= 1.0 - vPat.x * 0.55 * smoothstep(0.2, 0.6, 1.0 - big * 0.6);   // sweat stain above the band
  gHb = (f1 * 0.00013 + f2 * 0.00018) * (1.0 - smoothstep(0.0008, 0.003, fw)) + nz(P, 60.0) * 0.0009;
} else if (bt == 7) {                                           // hoof horn: growth rings and fine vertical tubules
  float ring = sin(P.y * 620.0 + (big - 0.5) * 9.0) * 0.5 + 0.5, tub = nz(vec3(P.x, P.y * 0.05, P.z), 750.0);
  diffuseColor.rgb *= mix(0.72, 1.25, tub) * mix(0.82, 1.1, ring) * mix(0.75, 1.25, big);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.215, 0.13), smoothstep(0.05, 0.0, P.y) * 0.6 * smoothstep(0.2, 0.6, big));
  gHb = ring * 0.0005 + tub * 0.00016;
  gRough = gRough + (tub - 0.5) * 0.2;
} else if (bt == 8) {                                           // wool blanket
  float y1 = sin((abs(P.z) * 0.8 + P.y) * 1300.0), y2 = nz(P * vec3(1.0, 0.2, 0.2), 700.0);
  diffuseColor.rgb *= mix(0.72, 1.12, big) * (1.0 + y1 * 0.10 * (1.0 - smoothstep(0.001, 0.004, fw))) * mix(0.8, 1.15, y2);
  gHb = y1 * 0.00028 * (1.0 - smoothstep(0.001, 0.004, fw)) + y2 * 0.0004 + nz(P, 120.0) * 0.0007;
} else {
  diffuseColor.rgb *= mix(0.9, 1.06, big); gRough += (nz(P, 300.0) - 0.5) * 0.12;
}
if (uBloodN > 0) { float bl = bloodAt(P); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.135, 0.0045, 0.003) * mix(0.45, 1.2, mid), bl * 0.95); gRough = mix(gRough, 0.20, bl); gHb *= 1.0 - bl * 0.6; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(gRough, 0.08, 1.0);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = vMat.z;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = bumpN(normal, -vViewPosition, gHb);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.sheenColor = mix(vec3(0.55), diffuseColor.rgb * 1.7, 0.7) * vMat.y;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
if (gSkin > 0.5) {                                              // light bleeding through skin at the terminator
  float nl = dot(normal, directionalLights[0].direction);
  float sss = smoothstep(-0.45, 0.25, nl) * (1.0 - smoothstep(0.25, 0.8, nl));
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.20, 0.06, 0.03) * directionalLights[0].color * sss * 0.16 * gShadow;
}
#endif`)
      .replace('#include <aomap_fragment>', `
float ambientOcclusion = vAO;
reflectedLight.indirectDiffuse *= ambientOcclusion;
reflectedLight.indirectSpecular *= ambientOcclusion * ambientOcclusion;
sheenSpecularIndirect *= ambientOcclusion;
reflectedLight.directDiffuse *= mix(1.0, ambientOcclusion, 0.35);
reflectedLight.directSpecular *= mix(1.0, ambientOcclusion, 0.6);`);
  };
  m.customProgramCacheKey = () => 'creature' + (uniforms.uHem ? 'cloth' : '') + (uniforms.uScarfA ? 'scarf' : '');
  return m;
}

/* =====================================================================
   Turn a model's distance field into a skinned, coloured mesh
   o = { h, smooth, ao (scale of the occlusion rays), displace(q) -> metres along the normal }
   ===================================================================== */
function makeBones() {
  const bones = [], by = {}, worldPos = {};
  for (const [name, parent, p] of BONE_DEFS) {
    const b = new THREE.Bone(); b.name = name; worldPos[name] = p;
    const pp = parent ? worldPos[parent] : [0, 0, 0];
    b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
    b.userData.rest = b.position.clone();
    if (parent) by[parent].add(b);
    bones.push(b); by[name] = b;
  }
  return { bones, by, worldPos };
}
const tNum = {};
function tick(n, t) { tNum[n] = (tNum[n] || 0) + performance.now() - t; return performance.now(); }
/* Meshes sculpted in Blender (blender/*.py -> assets/models/*.bin): quantised positions, triangles, skin weights and baked occlusion.
   A model that is missing, or a browser without DecompressionStream, falls back to the distance field. */
const BAKED = /*%%MODELS%%*/{};
async function bakedModel(name) {
  if (!BAKED[name] || typeof DecompressionStream === 'undefined' || /[?&]sdf/.test(location.search)) return null;
  const raw = Uint8Array.from(atob(BAKED[name]), c => c.charCodeAt(0)), b = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const u = new Uint8Array(b), d = new DataView(b), nV = d.getUint32(4, true), nT = d.getUint32(8, true), fl = d.getUint32(12, true), bb = [0, 1, 2, 3, 4, 5].map(i => d.getFloat32(16 + i * 4, true));
  let at = 40; const pos = new Float32Array(nV * 3), idx = new Uint32Array(nT * 3);
  for (let c = 0; c < 3; c++) { let a = 0; for (let v = 0; v < nV; v++) { const z = u[at + v] | u[at + nV + v] << 8; a = (a + (z & 1 ? -(z + 1 >> 1) : z >> 1)) & 0xffff; pos[v * 3 + c] = bb[c] + (bb[c + 3] - bb[c]) * a / 65535; } at += nV * 2; }
  { let hi = 0; const n = nT * 3; for (let i = 0; i < n; i++) { const v = hi - (u[at + i] | u[at + n + i] << 8 | u[at + 2 * n + i] << 16); idx[i] = v; if (v === hi) hi++; } at += n * 3; }
  let si = null, sw = null, ao = null, tag = null;
  if (fl & 1) { si = new Uint16Array(nV * 4); sw = new Float32Array(nV * 4); for (let k = 0; k < 4; k++) for (let v = 0; v < nV; v++) { si[v * 4 + k] = u[at + k * nV + v]; sw[v * 4 + k] = u[at + (4 + k) * nV + v] / 255; } at += nV * 8; }
  if (fl & 2) { ao = new Float32Array(nV); for (let v = 0; v < nV; v++) ao[v] = u[at + v] / 255; at += nV; }
  if (fl & 4) tag = u.slice(at, at + nV);                                              // which piece of the garment: sole, heel, collar…
  return { nV, pos, idx, si, sw, ao, tag };
}
/* The sculpted mesh differs from the distance field by up to 2 cm. Everything that is laid on the body (tack, mane, whiskers) is marched to the
   field first and then moved on to the real skin; tack also takes its skin weights from the skin underneath. */
var SURFS = new Map();                                                             // a model's primitives -> its mesh in a grid of 1.5 cm cells
function keepSurface(key, geo) {
  const p = geo.attributes.position.array, n = p.length / 3, g = new Map(), S = 0.015; for (let v = 0; v < n; v++) { const k = cellKey(p[v * 3] / S, p[v * 3 + 1] / S, p[v * 3 + 2] / S); let l = g.get(k); if (!l) g.set(k, l = []); l.push(v); }
  SURFS.set(key, { p, nr: geo.attributes.normal.array, si: geo.attributes.skinIndex.array, sw: geo.attributes.skinWeight.array, g, S });
}
const cellKey = (x, y, z) => (Math.floor(x) + 512) * 1048576 + (Math.floor(y) + 512) * 1024 + Math.floor(z) + 512;
function eachNear(F, q, R, fn) { for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) { const l = F.g.get(cellKey(q[0] / F.S + i, q[1] / F.S + j, q[2] / F.S + k)); if (l) for (const v of l) fn(v); } }
function marchToSurface(o, d, max) {
  const s = marchSDF(o, d, max), F = SURFS && SURFS.get(prims); if (!F) return s;         // (the eyes and ears are placed before this file runs)
  const n = gradJS(s, 0.004); let a = 0, b = 0;
  eachNear(F, s, 2, v => { const x = F.p[v * 3] - s[0], y = F.p[v * 3 + 1] - s[1], z = F.p[v * 3 + 2] - s[2], f = F.nr[v * 3] * n[0] + F.nr[v * 3 + 1] * n[1] + F.nr[v * 3 + 2] * n[2]; if (f < 0.35) return;
    const h = x * n[0] + y * n[1] + z * n[2], w = Math.exp(-(x * x + y * y + z * z - h * h) / 5e-5) * f; a += w * h; b += w; });
  if (b < 1e-4) return s; const k = a / b / Math.max(0.35, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]); return [s[0] + d[0] * k, s[1] + d[1] * k, s[2] + d[2] * k];
}
function skinLike(geo, M) { // weights of the nearest skin for whatever lies on it
  const F = SURFS.get(M.prims), p = geo.attributes.position.array, si = geo.attributes.skinIndex.array, sw = geo.attributes.skinWeight.array; if (!F) return;
  for (let v = 0; v < p.length / 3; v++) { const q = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]]; let best = -1, e = 1; eachNear(F, q, 3, i => { const d = (F.p[i * 3] - q[0]) ** 2 + (F.p[i * 3 + 1] - q[1]) ** 2 + (F.p[i * 3 + 2] - q[2]) ** 2; if (d < e) { e = d; best = i; } });
    if (best >= 0) for (let k = 0; k < 4; k++) { si[v * 4 + k] = F.si[best * 4 + k]; sw[v * 4 + k] = F.sw[best * 4 + k]; } }
}
function loopSubdivide(m) { // one step of Loop's scheme; weights and occlusion are averaged along the edges
  const { nV, pos, idx } = m, nT = idx.length / 3, E = new Map(), ea = [], eb = [], ec = [], ed = [], mid = new Uint32Array(nT * 3);
  for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
    const a = idx[t * 3 + k], b = idx[t * 3 + (k + 1) % 3], c = idx[t * 3 + (k + 2) % 3], key = a < b ? a * nV + b : b * nV + a; let e = E.get(key);
    if (e === undefined) { e = ea.length; E.set(key, e); ea.push(a); eb.push(b); ec.push(c); ed.push(-1); } else if (ed[e] < 0) ed[e] = c;
    mid[t * 3 + k] = e;
  }
  const nE = ea.length, N = nV + nE, P = new Float32Array(N * 3), sum = new Float32Array(nV * 3), deg = new Uint16Array(nV), I = new Uint32Array(nT * 12), si = m.si && new Uint16Array(N * 4), sw = m.sw && new Float32Array(N * 4), ao = m.ao && new Float32Array(N);
  for (let e = 0; e < nE; e++) { const a = ea[e], b = eb[e], c = ec[e], d = ed[e]; deg[a]++; deg[b]++;
    for (let k = 0; k < 3; k++) { const A = pos[a * 3 + k], B = pos[b * 3 + k]; sum[a * 3 + k] += B; sum[b * 3 + k] += A; P[(nV + e) * 3 + k] = d < 0 ? (A + B) / 2 : (A + B) * 0.375 + (pos[c * 3 + k] + pos[d * 3 + k]) * 0.125; } }
  for (let v = 0; v < nV; v++) { const n = deg[v] || 1, w = 0.375 + 0.25 * Math.cos(TAU / n), be = (0.625 - w * w) / n; for (let k = 0; k < 3; k++) P[v * 3 + k] = pos[v * 3 + k] * (1 - n * be) + sum[v * 3 + k] * be; }
  for (let t = 0; t < nT; t++) { const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2], x = nV + mid[t * 3], y = nV + mid[t * 3 + 1], z = nV + mid[t * 3 + 2]; I.set([a, x, z, x, b, y, z, y, c, x, y, z], t * 12); }
  if (ao) { ao.set(m.ao); for (let e = 0; e < nE; e++) ao[nV + e] = (m.ao[ea[e]] + m.ao[eb[e]]) / 2; }
  if (si) { si.set(m.si); sw.set(m.sw); const bi = [], bw = [];
    for (let e = 0; e < nE; e++) { bi.length = bw.length = 0;
      for (const v of [ea[e], eb[e]]) for (let k = 0; k < 4; k++) { const w = m.sw[v * 4 + k]; if (w <= 0) continue; const b = m.si[v * 4 + k], j = bi.indexOf(b); if (j < 0) { bi.push(b); bw.push(w); } else bw[j] += w; }
      let s = 0; for (let k = 0; k < 4 && bi.length; k++) { let j = 0; for (let i = 1; i < bw.length; i++) if (bw[i] > bw[j]) j = i; si[(nV + e) * 4 + k] = bi[j]; sw[(nV + e) * 4 + k] = bw[j]; s += bw[j]; bi.splice(j, 1); bw.splice(j, 1); }
      for (let k = 0; k < 4; k++) sw[(nV + e) * 4 + k] /= s; } }
  let tag = null; if (m.tag) { tag = new Uint8Array(N); tag.set(m.tag); for (let e = 0; e < nE; e++) tag[nV + e] = Math.min(m.tag[ea[e]], m.tag[eb[e]]); }
  return { nV: N, pos: P, idx: I, si, sw, ao, tag };
}
async function meshModel(M, o, colorFn, label, p0, p1) {
  useModel(M);
  const h = o.h;
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const P of prims) if (P.op === 0) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], P.bb[c]); mx[c] = Math.max(mx[c], P.bb[c + 3]); }
  for (let c = 0; c < 3; c++) { mn[c] -= h * 2; mx[c] += h * 2; }
  const NX = Math.ceil((mx[0] - mn[0]) / h) + 1, NY = Math.ceil((mx[1] - mn[1]) / h) + 1, NZ = Math.ceil((mx[2] - mn[2]) / h) + 1;
  progress(p0, label); await nextFrame();
  let T = performance.now();
  let bk = o.baked ? await bakedModel(o.baked) : null, mesh; if (bk) { if (Q.sub && !o.dense) bk = loopSubdivide(bk); mesh = bk; o = { ...o, displace: o.fine || null }; }
  else { const G = await sampleField(mn, NX, NY, NZ, h, f => progress(p0 + (p1 - p0) * 0.55 * f)); T = tick('field', T); mesh = surfaceNets(G, NX, NY, NZ, mn, h); taubinSmooth(mesh.pos, mesh.idx, mesh.nV, o.smooth ?? 2); }
  const nV = mesh.nV;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.idx, 1));
  geo.computeVertexNormals();
  T = tick('mesh', T);
  const nrm = geo.attributes.normal.array;
  const ao = bk && bk.ao ? bk.ao.map(a => clamp(0.12 + 0.90 * a, 0, 1)) : bakeAO(mesh.pos, nrm, nV, o.ao ?? 1);
  T = tick('ao', T);
  progress(p0 + (p1 - p0) * 0.65); await nextFrame();
  const skinIndex = new Uint16Array(nV * 4), skinWeight = new Float32Array(nV * 4), color = new Float32Array(nV * 3);
  const aMat = new Float32Array(nV * 4), aBump = new Float32Array(nV), aFlow = new Float32Array(nV * 3), aPat = new Float32Array(nV * 3);
  const D = new Float32Array(BONE_COUNT);
  const out = { c: new THREE.Color(), rough: 0.6, sheen: 0, metal: 0, breath: 0, bump: 0, flow: [0, -1, 0], pat: [0, 0, 0] };
  const q = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, s: null, near: null, ao: 1,
    wOf(name) { const bi = BI[name]; let w = 0; for (let k = 0; k < 4; k++) if (this.s[k] === bi) w += this.s[4 + k]; return w; } };
  const disp = o.displace ? new Float32Array(nV) : null;
  SKIN_FALL = o.fall ?? 0.014;
  let last = performance.now();
  for (let v = 0; v < nV; v++) {
    q.x = mesh.pos[v * 3]; q.y = mesh.pos[v * 3 + 1]; q.z = mesh.pos[v * 3 + 2];
    q.nx = nrm[v * 3]; q.ny = nrm[v * 3 + 1]; q.nz = nrm[v * 3 + 2]; q.ao = ao[v];
    q.s = skinAt(q.x, q.y, q.z, D); q.near = NEAR_PRIM; q.tag = bk && bk.tag ? bk.tag[v] : -1;
    if (bk && bk.si) for (let k = v * 4; k < v * 4 + 4; k++) { skinIndex[k] = bk.si[k]; skinWeight[k] = bk.sw[k]; } else for (let k = 0; k < 4; k++) { skinIndex[v * 4 + k] = q.s[k]; skinWeight[v * 4 + k] = q.s[4 + k]; }
    out.pat[0] = out.pat[1] = 0; out.pat[2] = 0; out.metal = 0; out.breath = 0;
    colorFn(q, out);
    color[v * 3] = out.c.r; color[v * 3 + 1] = out.c.g; color[v * 3 + 2] = out.c.b;
    aMat[v * 4] = out.rough; aMat[v * 4 + 1] = out.sheen; aMat[v * 4 + 2] = out.metal; aMat[v * 4 + 3] = out.breath; aBump[v] = out.bump;
    for (let k = 0; k < 3; k++) { aFlow[v * 3 + k] = out.flow[k]; aPat[v * 3 + k] = out.pat[k]; }
    if (disp) disp[v] = o.displace(q);
    if ((v & 4095) === 0 && performance.now() - last > 120) { progress(p0 + (p1 - p0) * (0.65 + 0.35 * v / nV)); await nextFrame(); last = performance.now(); }
  }
  SKIN_FALL = 0.014;
  if (disp) {
    for (let v = 0; v < nV; v++) for (let k = 0; k < 3; k++) mesh.pos[v * 3 + k] += nrm[v * 3 + k] * disp[v];
    geo.computeVertexNormals();
    for (let v = 0; v < nV; v++) if (disp[v] < 0) ao[v] = Math.max(0.1, ao[v] * (1 + disp[v] * 38));       // folds shade themselves
  }
  T = tick('skin', T);
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 1));
  geo.setAttribute('aMat', new THREE.Float32BufferAttribute(aMat, 4));
  geo.setAttribute('aBump', new THREE.Float32BufferAttribute(aBump, 1));
  geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(aFlow, 3));
  geo.setAttribute('aPat', new THREE.Float32BufferAttribute(aPat, 3));
  if (bk) keepSurface(M.prims, geo);
  return { geo, D, stats: { NX, NY, NZ, verts: nV, tris: mesh.idx.length / 3 } };
}
// The creature material also dresses ordinary meshes (hat, straps, spurs): fill the attributes with constants.
function dress(geo, { color, rough = 0.6, sheen = 0, metal = 0, bump = 4, pat = [0, 0, 0] }) {
  const n = geo.attributes.position.count, c = C(color);
  const fill = (name, arr) => { if (geo.attributes[name]) return; const a = new Float32Array(n * arr.length); for (let i = 0; i < a.length; i++) a[i] = arr[i % arr.length]; geo.setAttribute(name, new THREE.BufferAttribute(a, arr.length)); };
  fill('color', [c.r, c.g, c.b]); fill('aAO', [1]); fill('aMat', [rough, sheen, metal, 0]); fill('aBump', [bump]); fill('aFlow', [0, -1, 0]); fill('aPat', pat);
  return geo;
}
/* A leather strap along a polyline. pts: [x,y,z], nrms: outward normals; rectangular section with rounded edges. */
function strapGeo(pts, nrms, width, thick, closed = false) {
  const n = pts.length, P = [], N = [], I = [], S = [];
  const prof = [[-0.5, 0, -0.6, -0.4], [-0.5, 0.6, -0.85, 0.5], [-0.38, 1, -0.25, 1], [0.38, 1, 0.25, 1], [0.5, 0.6, 0.85, 0.5], [0.5, 0, 0.6, -0.4]];
  for (let i = 0; i < n; i++) {
    const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(i - 1, 0)], b = closed ? pts[(i + 1) % n] : pts[Math.min(i + 1, n - 1)];
    const t = vnorm(vsub(b, a)), side = vnorm(vcross(t, nrms[i])), up = vnorm(vcross(side, t));
    const w = typeof width === 'function' ? width(i / (n - 1)) : width;
    for (const [s, u, ns, nu] of prof) {
      P.push(...vadd(pts[i], vadd(vmul(side, s * w), vmul(up, u * thick)))); N.push(...vnorm(vadd(vmul(side, ns), vmul(up, nu)))); S.push(0, 0, (0.5 - Math.abs(s)) * w);
    }
  }
  const K = prof.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = a + 1, c = ((i + 1) % n) * K + k, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aPat', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I);
  return g;
}
// closed loop around the current model: rays from `c` in the plane (u, v), landing on the surface
function loopOnSurface(c, u, v, n, lift, a0 = 0, a1 = TAU, maxD = 0.5) {
  const pts = [], nr = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / (a1 - a0 > 6.2 ? n : n - 1), d = vnorm(vadd(vmul(u, Math.cos(a)), vmul(v, Math.sin(a))));
    const s = marchToSurface(c, d, maxD), g = gradJS(s, 0.004);
    pts.push(vmad(s, g, lift)); nr.push(g);
  }
  return { pts, nr };
}
