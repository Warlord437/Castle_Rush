// @ts-nocheck
// The intro page: renders the 3D kingdom in the hero and keeps the Start buttons pointing at the game, carrying any
// study code (?code=...) along. Wide screens get a bloom glow; phones get a lighter scene. If WebGL is missing or
// fails, the flat board picture shows instead.
import * as THREE from './vendor/three.module.min.js';
import { buildKingdom } from './scene.js';
import { boardRows, boardBaseline } from './board.js';

const params = new URLSearchParams(location.search);
const code = params.get('code');
if (code && /^[A-Za-z0-9-]{4,32}$/.test(code)) {
  for (const a of document.querySelectorAll('#start, #start2')) a.href = `play.html?code=${encodeURIComponent(code)}`;
}

// Agent leaderboard: read from the game server once the section is close to view (it may need a minute to wake).
const SERVER = 'https://frontier-outpost.onrender.com';
const lbBody = document.getElementById('lbrows');
if (lbBody && typeof fetch === 'function') {
  let asked = false;
  const load = async () => {
    if (asked) return; asked = true;
    try {
      const r = await fetch(`${SERVER}/v1/leaderboard`, { signal: AbortSignal.timeout?.(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = await r.json();
      lbBody.innerHTML = boardRows(b);
      const line = document.getElementById('lbbase'), text = boardBaseline(b);
      if (line && text) { line.textContent = text; line.hidden = false; }
    } catch {
      lbBody.innerHTML = '<tr><td colspan="6" class="lbnote">The game server did not answer. Try again in a minute.</td></tr>';
      asked = false;
    }
  };
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, { rootMargin: '600px' }).observe(lbBody);
  else load();
}

const canvas = document.getElementById('stage');
const hint = document.getElementById('hint');
const fallback = () => { canvas.style.display = 'none'; document.getElementById('fallback').style.display = 'block'; hint.hidden = true; };

start().catch((e) => { console.warn('3D view unavailable', e); fallback(); });

async function start() {
  const map = JSON.parse(document.getElementById('map').textContent);
  const small = matchMedia('(max-width: 820px)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#14120F');
  scene.fog = new THREE.Fog('#14120F', 15, 32);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#ffe9c4', '#1a1410', 0.9));
  const sun = new THREE.DirectionalLight('#ffd7a0', 2.4);
  sun.position.set(-6, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#7fb6ff', 0.8);
  rim.position.set(6, 4, -7);
  scene.add(rim);
  // A warm light that follows the pointer over the board.
  const torch = new THREE.PointLight('#ffb35c', small ? 0 : 3, 5, 1.8);
  torch.position.set(0, 1.6, 0);
  scene.add(torch);

  const kingdom = buildKingdom(THREE, map, { lowDetail: small });
  scene.add(kingdom.root);

  // Bloom on wide screens: the crown, flags, gold and claim rings glow. Loaded separately, so a failure here only
  // costs the glow, never the scene.
  let composer = null;
  if (!small) {
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
        import('./vendor/jsm/postprocessing/EffectComposer.js'), import('./vendor/jsm/postprocessing/RenderPass.js'),
        import('./vendor/jsm/postprocessing/UnrealBloomPass.js'), import('./vendor/jsm/postprocessing/OutputPass.js'),
      ]);
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82));
      composer.addPass(new OutputPass());
    } catch (e) { console.warn('glow unavailable', e); composer = null; }
  }

  // The canvas fills its stage box: the whole hero on wide screens (board right of the text), a block above the
  // text on phones. The view offset shifts the picture without moving the camera, so the orbit stays on the board.
  let wide = !small;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    wide = innerWidth > 820;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = wide ? 34 : 40;
    if (wide) camera.setViewOffset(w, h, -w * 0.2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  // The glow pass tone-maps the sky darker than the page; paint the canvas box the same colour so no seam shows.
  canvas.style.background = composer ? '#060504' : '#14120F';
  resize();
  addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);

  // Slow orbit; drag sideways to turn it (vertical swipes still scroll the page on phones).
  let yaw = 0.7, pitch = small ? 0.78 : 0.62, dragging = false, lastX = 0, lastY = 0, idle = 0;
  const pointer = new THREE.Vector2(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), hit = new THREE.Vector3();
  let tiltX = 0, tiltY = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; hint.style.opacity = '0'; });
  addEventListener('pointerup', () => { dragging = false; idle = 0; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.006;
    pitch = Math.min(1.15, Math.max(0.3, pitch + (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY;
  });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { tiltX = (e.clientX / innerWidth - 0.5) * 0.12; tiltY = (e.clientY / innerHeight - 0.5) * 0.06; } });

  // Opening shot: the camera flies down from high above while the sun comes up over the kingdom, so the board
  // arrives as the title does. Skipped for people who ask for less motion.
  const intro = still ? 1 : 0, INTRO = 3.2;
  const sunFull = sun.intensity, hemi = scene.children.find((o) => o.isHemisphereLight), hemiFull = hemi?.intensity ?? 0, rimFull = rim.intensity;
  const ease = (k) => 1 - Math.pow(1 - k, 3);
  let since = intro ? INTRO : 0;

  const clock = new THREE.Clock();
  let running = true, t = 0, zoom = 1;
  function frame() {
    if (!running) return;
    // A missed resize (window grown, a browser bar closed) leaves part of the canvas undrawn as a strip at the top,
    // so check the drawing size every frame.
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(canvas.clientWidth * pr) || canvas.height !== Math.floor(canvas.clientHeight * pr)) resize();
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!still) t += dt;
    idle += dt;
    if (!dragging && !still && idle > 1.5 && since >= INTRO) yaw += dt * 0.08;
    // Scrolling down the page pulls the camera back and raises it a little.
    const sc = Math.min(1, scrollY / Math.max(1, innerHeight));
    zoom += ((1 + sc * 0.35) - zoom) * 0.08;
    since = Math.min(INTRO, since + dt);
    const k = ease(since / INTRO), dawn = ease(Math.min(1, since / (INTRO * 0.8)));
    sun.intensity = sunFull * (0.15 + 0.85 * dawn); rim.intensity = rimFull * (0.4 + 0.6 * dawn);
    if (hemi) hemi.intensity = hemiFull * (0.25 + 0.75 * dawn);
    const r = (wide ? 15 : 16.5) * zoom * (1 + (1 - k) * 0.9), p = Math.min(1.35, pitch + tiltY + sc * 0.25 + (1 - k) * 0.55), y = yaw + tiltX - (1 - k) * 1.1;
    camera.position.set(Math.sin(y) * Math.cos(p) * r, Math.sin(p) * r, Math.cos(y) * Math.cos(p) * r);
    camera.lookAt(0, 0, 0);
    if (torch.intensity) {
      ray.setFromCamera(pointer, camera);
      if (ray.ray.intersectPlane(ground, hit)) torch.position.lerp(hit.setY(1.4), 0.15);
    }
    kingdom.update(t);
    if (composer) composer.render(); else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  // Stop drawing when the tab is hidden or the 3D view has scrolled away.
  const go = () => { if (!running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else go(); });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) go(); else running = false; }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fallback(); });
  requestAnimationFrame(frame);
}
