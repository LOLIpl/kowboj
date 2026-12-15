
/* =====================================================================
   Particles: smoke, dust, sparks, water. One pool of camera-facing quads.
   ===================================================================== */
const FX = { N: 700, i: 0, list: [], mesh: null, light: null, shards: null, debris: [], holes: null, holeI: 0 };
function setupFX() {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
  const mk = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(FX.N * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  FX.aP = mk('iPos', 4); FX.aC = mk('iCol', 4); FX.aR = mk('iRot', 2); g.instanceCount = FX.N;
  const m = new THREE.ShaderMaterial({
    uniforms: { uN3: { value: N3 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec2 iRot; varying vec2 vUv; varying vec4 vC; varying float vK; varying vec2 vSeed;
void main(){ vUv = uv; vC = iCol; vK = iRot.y; vSeed = vec2(iRot.x * 3.7, iRot.x * 1.3); vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0); float c = cos(iRot.x), s = sin(iRot.x); mv.xy += mat2(c, s, -s, c) * position.xy * iPos.w; gl_Position = projectionMatrix * mv; if (iCol.a <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vC; varying float vK; varying vec2 vSeed; ${NOISE_GLSL}
void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; float a;
  if (vK > 0.5) a = pow(1.0 - r, 2.2) * 1.6;                                            // glow / spark
  else { float n = nz(vec3(p * 0.5 + vSeed, vSeed.x), 5.0) * 0.6 + nz(vec3(p * 0.5 + vSeed, 3.0), 13.0) * 0.4; a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9); }
  a *= vC.a; float lit = 0.75 + 0.35 * p.y; gl_FragColor = vec4(vC.rgb * (vK > 0.5 ? 1.0 : lit) * a, vK > 0.5 ? 0.0 : a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  FX.mesh = new THREE.Mesh(g, m); FX.mesh.frustumCulled = false; FX.mesh.renderOrder = 5; FX.mesh.userData.noAO = true; scene.add(FX.mesh);
  for (let i = 0; i < FX.N; i++) FX.list.push({ life: 0, T: 1, p: new V3(), v: new V3(), s0: 0, s1: 0, c: [1, 1, 1], a: 0, rot: 0, vr: 0, drag: 1, g: 0, glow: 0 });
  FX.light = new THREE.PointLight(0xffc27a, 0, 16, 1.8); scene.add(FX.light);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.3, 0, 0.5, -0.4, 0.05, 0.1, 0.6, -0.04, -0.3, 0.3, 0.05], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.computeVertexNormals();
  FX.shards = new THREE.InstancedMesh(sg, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0, side: THREE.DoubleSide, specularIntensity: 1 }), 160);
  FX.shards.setColorAt(0, new THREE.Color(1, 1, 1)); FX.shards.frustumCulled = false; FX.shards.castShadow = true; scene.add(FX.shards);
  for (let i = 0; i < 160; i++) FX.debris.push({ life: 0, p: new V3(), v: new V3(), q: new Q4(), w: new V3(), s: new V3(0, 0, 0) });
  FX.dI = 0; FX.holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.013, 9), new THREE.MeshStandardMaterial({ color: 0x0b0705, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }), 80); FX.holes.frustumCulled = false; FX.holes.count = 0; scene.add(FX.holes);
}
function puff(x, y, z, vx, vy, vz, o) {
  const P = FX.list[FX.i = (FX.i + 1) % FX.N]; P.p.set(x, y, z); P.v.set(vx, vy, vz); P.T = P.life = o.T; P.s0 = o.s0; P.s1 = o.s1; P.c = o.c; P.a = o.a; P.rot = Math.random() * 6.28; P.vr = (Math.random() - 0.5) * (o.vr ?? 1); P.drag = o.drag ?? 1.5; P.g = o.g ?? 0; P.glow = o.glow ?? 0;
}
const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;
function dustPuff(x, y, z, n, k) {
  if (waterDepth(x, z) > 0.02) return; const [c, a] = dustOf(x, z);
  for (let i = 0; i < n; i++) puff(x + rnd(0.12), y + 0.05, z + rnd(0.12), rnd(0.5 * k), 0.25 + Math.random() * 0.5 * k, rnd(0.5 * k), { T: 0.9 + Math.random() * 1.1, s0: 0.14, s1: 0.65 + 0.75 * k, c, a: a * Math.min(1.3, k), drag: 2.2 });
}
function dustOf(x, z) { // colour and thickness of what the ground gives off: red sand, pale road dust, hardly anything under the trees
  const d = desertAt(x, z), w = woodAt(x, z), t = 1 - smoothstep(1.4, 2.6, trailDist(x, z)); return [[lerp(lerp(0.56, 0.78, d), 0.36, w), lerp(lerp(0.45, 0.50, d), 0.29, w), lerp(lerp(0.32, 0.33, d), 0.20, w)], lerp(lerp(lerp(0.12, 0.24, d), 0.035, w), 0.24, t)];
}
/* the cloud a running horse pulls behind it: thrown up at the hind feet, hangs for a few seconds, spreads and drifts with the wind */
const DUST = { run: 0 };
function trailDust(dt) {
  const v = Math.abs(HS.speed); if (v < 4.5 || !HS.grounded || HS.wet > 0.02) { DUST.run = 0; return; } DUST.run += v * dt; const st = lerp(0.75, 0.42, smoothstep(5, 13, v)), k = smoothstep(4.5, 12, v);
  while (DUST.run > st) {
    DUST.run -= st; const f = fwd(HS.yaw), s = rnd(0.42), b = 0.75 + Math.random() * 0.8, x = HS.pos.x - f.x * b - f.z * s, z = HS.pos.z - f.z * b + f.x * s, [c, a] = dustOf(x, z), q = 0.88 + Math.random() * 0.26; if (a < 0.02) continue;
    puff(x, heightAt(x, z) + 0.12 + Math.random() * 0.15, z, HS.vel.x * 0.22 + rnd(0.6), 0.35 + Math.random() * 0.8 * k, HS.vel.z * 0.22 + rnd(0.6), { T: 1.9 + Math.random() * 2.4 * (0.5 + 0.5 * k), s0: 0.45, s1: 1.7 + 2.5 * k * (0.6 + Math.random() * 0.7), c: c.map(u => u * q), a: Math.min(0.85, a * (1.7 + 2.0 * k)), drag: 1.4, vr: 0.5 });
  }
}
function splash(x, z, v) { const y = WATER.y + 0.02, k = Math.min(1, 0.3 + v * 0.1); for (let i = 0; i < 7; i++) puff(x + rnd(0.1), y, z + rnd(0.1), rnd(1.4 * k), (1 + Math.random() * 2) * k, rnd(1.4 * k), { T: 0.5 + Math.random() * 0.3, s0: 0.03, s1: 0.11, c: [0.75, 0.80, 0.84], a: 0.55, g: 9.8, drag: 0.4 }); puff(x, y, z, 0, 0.2, 0, { T: 0.6, s0: 0.15, s1: 0.6 * k + 0.2, c: [0.8, 0.84, 0.88], a: 0.25 }); splashSound(x, z, k); }
function chips(p, n, cnt, color, size, speed) {
  for (let i = 0; i < cnt; i++) {
    const D = FX.debris[FX.dI = (FX.dI + 1) % 160]; D.life = 5 + Math.random() * 4; D.p.copy(p); D.v.set(n.x * speed * Math.random() + rnd(speed * 0.5), n.y * speed * Math.random() + Math.random() * speed * 0.6, n.z * speed * Math.random() + rnd(speed * 0.5));
    D.w.set(rnd(18), rnd(18), rnd(18)); D.q.set(rnd(), rnd(), rnd(), rnd()).normalize(); const s = size * (0.35 + Math.random()); D.s.set(s, s * (0.5 + Math.random()), s);
    FX.shards.setColorAt(FX.dI, C(color).multiplyScalar(0.7 + Math.random() * 0.6)); FX.shards.instanceColor.needsUpdate = true;
  }
}
const _mx = new THREE.Matrix4();
function updateFX(dt) {
  const P = FX.aP.array, Cc = FX.aC.array, R = FX.aR.array;
  const L = FX.list.slice(); if (FX.list.some(p => p.life > 0)) { for (const p of L) p.d = p.life > 0 ? p.p.distanceToSquared(camera.position) : -1; L.sort((a, b) => b.d - a.d); }
  L.forEach((p, i) => {
    if (p.life <= 0) { Cc[i * 4 + 3] = 0; return; }
    p.life -= dt; const u = 1 - p.life / p.T, k = Math.exp(-p.drag * dt); p.v.multiplyScalar(k); if (!p.g && !p.glow) { p.v.x += 0.35 * dt; p.v.y += 0.10 * dt; } p.v.y -= p.g * dt; p.p.addScaledVector(p.v, dt); p.rot += p.vr * dt;
    P[i * 4] = p.p.x; P[i * 4 + 1] = p.p.y; P[i * 4 + 2] = p.p.z; P[i * 4 + 3] = lerp(p.s0, p.s1, Math.sqrt(clamp(u, 0, 1))); Cc[i * 4] = p.c[0]; Cc[i * 4 + 1] = p.c[1]; Cc[i * 4 + 2] = p.c[2]; Cc[i * 4 + 3] = p.a * Math.max(0, p.glow ? 1 - u : Math.min(1, u * 9) * (1 - u) * (1 - u * 0.4)); R[i * 2] = p.rot; R[i * 2 + 1] = p.glow;
  });
  FX.aP.needsUpdate = FX.aC.needsUpdate = FX.aR.needsUpdate = true;
  FX.light.intensity *= Math.exp(-dt * 32); if (FX.light.intensity < 0.01) FX.light.intensity = 0;
  FX.debris.forEach((D, i) => {
    if (D.life > 0) {
      D.life -= dt; D.v.y -= GRAV * dt; D.p.addScaledVector(D.v, dt); const g = groundAt(D.p.x, D.p.z, D.p.y + 0.1) + 0.004; _q1.set(D.w.x * dt * 0.5, D.w.y * dt * 0.5, D.w.z * dt * 0.5, 0).multiply(D.q); D.q.set(D.q.x + _q1.x, D.q.y + _q1.y, D.q.z + _q1.z, D.q.w + _q1.w).normalize();
      if (D.p.y < g) { D.p.y = g; D.v.y = Math.abs(D.v.y) * 0.25; D.v.x *= 0.5; D.v.z *= 0.5; D.w.multiplyScalar(0.4); }
      _mx.compose(D.p, D.q, _v1.copy(D.s).multiplyScalar(clamp(D.life * 2, 0, 1)));
    } else _mx.makeScale(0, 0, 0);
    FX.shards.setMatrixAt(i, _mx);
  });
  FX.shards.instanceMatrix.needsUpdate = true;
}

/* =====================================================================
   Targets: rigid bodies (cans, bottles, spent cases) and swinging steel plates
   ===================================================================== */
const BODIES = [], PLATES = [], TABLES = [];        // TABLES: flat supports { x, z, hx, hz, yaw, top }
function supportAt(x, y, z) {
  let h = groundAt(x, z, y + 0.1);
  for (const T of TABLES) { const dx = x - T.x, dz = z - T.z, c = Math.cos(T.yaw), s = Math.sin(T.yaw), u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < T.hx && Math.abs(v) < T.hz && y > T.top - 0.07) h = Math.max(h, T.top); }
  return h;
}
function bottleGeo() { return new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.037, 0.006], [0.037, 0.15], [0.034, 0.172], [0.018, 0.205], [0.0145, 0.225], [0.0145, 0.262], [0.018, 0.264], [0.018, 0.276], [0.012, 0.278], [0, 0.270]].map(([r, y]) => new THREE.Vector2(r, y - 0.139)), 28); }
function canGeo() { return new THREE.LatheGeometry([[0, 0.004], [0.034, 0.004], [0.0365, 0], [0.0375, 0.003], [0.036, 0.007], [0.036, 0.034], [0.0352, 0.037], [0.036, 0.040], [0.036, 0.062], [0.0352, 0.065], [0.036, 0.068], [0.036, 0.101], [0.0375, 0.105], [0.0365, 0.108], [0.034, 0.104], [0, 0.104]].map(([r, y]) => new THREE.Vector2(r, y - 0.054)), 28); }
const TMAT = {};
function makeBody(type, x, y, z) {
  if (!TMAT.can) {
    TMAT.can = noisy(new THREE.MeshPhysicalMaterial({ color: 0xb9b4a8, metalness: 1, roughness: 0.36 }), 'float a = fbm3(P, 40.0), b = nz(P, 160.0); vec3 paper = mix(vec3(0.42, 0.10, 0.06), vec3(0.62, 0.50, 0.30), step(0.004, abs(abs(P.y) - 0.018)) * step(abs(P.y), 0.026)); float lab = step(abs(P.y), 0.036); diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.6, 1.1, b), mix(paper, vec3(0.30, 0.15, 0.07), smoothstep(0.52, 0.66, a)), lab * 0.0 + smoothstep(0.50, 0.62, a) * 0.9); gR = smoothstep(0.48, 0.62, a) * 0.5;');
    TMAT.glass = [0x6b3410, 0x2c4a22, 0x9fb7b4].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.74, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }));
    TMAT.gCol = ['#8a4a1c', '#3f6a30', '#b9cfcb']; TMAT.bg = bottleGeo(); TMAT.cg = canGeo();
  }
  const k = Math.floor(Math.random() * 3), m = new THREE.Mesh(type === 'can' ? TMAT.cg : TMAT.bg, type === 'can' ? TMAT.can : TMAT.glass[k]); m.castShadow = m.receiveShadow = true; scene.add(m);
  const h = type === 'can' ? 0.054 : 0.139, r = type === 'can' ? 0.037 : 0.036;
  const b = { type, mesh: m, r, h, mass: type === 'can' ? 0.09 : 0.45, p: new V3(x, y + h, z), v: new V3(), q: new Q4().setFromAxisAngle(AY, Math.random() * 6), w: new V3(), home: new V3(x, y + h, z), still: 1, dead: 0, color: TMAT.gCol[k], hits: 0 };
  b.I = b.mass * (3 * r * r + 4 * h * h) / 12 * 1.4; BODIES.push(b); m.position.copy(b.p); m.quaternion.copy(b.q); return b;
}
const _c1 = new V3(), _c2 = new V3(), _c3 = new V3();
function bodyStep(b, dt) {
  b.v.y -= GRAV * dt; b.p.addScaledVector(b.v, dt); _q1.set(b.w.x * dt * 0.5, b.w.y * dt * 0.5, b.w.z * dt * 0.5, 0).multiply(b.q); b.q.set(b.q.x + _q1.x, b.q.y + _q1.y, b.q.z + _q1.z, b.q.w + _q1.w).normalize();
  let touch = 0, depthMax = 0;
  for (let e = -1; e <= 1; e += 2) for (let i = 0; i < 6; i++) { // rim points against the ground and the table tops
    const a = i / 6 * TAU; _c1.set(Math.cos(a) * b.r, e * b.h, Math.sin(a) * b.r).applyQuaternion(b.q);
    const px = b.p.x + _c1.x, py = b.p.y + _c1.y, pz = b.p.z + _c1.z, s = supportAt(px, py, pz); if (py >= s) continue;
    touch++; depthMax = Math.max(depthMax, s - py); _c2.crossVectors(b.w, _c1).add(b.v); const vn = _c2.y;
    if (vn < 0) {
      const rn2 = _c1.x * _c1.x + _c1.z * _c1.z, j = -vn * (vn < -0.6 ? 1.28 : 1) / (1 / b.mass + rn2 / b.I) * 0.5; b.v.y += j / b.mass; b.w.x += -_c1.z * j / b.I; b.w.z += _c1.x * j / b.I;
      const tv = Math.hypot(_c2.x, _c2.z); if (tv > 1e-3) { const f = Math.min(0.55 * j, tv * b.mass * 0.25) / tv, fx = -_c2.x * f, fz = -_c2.z * f; b.v.x += fx / b.mass; b.v.z += fz / b.mass; b.w.x += _c1.y * fz / b.I; b.w.y += (_c1.z * fx - _c1.x * fz) / b.I; b.w.z += -_c1.y * fx / b.I; }
      if (vn < -0.9 && b.type === 'can') clankSound(b.p, Math.min(1, -vn / 4));
      if (vn < -4.2 && b.type === 'bottle') return shatter(b, AY, 2);
    }
  }
  b.p.y += depthMax * 0.6; if (touch) { b.v.multiplyScalar(1 - 0.9 * dt); b.w.multiplyScalar(1 - 2.2 * dt); }
  const e = b.v.lengthSq() + b.w.lengthSq() * 0.002; b.still = touch && e < 0.004 ? b.still + dt : 0;
}
function shatter(b, n, sp) { b.dead = 16; b.mesh.visible = false; chips(b.p, n, 26, b.color, 0.034, sp + 1.5); for (let i = 0; i < 4; i++) puff(b.p.x, b.p.y, b.p.z, rnd(0.8), rnd(0.8), rnd(0.8), { T: 0.5, s0: 0.05, s1: 0.3, c: [0.7, 0.7, 0.66], a: 0.2 }); glassSound(b.p); }
function updateBodies(dt) {
  const n = 3, h = dt / n;
  for (const b of BODIES) {
    if (b.dead > 0) { b.dead -= dt; if (b.dead <= 0 && b.home) { if (b.home.distanceTo(CW.pos) < 3) b.dead = 1; else { b.p.copy(b.home); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.q.setFromAxisAngle(AY, Math.random() * 6); b.still = 1; b.mesh.visible = true; b.hits = 0; b.gone = 0; } } }
    else { if (b.still < 0.4) for (let i = 0; i < n && !b.dead; i++) bodyStep(b, h); if (b.hits && b.still > 0.4) { b.gone = (b.gone || 0) + dt; if (b.gone > 25 && b.home.distanceTo(CW.pos) > 4) b.dead = 0.01; } }
    b.mesh.position.copy(b.p); b.mesh.quaternion.copy(b.q);
  }
  for (const s of SHELLS) if (s.life > 0) { s.life -= dt; s.v.y -= GRAV * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w * dt; s.m.rotation.z += s.w * 0.7 * dt; const g = groundAt(s.m.position.x, s.m.position.z, s.m.position.y + 0.1) + 0.006; if (s.m.position.y < g) { s.m.position.y = g; if (s.v.y < -1) tinkSound(s.m.position); s.v.set(s.v.x * 0.4, -s.v.y * 0.25, s.v.z * 0.4); s.w *= 0.4; s.m.rotation.x = 0; } s.m.visible = s.life > 0; }
  updatePlates(dt);
}
const SHELLS = [];
function dropCase(p, v) {
  let s = SHELLS.find(q => q.life <= 0); if (!s) { if (SHELLS.length > 30) s = SHELLS.reduce((a, b) => a.life < b.life ? a : b); else { s = { m: new THREE.Mesh(CASING, GMAT.brass) }; s.m.castShadow = true; scene.add(s.m); SHELLS.push(s); } }
  s.life = 40; s.m.visible = true; s.m.position.copy(p); s.v = v; s.w = 8 + Math.random() * 14;
}

/* =====================================================================
   Ray queries against everything solid
   ===================================================================== */
function trace(o, d, max, withBodies = true) {
  let best = { t: max, hit: false };
  // ground: march, then bisect
  let h0 = o.y - heightAt(o.x, o.z), t0 = 0; const st = max > 30 ? 0.8 : 0.35;
  for (let t = st; ; ) {
    const tt = Math.min(t, max), h = o.y + d.y * tt - heightAt(o.x + d.x * tt, o.z + d.z * tt);
    if (h < 0 && h0 >= 0) { let a = t0, b = tt; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; if (o.y + d.y * c - heightAt(o.x + d.x * c, o.z + d.z * c) < 0) b = c; else a = c; } const x = o.x + d.x * b, z = o.z + d.z * b, n = normalAt(x, z); best = { t: b, hit: true, mat: 'ground', n: new V3(n.x, n.y, n.z) }; break; }
    if (tt >= max) break; h0 = h; t0 = tt; t += st + Math.max(0, h) * 0.35 + t * 0.012;
  }
  { // water
    if (d.y < 0 && o.y > WATER.y) { const t = (WATER.y - o.y) / d.y; if (t > 0 && t < best.t && waterDepth(o.x + d.x * t, o.z + d.z * t) > 0.01) best = { t, hit: true, mat: 'water', n: new V3(0, 1, 0) }; }
  }
  const dl = d.x * d.x + d.z * d.z;
  const circ = c => { // upright cylinder (trees, rocks, posts)
    const ox = o.x - c.x, oz = o.z - c.z, rr = c.hr ?? c.r, b = ox * d.x + oz * d.z, k = ox * ox + oz * oz - rr * rr, q = b * b - dl * k; if (q < 0 || dl < 1e-9) return; const t = (-b - Math.sqrt(q)) / dl; if (t < 0 || t > best.t) return;
    const y = o.y + d.y * t; if (y > c.top || y < c.top - 60) return; best = { t, hit: true, mat: c.mat || 'rock', n: new V3(ox + d.x * t, 0, oz + d.z * t).normalize(), ref: c };
  };
  const seg = s => {
    const ex = s.bx - s.ax, ez = s.bz - s.az, den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-9) return; const wx = s.ax - o.x, wz = s.az - o.z, t = (wx * ez - wz * ex) / den, u = (wx * d.z - wz * d.x) / den; if (t < 0 || t > best.t || u < 0 || u > 1) return;
    const y = o.y + d.y * t; if (s.bot !== undefined && y < s.bot) return; if (s.rails) { if (!s.rails.some(r => Math.abs(y - r) < 0.055)) return; } else if (y > s.top) return;
    const l = Math.hypot(ex, ez), sg = Math.sign(den) || 1; best = { t: Math.max(0, t - 0.06), hit: true, mat: s.mat || 'wood', n: new V3(-ez / l * sg * -1, 0, ex / l * sg * -1) }; if (best.n.x * d.x + best.n.z * d.z > 0) best.n.negate();
  };
  COL.ray(o, d, best.t, circ, seg);
  { const h = houseRay(o, d, best.t, true); if (h) best = { hit: true, ...h }; } { const h = townRay(o, d, best.t, true); if (h) best = { hit: true, ...h }; } { const h = cartRay(o, d, best.t); if (h) best = { hit: true, ...h }; }
  for (const M of MOVERS) { // light furniture as upright cylinders
    const ox = o.x - M.p.x, oz = o.z - M.p.z, R = M.r * 0.8, b = ox * d.x + oz * d.z, q = b * b - dl * (ox * ox + oz * oz - R * R); if (q < 0 || dl < 1e-9) continue; const t = (-b - Math.sqrt(q)) / dl, y = o.y + d.y * t - M.p.y; if (t < 0 || t > best.t || y < 0 || y > (M.tilt > 1 ? M.half * 2 : M.h)) continue; best = { t, hit: true, mat: 'wood', mover: M, hy: y, n: new V3(ox + d.x * t, 0, oz + d.z * t).normalize() };
  }
  if (withBodies) {
    best = traceFolk(o, d, best);
    for (const b of BODIES) { if (b.dead > 0) continue; _c1.subVectors(b.p, o); const t = _c1.dot(d); if (t < 0 || t > best.t) continue; _c2.copy(o).addScaledVector(d, t).sub(b.p); _c3.copy(AY).applyQuaternion(b.q); const k = clamp(_c2.dot(_c3), -b.h, b.h); _c2.addScaledVector(_c3, -k); if (_c2.length() < b.r + 0.008) best = { t: Math.max(0, t - b.r), hit: true, mat: b.type, body: b, n: d.clone().negate() }; }
    for (const P of PLATES) { // where the plate hangs right now, swung and twisted
      platePos(P, _c3); if (P.ball) { const t = _c1.subVectors(_c3, o).dot(d); if (t < 0 || t > best.t) continue; _c2.copy(o).addScaledVector(d, t); if (_c2.distanceTo(_c3) < P.r) best = { t: Math.max(0, t - P.r), hit: true, mat: 'plate', plate: P, n: d.clone().negate() }; continue; }
      const n = plateNormal(P, new V3()), den = d.dot(n); if (Math.abs(den) < 1e-4) continue; const t = _c1.subVectors(_c3, o).dot(n) / den; if (t < 0 || t > best.t) continue; _c2.copy(o).addScaledVector(d, t); if (_c2.distanceTo(_c3) < P.r) best = { t, hit: true, mat: 'plate', plate: P, n: n.multiplyScalar(-Math.sign(den)) };
    }
  }
  if (withBodies && WILD.ready) best = traceBirds(o, d, traceAnimals(o, d, best));
  best.p = new V3().copy(o).addScaledVector(d, best.t); return best;
}

/* =====================================================================
   The revolver: drawing, aiming, firing, loading one round at a time
   ===================================================================== */
const GUN = { drawn: false, inHand: false, draw: 0, aimW: 0, hold: 0, want: false, cool: 0, id: 'colt', next: null, arms: { colt: { rounds: Array(6).fill(1) } }, open: 0, cyc: 0, ch: 0, ang: 0, angT: 0, ham: 0, reload: null, recoil: 0, recV: 0, recS: 0, dist: 30, shots: 0, score: 0, dir: new V3(1, 0, 0), bullets: [], flash: 0, sway: 0,
  get rounds() { return this.arms[this.id].rounds; }, set rounds(v) { this.arms[this.id].rounds = v; }, get spare() { return PURSE.spare[this.id] || 0; }, set spare(v) { PURSE.spare[this.id] = v; } };
const loaded = () => GUN.rounds.filter(r => r === 1).length;
function holsterNow() { GUN.drawn = false; GUN.inHand = false; GUN.draw = 0; GUN.aimW = 0; GUN.hold = 0; GUN.want = false; GUN.next = null; GUN.open = GUN.cyc = 0; placeGuns(); }
function gunWorld(p, out) { return COW.gun.localToWorld(out.copy(p)); }
function fire() {
  const D = COW.gun.userData, W = ARMS[GUN.id], colt = GUN.id === 'colt', L = W.loud; GUN.cool = W.cool; GUN.hold = 1.1; GUN.ham = -1; const i = colt ? GUN.ch : Math.max(0, GUN.rounds.lastIndexOf(1));
  if (GUN.rounds[i] !== 1) { clickSound(); GUN.empty = 1.5; return; }
  GUN.rounds[i] = 0; GUN.shots++; if (colt) D.chambers[i].bullet.visible = false; if (GUN.id === 'lever') GUN.cyc = 1;
  COW.group.updateMatrixWorld(true); const m = gunWorld(D.muzzle, new V3()), h = underCross(500), d = new V3().copy(camera.position).addScaledVector(camFwd, h.t).sub(m), far = d.length(), from = m.clone();
  if (d.dot(camFwd) < 0.30) { from.copy(h.o); d.copy(camFwd); } else { d.divideScalar(far); d.y += GRAV * Math.min(far, 150) / (2 * W.v * W.v); d.normalize(); } // a target touching the barrel is hit all the same; sights are set for 150 m
  const spread = (CW.mode === 'ride' ? 0.0010 + Math.abs(HS.speed) * 0.00015 : W.spread + CW.speed * 0.0005) * (INPUT.aim ? 1 : 1.8); d.x += rnd(spread); d.y += rnd(spread); d.z += rnd(spread); d.normalize();
  for (let k = 0, n = W.pellets || 1; k < n; k++) { const e = d.clone(); if (n > 1 && k) { const a = k * 2.4 + Math.random(), q = W.choke * Math.sqrt(k / n) * (0.8 + Math.random() * 0.4), sx = new V3().crossVectors(d, AY).normalize(), sy = new V3().crossVectors(sx, d); e.addScaledVector(sx, Math.cos(a) * q).addScaledVector(sy, Math.sin(a) * q).normalize(); } GUN.bullets.push({ p: from.clone(), v: e.multiplyScalar(W.v), life: 1.6, dmg: W.dmg, sid: GUN.shots, k }); }
  GUN.recV += W.rec; GUN.recS = rnd(1); CAM.kick += W.kick; CAM.kickY += rnd(0.010);
  const hv = CW.mode === 'ride' ? HS.vel : CW.vel;
  for (let k = 0; k < 13 * L; k++) { const s = 1.2 + Math.random() * 6.5; puff(m.x + d.x * 0.04 * k * 0.4, m.y + d.y * 0.04 * k * 0.4, m.z + d.z * 0.04 * k * 0.4, d.x * s + rnd(0.45) + hv.x * 0.3, d.y * s + rnd(0.45) + 0.15, d.z * s + rnd(0.45) + hv.z * 0.3, { T: 1.3 + Math.random() * 1.7, s0: 0.05, s1: 0.42 + Math.random() * 0.55, c: [0.60, 0.585, 0.56], a: 0.36, drag: 4.2, vr: 1.5 }); }
  puff(m.x + d.x * 0.05, m.y + d.y * 0.05, m.z + d.z * 0.05, 0, 0, 0, { T: 0.055, s0: 0.30 * L, s1: 0.40 * L, c: [9, 5.2, 1.9], a: 1, glow: 1 }); puff(m.x + d.x * 0.15, m.y + d.y * 0.15, m.z + d.z * 0.15, d.x * 3, d.y * 3, d.z * 3, { T: 0.05, s0: 0.16, s1: 0.30, c: [12, 8, 3.5], a: 1, glow: 1 });
  for (let k = 0; k < 8; k++) puff(m.x, m.y, m.z, d.x * 14 + rnd(3), d.y * 14 + rnd(3), d.z * 14 + rnd(3), { T: 0.10 + Math.random() * 0.12, s0: 0.016, s1: 0.006, c: [10, 5, 1.2], a: 1, glow: 1, drag: 6, g: 5 });
  const gap = gunWorld(_v2.set(0.062, 0.03, 0), new V3()); if (colt) for (const s of [-1, 1]) puff(gap.x, gap.y, gap.z, rnd(0.6), 0.5, rnd(0.6), { T: 0.8, s0: 0.03, s1: 0.22, c: [0.6, 0.58, 0.55], a: 0.22, drag: 3 });
  FX.light.position.copy(m).addScaledVector(d, 0.15); FX.light.intensity = 26 * L; shotSound(L);
  const dh = Math.hypot(HS.pos.x - CW.pos.x, HS.pos.z - CW.pos.z); if (CW.mode === 'ride') HS.spook = Math.max(HS.spook, 0.5); else if (dh < 9) HS.spook = Math.max(HS.spook, 0.45 + 0.9 * Math.random() * (1 - dh / 9)); if (CW.mode !== 'ride' && dh < 9 && HS.spook > 0.75) neighSound();
}
function tally(b) { if (b.sid && b.sid === GUN.lastHit) return; GUN.lastHit = b.sid; GUN.score++; hitMark(); } // a load of shot counts once
function impact(h, v, b0 = {}) {
  const few = b0.k > 0; // buckshot after the first pellet: less dust, no extra noise
  const p = h.p, n = h.n, d = v.clone().normalize(), r = d.clone().addScaledVector(n, -2 * d.dot(n));
  const dust = (c, k, a = 0.5) => { for (let i = 0; i < (few ? 2 : 9); i++) { const s = Math.random() * 2.6 * k; puff(p.x, p.y, p.z, n.x * s + rnd(0.5), n.y * s + rnd(0.4), n.z * s + rnd(0.5), { T: 0.7 + Math.random() * 0.8, s0: 0.05, s1: 0.28 + 0.5 * k * Math.random(), c, a, drag: 3.2 }); } };
  if (h.mat === 'ground') { dust([0.44, 0.34, 0.23], 1.1); chips(p, n, few ? 1 : 6, '#6f5738', 0.018, 3.2); if (!few) thudSound(p, 0); }
  else if (h.mat === 'water') { for (let i = 0; i < (few ? 1 : 4); i++) splash(p.x + rnd(0.05), p.z + rnd(0.05), 8); for (let i = 0; i < 12; i++) puff(p.x, p.y, p.z, rnd(0.4), 2 + Math.random() * 3.5, rnd(0.4), { T: 0.7, s0: 0.04, s1: 0.16, c: [0.8, 0.84, 0.88], a: 0.5, g: 9.8, drag: 0.3 }); }
  else if (h.mat === 'rock') { dust([0.52, 0.45, 0.38], 0.9, 0.35); chips(p, n, few ? 2 : 9, '#8b7a68', 0.017, 3.8); for (let i = 0; i < (few ? 3 : 12); i++) puff(p.x, p.y, p.z, r.x * 6 * Math.random() + rnd(2), r.y * 6 * Math.random() + rnd(2), r.z * 6 * Math.random() + rnd(2), { T: 0.25 * Math.random() + 0.08, s0: 0.02, s1: 0.008, c: [9, 5, 1.6], a: 1, glow: 1, g: 9, drag: 2 }); if (!few) ricochetSound(p); }
  else if (h.mat === 'wood' || h.mat === 'tree') { dust([0.42, 0.32, 0.21], 0.5, 0.3); chips(p, n, few ? 2 : 10, h.mat === 'tree' ? '#6b5540' : '#a3805a', 0.022, 2.8); if (!few) thudSound(p, 1); if (!h.mover && !h.door) FX.holes.setMatrixAt(FX.holeI, _mx.compose(_v1.copy(p).addScaledVector(n, 0.004), _q1.setFromUnitVectors(AZ, n), _v2.set(1, 1, 1))); if (!h.mover && !h.door) FX.holeI = (FX.holeI + 1) % 80; FX.holes.count = Math.max(FX.holes.count, FX.holeI); FX.holes.instanceMatrix.needsUpdate = true; if (h.ref && h.ref.shake) h.ref.shake(); }
  else if (h.mat === 'bottle') { shatter(h.body, d, 4.5); tally(b0); }
  else if (h.mat === 'can') { const b = h.body; b.hits++; b.still = 0; b.gone = 0; b.v.addScaledVector(d, 3.6 + Math.random() * 2); b.v.y += 1.6 + Math.random() * 1.8; _c1.subVectors(p, b.p); b.w.add(_c2.crossVectors(_c1, d).multiplyScalar(900)).add(_c3.set(rnd(14), rnd(8), rnd(14))); chips(p, r, 3, '#c9c4ba', 0.008, 2); if (!few) clankSound(p, 1.3); tally(b0); }
  else if (h.mat === 'plate') { const P = h.plate; hitPlate(P, p, d, b0.k === undefined ? 11 : ARMS[GUN.id].pellets ? 3.5 : 11 * Math.min(2, b0.dmg)); for (let i = 0; i < (few ? 3 : 16); i++) puff(p.x, p.y, p.z, h.n.x * 5 * Math.random() + rnd(4), rnd(4), h.n.z * 5 * Math.random() + rnd(4), { T: 0.2 * Math.random() + 0.08, s0: 0.02, s1: 0.008, c: [10, 6, 2], a: 1, glow: 1, g: 9, drag: 2 }); dust([0.4, 0.4, 0.4], 0.3, 0.25); if (!few) gongSound(p, P.r); tally(b0); }
  else if (h.mat === 'pane') breakPane(h.pane, d);
  else if (h.mat === 'hide') hitAnimal(h, d, b0.dmg || 1, few);
  else if (h.mat === 'folk') hitFolk(h, d, b0.dmg || 1, few);
  else if (h.mat === 'bird') { dropBird(h.bird, d); hitMark(); }
  if (h.mover) shoveMover(h.mover, d.x, d.z, 2.6 / Math.sqrt(h.mover.m), h.hy > 0.4 * h.mover.h ? 2.2 : 0.5);
  if (h.door) { const D = HOUSE.door; D.want = null; D.w += h.push * 0.55 * h.u; }
}
function updateBullets(dt) {
  for (const b of GUN.bullets) {
    b.v.y -= GRAV * dt; b.v.multiplyScalar(1 - 0.35 * dt); const L = b.v.length() * dt, d = _v3.copy(b.v).normalize().clone(), h = trace(b.p, d, L);
    if (h.hit) { impact(h, b.v, b); if (h.mat === 'pane') { b.p.copy(h.p).addScaledVector(d, 0.03); b.v.multiplyScalar(0.92); } else b.life = 0; } else b.p.addScaledVector(d, L); b.life -= dt;
  }
  GUN.bullets = GUN.bullets.filter(b => b.life > 0);
}
function underCross(max) { // whatever is under the crosshair, looking only from the cowboy's shoulder onwards: nothing behind him or beside him counts
  camera.getWorldDirection(camFwd); const s = Math.max(0, COW.by.uarmR.getWorldPosition(new V3()).sub(camera.position).dot(camFwd) - 0.10), o = camera.position.clone().addScaledVector(camFwd, s), h = trace(o, camFwd, max); h.t += s; h.s = s; h.o = o; return h;
}
function updateGun(dt, t) {
  const can = CW.mode === 'foot' || CW.mode === 'ride', D = COW.gun.userData, W = ARMS[GUN.id], cap = W.cap, colt = GUN.id === 'colt', RELOAD_T = W.load; if (GAME.carry) { INPUT.gun = INPUT.reload = INPUT.fire = INPUT.aim = false; GUN.want = false; }
  GUN.cool = Math.max(0, GUN.cool - dt); GUN.hold = Math.max(0, GUN.hold - dt); GUN.empty = Math.max(0, (GUN.empty || 0) - dt);
  if (INPUT.gun) { INPUT.gun = false; if (can && !GUN.reload) GUN.want = !GUN.want; }
  if (can && (INPUT.aim || INPUT.fire)) GUN.want = true;
  if (INPUT.pick) { const id = INPUT.pick === 2 ? PURSE.long : 'colt'; INPUT.pick = 0; if (can && !GUN.reload && !GAME.carry) { if (!id) toast('Broń długą kupisz w Suchym Potoku, a swoją weźmiesz ze stojaka w chacie.'); else { if (id !== GUN.id) selectGun(id); if (!GUN.next) GUN.want = true; return updateGun(dt, t); } } } // the gun in hand may have changed: start over
  if (GUN.next) { GUN.want = false; if (GUN.draw <= 0.02) { const n = GUN.next; GUN.next = null; if (selectGun(n)) GUN.want = true; return updateGun(dt, t); } }
  // draw / holster: hand to the grip, gun leaves the leather half way
  const s = GUN.want ? 1 : -1; if (can) GUN.draw = clamp(GUN.draw + s * dt / (colt ? 0.46 : 0.62), 0, 1);
  const inHand = GUN.draw > 0.45; if (inHand !== GUN.inHand) { GUN.inHand = inHand; placeGuns(); leatherSound(); } GUN.drawn = GUN.draw >= 1;
  // loading gate: one spent case out, one round in
  if (INPUT.reload) { INPUT.reload = false; if (can && !GUN.reload && loaded() < cap && GUN.spare > 0) { GUN.want = true; GUN.reload = { t: -0.35, n: 0 }; } }
  if (GUN.reload && GUN.drawn) {
    const R = GUN.reload; R.t += dt; if (W.breaks && !R.opened && R.t > -0.12) { R.opened = true; cockSound(1); GUN.rounds.forEach((r, i) => { if (r === 0) { GUN.rounds[i] = 2; COW.group.updateMatrixWorld(true); const b = fwd(CW.yaw); dropCase(gunWorld(D.port, new V3()), new V3(-b.x * 1.1 + rnd(0.4), 1.5 + Math.random() * 0.5, -b.z * 1.1 + rnd(0.4))); } }); }
    if (R.t > 0 && !R.next && !R.out) {
      let k = -1; for (let i = 0; i < cap; i++) { const j = colt ? (GUN.ch + i) % 6 : i; if (GUN.rounds[j] !== 1) { k = j; break; } }
      if (k < 0 || GUN.spare <= 0 || (INPUT.fire && loaded() > 0)) { R.out = 0.3; INPUT.fire = false; } else { R.k = k; R.next = true; if (colt) { GUN.angT = Math.round((GUN.ang - ((k - 2.0) / 6 * TAU)) / TAU) * TAU + (k - 2.0) / 6 * TAU; cockSound(0.5); } }
    } else if (R.next) {
      if (!R.ej && R.t > RELOAD_T * 0.30) { R.ej = true; if (colt && GUN.rounds[R.k] === 0) { D.chambers[R.k].shell.visible = false; dropCase(gunWorld(D.gate, new V3()), new V3(rnd(0.3), 0.2, rnd(0.3))); } GUN.rounds[R.k] = 2; }
      if (R.t > RELOAD_T) { GUN.rounds[R.k] = 1; GUN.spare--; if (D.chambers) D.chambers[R.k].shell.visible = D.chambers[R.k].bullet.visible = true; if (colt) tinkSound(CW.pos); else cockSound(0.35); R.t = 0.001; R.next = R.ej = false; }
    }
    if (R.out) { R.out -= dt; if (R.out <= 0) { GUN.reload = null; GUN.ch = 0; GUN.angT = 0; GUN.rounds = GUN.rounds.map(r => r === 2 ? 0 : r); GUN.ham = 0; savePurse(); cockSound(1); } }
  }
  const aim = GUN.drawn && !GUN.reload && (INPUT.aim || GUN.hold > 0 || INPUT.fire);
  GUN.aimW = clamp(GUN.aimW + (aim ? dt / 0.20 : -dt / 0.28), 0, 1);
  if (INPUT.fire && GUN.drawn && !GUN.reload) { GUN.hold = Math.max(GUN.hold, 0.4); if (GUN.aimW > 0.96 && GUN.cool <= 0) { INPUT.fire = false; COW.group.updateMatrixWorld(true); fire(); } }
  if (!can) INPUT.fire = false;
  // the thumb cocks the hammer, which turns the cylinder
  if (GUN.ham < 0 && !colt) { if (GUN.cool < W.cool * 0.5 && (GUN.id === 'shot' ? loaded() > 0 : GUN.id === 'lever')) GUN.ham = 0; }
  else if (GUN.ham < 0 && GUN.cool < 0.30) { if (!GUN.reload) { GUN.ch = (GUN.ch + 1) % 6; GUN.angT += TAU / 6; cockSound(1); } GUN.ham = 0; }
  const hT = GUN.ham < 0 ? 0.05 : GUN.drawn && !GUN.reload ? -0.78 : 0.05; D.hammer.rotation.z += (-hT * 1 - D.hammer.rotation.z) * damp(GUN.ham < 0 ? 90 : 18, dt); D.trigger.rotation.z = GUN.ham < 0 ? -0.35 : 0;
  { // moving parts of the long guns: the lever that feeds the next round, the break of the barrels, the falling block
    const op = W.breaks && GUN.reload && GUN.reload.opened && !GUN.reload.out ? 1 : 0; GUN.open += (op - GUN.open) * damp(13, dt);
    if (GUN.cyc > 0 && GUN.cool < W.cool - 0.16) { const c0 = GUN.cyc; GUN.cyc = Math.max(0, GUN.cyc - dt / 0.46); if (c0 === 1) cockSound(0.9); if (c0 > 0.5 && GUN.cyc <= 0.5) { COW.group.updateMatrixWorld(true); const b = fwd(CW.yaw); dropCase(gunWorld(D.port, new V3()), new V3(-b.x * 0.7 - b.z * 0.9 + rnd(0.3), 2.1 + Math.random() * 0.5, -b.z * 0.7 + b.x * 0.9 + rnd(0.3))); cockSound(0.7); } }
    const c = GUN.cyc < 1 ? Math.sin(Math.PI * GUN.cyc) : 0; if (GUN.id === 'lever') { D.lever.rotation.z = c * 1.0; D.bolt.position.x = -0.10 * c; } else if (D.pivot) { D.pivot.rotation.z = -GUN.open * W.breaks; D.chambers.forEach((q, i) => { q.shell.visible = GUN.rounds[i] !== 2; }); } else if (D.block) { D.lever.rotation.z = GUN.open * 1.15; D.block.position.y = -GUN.open * 0.036; }
  }
  GUN.ang += (GUN.angT - GUN.ang) * damp(16, dt); if (D.drum) D.drum.rotation.x = GUN.ang;
  GUN.recV += (-GUN.recoil * 210 - GUN.recV * 19) * dt; GUN.recoil += GUN.recV * dt;
  updateBullets(dt); trailDust(dt); updateFX(dt); updateBodies(dt);
}
const _hq = new Q4(), _hp = new V3(), _m4 = new THREE.Matrix4();
function handQuat(d, up, out) { const y = d.clone().negate(), z = new V3().crossVectors(d, up).normalize(), x = new V3().crossVectors(z, d).normalize(); return out.setFromRotationMatrix(_m4.makeBasis(x, y, z)); }
function poseGunArm(dt, t, yaw) {
  if (GUN.draw <= 0) return; const B = COW.by, W = COW.worldPos, ride = CW.mode === 'ride', aw = smoothstep(0, 1, GUN.aimW);
  // where the sights should point: at whatever is under the crosshair
  const W2 = ARMS[GUN.id], two = W2.two, h = underCross(GUN.id === 'sharps' ? 400 : 200); GUN.over = h.hit && (h.body || h.plate || h.animal && h.animal.state !== 'dead' || h.folk || h.bird); const far = Math.max(h.t, h.s + (two ? 2.2 : 1.5)); GUN.dist += (far - GUN.dist) * damp(22, dt); // the arm never bends back for something at arm's length; fire() still sends the bullet exactly there
  const P = camera.position.clone().addScaledVector(camFwd, GUN.dist), ay = Math.atan2(-camFwd.z, camFwd.x);
  // turn the trunk towards the target
  const rel = clamp(angDiff(ay, yaw) + (two ? -0.62 : ride ? 0.25 : 0.10), -1.7, 1.7), tw = rel * aw; if (aw > 0 && two) { B.spine.rotation.y += tw * 0.34; B.chest.rotation.y += tw * 0.44; B.neck.rotation.y -= tw * 0.38; B.head.rotation.y -= tw * 0.36; B.head.rotation.x += 0.16 * aw; B.chest.rotation.z += clamp(camFwd.y, -0.5, 0.5) * 0.45 * aw - 0.05 * aw; }
  else if (aw > 0) { B.spine.rotation.y += tw * 0.26; B.chest.rotation.y += tw * 0.34; B.clavR.rotation.y += tw * 0.12 + 0.18 * aw; if (ride || Math.abs(tw) > 0.4) { B.neck.rotation.y -= tw * 0.28; B.head.rotation.y -= tw * 0.28; } B.chest.rotation.z += clamp(camFwd.y, -0.5, 0.5) * 0.35 * aw; }
  COW.group.updateMatrixWorld(true);
  const sh = B.uarmR.getWorldPosition(new V3()), f = fwd(yaw), F = new V3(f.x, 0, f.z), Rt = new V3(-f.z, 0, f.x);
  if (two) return poseLongGun(dt, t, { P, sh, F, Rt, aw, ride });
  const reach = 0.485; let d = new V3().subVectors(P, sh).normalize(), rt = new V3().crossVectors(d, AY).normalize(), up = new V3().crossVectors(rt, d).normalize();
  // aim so that the bore, not the shoulder, lines up with the point
  const aimPos = new V3().copy(sh).addScaledVector(d, reach).addScaledVector(up, 0.045).addScaledVector(rt, -0.075); d.copy(P).sub(_v1.copy(aimPos).addScaledVector(up, 0.06)).normalize(); rt.crossVectors(d, AY).normalize(); up.crossVectors(rt, d); GUN.dir.copy(d);
  const rk = GUN.recoil; const sway = ride ? 0.005 + Math.abs(HS.speed) * 0.0006 : 0.0020 + CW.speed * 0.002 + 0.0045 * (1 - CW.stam) ** 2, ad = d.clone().addScaledVector(up, rk * 0.85 + wob(t * 2.6, 2) * sway).addScaledVector(rt, rk * 0.10 * GUN.recS + wob(t * 2.1, 5) * sway).normalize();
  aimPos.addScaledVector(d, -rk * 0.16).addScaledVector(up, rk * 0.13);
  const aimQ = handQuat(ad, up, new Q4());
  // low ready at the hip
  const hip = B.hips.getWorldPosition(new V3()), rd = F.clone().multiplyScalar(1).addScaledVector(AY, -0.42).addScaledVector(Rt, -0.05).normalize();
  const bob = Math.sin(CW.phase * TAU * 2) * 0.012 * smoothstep(0.2, 2, CW.speed), readyPos = hip.clone().addScaledVector(F, ride ? 0.16 : 0.15).addScaledVector(Rt, 0.27).addScaledVector(AY, (ride ? 0.16 : 0.10) + bob), readyQ = handQuat(rd, AY.clone(), new Q4());
  const pos = readyPos.lerp(aimPos, aw), q = readyQ.slerp(aimQ, aw);
  if (GUN.reload) { // gun tipped up in front of the chest, gate towards the left hand
    const R = GUN.reload, w = smoothstep(0, 1, R.out !== undefined ? R.out / 0.3 : clamp((R.t + 0.35) / 0.35 + R.n + (R.next ? 1 : 0), 0, 1)), ch = B.chest.getWorldPosition(new V3());
    const rp = ch.clone().addScaledVector(F, 0.315).addScaledVector(Rt, 0.075).addScaledVector(AY, -0.075), gd = F.clone().multiplyScalar(0.80).addScaledVector(AY, 0.48).addScaledVector(Rt, -0.42).normalize(), uu = AY.clone().addScaledVector(Rt, -0.75).normalize();
    pos.lerp(rp, w); q.slerp(handQuat(gd, uu, new Q4()), w); GUN.rw = w;
  } else GUN.rw = 0;
  // holster end of the movement
  B.holster.updateMatrixWorld(true); const hq = B.holster.getWorldQuaternion(new Q4()), hpos = _v3.set(0.006 - W.holster[0] - (0.060 - W.handR[0]), 0.962 - W.holster[1] - (0.866 - W.handR[1]), 0.2035 - W.holster[2] - (0.3130 - W.handR[2])).clone(); B.holster.localToWorld(hpos);
  const base = B.handR.getWorldPosition(new V3()), bq = B.handR.getWorldQuaternion(new Q4()), u = GUN.draw;
  if (u < 0.45) { const k = smoothstep(0, 0.42, u); pos.lerpVectors(base, hpos, k); q.copy(bq).slerp(hq, k); }
  else { const k = smoothstep(0.45, 1, u), lift = Math.sin(Math.PI * clamp((u - 0.45) / 0.5, 0, 1)) * 0.10; pos.lerpVectors(hpos, pos, k); pos.y += lift; q.copy(_hq.copy(hq).slerp(q, Math.pow(k, 1.3))); }
  const pole = sh.clone().addScaledVector(AY, -0.5).addScaledVector(Rt, lerp(0.35, 0.22, aw)).addScaledVector(F, lerp(-0.45, 0.05, aw));
  ik2(B.uarmR, B.farmR, B.handR, pos, pole); setWorldQuat(B.handR, q);
  { // share the wrist twist with the forearm so the sleeve does not candy-wrap
    const e = B.handR.quaternion, a = 2 * Math.atan2(e.y, e.w), tws = clamp(wrapA(a), -1.6, 1.6) * 0.5; const wq = B.handR.getWorldQuaternion(new Q4()), ax = _v1.copy(B.handR.position).normalize(); B.farmR.quaternion.multiply(_q1.setFromAxisAngle(ax, -tws)); B.farmR.updateMatrixWorld(true); setWorldQuat(B.handR, wq);
  }
  if (GUN.inHand) { fingers('R', 0.80, GUN.aimW > 0.6 && GUN.ham >= 0 ? 0.42 : GUN.ham < 0 ? 0.60 : 0.16, 0.55); B.thaR.rotation.set(0.35, 0.35, -0.10); }
  else fingers('R', lerp(0.3, 0.6, u / 0.45), 0.2, 0.4);
  if (GUN.rw > 0.01) { // left hand works the gate and fetches rounds from the belt
    const D = COW.gun.userData, gate = gunWorld(D.gate, new V3()), belt = hip.clone().addScaledVector(F, 0.09).addScaledVector(Rt, -0.14).addScaledVector(AY, 0.03), R = GUN.reload, ph = R.next ? R.t / ARMS.colt.load : 0.2, atBelt = Math.sin(Math.PI * clamp((ph - 0.35) / 0.5, 0, 1)) * 0.55;
    const lq = handQuat(new V3().copy(Rt).multiplyScalar(0.75).addScaledVector(F, 0.55).addScaledVector(AY, 0.15).normalize(), new V3().copy(F).multiplyScalar(-0.4).addScaledVector(AY, 1).normalize(), new Q4());
    const lt = gate.clone().lerp(belt, atBelt).add(_v1.set(0, -0.16, 0).applyQuaternion(lq).multiplyScalar(-1 * (1 - atBelt * 0.4))), lb = B.handL.getWorldPosition(new V3()).lerp(lt, GUN.rw), lp = B.uarmL.getWorldPosition(new V3()).addScaledVector(AY, -0.6).addScaledVector(Rt, -0.35);
    ik2(B.uarmL, B.farmL, B.handL, lb, lp); B.handL.getWorldQuaternion(_hq); setWorldQuat(B.handL, _hq.slerp(lq, GUN.rw * 0.8)); fingers('L', 0.45, 0.35, 0.8);
  }
}
/* both hands on a long gun: carried low across the body, brought up to the shoulder, tipped for loading */
function poseLongGun(dt, t, { P, sh, F, Rt, aw, ride }) {
  const B = COW.by, W = ARMS[GUN.id], D = COW.gun.userData, hip = B.hips.getWorldPosition(new V3()), ch = B.chest.getWorldPosition(new V3()), rk = GUN.recoil, u = GUN.draw, sway = (ride ? 0.005 + Math.abs(HS.speed) * 0.0006 : 0.0014 + CW.speed * 0.002 + 0.0035 * (1 - CW.stam) ** 2) * (INPUT.aim ? 1 : 1.6);
  // at the shoulder
  const pocket = sh.clone().addScaledVector(F, 0.055).addScaledVector(Rt, -0.035).addScaledVector(AY, 0.012), d = new V3().subVectors(P, _v1.copy(pocket).addScaledVector(AY, 0.085)).normalize(), rt = new V3().crossVectors(d, AY).normalize(), up = new V3().crossVectors(rt, d); GUN.dir.copy(d);
  const ad = d.clone().addScaledVector(up, rk * 0.30 + wob(t * 2.2, 2) * sway).addScaledVector(rt, rk * 0.05 * GUN.recS + wob(t * 1.8, 5) * sway).normalize(), aimQ = gunQ(ad, up, new Q4()), aimP = pocket.clone().addScaledVector(d, -rk * 0.22).sub(_v1.copy(D.butt).applyQuaternion(aimQ));
  // low across the front
  const run = smoothstep(2.5, 5, CW.speed), bob = Math.sin(CW.phase * TAU * 2) * 0.014 * smoothstep(0.2, 2, CW.speed), rd = F.clone().multiplyScalar(0.62).addScaledVector(Rt, -0.78).addScaledVector(AY, lerp(-0.16, 0.42, run)).normalize(), q = gunQ(rd, AY.clone().addScaledVector(F, 0.25).normalize(), new Q4()), p = hip.clone().addScaledVector(F, 0.20).addScaledVector(Rt, 0.16).addScaledVector(AY, (ride ? 0.24 : 0.14) + bob + 0.08 * run);
  p.lerp(aimP, aw); q.slerp(aimQ, aw); GUN.rw = 0;
  if (GUN.reload) { const R = GUN.reload, w = smoothstep(0, 1, R.out !== undefined ? R.out / 0.3 : clamp((R.t + 0.35) / 0.35 + R.n + (R.next ? 1 : 0), 0, 1)), gd = F.clone().multiplyScalar(0.80).addScaledVector(Rt, -0.50).addScaledVector(AY, W.breaks ? 0.10 : 0.22).normalize(); p.lerp(hip.clone().addScaledVector(F, 0.21).addScaledVector(Rt, 0.15).addScaledVector(AY, 0.24), w); q.slerp(gunQ(gd, AY.clone().addScaledVector(Rt, -0.35).normalize(), new Q4()), w); GUN.rw = w; }
  // the hand finds the gun on the back and swings it round
  const hq = new Q4(), hp = gripFor(q, p, hq, new V3()), base = B.handR.getWorldPosition(new V3()), bq = B.handR.getWorldQuaternion(new Q4()), cq = B.chest.getWorldQuaternion(new Q4()), bp = ch.clone().addScaledVector(F, -0.22).addScaledVector(Rt, 0.20).addScaledVector(AY, -0.22); void cq;
  if (u < 0.45) { const k = smoothstep(0, 0.42, u); hp.lerpVectors(base, bp, k); hq.copy(bq); }
  else { const k = smoothstep(0.45, 1, u), side = Math.sin(Math.PI * k) * 0.22; hp.lerpVectors(bp, hp, k).addScaledVector(Rt, side); hq.copy(bq.slerp(hq, Math.pow(k, 0.8))); }
  ik2(B.uarmR, B.farmR, B.handR, hp, sh.clone().addScaledVector(AY, lerp(-0.5, -0.36, aw)).addScaledVector(Rt, lerp(0.35, 0.48, aw)).addScaledVector(F, lerp(-0.45, -0.08, aw))); setWorldQuat(B.handR, hq);
  { const e = B.handR.quaternion, tws = clamp(wrapA(2 * Math.atan2(e.y, e.w)), -1.6, 1.6) * 0.5, wq = B.handR.getWorldQuaternion(new Q4()), ax = _v1.copy(B.handR.position).normalize(); B.farmR.quaternion.multiply(_q1.setFromAxisAngle(ax, -tws)); B.farmR.updateMatrixWorld(true); setWorldQuat(B.handR, wq); }
  if (!GUN.inHand) return fingers('R', lerp(0.3, 0.6, u / 0.45), 0.2, 0.4);
  fingers('R', 0.78, aw > 0.6 && GUN.ham >= 0 ? 0.42 : GUN.ham < 0 ? 0.6 : 0.16, 0.55); B.thaR.rotation.set(0.35, 0.35, -0.10);
  COW.gun.updateWorldMatrix(true, false); const gq = COW.gun.getWorldQuaternion(new Q4()), gx = new V3(1, 0, 0).applyQuaternion(gq), gy = new V3(0, 1, 0).applyQuaternion(gq), gz = new V3(0, 0, 1).applyQuaternion(gq), k = smoothstep(0.62, 1, u); if (k <= 0) return;
  const fore = gunWorld(D.fore, new V3()), hd = gx.clone().multiplyScalar(0.52).addScaledVector(gz, 0.78).addScaledVector(gy, 0.16).normalize(), hx = new V3().crossVectors(gy, hd).normalize(), lq = handQuat(hd, hx, new Q4()); fore.addScaledVector(hd, -0.080).addScaledVector(hx, -0.034).addScaledVector(new V3().crossVectors(hd, hx), -0.015); // palm flat under the fore-end
  if (GUN.rw > 0.01) { // the left hand leaves the fore-end for the belt and brings the rounds
    const R = GUN.reload, ph = R.next ? R.t / W.load : 0, w = GUN.rw * (R.next ? 1 : 0.4), belt = hip.clone().addScaledVector(F, 0.10).addScaledVector(Rt, -0.14).addScaledVector(AY, 0.05), gate = gunWorld(D.gate, new V3()).addScaledVector(gy, 0.07).addScaledVector(gx, -0.05).addScaledVector(gz, -0.05); fore.lerp(gate.lerp(belt, 0.5 - 0.5 * Math.cos(TAU * clamp(ph, 0, 1))), w);
  }
  const lp = B.handL.getWorldPosition(new V3()).lerp(fore, k), lw = B.handL.getWorldQuaternion(new Q4()).slerp(lq, k), ls = B.uarmL.getWorldPosition(new V3()).addScaledVector(AY, -0.6).addScaledVector(Rt, -0.22 + 0.1 * aw).addScaledVector(F, 0.1);
  ik2(B.uarmL, B.farmL, B.handL, lp, ls); setWorldQuat(B.handL, lw); { const e = B.handL.quaternion, tws = clamp(wrapA(2 * Math.atan2(e.y, e.w)), -1.8, 1.8) * 0.5, wq = B.handL.getWorldQuaternion(new Q4()), ax = _v1.copy(B.handL.position).normalize(); B.farmL.quaternion.multiply(_q1.setFromAxisAngle(ax, -tws)); B.farmL.updateMatrixWorld(true); setWorldQuat(B.handL, wq); } fingers('L', 0.50, 0.46, 0.15);
}
