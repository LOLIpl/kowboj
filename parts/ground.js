
/* =====================================================================
   What the ground is made of: eight tiling surfaces painted once by the graphics card
   (stones, straw, needles, ripples, cracks are real shapes, not just noise), then blended by height
   0 soil · 1 dry thatch · 2 wind-rippled sand · 3 forest floor · 4 layered rock · 5 gravel · 6 cracked clay · 7 moss and clover
   ===================================================================== */
const GROUND = { n: 8, col: { value: null }, nrm: { value: null }, size: [2.4, 2.2, 3.4, 2.6, 6.5, 2.2, 3.6, 2.0] };
const PAINT_GLSL = `precision highp float; precision highp int; varying vec2 vUv;
uvec3 h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 H3(vec2 c, float n, float s){ c = mod(c, n); return vec3(h3(uvec3(uint(c.x), uint(c.y), uint(s * 17.0 + 5.0)))) / 4294967295.0; }
float pn(vec2 p, float n, float s){ p *= n; vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(H3(i, n, s).x, H3(i + vec2(1, 0), n, s).x, f.x), mix(H3(i + vec2(0, 1), n, s).x, H3(i + vec2(1, 1), n, s).x, f.x), f.y); }
float pf(vec2 p, float n, float s){ float a = 0.5, r = 0.0; for (int i = 0; i < 5; i++) { r += a * pn(p, n, s + float(i)); n *= 2.0; a *= 0.5; } return r / 0.969; }
// stones lying in the ground: (height, which one, how close to its edge)
vec3 stones(vec2 p, float n, float dens, float s){ vec2 q = p * n, i = floor(q); vec3 b = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y); vec3 h = H3(c, n, s), g = H3(c, n, s + 40.0); if (h.z > dens) continue; float R = mix(0.16, 0.50, g.x * g.x), a = g.y * 6.2832; vec2 d = q - c - 0.5 - (h.xy - 0.5) * 0.7; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d; d.y *= mix(1.0, 1.7, g.z); float t = atan(d.y, d.x), r = length(d) / (R * (1.0 + 0.13 * sin(t * 3.0 + g.x * 30.0) + 0.07 * sin(t * 5.0 + g.y * 40.0))); float k = 1.0 - pow(min(r, 1.0), 3.2); if (k * R > b.x) b = vec3(k * R, g.z + g.x, r); } return b; }
// straws, needles, twigs: short bent lines thrown over each other; (height, which one, along it)
vec3 straws(vec2 p, float n, float len, float wid, float fall, float s){ vec2 q = p * n, i = floor(q); vec3 b = vec3(0.0); for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 c = i + vec2(x, y); for (int k = 0; k < 3; k++) { vec3 h = H3(c, n, s + float(k) * 3.0), g = H3(c, n, s + 60.0 + float(k) * 3.0); float a = fall < 0.0 ? h.z * 6.2832 : 0.9 + (h.z - 0.5) * fall, L = len * (0.5 + 0.7 * g.y); vec2 d = q - c - h.xy; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d; float t = clamp(d.x / L, -1.0, 1.0); d.y += (g.z - 0.5) * 0.5 * t * t * L; float w = wid * (0.6 + 0.8 * g.x) * (1.0 - 0.6 * abs(t)), e = length(vec2(d.x - t * L, d.y)) / w; if (e < 1.0) { float o = (0.35 + 0.65 * g.x) * sqrt(1.0 - e * e * 0.9); if (o > b.x) b = vec3(o, g.y, t * 0.5 + 0.5); } } } return b; }
// fallen leaves, clover: ovals with a rib
vec3 leaves(vec2 p, float n, float dens, float s){ vec2 q = p * n, i = floor(q); vec3 b = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y); for (int k = 0; k < 2; k++) { vec3 h = H3(c, n, s + float(k)), g = H3(c, n, s + 80.0 + float(k)); if (g.z > dens) continue; float a = h.z * 6.2832; vec2 d = q - c - h.xy; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d / (0.28 + 0.22 * g.x); float w = 0.55 * sqrt(max(0.0, 1.0 - d.x * d.x)) * (1.0 - 0.25 * d.x), e = abs(d.y) / max(w, 1e-3); if (abs(d.x) < 1.0 && e < 1.0) { float o = 0.4 + 0.5 * g.y + 0.12 * (1.0 - e) - 0.10 * smoothstep(0.12, 0.0, e); if (o > b.x) b = vec3(o, g.y, e); } } } return b; }
vec4 cells(vec2 p, float n, float s){ vec2 q = p * n, i = floor(q), mr; float m = 9.0, m2 = 9.0; vec3 id; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(x, y); vec3 h = H3(i + c, n, s); vec2 r = c + h.xy * 0.86 + 0.07 - (q - i); float d = dot(r, r); if (d < m) { m = d; mr = r; id = h; } } for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 c = vec2(x, y); vec3 h = H3(i + c, n, s); vec2 r = c + h.xy * 0.86 + 0.07 - (q - i), e = r - mr; if (dot(e, e) > 1e-5) m2 = min(m2, dot(0.5 * (mr + r), normalize(e))); } return vec4(m2, id.x, id.y, sqrt(m)); }
vec4 soil(vec2 p, float s){ float a = pf(p, 5.0, s), b = pf(p, 22.0, s + 9.0), c = pn(p, 190.0, s + 20.0); vec3 g = stones(p, 58.0, 0.55, s), g2 = stones(p, 120.0, 0.6, s + 3.0); vec3 k = mix(vec3(0.155, 0.103, 0.060), vec3(0.360, 0.262, 0.165), a * 0.55 + b * 0.45) * (0.82 + 0.36 * c); k = mix(k, mix(vec3(0.20, 0.145, 0.095), vec3(0.42, 0.33, 0.23), g2.y * 0.6), step(0.001, g2.x) * 0.5); float h = a * 0.40 + b * 0.30 + g.x * 0.28 + g2.x * 0.12 + c * 0.03; k = mix(k, mix(vec3(0.23, 0.18, 0.13), vec3(0.47, 0.40, 0.31), fract(g.y * 3.7)) * (0.75 + 0.5 * c), smoothstep(0.02, 0.10, g.x) * 0.85); return vec4(k, h); }
void main(){ vec2 p = vUv; vec4 o = vec4(0.0);
#if LAYER == 0
  o = soil(p, 1.0);
#elif LAYER == 1
  { o = soil(p, 31.0); o.rgb *= 0.62; o.a *= 0.35; vec3 a = straws(p, 26.0, 1.15, 0.085, -1.0, 2.0), b = straws(p, 44.0, 1.0, 0.085, 2.6, 5.0), c = straws(p, 15.0, 1.0, 0.055, -1.0, 8.0); vec3 d = a.x > b.x * 0.85 ? a : b; if (c.x * 1.05 > d.x) d = c; vec3 st = mix(vec3(0.30, 0.215, 0.105), vec3(0.66, 0.545, 0.315), fract(d.y * 5.3)); st = mix(st, vec3(0.50, 0.46, 0.40), step(0.72, fract(d.y * 11.7)) * 0.6); st *= 0.55 + 0.6 * d.x; float m = smoothstep(0.05, 0.28, d.x); o.rgb = mix(o.rgb, st, m); o.a = mix(o.a, 0.35 + d.x * 0.6, m); }
#elif LAYER == 2
  { float w = (pf(p, 3.0, 4.0) - 0.5) * 1.5 + (pn(p, 9.0, 6.0) - 0.5) * 0.36, u = p.x * 4.0 + p.y * 22.0 + w * 2.4, f = fract(u), r = f < 0.66 ? smoothstep(0.0, 1.0, f / 0.66) : 1.0 - smoothstep(0.0, 1.0, (f - 0.66) / 0.34); float am = 0.35 + 0.65 * smoothstep(0.32, 0.62, pf(p, 4.0, 12.0)), g = pn(p, 340.0, 3.0), g2 = pn(p, 480.0, 5.0), a = pf(p, 6.0, 15.0); vec3 k = mix(vec3(0.440, 0.215, 0.110), vec3(0.655, 0.375, 0.215), a * 0.5 + r * am * 0.42) * (0.84 + 0.22 * g + 0.12 * g2); k = mix(k, vec3(0.23, 0.12, 0.08), step(0.80, g2) * 0.35 * (1.0 - r)); vec3 s = stones(p, 46.0, 0.10, 21.0); k = mix(k, mix(vec3(0.30, 0.17, 0.11), vec3(0.56, 0.42, 0.31), s.y * 0.6), smoothstep(0.02, 0.1, s.x)); o = vec4(k, 0.35 + r * am * 0.30 + a * 0.14 + g * 0.02 + s.x * 0.5); }
#elif LAYER == 3
  { float a = pf(p, 5.0, 41.0), c = pn(p, 210.0, 44.0); vec3 k = mix(vec3(0.060, 0.040, 0.025), vec3(0.135, 0.092, 0.056), a) * (0.8 + 0.4 * c); float h = a * 0.25; vec3 n1 = straws(p, 34.0, 1.35, 0.052, -1.0, 43.0), n2 = straws(p, 52.0, 1.2, 0.055, -1.0, 47.0), d = n1.x > n2.x ? n1 : n2; vec3 nd = mix(vec3(0.150, 0.080, 0.036), vec3(0.375, 0.215, 0.100), fract(d.y * 7.1)) * (0.45 + 0.75 * d.x); float m = smoothstep(0.05, 0.3, d.x) * smoothstep(0.22, 0.48, pf(p, 6.0, 71.0) + 0.12); k = mix(k, nd, m); h = mix(h, 0.22 + d.x * 0.30, m);
    vec3 l = leaves(p, 15.0, 0.30, 51.0); if (l.x > 0.0) { vec3 lc = mix(vec3(0.23, 0.115, 0.045), vec3(0.47, 0.315, 0.095), fract(l.y * 4.3)) * (0.75 + 0.35 * l.z); k = lc; h = 0.45 + l.x * 0.25; } vec3 t = straws(p, 5.0, 0.75, 0.030, -1.0, 55.0); if (t.x > 0.45) { k = mix(vec3(0.085, 0.062, 0.045), vec3(0.235, 0.185, 0.140), t.x) * (0.7 + 0.5 * c); h = 0.62 + t.x * 0.25; } o = vec4(k, h); }
#elif LAYER == 4
  { float w = (pf(p, 3.0, 81.0) - 0.5) * 0.16, v = p.y + w, b1 = pn(vec2(p.x * 0.25 + 0.01, v), 24.0, 83.0), b2 = pn(vec2(p.x * 0.125, v), 64.0, 85.0), g = pf(p, 40.0, 86.0); vec4 c = cells(vec2(p.x, p.y) + w * 0.4, 7.0, 88.0), c2 = cells(p + w, 17.0, 90.0); float cr = 1.0 - smoothstep(0.0, 0.045, c.x), cr2 = 1.0 - smoothstep(0.0, 0.05, c2.x), st = smoothstep(0.35, 0.65, b1); vec3 k = mix(vec3(0.275, 0.150, 0.095), vec3(0.505, 0.325, 0.215), st * 0.55 + b2 * 0.35 + c.y * 0.15) * (0.72 + 0.5 * g); k *= 1.0 - 0.55 * cr - 0.28 * cr2; o = vec4(k, 0.35 + st * 0.22 + b2 * 0.10 + c.y * 0.12 + g * 0.14 - cr * 0.22 - cr2 * 0.07); }
#elif LAYER == 5
  { o = soil(p, 61.0); o.a *= 0.4; vec3 a = stones(p, 13.0, 0.75, 62.0), b = stones(p, 27.0, 0.9, 63.0), c = stones(p, 60.0, 0.95, 64.0); float g = pn(p, 260.0, 66.0), ha = a.x * 1.15, hb = b.x * 0.62, hc = c.x * 0.32; vec3 d = ha > hb ? (ha > hc ? vec3(ha, a.yz) : vec3(hc, c.yz)) : (hb > hc ? vec3(hb, b.yz) : vec3(hc, c.yz)); float t = fract(d.y * 9.1); vec3 k = mix(mix(vec3(0.215, 0.165, 0.125), vec3(0.47, 0.395, 0.310), t), mix(vec3(0.36, 0.185, 0.115), vec3(0.275, 0.265, 0.25), step(0.5, fract(d.y * 3.3))), step(0.62, fract(d.y * 5.7))) * (0.70 + 0.55 * g); float m = smoothstep(0.0, 0.03, d.x); o.rgb = mix(o.rgb * 0.72, k, m); o.a = mix(o.a, 0.30 + d.x * 1.15, m); }
#elif LAYER == 6
  { vec2 q = p + (vec2(pn(p, 14.0, 91.0), pn(p, 14.0, 92.0)) - 0.5) * 0.035; vec4 c = cells(q, 11.0, 93.0), f = cells(q, 26.0, 95.0); float g = pf(p, 60.0, 96.0), a = pf(p, 4.0, 97.0), cr = smoothstep(0.0, 0.075, c.x), cr2 = smoothstep(0.0, 0.045, f.x), rim = smoothstep(0.30, 0.02, c.x); vec3 k = mix(vec3(0.385, 0.255, 0.165), vec3(0.610, 0.455, 0.325), a * 0.6 + c.y * 0.3 + g * 0.25) * (0.86 + 0.28 * g); k *= mix(0.22, 1.0, cr) * mix(0.82, 1.0, cr2); o = vec4(k, cr * (0.42 + 0.13 * rim + 0.08 * c.y) + cr2 * 0.05 + g * 0.06); }
#else
  { float a = pf(p, 7.0, 101.0), c = pn(p, 230.0, 102.0), b = pf(p, 30.0, 103.0); vec3 k = mix(vec3(0.052, 0.072, 0.024), vec3(0.165, 0.215, 0.066), a * 0.5 + b * 0.5) * (0.72 + 0.5 * c); float h = a * 0.35 + b * 0.22; vec3 g = straws(p, 40.0, 0.95, 0.075, -1.0, 104.0); float m = smoothstep(0.1, 0.4, g.x); k = mix(k, mix(vec3(0.085, 0.125, 0.034), vec3(0.335, 0.345, 0.125), fract(g.y * 5.1)) * (0.5 + 0.7 * g.x), m * 0.9); h = mix(h, 0.35 + g.x * 0.35, m); vec3 l = leaves(p, 26.0, 0.42, 107.0); if (l.x > 0.0) { k = mix(vec3(0.095, 0.150, 0.045), vec3(0.205, 0.265, 0.090), l.y) * (0.8 + 0.25 * l.z); h = 0.5 + l.x * 0.3; } o = vec4(k, h); }
#endif
  gl_FragColor = o; }`;
const PAINTER = { m: [], sc: null, cam: null, ready: null };
function startPainter() { // the programs compile on the driver's own threads; paintGround() picks them up later
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const sc = PAINTER.sc = new THREE.Scene(); PAINTER.cam = new THREE.Camera(); for (let l = 0; l < GROUND.n; l++) { const m = new THREE.ShaderMaterial({ defines: { LAYER: l }, vertexShader: vs, fragmentShader: PAINT_GLSL, depthTest: false, depthWrite: false, toneMapped: false }), o = new THREE.Mesh(tri, m); o.frustumCulled = false; sc.add(o); PAINTER.m.push(m); }
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); renderer.setRenderTarget(rt); PAINTER.ready = renderer.compileAsync(sc, PAINTER.cam).catch(() => {}); renderer.setRenderTarget(null); PAINTER.tri = tri;
}
async function paintGround() {
  await PAINTER.ready;
  const S = Q.grass > 0.3 ? 1024 : 512, tri = PAINTER.tri;
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const tmp = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter });
  const arr = () => { const t = new THREE.WebGLArrayRenderTarget(S, S, GROUND.n, { depthBuffer: false }); Object.assign(t.texture, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 }); return t; }; // the target ignores texture options given to its constructor
  const A = arr(), B = arr();
  const copy = mk('varying vec2 vUv; uniform sampler2D tA; void main(){ vec4 c = texture2D(tA, vUv); gl_FragColor = vec4(sqrt(clamp(c.rgb, 0.0, 1.0)), clamp(c.a, 0.0, 1.0)); }', { tA: { value: tmp.texture } });
  const nrm = mk(`varying vec2 vUv; uniform sampler2D tA; uniform float uK; float h(vec2 o){ return texture2D(tA, vUv + o / ${S}.0).a; }
void main(){ float c = h(vec2(0.0)), x = (h(vec2(1, 0)) - h(vec2(-1, 0))) * 0.6 + (h(vec2(2, 0)) - h(vec2(-2, 0))) * 0.2, y = (h(vec2(0, 1)) - h(vec2(0, -1))) * 0.6 + (h(vec2(0, 2)) - h(vec2(0, -2))) * 0.2, o = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, r = 2.0 + float(i) * 1.1; o += max(0.0, h(vec2(cos(a), sin(a)) * r) - c - 0.02 * r * 0.2); } gl_FragColor = vec4(clamp(vec2(x, y) * uK * 0.25 + 0.5, 0.0, 1.0), clamp(1.0 - o / 16.0 * 5.5, 0.0, 1.0), 1.0); }`, { tA: { value: tmp.texture }, uK: { value: 1 } });
  const sc = new THREE.Scene(), cam = new THREE.Camera(), m = new THREE.Mesh(tri, copy), relief = [0.020, 0.0065, 0.026, 0.0085, 0.15, 0.032, 0.020, 0.0065], old = renderer.getRenderTarget(); m.frustumCulled = false; sc.add(m);
  for (let l = 0; l < GROUND.n; l++) { m.material = PAINTER.m[l]; renderer.setRenderTarget(tmp); renderer.render(sc, cam); nrm.uniforms.uK.value = relief[l] * S / GROUND.size[l] * 0.9; m.material = copy; renderer.setRenderTarget(A, l); renderer.render(sc, cam); m.material = nrm; renderer.setRenderTarget(B, l); renderer.render(sc, cam); }
  renderer.setRenderTarget(old); tmp.dispose(); for (const x of [...PAINTER.m, copy, nrm]) x.dispose(); GROUND.col.value = A.texture; GROUND.nrm.value = B.texture;
}
const LAND_GLSL = `uniform sampler2D uLA; uniform sampler2D uLB; const float L_INV = ${LANDTEX.inv.toExponential(6)}, L_HALF = ${(0.5 / LAND.N).toExponential(6)};
vec2 landUV(vec2 p){ return p * L_INV + 0.5; } vec4 landB(vec2 p){ return texture2D(uLB, landUV(p) + L_HALF); }\n`;
function terrainMaterial(far) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), two = Q.grass > 0.3, gnear = +(Q.groundNear || 70).toFixed(1);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uN3: { value: N3 }, uNear: TERR.uC, tGc: GROUND.col, tGn: GROUND.nrm, uLA: LANDTEX.uA, uLB: LANDTEX.uB });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; varying vec4 vG; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG; vW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vG; varying vec3 vW; uniform vec3 uNear; uniform mediump sampler2DArray tGc; uniform mediump sampler2DArray tGn; ${NOISE_GLSL} ${LAND_GLSL}
vec3 gC; float gHh; vec2 gS; float gA; vec3 gR3; float gRo; vec2 gX, gY; float gNear; vec3 gW;
// one surface: two copies of the tile, the second turned and larger, so that no pattern repeats to the eye
void tile(float l, float sz, vec2 p, float mixr, out vec4 c, out vec3 n){ vec2 u = p / sz, dx = gX / sz, dy = gY / sz; c = textureGrad(tGc, vec3(u, l), dx, dy); n = textureGrad(tGn, vec3(u, l), dx, dy).xyz; n.xy = (n.xy - 0.5) * 4.0;
  ${two ? `const mat2 M = mat2(0.6157, 0.7880, -0.7880, 0.6157); vec2 u2 = M * u * 0.617 + 0.37; dx = M * dx * 0.617; dy = M * dy * 0.617; vec4 c2 = textureGrad(tGc, vec3(u2, l), dx, dy); vec3 n2 = textureGrad(tGn, vec3(u2, l), dx, dy).xyz; n2.xy = ((n2.xy - 0.5) * 4.0) * M; float k = smoothstep(-0.12, 0.12, mixr - 0.5 + (c2.a - c.a) * 0.35); c = mix(c, c2, k); n = mix(n, n2, k);` : ''} c.rgb *= c.rgb; }
void over(float l, float sz, float amt, vec3 tint, float ro, float mixr){ if (amt < 0.004) return; vec4 c; vec3 n; tile(l, sz, gW.xz, mixr, c, n); float k = clamp(amt + (amt * (1.0 - amt)) * 4.0 * ((c.a - gHh) * 1.5) * mix(0.3, 1.0, gNear), 0.0, 1.0); k = mix(k, smoothstep(0.2, 0.8, k), gNear * 0.8); gC = mix(gC, c.rgb * tint, k); gHh = mix(gHh, c.a, k); gS = mix(gS, n.xy, k); gA = mix(gA, n.z, k); gRo = mix(gRo, ro, k); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${far ? 'if (max(abs(vW.x - uNear.x), abs(vW.z - uNear.y)) < uNear.z) discard;' : ''}
{ vec3 W = vW; gW = W; gX = dFdx(W.xz); gY = dFdy(W.xz); float dist = length(vViewPosition); gNear = 1.0 - smoothstep(${two ? '12.0' : '9.0'}, ${gnear.toFixed(1)}, dist);
  vec4 B = landB(W.xz), A = texture2D(uLA, landUV(W.xz)); float des = B.r, wood = B.g, flow = B.b; vec3 q3 = vec3(W.x, 3.0, W.z);
  float a = fbm3(q3, 0.47), b = fbm3(q3 + 17.0, 2.6), m1 = nz(q3 + 31.0, 0.33), m2 = nz(q3 + 47.0, 0.21), m3 = nz(q3 + 71.0, 0.17), br = nz(q3 + 5.0, 0.83) * 0.6 + nz(q3 + 8.0, 2.3) * 0.4, big = nz(q3 + 90.0, 0.045);
  gC = vec3(0.2); gHh = 0.4; gS = vec2(0.0); gA = 1.0; gRo = 0.97; float pr = clamp(1.0 - des - wood, 0.0, 1.0);
  vec3 tone = mix(vec3(0.90, 0.95, 1.02), vec3(1.12, 1.0, 0.88), m1) * mix(0.80, 1.18, big);
  // bare ground of each biome
  over(0.0, 2.4, 1.0, tone * mix(vec3(1.05), vec3(1.42, 0.88, 0.66), smoothstep(0.50, 0.66, m1) * 0.55 + des * 0.5), 0.97, br);
  over(2.0, 3.4, des * smoothstep(0.30, 0.52, 1.0 - flow * 0.5 + (b - 0.5) * 0.6), tone * 1.02, 0.95, br);
  over(6.0, 3.6, smoothstep(0.50, 0.62, m2 + flow * 0.12 - vG.z + (b - 0.5) * 0.16) * (1.0 - wood) * mix(1.0 - 0.8 * vG.x, 1.0, des) * (1.0 - vG.y) * mix(0.85, 1.0, des), tone * mix(vec3(0.98, 1.0, 1.02), vec3(1.08, 0.86, 0.72), des), 0.93, br);
  over(5.0, 2.2, clamp(smoothstep(0.50, 0.70, m3 + (b - 0.5) * 0.35 + (a - 0.5) * 0.2) + flow * 0.65 * smoothstep(0.35, 0.65, b), 0.0, 1.0) * (1.0 - wood * 0.93) * mix(0.85, 0.62, des), tone * mix(vec3(1.08), vec3(1.62, 1.04, 0.80), des), 0.90, br);
  over(3.0, 1.45, wood * smoothstep(0.10, 0.42, 1.0 - flow * 0.4 + (b - 0.5) * 0.5), tone * 1.12, 0.98, br);
  // what grows on it
  float cover = smoothstep(0.30, 0.64, vG.x + (b - 0.5) * 0.95 + (a - 0.5) * 0.5);
  over(1.0, 1.35, cover * (1.0 - wood) * 0.94, mix(diffuseColor.rgb / 0.30, vec3(1.0), 0.30) * mix(vec3(1.0), vec3(0.93, 1.0, 0.86), smoothstep(0.45, 0.7, a)), 0.96, br);
  over(7.0, 1.4, wood * smoothstep(0.42, 0.62, vG.x * 0.75 + (a - 0.5) * 0.6 + (b - 0.5) * 0.5), mix(vec3(1.0), vec3(1.25, 1.10, 0.75), m1), 0.95, br);
  // road, bare slopes, wet bank
  over(0.0, 2.4, vG.y * 0.96, mix(vec3(1.36, 1.28, 1.16), vec3(1.65, 1.16, 0.86), des) * mix(vec3(1.0), vec3(0.72, 0.70, 0.70), wood) * mix(0.9, 1.1, a), 0.97, br);
  gR3 = vec3(0.0); float rk = smoothstep(0.25, 0.75, vG.z + (b - 0.5) * 0.45);
  if (rk > 0.004) { vec3 n0 = ${far ? 'vec3(A.r * 2.0 - 254.0 / 255.0, 0.0, A.g * 2.0 - 254.0 / 255.0)' : 'normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz)'}; vec2 w = abs(n0.xz) + 0.02; w = pow(w, vec2(4.0)); w /= w.x + w.y; vec3 wy = W + vec3(0.0, (a - 0.5) * 1.6, 0.0), tx = dFdx(wy), ty = dFdy(wy); vec4 c0 = textureGrad(tGc, vec3(wy.zy / 6.5, 4.0), tx.zy / 6.5, ty.zy / 6.5), c1 = textureGrad(tGc, vec3(wy.xy / 6.5, 4.0), tx.xy / 6.5, ty.xy / 6.5), cc = c0 * w.x + c1 * w.y; vec3 s0 = textureGrad(tGn, vec3(wy.zy / 6.5, 4.0), tx.zy / 6.5, ty.zy / 6.5).xyz, s1 = textureGrad(tGn, vec3(wy.xy / 6.5, 4.0), tx.xy / 6.5, ty.xy / 6.5).xyz; cc.rgb *= cc.rgb;
    float band = nz(vec3(W.x * 0.02, W.y + a * 2.2, W.z * 0.02), 0.55); vec3 rc = cc.rgb * mix(mix(vec3(0.95, 1.02, 1.08), vec3(0.62, 0.74, 0.80), wood), vec3(1.42, 0.92, 0.70), des) * mix(0.72, 1.30, mix(0.5, band, 0.35 + 0.65 * des));
    float k = smoothstep(0.2, 0.8, rk + (cc.a - gHh) * 0.8 * rk * (1.0 - rk) * 4.0); gC = mix(gC, rc, k); gS *= 1.0 - k; gA = mix(gA, s0.z * w.x + s1.z * w.y, k); gRo = mix(gRo, 0.90, k); vec2 d0 = (s0.xy - 0.5) * 4.0, d1 = (s1.xy - 0.5) * 4.0; gR3 = k * (vec3(0.0, d0.y, d0.x) * w.x + vec3(d1.x, d1.y, 0.0) * w.y); }
  gC = mix(gC, vec3(0.080, 0.057, 0.037) * mix(0.7, 1.4, b), vG.w * 0.94); gRo = mix(gRo, mix(0.92, 0.35, smoothstep(0.4, 0.65, b)), vG.w);
  diffuseColor.rgb = gC * mix(1.0, gA, 0.55 * gNear) * mix(1.0, A.b, 0.75) * 1.04; gBaked = B.a; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRo, 0.1, 1.0);')
      .replace('#include <normal_fragment_begin>', far ? '#include <normal_fragment_begin>\n{ vec2 t = texture2D(uLA, landUV(vW.xz)).rg * 2.0 - 254.0 / 255.0; normal = normalize((viewMatrix * vec4(t.x, sqrt(max(0.05, 1.0 - dot(t, t))), t.y, 0.0)).xyz); }' : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(vec3(gS.x, 0.0, gS.y) * (1.0 - 0.6 * vG.w) + gR3, 0.0)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float g = mix(1.0, gA, gNear); reflectedLight.indirectDiffuse *= g * mix(1.0, texture2D(uLA, landUV(vW.xz)).b, 0.8); }');
  };
  m.customProgramCacheKey = () => 'ground' + far + two; return m;
}
