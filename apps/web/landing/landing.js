// @ts-nocheck
// The intro page: renders the 3D kingdom behind the hero text and keeps the Start buttons pointing at the game,
// carrying any study code (?code=...) along. If WebGL is missing or fails, the flat board picture shows instead.
import * as THREE from './vendor/three.module.min.js';
import { buildKingdom } from './scene.js';

const params = new URLSearchParams(location.search);
const code = params.get('code');
if (code && /^[A-Za-z0-9-]{4,32}$/.test(code)) {
  for (const a of document.querySelectorAll('#start, #start2')) a.href = `play.html?code=${encodeURIComponent(code)}`;
}

const canvas = document.getElementById('stage');
const fallback = () => { canvas.style.display = 'none'; document.getElementById('fallback').style.display = 'block'; document.getElementById('hint').hidden = true; };

try { start(); } catch (e) { console.warn('3D view unavailable', e); fallback(); }

function start() {
  const map = JSON.parse(document.getElementById('map').textContent);
  const small = matchMedia('(max-width: 820px)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#14120F');
  scene.fog = new THREE.Fog('#14120F', 14, 30);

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

  const kingdom = buildKingdom(THREE, map, { lowDetail: small });
  scene.add(kingdom.root);

  // On wide screens the board sits right of the text; on phones it sits behind it, higher up. The view offset shifts
  // the picture without moving the camera, so the orbit stays centred on the board.
  const target = new THREE.Vector3(0, 0, 0);
  function resize() {
    const w = innerWidth, h = Math.max(innerHeight, 480), wide = w > 820;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = wide ? 34 : 50;
    camera.setViewOffset(w, h, wide ? -w * 0.2 : 0, wide ? 0 : h * 0.16, w, h);
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  // Slow orbit, plus drag (or pointer tilt) to turn it.
  let yaw = 0.7, pitch = 0.62, dragging = false, lastX = 0, lastY = 0, tiltX = 0, tiltY = 0, idle = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { dragging = false; idle = 0; });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = Math.min(1.15, Math.max(0.3, pitch + (e.clientY - lastY) * 0.004));
      lastX = e.clientX; lastY = e.clientY;
    }
  });
  addEventListener('pointermove', (e) => { tiltX = (e.clientX / innerWidth - 0.5) * 0.12; tiltY = (e.clientY / innerHeight - 0.5) * 0.06; });

  const clock = new THREE.Clock();
  let running = true, t = 0;
  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!still) t += dt;
    idle += dt;
    if (!dragging && !still && idle > 1.5) yaw += dt * 0.08;
    const r = 15, p = pitch + tiltY, y = yaw + tiltX;
    camera.position.set(Math.sin(y) * Math.cos(p) * r, Math.sin(p) * r, Math.cos(y) * Math.cos(p) * r).add(target);
    camera.lookAt(target);
    kingdom.update(t);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  // Stop drawing when the tab is hidden or the hero has scrolled away.
  const go = () => { if (!running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else go(); });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) go(); else running = false; }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fallback(); });
  requestAnimationFrame(frame);
}
