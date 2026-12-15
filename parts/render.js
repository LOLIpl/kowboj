
/* =====================================================================
   Renderer, scene, camera, sky model and lighting
   ===================================================================== */
function fail(msg) {
  const e = document.getElementById('err'); e.style.display = 'block'; e.textContent = msg;
  document.getElementById('msg').textContent = 'Coś poszło nie tak';
}
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 17), THREE.MathUtils.degToRad(215));
const GL3 = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
/* One analytic sky drives the dome, the reflections and the aerial haze, so everything agrees. */
const SKY_GLSL = `
const vec3 SUN_D = ${GL3(sunDir)};
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.0), mu = max(dot(d, SUN_D), 0.0);
  float t = pow(1.0 - y, 5.0), t2 = pow(1.0 - y, 2.0);
  float az = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-5)), normalize(SUN_D.xz)); az *= az;      // late afternoon: gold towards the sun, dusty rose behind
  vec3 c = mix(vec3(0.060, 0.135, 0.31), vec3(0.20, 0.31, 0.48), t2);
  c = mix(c, mix(vec3(0.56, 0.52, 0.53), vec3(1.0, 0.66, 0.35), az), t * 0.94);
  c += vec3(1.0, 0.55, 0.22) * pow(mu, 5.0) * (0.12 + 0.30 * t);
  c += vec3(1.0, 0.74, 0.42) * pow(mu, 48.0) * 0.55;
  return c;
}
`;
{ // aerial perspective: exponential haze tinted by the sky behind it; thicker in the valleys, and a fog wall that closes the view at FOG_FAR
  const SC = THREE.ShaderChunk, FOG_FAR = Q.fogFar || 4000, FW0 = (FOG_FAR * 0.55).toFixed(1), FW1 = FOG_FAR.toFixed(1);
  SC.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogV;\n#endif';
  SC.fog_vertex = '#ifdef USE_FOG\n vFogV = mvPosition.xyz;\n#endif';
  SC.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogV; uniform float fogDensity;\n${SKY_GLSL}\n#endif`;
  SC.fog_fragment = `#ifdef USE_FOG
  { float fd = length(vFogV); vec3 wd = (vFogV / fd) * mat3(viewMatrix);
    float ya = cameraPosition.y, yb = ya + wd.y * fd, low = exp(-max(ya + 1.0, 0.0) / 6.5) + exp(-max((ya + yb) * 0.5 + 1.0, 0.0) / 6.5) + exp(-max(yb + 1.0, 0.0) / 6.5);   // mist lying in the hollows
    float ff = 1.0 - exp(-pow(fd * fogDensity, 1.15) - 0.00075 * low * max(fd - 25.0, 0.0) / (1.0 + fd * 0.0022));
    ff = 1.0 - (1.0 - ff) * (1.0 - smoothstep(${FW0}, ${FW1}, fd));   // the view ends here, so the far land and trees need not be drawn
    vec3 hz = skyBase(normalize(vec3(wd.x, 0.05, wd.z))) * vec3(0.96, 0.95, 0.97);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, ff * 0.97); }
#endif`;
  // baked and live shadow maps of one sun + slow cloud shadows drifting over the land
  SC.lights_pars_begin = 'float gShadow = 1.0; float gBaked = 1.0; // gBaked: shadow worked out beforehand, for land beyond the shadow map\n' + SC.lights_pars_begin;
  const L = SC.lights_fragment_begin, i0 = L.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), i1 = L.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (i0 < 0 || i1 < 0) console.warn('lights chunk changed');
  SC.lights_fragment_begin = L.slice(0, i0) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight = directionalLights[ 0 ];
  getDirectionalLightInfo( directionalLight, directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 3
  if ( receiveShadow ) {
    #define SUN_EDGE( i ) ( 1.0 - smoothstep( 0.42, 0.49, max( abs( vDirectionalShadowCoord[ i ].x - 0.5 ), abs( vDirectionalShadowCoord[ i ].y - 0.5 ) ) ) )
    #define SUN_SHADE( i ) getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] )
    float w0 = SUN_EDGE( 0 ), w1 = SUN_EDGE( 1 ), w2 = SUN_EDGE( 2 ), w3 = SUN_EDGE( 3 );
    float still = ( w2 < 1.0 && w3 > 0.0 ) ? mix( 1.0, SUN_SHADE( 3 ), w3 ) : 1.0; still = min( still, mix( gBaked, 1.0, w3 ) ); if ( w2 > 0.0 ) still = mix( still, SUN_SHADE( 2 ), w2 );
    float live = 1.0; if ( still > 0.02 ) { if ( w0 < 1.0 && w1 > 0.0 ) live = mix( 1.0, SUN_SHADE( 1 ), w1 ); if ( w0 > 0.0 ) live = mix( live, SUN_SHADE( 0 ), w0 ); }
    gShadow = min( still, live );
    vec3 wp = cameraPosition + geometryPosition * mat3( viewMatrix );
    vec2 cs = wp.xz * 0.006; float cl = sin( cs.x * 1.3 + sin( cs.y * 0.9 ) * 1.7 ) * sin( cs.y * 1.1 + sin( cs.x * 0.7 + 2.0 ) * 1.5 );
    gShadow *= mix( 1.0, 0.42, smoothstep( 0.45, 0.85, cl ) );
    directLight.color *= gShadow;
  }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + L.slice(i1);
}
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: Q.aa !== false, powerPreference: 'high-performance' });
} catch (e) {
  fail('Ta strona potrzebuje WebGL 2. Użyj aktualnego Chrome, Edge, Firefoksa lub Safari z włączonym przyspieszeniem sprzętowym.');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const EXPOSURE = Q.post ? 1.5 : 1; // AgX holds back the highlights, so it needs more light than ACES; without post-processing ACES gives the contrast
renderer.toneMapping = Q.post ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
// haze belongs to the scene, so it has to come before the tone curve, not after it (matters when drawing straight to the screen)
for (const k in THREE.ShaderLib) { const S = THREE.ShaderLib[k], f = S.fragmentShader; if (f.includes('#include <tonemapping_fragment>') && f.includes('#include <fog_fragment>')) S.fragmentShader = f.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#include <fog_fragment>\n#include <tonemapping_fragment>'); }
renderer.toneMappingExposure = EXPOSURE;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = Q.softShadow === false ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, Math.max(260, (Q.fogFar || 4000) * 1.35));
const FXU = { uTime: { value: 0 } };
/* One sun, four shadow maps. Two are live and hold only what moves (people, animals, the cart, doors): sun close up, sunWide out to SH_WIDE.
   Two are baked and hold everything that stands still: sunNear round the player, sunFar for the land; they are drawn again only after
   he has gone some way (updateSun). LIVE lists the roots of everything that moves. */
const sun = new THREE.DirectionalLight(0xffc88a, 5.0), [sunWide, sunNear, sunFar] = [0, 1, 2].map(() => new THREE.DirectionalLight(0xffc88a, 0.0001));
const SH_EXT = 9, SH_WIDE = Q.shadow < 2048 ? 62 : 75, SH_NEAR = Q.shadow < 2048 ? 17 : Q.shadow < 4096 ? 21 : 26, SH_FAR = Q.shadow < 2048 ? 125 : 150;
const LIVE = new THREE.Object3D(), LIVE_FROM = []; LIVE.matrixAutoUpdate = false; // LIVE_FROM: functions that hand over moving roots, filled below in game.js
function splitShadows() { // the live maps are drawn from LIVE alone, the baked ones from the scene without it
  const sm = renderer.shadowMap, draw = sm.render.bind(sm), all = [], off = [], close = [], wide = [], l1 = [sun], l2 = [sunWide], still = [sunNear, sunFar];
  sm.render = (lights, sc, cam) => {
    if (sc !== scene || !lights.length) return draw(lights, sc, cam); all.length = close.length = wide.length = 0; for (const f of LIVE_FROM) f(all); const x = sun.target.position.x, z = sun.target.position.z;
    for (const o of all) if (o && o.visible) { const e = o.matrixWorld.elements; const d = o.isInstancedMesh || o.frustumCulled === false ? 0 : Math.hypot(e[12] - x, e[14] - z); if (d < SH_EXT + 14) close.push(o); if (d > SH_EXT - 4.5 && d < SH_WIDE + 25) wide.push(o); } LIVE.children = close; draw(l1, LIVE, cam); LIVE.children = wide; draw(l2, LIVE, cam); // whatever lies wholly in the close map is left out of the wide one
    if (still.some(l => l.shadow.needsUpdate)) { off.length = 0; for (const o of all) if (o && o.visible) { o.visible = false; off.push(o); } draw(still, sc, cam); for (const o of off) o.visible = true; }
  };
}
let ENV = null;
function setupSky() {
  const mk = clouds => new THREE.ShaderMaterial({
    uniforms: { uN3: { value: N3 }, uTime: FXU.uTime },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vDir; uniform float uTime; ${NOISE_GLSL} ${SKY_GLSL}
float cfbm(vec2 p){ float s = 0.0, a = 0.5; vec3 q = vec3(p, 0.37 + uTime * 0.0006); for (int i = 0; i < 6; i++) { s += a * texture(uN3, q / 64.0).r; q = q * 2.07 + 5.3; a *= 0.52; } return s; }
void main(){
  vec3 d = normalize(vDir); vec3 c = skyBase(d); float mu = dot(d, SUN_D);
  ${clouds ? `if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.14) * 1.55 + vec2(uTime * 0.0035, 0.0);
    float n = cfbm(uv), n2 = cfbm(uv + SUN_D.xz * 0.16), hi = cfbm(uv * vec2(0.45, 1.9) + 11.0);
    float cov = smoothstep(0.50, 0.70, n) * smoothstep(0.0, 0.10, d.y);
    float lit = clamp(0.62 + (n - n2) * 3.4, 0.0, 1.0);
    vec3 cc = mix(vec3(0.35, 0.33, 0.40), vec3(1.22, 0.98, 0.74), lit) + vec3(1.0, 0.7, 0.42) * pow(max(mu, 0.0), 9.0) * 0.5 * (1.0 - cov * 0.5);
    cc = mix(cc, skyBase(normalize(vec3(d.x, 0.05, d.z))), smoothstep(0.24, 0.03, d.y) * 0.75);
    c = mix(c, vec3(1.0, 0.82, 0.68), smoothstep(0.50, 0.75, hi) * 0.28 * smoothstep(0.05, 0.4, d.y));
    c = mix(c, cc, cov * 0.94);
    c += vec3(1.0, 0.86, 0.62) * smoothstep(0.99965, 0.99985, mu) * 26.0 * (1.0 - cov);
  }` : 'c = mix(c, vec3(0.17, 0.125, 0.07), smoothstep(0.02, -0.04, d.y));'}
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: clouds });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), mk(true)); dome.frustumCulled = false; dome.renderOrder = -2;
  dome.onBeforeRender = (r, s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, dome.matrixWorld); };
  scene.add(dome);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), mk(false)));
  ENV = pm.fromScene(es, 0.01, 0.1, 100).texture; pm.dispose();
  scene.environment = ENV; scene.environmentIntensity = 1.6;
  scene.fog = new THREE.FogExp2(0xd9c7ab, 0.00078);
  splitShadows(); for (const [l, n] of [[sun, Math.min(2048, Q.shadow)], [sunWide, Math.min(2048, Q.shadow)], [sunNear, Q.shadow], [sunFar, Q.shadow]]) { l.castShadow = true; l.shadow.mapSize.set(n, n); }
  const set = (l, e, far) => { const c = l.shadow.camera; c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = far; };
  set(sun, SH_EXT, 220); sun.shadow.bias = -0.00012; sun.shadow.normalBias = 0.012; sun.shadow.radius = 1.6;
  set(sunWide, SH_WIDE, 420); sunWide.shadow.bias = -0.0005; sunWide.shadow.normalBias = 0.06;
  set(sunNear, SH_NEAR, 340); sunNear.shadow.bias = -0.00016; sunNear.shadow.normalBias = 0.022; sunNear.shadow.radius = 1.3; sunNear.shadow.autoUpdate = false; sunNear.shadow.needsUpdate = true;
  set(sunFar, SH_FAR, 700);
  sunFar.shadow.bias = -0.0006; sunFar.shadow.normalBias = 0.18; sunFar.shadow.autoUpdate = false; sunFar.shadow.needsUpdate = true;
  for (const l of [sun, sunWide, sunNear, sunFar]) scene.add(l, l.target); // the order is the index in the shader
}
