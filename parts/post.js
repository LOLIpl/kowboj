
/* =====================================================================
   Post-processing: ambient occlusion from depth, depth of field, light mist, bloom, film response
   ===================================================================== */
const POST = { rt: null, on: false };
function setupPost() {
  if (!Q.post) return;
  const hf = { type: THREE.HalfFloatType, depthBuffer: false }, mkT = o => new THREE.WebGLRenderTarget(4, 4, o);
  POST.rt = mkT({ type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  POST.ao = mkT({ depthBuffer: false }); POST.ao2 = mkT({ depthBuffer: false }); POST.dof = mkT(hf); POST.fog = mkT(hf); POST.fog2 = mkT(hf);
  POST.mip = Array.from({ length: 6 }, () => mkT(hf)); POST.ups = Array.from({ length: 5 }, () => mkT(hf));
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
  const V = () => new THREE.Vector2();
  const LIN = 'uniform highp sampler2D tD; uniform vec2 nf; float lin(vec2 u){ float z = texture2D(tD, u).x * 2.0 - 1.0; return 2.0 * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }\n';
  POST.mAO = mk(`${LIN} uniform vec2 px; uniform vec2 pr;
vec3 P(vec2 u){ float z = lin(u); return vec3((u * 2.0 - 1.0) * pr * z, -z); }
void main(){
  vec3 p = P(vUv); float z = -p.z; if (z > 140.0) { gl_FragColor = vec4(1.0); return; }
  vec3 r = P(vUv + vec2(px.x, 0.0)) - p, l = p - P(vUv - vec2(px.x, 0.0)), u = P(vUv + vec2(0.0, px.y)) - p, d = p - P(vUv - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, o[2];
  for (int k = 0; k < 2; k++) { // twice: the dark line where things touch, then the soft shade under crowns, banks and walls
    float R = k == 0 ? mix(0.30, 0.9, smoothstep(6.0, 60.0, z)) : clamp(z * 0.16, 1.3, 7.0), sr = min(R / (z * pr.y * 2.0), k == 0 ? 0.10 : 0.22), occ = 0.0;
    for (int i = 0; i < 10; i++) {
      float a = float(i) * 2.39996 + rot + float(k) * 1.3, q = sqrt((float(i) + 0.5) / 10.0);
      vec3 v = P(vUv + vec2(cos(a) * pr.y / pr.x, sin(a)) * q * sr) - p; float d2 = dot(v, v);
      occ += max(dot(v, n) - 0.003 * z - 0.006, 0.0) / (sqrt(d2) + 1e-4) * max(0.0, 1.0 - d2 / (R * R));
    }
    o[k] = occ / 10.0;
  }
  gl_FragColor = vec4(mix(pow(clamp(1.0 - o[0] * 2.3, 0.0, 1.0), 1.15) * clamp(1.0 - o[1] * 1.9, 0.25, 1.0), 1.0, smoothstep(70.0, 140.0, z)), 0.0, 0.0, 1.0);
}`, { tD: null, px: V(), pr: V(), nf: V() });
  POST.mBl = mk(`${LIN} uniform sampler2D tA; uniform vec2 px;
void main(){ float z = lin(vUv), s = 0.0, w = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 u = vUv + vec2(x, y) * px; float k = exp(-abs(lin(u) - z) / (0.03 * z + 0.02)); s += texture2D(tA, u).r * k; w += k; } gl_FragColor = vec4(s / w); }`, { tA: null, tD: null, px: V(), nf: V() });
  POST.mDn = mk(`uniform sampler2D tA; uniform vec2 px; uniform float first;
vec3 S(vec2 o){ vec3 c = min(texture2D(tA, vUv + o * px).rgb, vec3(30.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.9, 2.4, l) / (1.0 + l * 0.08); } return c; }
void main(){ vec3 a = S(vec2(0.0)) * 4.0 + (S(vec2(1.0, 1.0)) + S(vec2(-1.0, 1.0)) + S(vec2(1.0, -1.0)) + S(vec2(-1.0, -1.0))) * 2.0 + S(vec2(2.0, 0.0)) + S(vec2(-2.0, 0.0)) + S(vec2(0.0, 2.0)) + S(vec2(0.0, -2.0)); gl_FragColor = vec4(a / 16.0, 1.0); }`, { tA: null, px: V(), first: 0 });
  POST.mUp = mk(`uniform sampler2D tA; uniform sampler2D tB; uniform vec2 px;
void main(){ vec3 a = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) a += texture2D(tA, vUv + vec2(x, y) * px).rgb * (2.0 - abs(float(x))) * (2.0 - abs(float(y))); gl_FragColor = vec4(a / 16.0 * 0.85 + texture2D(tB, vUv).rgb, 1.0); }`, { tA: null, tB: null, px: V() });
  // shafts of light: every pixel walks towards the sun and counts how much open sky it meets
  POST.ray = mkT(hf); POST.ray2 = mkT(hf);
  POST.mRay = mk(`uniform highp sampler2D tD; uniform sampler2D tA; uniform vec2 uSun; uniform float uAsp;
void main(){
  vec2 st = (uSun - vUv) / 36.0; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), s = 0.0, w = 1.0, W = 0.0; vec2 u = vUv + st * j;
  for (int i = 0; i < 36; i++) { if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0) { vec2 q = (u - uSun) * vec2(uAsp, 1.0); s += w * step(0.99999, textureLod(tD, u, 0.0).x) * exp(-dot(q, q) * 5.0) * min(dot(textureLod(tA, u, 0.0).rgb, vec3(0.3, 0.5, 0.2)), 2.0); } W += w; w *= 0.965; u += st; }
  gl_FragColor = vec4(s / W);
}`, { tD: null, tA: null, uSun: V(), uAsp: 1 });
  POST.mRay2 = mk(`uniform sampler2D tA; uniform vec2 uSun; void main(){ vec2 st = (uSun - vUv) / 36.0 / 5.0; float s = 0.0; for (int i = -4; i <= 5; i++) s += textureLod(tA, vUv + st * float(i), 0.0).r; gl_FragColor = vec4(s / 10.0); }`, { tA: null, uSun: V() });
  // mist: every pixel of a small picture walks through the air, asks the shadow map and the baked land shadows whether the sun gets there, and gathers the light
  POST.mFog = mk(`${LIN} #include <packing>
${NOISE_GLSL} uniform sampler2D tS; uniform sampler2D uLA; uniform sampler2D uLB; uniform mat4 uC; uniform mat4 uS; uniform vec3 uEye; uniform vec2 pr; uniform vec3 uSunD; uniform float uT; uniform float uK;
void main(){
  float z = min(lin(vUv), 260.0); vec3 dir = mat3(uC) * vec3((vUv * 2.0 - 1.0) * pr, -1.0); float dl = length(dir), T = 1.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), t0 = 0.0, mu = dot(dir / dl, uSunD);
  float ph = 0.20 + 0.34 * (1.0 - 0.49) / pow(1.49 - 1.4 * mu, 1.5); vec3 I = vec3(0.0);
  for (int i = 0; i < 18; i++) {
    float u = (float(i) + j) / 18.0, t = z * u * u * 1.0, ds = (t - t0) * dl; t0 = t; vec3 p = uEye + dir * t; vec2 uv = p.xz * ${LANDTEX.inv.toExponential(6)} + 0.5; vec4 A = textureLod(uLA, uv, 0.0), B = textureLod(uLB, uv, 0.0);
    float h = max(p.y - (A.a * 90.0 - 20.0), 0.0), n = textureLod(uN3, (p * vec3(1.0, 1.6, 1.0) + vec3(uT * 0.7, 0.0, uT * 0.25)) * 0.0011, 0.0).r;
    float d = 0.00016 + exp(-h / 4.0) * smoothstep(0.36, 0.66, n) * (0.0011 + 0.0040 * B.g + 0.011 * (1.0 - A.b)) * (1.0 - 0.75 * B.r) + exp(-h / 20.0) * 0.0007 * B.g;
    vec4 c = uS * vec4(p, 1.0); float lit = B.a; if (all(greaterThan(c.xy, vec2(0.02))) && all(lessThan(c.xy, vec2(0.98))) && c.z < 1.0) lit *= step(c.z - 0.0015, unpackRGBAToDepth(textureLod(tS, c.xy, 0.0)));
    float e = exp(-d * ds * uK); I += T * (1.0 - e) * (vec3(1.0, 0.70, 0.42) * 2.1 * ph * lit + vec3(0.25, 0.30, 0.37)); T *= e;
  }
  gl_FragColor = vec4(I, T);
}`, { tD: null, nf: V(), pr: V(), tS: null, uN3: N3, uLA: null, uLB: null, uC: new THREE.Matrix4(), uS: new THREE.Matrix4(), uEye: new V3(), uSunD: sunDir, uT: 0, uK: 1 });
  POST.mFog2 = mk(`${LIN} uniform sampler2D tA; uniform vec2 px; void main(){ float z = lin(vUv), w = 0.0; vec4 s = vec4(0.0); for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 u = vUv + vec2(x, y) * px; float k = exp(-abs(lin(u) - z) / (0.06 * z + 0.05)); s += texture2D(tA, u) * k; w += k; } gl_FragColor = s / w; }`, { tA: null, tD: null, px: V(), nf: V() });
  // lens: what lies very far is a touch soft; through the sights the distance is sharp and what stands by the eye is not
  const COC = 'uniform vec2 uLens; float coc(float z){ return uLens.x * smoothstep(110.0, 700.0, z) + uLens.y * smoothstep(2.3, 0.7, z); }\n';
  POST.mDof = mk(`${LIN} ${COC} uniform sampler2D tA; uniform float uAsp;
void main(){
  float z = lin(vUv), c0 = coc(z), R = max(uLens.x, uLens.y), w = 1.0, near = 0.0, rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; vec3 s = min(texture2D(tA, vUv).rgb, vec3(12.0));
  for (int i = 0; i < 22; i++) { float q = sqrt((float(i) + 0.5) / 22.0) * R, a = float(i) * 2.39996 + rot; vec2 u = vUv + vec2(cos(a) / uAsp, sin(a)) * q; float zs = lin(u), cs = coc(zs), m = zs < 2.4 ? cs : min(cs, c0), k = smoothstep(0.0, 0.0006, m - q + 0.0006); s += min(texture2D(tA, u).rgb, vec3(12.0)) * k; w += k; if (zs < 2.4) near += k; }
  gl_FragColor = vec4(s / w, near / 22.0);
}`, { tA: null, tD: null, nf: V(), uLens: V(), uAsp: 1 });
  POST.mOut = mk(`uniform sampler2D tF; uniform sampler2D tZ; uniform vec2 fpx; ${COC} uniform sampler2D tA; uniform sampler2D tO; uniform sampler2D tB; uniform sampler2D tR; uniform highp sampler2D tD; uniform vec2 nf; uniform float uRay; uniform float uWeak; uniform float uT; uniform float uAim;
float lin(vec2 u){ float z = texture2D(tD, u).x * 2.0 - 1.0; return 2.0 * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }
void main(){
  vec2 q = vUv - 0.5; vec3 c = texture2D(tA, vUv).rgb; float z = lin(vUv);
  if (max(uLens.x, uLens.y) > 0.0002) { vec4 b = texture2D(tZ, vUv); c = mix(c, b.rgb, clamp(max(smoothstep(0.0003, 0.0013, coc(z)), b.a * 2.2), 0.0, 1.0)); }
  float o = texture2D(tO, vUv).r, l = dot(c, vec3(0.3, 0.6, 0.1));
  c *= mix(o, 1.0, smoothstep(0.5, 2.5, l) * 0.5) * mix(vec3(1.0), vec3(1.04, 1.0, 0.95), 1.0 - o);
  { vec2 g = vUv / fpx - 0.5, f = fract(g), i0 = (floor(g) + 0.5) * fpx; vec4 s = vec4(0.0); float w = 0.0; for (int i = 0; i < 4; i++) { vec2 e = vec2(float(i & 1), float(i >> 1)), u = i0 + e * fpx; float k = (mix(1.0 - f.x, f.x, e.x) * mix(1.0 - f.y, f.y, e.y) + 0.01) / (1.0 + 60.0 * abs(lin(u) - z) / z); s += texture2D(tF, u) * k; w += k; } s /= w; c = c * s.a + s.rgb; } // the mist is a small picture: take the neighbours that lie at the same distance
  c += texture2D(tB, vUv).rgb * 0.05 + vec3(1.0, 0.64, 0.34) * texture2D(tR, vUv).r * uRay * mix(0.30, 1.0, smoothstep(2.0, 60.0, z)); // thin air in front of near things
  c *= 1.0 - dot(q, q) * mix(0.32, 0.8, uAim); gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  { vec3 g = gl_FragColor.rgb; float y = dot(g, vec3(0.3, 0.59, 0.11)), gr = max(g.g - max(g.r, g.b), 0.0); g += vec3(0.30, -0.04, 0.0) * gr; // greens a little towards sage
    g = pow(max(g, 0.0), vec3(1.16)) * 1.06; g = mix(vec3(y), g, 1.30 - 0.7 * uWeak); g = mix(g, g * g * (3.0 - 2.0 * g), 0.42); g *= mix(vec3(0.98, 1.0, 1.025), vec3(1.02, 1.0, 0.965), smoothstep(0.03, 0.55, y)); gl_FragColor.rgb = max(g, 0.0); }
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.010;
}`, { tF: null, tZ: null, fpx: V(), uLens: V(), tA: null, tO: null, tB: null, tR: null, tD: null, nf: V(), uRay: 0, uWeak: 0, uT: 0, uAim: 0 });
  POST.mOut.toneMapped = true; setupMotes();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  POST.tri = new THREE.Mesh(g, POST.mOut); POST.tri.frustumCulled = false; POST.cam = new THREE.Camera(); POST.sc = new THREE.Scene(); POST.sc.add(POST.tri); POST.on = true; sizePost();
}
function sizePost() {
  if (!POST.rt) return; const s = renderer.getDrawingBufferSize(new THREE.Vector2()), hx = Math.max(1, s.x >> 1), hy = Math.max(1, s.y >> 1);
  POST.rt.setSize(s.x, s.y); POST.ao.setSize(hx, hy); POST.ao2.setSize(hx, hy); POST.ray.setSize(Math.max(1, hx >> 1), Math.max(1, hy >> 1)); POST.ray2.setSize(POST.ray.width, POST.ray.height); POST.fog.setSize(POST.ray.width, POST.ray.height); POST.fog2.setSize(POST.ray.width, POST.ray.height); POST.dof.setSize(hx, hy);
  POST.mip.forEach((m, i) => { m.setSize(Math.max(1, hx >> i), Math.max(1, hy >> i)); if (POST.ups[i]) POST.ups[i].setSize(m.width, m.height); });
}
const _sunP = new THREE.Vector3(), _sunV = new THREE.Vector3();
/* pollen and dust hanging in the light: a small box of specks that follows the camera */
function setupMotes() {
  const N = 260, B = 15, p = new Float32Array(N * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random() * B; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: FXU.uTime, uH: { value: 700 } }, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform float uH; varying float vA; const vec3 S = ${GL3(sunDir)};
      void main(){ float k = fract(dot(position, vec3(3.1, 7.7, 1.3))); vec3 q = position + vec3(uTime * (0.25 + 0.2 * k), sin(uTime * 0.5 + k * 40.0) * 0.25 + uTime * 0.03, cos(uTime * 0.37 + k * 70.0) * 0.4), o = cameraPosition - ${(B / 2).toFixed(1)};
        vec3 w = o + mod(q - o, ${B.toFixed(1)}); vec4 e = viewMatrix * vec4(w, 1.0); float d = -e.z; vec3 v = normalize(w - cameraPosition);
        vA = smoothstep(0.5, 1.6, d) * smoothstep(7.4, 4.0, length(w - cameraPosition)) * (0.06 + 0.94 * pow(max(dot(v, S), 0.0), 5.0)) * (0.55 + 0.45 * sin(uTime * 2.0 + k * 90.0));
        gl_Position = projectionMatrix * e; gl_PointSize = clamp(uH * (0.004 + 0.005 * k) / max(d, 0.3), 1.2, 9.0); }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(vec3(1.0, 0.78, 0.48) * 1.5, vA * smoothstep(0.5, 0.05, length(q)) * 0.8); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; scene.add(o); POST.motes = o;
}
function blit(m, to) { POST.tri.material = m; renderer.setRenderTarget(to); renderer.render(POST.sc, POST.cam); }
function render() {
  updateView();
  if (!POST.on || !POST.rt) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  const { rt, ao, ao2, mip, ups, mAO, mBl, mDn, mUp, mOut } = POST;
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), U = mAO.uniforms, B = mBl.uniforms;
  U.tD.value = B.tD.value = rt.depthTexture; U.px.value.set(1 / rt.width, 1 / rt.height); U.pr.value.set(th * camera.aspect, th); U.nf.value.set(camera.near, camera.far); B.nf.value.copy(U.nf.value); blit(mAO, ao);
  B.tA.value = ao.texture; B.px.value.set(1 / ao.width, 1 / ao.height); blit(mBl, ao2);
  let src = rt;
  mip.forEach((m, i) => { const D = mDn.uniforms; D.tA.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i === 0 ? 1 : 0; blit(mDn, m); src = m; });
  for (let i = ups.length - 1; i >= 0; i--) { const D = mUp.uniforms; D.tA.value = src.texture; D.tB.value = mip[i].texture; D.px.value.set(1 / src.width, 1 / src.height); blit(mUp, ups[i]); src = ups[i]; }
  const S = _sunP.copy(camera.position).addScaledVector(sunDir, 900).project(camera), facing = camera.getWorldDirection(_sunV).dot(sunDir), k = smoothstep(0.15, 0.62, facing) * (1 - 0.8 * HOUSE.inside);
  if (k > 0.01) { const R = POST.mRay.uniforms, T = POST.mRay2.uniforms; R.tD.value = rt.depthTexture; R.tA.value = rt.texture; R.uSun.value.set(S.x * 0.5 + 0.5, S.y * 0.5 + 0.5); R.uAsp.value = camera.aspect; blit(POST.mRay, POST.ray); T.tA.value = POST.ray.texture; T.uSun.value.copy(R.uSun.value); blit(POST.mRay2, POST.ray2); }
  { const F = POST.mFog.uniforms, G = POST.mFog2.uniforms; F.tD.value = G.tD.value = rt.depthTexture; F.nf.value.copy(U.nf.value); G.nf.value.copy(U.nf.value); F.pr.value.copy(U.pr.value); F.tS.value = sunFar.shadow.map ? sunFar.shadow.map.texture : null; F.uLA.value = LANDTEX.uA.value; F.uLB.value = LANDTEX.uB.value; F.uC.value.copy(camera.matrixWorld); F.uS.value.copy(sunFar.shadow.matrix); F.uEye.value.copy(camera.position); F.uT.value = FXU.uTime.value; F.uK.value = (1 - 0.7 * CAM.aim) * (1 - 0.85 * HOUSE.inside); blit(POST.mFog, POST.fog); G.tA.value = POST.fog.texture; G.px.value.set(1 / POST.fog.width, 1 / POST.fog.height); blit(POST.mFog2, POST.fog2); }
  const O = mOut.uniforms; O.uLens.value.set(0.0019 * (1 - CAM.aim), 0.011 * smoothstep(0.3, 1, CAM.aim)); if (Math.max(O.uLens.value.x, O.uLens.value.y) > 0.0002) { const D = POST.mDof.uniforms; D.tA.value = rt.texture; D.tD.value = rt.depthTexture; D.nf.value.copy(U.nf.value); D.uLens.value.copy(O.uLens.value); D.uAsp.value = camera.aspect; blit(POST.mDof, POST.dof); }
  O.tF.value = POST.fog2.texture; O.fpx.value.set(1 / POST.fog.width, 1 / POST.fog.height); O.tZ.value = POST.dof.texture; O.tR.value = POST.ray2.texture; O.tD.value = rt.depthTexture; O.nf.value.copy(U.nf.value); O.uRay.value = 0.72 * k; O.uWeak.value = 1 - smoothstep(0.1, 0.4, CW.hp); O.tA.value = rt.texture; O.tO.value = ao2.texture; O.tB.value = src.texture; O.uT.value = GAME.t % 10; O.uAim.value = CAM.aim; blit(mOut, null);
}
function resize() { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); sizePost(); }
addEventListener('resize', resize);
