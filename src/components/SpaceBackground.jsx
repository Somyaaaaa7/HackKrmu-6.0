import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FAQS_LIST, GALLERY_IMAGES, THEMES_LIST, resolveGalleryPhoto } from "../config";

const DEPTH = 140;      // length of the looping tunnel
const ROCKS = 34;
const STARS = 1800;
const mod = (n, m) => ((n % m) + m) % m;

/* ---------- virtual infinite scroll (wheel, touch, keys) ---------- */
function useInfiniteScroll(disabled = false) {
  const s = useRef({ target: 0, cur: 0 });
  useEffect(() => {
    if (disabled) return undefined;
    let ty = 0;
    const add = (d) => (s.current.target += d);
    const wheel = (e) => add(e.deltaY);
    const ts = (e) => (ty = e.touches[0].clientY);
    const tm = (e) => { const y = e.touches[0].clientY; add((ty - y) * 2.2); ty = y; };
    const key = (e) => {
      if (["ArrowDown", "PageDown", " "].includes(e.key)) add(300);
      if (["ArrowUp", "PageUp"].includes(e.key)) add(-300);
    };
    addEventListener("wheel", wheel, { passive: true });
    addEventListener("touchstart", ts, { passive: true });
    addEventListener("touchmove", tm, { passive: true });
    addEventListener("keydown", key);
    return () => {
      removeEventListener("wheel", wheel);
      removeEventListener("touchstart", ts);
      removeEventListener("touchmove", tm);
      removeEventListener("keydown", key);
    };
  }, [disabled]);
  return s;
}

/* ---------- realistic rocks: broad craters, fine porous grain, welded smooth normals ---------- */
const hs = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const lerp = (a, b, t) => a + (b - a) * t;
function vn(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (dz) => lerp(lerp(hs(xi, yi, zi + dz), hs(xi + 1, yi, zi + dz), u), lerp(hs(xi, yi + 1, zi + dz), hs(xi + 1, yi + 1, zi + dz), u), v);
  return lerp(L(0), L(1), w);
}
function fbm(x, y, z, o) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); x *= 2; y *= 2; z *= 2; a *= 0.5; } return s; }

function makeRock(seed) {
  const g = new THREE.IcosahedronGeometry(1, 18), p = g.attributes.position, v = new THREE.Vector3();
  const sx = 0.78 + Math.random() * 0.36, sy = 0.92 + Math.random() * 0.45, sz = 0.78 + Math.random() * 0.36;

  // Generate smooth crater / dimple pockets on the asteroid surface
  const craters = Array.from({ length: 6 }, (_, i) => {
    const dir = new THREE.Vector3(
      hs(seed + i * 11, 1.3, 4.7) - 0.5,
      hs(seed + i * 11, 5.9, 2.1) - 0.5,
      hs(seed + i * 11, 8.3, 6.4) - 0.5
    ).normalize();
    return {
      dir,
      radius: 0.38 + hs(seed + i * 17, 2.2, 9.1) * 0.32,
      depth: 0.09 + hs(seed + i * 23, 7.4, 3.8) * 0.11,
    };
  });

  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();

    // Broad organic asteroid lobes + medium relief + fine porous micro-bumps
    const baseLobes = fbm(v.x * 1.45 + seed * 1.7, v.y * 1.45 - seed * 0.9, v.z * 1.45 + seed * 2.3, 4);
    const mediumUndulation = fbm(v.x * 3.8 - seed * 3.1, v.y * 3.8 + seed * 1.4, v.z * 3.8 - seed * 0.6, 3);
    const microPores = fbm(v.x * 26 + seed * 5.2, v.y * 26 - seed * 4.1, v.z * 26 + seed * 2.7, 3);

    let craterOffset = 0;
    for (let c = 0; c < craters.length; c++) {
      const ang = Math.acos(Math.max(-1, Math.min(1, v.dot(craters[c].dir))));
      if (ang < craters[c].radius) {
        const t = 1 - ang / craters[c].radius;
        const bowl = t * t * (3 - 2 * t);
        const rim = Math.exp(-Math.pow((t - 0.78) * 7.5, 2)) * 0.22;
        craterOffset -= craters[c].depth * (bowl - rim);
      }
    }

    const r =
      0.72 +
      (baseLobes - 0.45) * 0.36 +
      (mediumUndulation - 0.5) * 0.11 +
      (microPores - 0.5) * 0.042 +
      craterOffset;

    p.setXYZ(i, v.x * r * sx, v.y * r * sy, v.z * r * sz);
  }

  g.computeVertexNormals();
  const n = g.attributes.normal, acc = {}, key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) { const e = (acc[key(i)] ||= [0, 0, 0]); e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const e = acc[key(i)]; v.set(e[0], e[1], e[2]).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

function makeRockTexture() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const d = g.createImageData(size, size);

  // Balanced crisp mineral grain so details read clearly without looking overly black
  for (let i = 0; i < d.data.length; i += 4) {
    const r1 = Math.random();
    const r2 = Math.random();
    let val = 92 + r1 * 80;

    if (r2 > 0.84) val += 75 + Math.random() * 35;
    else if (r2 < 0.22) val -= 50 + Math.random() * 20;

    const clamped = Math.max(16, Math.min(255, Math.round(val)));
    d.data[i] = clamped;
    d.data[i + 1] = clamped;
    d.data[i + 2] = clamped;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);

  // Crisp 1-2px sand/pumice speckles so the grain stays sharp close-up
  for (let i = 0; i < 6500; i++) {
    const x = Math.floor(Math.random() * size);
    const y = Math.floor(Math.random() * size);
    const s = Math.random() < 0.75 ? 1 : 2;
    g.fillStyle = Math.random() < 0.52 ? "rgba(255,255,255,0.48)" : "rgba(0,0,0,0.56)";
    g.fillRect(x, y, s, s);
  }

  // Tight micro-pits for rough volcanic/asteroid pores
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.8 + Math.random() * 2.6;
    const dark = Math.random() < 0.68;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? "rgba(0,0,0,0.54)" : "rgba(255,255,255,0.34)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9);
  t.anisotropy = 8;
  return t;
}

function Rocks({ scroll, idleRef, prizeRef, psRef, themeRef, galleryRef, faqRef }) {
  const refs = useRef([]);
  const { geos, mat } = useMemo(() => {
    const tex = makeRockTexture();
    return {
      geos: [1, 2, 3, 4, 5, 6].map(makeRock),
      mat: new THREE.MeshStandardMaterial({
        color: 0x2c2c31,
        map: tex,
        bumpMap: tex,
        bumpScale: 2.35,
        roughness: 0.95,
        metalness: 0.03,
      }),
    };
  }, []);
  const data = useMemo(() => Array.from({ length: ROCKS }, (_, i) => ({
    geo: geos[i % 6],
    x: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * Math.random() * 26),
    y: (Math.random() - 0.5) * 14,
    z: Math.random() * DEPTH,
    s: 1.7 + Math.pow(Math.random(), 1.2) * 3.3,
    r: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5],
  })), [geos]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const prizeActive = Boolean(prizeRef?.current?.active);
    const psActive = Boolean(psRef?.current?.active);
    const themeActive = Boolean(themeRef?.current?.active);
    const galleryActive = Boolean(galleryRef?.current?.active);
    const faqActive = Boolean(faqRef?.current?.active);
    const off = (scroll.current.cur + idleRef.current) * 0.03;
    data.forEach((d, i) => {
      const m = refs.current[i];
      if (!m) return;
      const zz = mod(d.z + off, DEPTH) - DEPTH + 8, sp = 1 + Math.max(0, zz + 35) * 0.12;
      const px = d.x * sp;
      const py = d.y * (1 + (sp - 1) * 0.5);

      if (prizeActive || psActive) {
        const dist = Math.max(2, 10 - zz);
        const inCenter =
          (Math.abs(px) / dist < 0.27 && Math.abs(py) / dist < 0.28) ||
          (zz > -7 && Math.abs(px) < 7.6 && Math.abs(py) < 3.5);
        m.visible = !inCenter;
        if (inCenter) return;
      } else if (themeActive) {
        const dist = Math.max(2, 10 - zz);
        const keepEdge = zz < -20 && Math.abs(px) / dist > 0.78;
        m.visible = keepEdge;
        if (!keepEdge) return;
      } else if (galleryActive || faqActive) {
        // Keep background boulders strictly at the far perimeter edges so slabs/rocks stay unobstructed
        const dist = Math.max(2, 10 - zz);
        const keepEdge = zz < -14 && Math.abs(px) / dist > 0.52;
        m.visible = keepEdge;
        if (!keepEdge) return;
      } else {
        m.visible = true;
      }

      m.position.set(px, py, zz);
      m.rotation.x += d.r[0] * dt * 0.3; m.rotation.y += d.r[1] * dt * 0.3; m.rotation.z += d.r[2] * dt * 0.3;
    });
  });
  return (
    <>
      {data.map((d, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={d.geo} material={mat} scale={d.s} />
      ))}
    </>
  );
}

/* sweeping swirling smoky band that curves and flows with time & scroll */
const ribbonFrag = `varying vec2 vUv;uniform float uT;uniform float uS;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.05;a*=.5;}return s;}

void main(){
  vec2 p = (vUv - 0.5) * vec2(1.6, 1.0);
  float sc = uS * 0.00035;
  float t = uT * 0.18 + sc;

  // Domain swirl around a drifting center so the band curves into a sweeping arc/swirl
  vec2 swirlCenter = vec2(0.15 * cos(t * 0.7), -0.08 * sin(t * 0.6));
  vec2 q = p - swirlCenter;
  float dist = length(q);
  float angle = atan(q.y, q.x);

  // Twist/swirl increases smoothly with radius and scroll/time
  float swirlAngle = angle + 1.35 * exp(-dist * 1.1) + 0.55 * sin(dist * 3.2 - t * 1.4) + t * 0.45;
  vec2 warped = vec2(cos(swirlAngle), sin(swirlAngle)) * dist + swirlCenter;

  // Sweeping diagonal-curved ribbon path
  float wave1 = 0.34 * sin(warped.x * 2.4 - warped.y * 1.7 + t * 1.1) + 0.18 * cos(warped.y * 3.6 + t * 0.8);
  float curveY = warped.y * 0.78 + warped.x * 0.42 + wave1;
  float band1 = smoothstep(0.24, 0.0, abs(curveY));

  // Secondary gentler outer swirl trail
  float wave2 = 0.28 * cos(warped.x * 2.0 + warped.y * 2.2 - t * 0.9);
  float curve2 = warped.y * 0.65 - warped.x * 0.55 + 0.32 + wave2;
  float band2 = smoothstep(0.18, 0.0, abs(curve2)) * 0.55;

  // Wispy multi-octave smoke breakup
  float smokeA = fbm(warped * 3.2 + vec2(t * 0.6, -t * 0.45));
  float smokeB = fbm(warped * 6.5 - vec2(t * 0.35, t * 0.55) + smokeA * 1.4);
  float wisps = mix(smokeA, smokeB, 0.55);

  float intensity = (band1 + band2) * (0.25 + 0.95 * wisps);
  // Soft radial vignette so edges fade smoothly into black
  float edgeFade = smoothstep(1.15, 0.25, length(p * vec2(0.85, 1.05)));

  // Subtle fine film grain inside the smoky background
  float bgGrain = (h(vUv * vec2(960.0, 540.0) + fract(uT * 0.13)) - 0.5) * 0.04;
  float col = clamp(intensity * edgeFade * 0.38 + bgGrain * (0.3 + intensity), 0.0, 0.6);

  gl_FragColor = vec4(vec3(col), 1.0);
}`;
function Ribbon({ scroll }) {
  const mat = useRef();
  useFrame(({ clock }) => { mat.current.uniforms.uT.value = clock.elapsedTime; mat.current.uniforms.uS.value = scroll.current.cur; });
  return (
    <mesh position={[0, 0, -170]}>
      <planeGeometry args={[460, 280]} />
      <shaderMaterial ref={mat} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false}
        uniforms={{ uT: { value: 0 }, uS: { value: 0 } }}
        vertexShader="varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={ribbonFrag} />
    </mesh>
  );
}

/* tiny, very distant, twinkling stars (a far shell that follows the camera) */
const starVert = `attribute float aPh;attribute float aSz;uniform float uT;uniform float uPR;varying float vA;
void main(){vA=.25+.75*(.5+.5*sin(uT*(1.2+aPh*.35)+aPh*9.));gl_PointSize=aSz*uPR*1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const starFrag = `varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.),smoothstep(.5,.1,d)*vA);}`;
function Stars() {
  const ref = useRef();
  const geo = useMemo(() => {
    const N = 6000, pos = new Float32Array(N * 3), ph = new Float32Array(N), sz = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), R = 250;
      pos.set([r * Math.cos(th) * R, u * R, r * Math.sin(th) * R], i * 3);
      ph[i] = Math.random() * Math.PI * 2;
      sz[i] = Math.random() < 0.04 ? 2.4 : 0.7 + Math.random() * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
    g.setAttribute("aSz", new THREE.BufferAttribute(sz, 1));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uT: { value: 0 }, uPR: { value: Math.min(window.devicePixelRatio, 2) } }), []);
  useFrame(({ camera, clock }) => { ref.current.position.copy(camera.position); uniforms.uT.value = clock.elapsedTime; });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false} fog={false} vertexShader={starVert} fragmentShader={starFrag} />
    </points>
  );
}

function Rig({ scroll, idleRef, prizeRef, psRef, themeRef, galleryRef, faqRef }) {
  const mouse = useRef({ x: 0, y: 0 });
  const themeMouse = useRef({ settled: false, moved: false, anchorX: 0, anchorY: 0 });
  const lookAtVec = useRef(new THREE.Vector3(0, 0, -20));
  const goalPos = useRef(new THREE.Vector3(0, 0, 10));
  const goalLook = useRef(new THREE.Vector3(0, 0, -20));

  useEffect(() => {
    const mv = (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      mouse.current = { x: nx, y: ny };
      const tm = themeMouse.current;
      if (tm.settled && !tm.moved) {
        if (Math.hypot(nx - tm.anchorX, ny - tm.anchorY) > 0.025) {
          tm.moved = true;
        }
      }
    };
    addEventListener("pointermove", mv);
    return () => removeEventListener("pointermove", mv);
  }, []);

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    idleRef.current += dt * 25;                 // gentle idle drift (separate from page scroll)
    const s = scroll.current;
    const vel = s.target - s.cur;
    // Frame-rate independent smooth tunnel motion
    s.cur += vel * (1 - Math.exp(-dt * 5.2));

    const faq = faqRef?.current;
    const gal = galleryRef?.current;
    const thm = themeRef?.current;
    const tm = themeMouse.current;

    if (thm && thm.active) {
      if (Math.abs(thm.delta || 0) <= 0.08) {
        if (!tm.settled) {
          tm.settled = true;
          tm.moved = false;
          tm.anchorX = mouse.current.x;
          tm.anchorY = mouse.current.y;
        }
      } else {
        tm.settled = false;
        tm.moved = false;
      }
    } else {
      tm.settled = false;
      tm.moved = false;
    }

    if (gal && gal.active && gal.camPos && gal.camLook) {
      const mx = mouse.current.x;
      const my = mouse.current.y;
      const hasSel = gal.selected >= 0;
      goalPos.current.set(
        gal.camPos.x + mx * (hasSel ? 0.5 : 2.0),
        gal.camPos.y - my * (hasSel ? 0.35 : 1.4),
        gal.camPos.z
      );
      goalLook.current.set(gal.camLook.x, gal.camLook.y, gal.camLook.z);
      const k = 1 - Math.exp(-dt * 4.5);
      camera.position.lerp(goalPos.current, k);
      lookAtVec.current.lerp(goalLook.current, k);
      camera.lookAt(lookAtVec.current);
    } else if (faq && faq.active && faq.camPos && faq.camLook) {
      const mx = mouse.current.x;
      const my = mouse.current.y;
      const hasSel = faq.selected >= 0;
      goalPos.current.set(
        faq.camPos.x + mx * (hasSel ? 0.8 : 2.0),
        faq.camPos.y + (hasSel ? 0.25 : 0) - my * (hasSel ? 0.6 : 1.2),
        faq.camPos.z
      );
      goalLook.current.set(faq.camLook.x, faq.camLook.y, faq.camLook.z);
      const k = 1 - Math.exp(-dt * 4.8);
      camera.position.lerp(goalPos.current, k);
      lookAtVec.current.lerp(goalLook.current, k);
      camera.lookAt(lookAtVec.current);
    } else {
      const themeLockedCenter = Boolean(thm?.active && !tm.moved);
      const lockCenter = Boolean(
        themeLockedCenter ||
        (prizeRef?.current?.active && !prizeRef?.current?.broken) ||
        (psRef?.current?.active && !psRef?.current?.broken)
      );
      const mxScale = thm?.active ? 2.0 : 3.0;
      const myScale = thm?.active ? 1.35 : 2.0;
      goalPos.current.set(
        lockCenter ? 0 : mouse.current.x * mxScale,
        lockCenter ? 0 : -mouse.current.y * myScale,
        10
      );
      goalLook.current.set(0, 0, -20);
      camera.position.lerp(goalPos.current, 1 - Math.exp(-dt * 6));
      lookAtVec.current.lerp(goalLook.current, 1 - Math.exp(-dt * 7));
      camera.lookAt(lookAtVec.current);
    }

    const pShk = prizeRef?.current?.shake || 0;
    const psShk = psRef?.current?.shake || 0;
    const shk = Math.max(pShk, psShk);
    if (shk > 0.001) {
      camera.rotation.x += (Math.random() - 0.5) * shk * 0.03;
      camera.rotation.y += (Math.random() - 0.5) * shk * 0.03;
      camera.rotation.z += (Math.random() - 0.5) * shk * 0.04;
      if (prizeRef?.current && pShk > 0) prizeRef.current.shake = pShk * Math.exp(-5 * dt);
      if (psRef?.current && psShk > 0) psRef.current.shake = psShk * Math.exp(-5 * dt);
    }
    camera.fov += (55 + Math.min(Math.abs(vel) * 0.02, 14) - camera.fov) * (1 - Math.exp(-dt * 5));
    camera.updateProjectionMatrix();
  });
  return null;
}

const grain =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.45'/></svg>\")";

function makeCrackTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.shadowColor = "#fff";
  g.shadowBlur = 10;

  function walk(x, y, a, n, w) {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    const br = [];
    for (let i = 0; i < n; i++) {
      a += (Math.random() - 0.5) * 0.9;
      x += Math.cos(a) * (14 + Math.random() * 22);
      y += Math.sin(a) * (14 + Math.random() * 22);
      g.lineTo(x, y);
      if (i > 3 && Math.random() < 0.18) br.push([x, y, a]);
    }
    g.stroke();
    br.forEach((b) => {
      if (n > 8) walk(b[0], b[1], b[2] + (Math.random() < 0.5 ? 1 : -1) * 0.9, n - 7, w * 0.6);
    });
  }

  for (let k = 0; k < 10; k++) {
    walk(Math.random() * 1024, 90 + Math.random() * 330, Math.random() * 6.28, 22, 3.2);
  }
  return new THREE.CanvasTexture(c);
}

const PRIZE_TARGETS = [
  { x: 0, y: -0.05, z: 0.8, s: 2.2 },
  { x: -4.8, y: -0.75, z: 0, s: 1.82 },
  { x: 4.8, y: -0.9, z: 0, s: 1.58 },
];
const PRIZE_SX = [
  [1, 0.92, 1.05],
  [1.1, 0.9, 0.95],
  [0.95, 1.05, 1],
];
const BIG_SCALE = [3.3, 3.05, 3.25];
const BURST_COUNT = 85;

function PrizeAsteroidRig({ scroll, prizeRef }) {
  const groupRef = useRef();
  const bigRef = useRef();
  const fragRefs = useRef([]);
  const ringRef = useRef();
  const burstRef = useRef();
  const plRef = useRef();

  const { bigGeo, fragGeos, burstGeo, rockMat, bigMat, crackTex } = useMemo(() => {
    const tex = makeRockTexture();
    const cTex = makeCrackTexture();
    const rMat = new THREE.MeshStandardMaterial({
      color: 0x3b3c42,
      map: tex,
      bumpMap: tex,
      bumpScale: 2.1,
      roughness: 0.94,
      metalness: 0.03,
    });
    const bMat = new THREE.MeshStandardMaterial({
      color: 0x3b3c42,
      map: tex,
      bumpMap: tex,
      bumpScale: 2.1,
      roughness: 0.94,
      metalness: 0.03,
      emissive: 0xffffff,
      emissiveMap: cTex,
      emissiveIntensity: 0,
    });
    return {
      bigGeo: makeRock(7),
      fragGeos: [21, 22, 23].map(makeRock),
      burstGeo: makeRock(19),
      rockMat: rMat,
      bigMat: bMat,
      crackTex: cTex,
    };
  }, []);

  const burstData = useMemo(() => ({
    dp: Array.from({ length: BURST_COUNT }, () => new THREE.Vector3()),
    dv: Array.from({ length: BURST_COUNT }, () => new THREE.Vector3()),
    ds: new Float32Array(BURST_COUNT),
    dr: Array.from({ length: BURST_COUNT }, () => [Math.random() * 6, Math.random() * 6, (Math.random() - 0.5) * 4]),
    dum: new THREE.Object3D(),
    proj: new THREE.Vector3(),
  }), []);

  const sim = useRef({
    ph: 0,
    a: 0,
    t: 0,
    broken: false,
    k: 0,
    hitPulse: 0,
    lastClicks: 0,
    lastNonce: -1,
    wasActive: false,
  });

  useEffect(() => () => {
    bigGeo.dispose();
    fragGeos.forEach((g) => g.dispose());
    burstGeo.dispose();
    rockMat.dispose();
    bigMat.dispose();
    crackTex.dispose();
  }, [bigGeo, fragGeos, burstGeo, rockMat, bigMat, crackTex]);

  useFrame(({ camera, clock }, rawDt) => {
    const ctrl = prizeRef?.current;
    if (!groupRef.current) return;

    if (!ctrl || !ctrl.active) {
      groupRef.current.visible = false;
      sim.current.wasActive = false;
      if (plRef.current) plRef.current.intensity = 0;
      if (ctrl) {
        ctrl.shake = 0;
        ctrl.broken = false;
      }
      return;
    }

    groupRef.current.visible = true;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const st = sim.current;

    // Reset animation when entering page or clicking Replay
    if (!st.wasActive || ctrl.replayNonce !== st.lastNonce) {
      st.wasActive = true;
      st.lastNonce = ctrl.replayNonce;
      st.ph = 0;
      st.a = 0;
      st.t = 0;
      st.broken = false;
      st.k = 0;
      st.hitPulse = 0;
      st.lastClicks = 0;
      ctrl.clicks = 0;
      ctrl.broken = false;
      ctrl.shake = 0;

      // Keep camera centered immediately on Prizes entry regardless of cursor
      camera.position.x = 0;
      camera.position.y = 0;

      if (plRef.current) plRef.current.intensity = 1.4;
      if (bigRef.current) {
        bigRef.current.visible = true;
        bigRef.current.position.set(0, -0.58, -110);
        bigRef.current.rotation.set(0.3, 0, 0);
      }
      bigMat.emissiveIntensity = 0;
      fragRefs.current.forEach((f) => f && (f.visible = false));
      if (ringRef.current) ringRef.current.visible = false;
      if (burstRef.current) burstRef.current.visible = false;
      burstData.ds.fill(0);
      ctrl.onReset?.();
    }

    const SP = Math.min(1, camera.aspect / 1.6);
    const sf = Math.min(1, camera.aspect / 1.15);

    if (!st.broken) {
      const clicks = ctrl.clicks || 0;
      const ratio = Math.min(1, clicks / 6);

      // Process each new click hit (1..6)
      if (clicks > st.lastClicks) {
        st.lastClicks = clicks;
        st.hitPulse = 1;
        // Speed up arrival if user starts clicking early
        if (st.ph === 0) {
          st.a = Math.min(1, st.a + 0.18);
          if (st.a >= 1) st.ph = 1;
        }
        if (clicks < 6) {
          ctrl.shake = Math.max(ctrl.shake || 0, 0.45 + ratio * 1.1);
          ctrl.onFlash?.(0.08 + ratio * 0.16, 260);
        }
      }

      if (st.ph === 0) {
        st.a = Math.min(1, st.a + dt / 2.2);
        const ez = 1 - Math.pow(1 - st.a, 3);
        if (scroll?.current) scroll.current.target += dt * 1500 * (1 - st.a);
        if (st.a >= 1) {
          st.ph = 1;
          st.t = 0;
        }
        st.t = ez;
      } else {
        st.t = 1;
      }

      const ez = st.t;
      st.hitPulse *= Math.exp(-8 * dt);

      const amp = ratio * ratio * 0.15 + st.hitPulse * 0.08;
      const es = sf * (1 + ratio * 0.08 + st.hitPulse * 0.05);
      if (ratio > 0.25) {
        ctrl.shake = Math.max(ctrl.shake || 0, ratio * ratio * 0.28);
      }
      if (plRef.current) {
        plRef.current.intensity = 1.4 + ratio * ratio * 9.5 + st.hitPulse * 3;
      }

      if (bigRef.current) {
        bigRef.current.scale.set(BIG_SCALE[0] * es, BIG_SCALE[1] * es, BIG_SCALE[2] * es);
        bigRef.current.rotation.y += dt * (0.1 * (1 - 0.5 * ez) + ratio * 0.45 + st.hitPulse * 1.4);
        bigRef.current.rotation.x += dt * (0.05 + st.hitPulse * 0.5);
        bigRef.current.position.set(
          (Math.random() - 0.5) * amp,
          -0.58 * ez + (Math.random() - 0.5) * amp,
          lerp(-110, 0, ez) - st.hitPulse * 0.65 + (Math.random() - 0.5) * amp
        );
      }
      bigMat.emissiveIntensity =
        (ratio * ratio * 2.8 + st.hitPulse * 1.2) * (0.82 + 0.18 * Math.sin(t * 36));

      // Project Prize Pool tag over the dead-center asteroid
      if (ctrl.dom?.tag && bigRef.current) {
        const W0 = window.innerWidth;
        const H0 = window.innerHeight;
        burstData.proj.copy(bigRef.current.position).project(camera);
        const dd = camera.position.distanceTo(bigRef.current.position);
        const rp = (0.74 * BIG_SCALE[0] * es) / (dd * Math.tan((camera.fov * Math.PI) / 360)) * (H0 / 2);
        ctrl.dom.tag.style.left = `${(burstData.proj.x * 0.5 + 0.5) * W0}px`;
        ctrl.dom.tag.style.top = `${(-burstData.proj.y * 0.5 + 0.5) * H0}px`;
        ctrl.dom.tag.style.opacity = String(Math.max(0, Math.min(1, (st.a - 0.25) / 0.4)));
        if (ctrl.dom.tagL) ctrl.dom.tagL.style.fontSize = `${Math.max(5, rp * 0.1)}px`;
        if (ctrl.dom.tagA) ctrl.dom.tagA.style.fontSize = `${Math.max(8, rp * 0.24)}px`;
      }

      if (clicks >= 6) {
        st.broken = true;
        st.k = 0;
        ctrl.broken = true;
        ctrl.shake = 2.6;
        if (plRef.current) plRef.current.intensity = 1.4;
        if (bigRef.current) bigRef.current.visible = false;
        if (ringRef.current) ringRef.current.visible = true;
        if (burstRef.current) burstRef.current.visible = true;
        fragRefs.current.forEach((f) => {
          if (!f) return;
          f.visible = true;
          f.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        });
        for (let i = 0; i < BURST_COUNT; i++) {
          burstData.dp[i].set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5);
          burstData.dv[i]
            .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.6 - 0.1)
            .normalize()
            .multiplyScalar(4 + Math.random() * 16);
          burstData.ds[i] = 0.06 + Math.random() * 0.3;
        }
        if (scroll?.current) scroll.current.target += 520;
        if (ctrl.dom?.tag) ctrl.dom.tag.style.opacity = "0";
        ctrl.onBreak?.();
      }
    } else {
      st.k += dt;
      const p = Math.min(1, st.k / 1.5);
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const e = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);

      fragRefs.current.forEach((f, i) => {
        if (!f) return;
        const T = PRIZE_TARGETS[i];
        f.position.set(
          T.x * Math.max(SP, 0.4) * e,
          T.y * e + Math.sin(t * 0.7 + i * 2) * 0.14 * p,
          T.z * e
        );
        const s = T.s * (0.5 + 0.5 * e) * Math.max(0.5, Math.min(1, SP * 1.4));
        f.scale.set(s * PRIZE_SX[i][0], s * PRIZE_SX[i][1], s * PRIZE_SX[i][2]);
        f.rotation.y += dt * (2.2 * (1 - p) + 0.15 * (i % 2 ? -1 : 1));
        f.rotation.x += dt * (1.2 * (1 - p) + 0.06);

        // Project each prize label onto its asteroid chunk and clamp inside rock width
        const lab = ctrl.dom?.labels?.[i];
        if (lab) {
          const W = window.innerWidth;
          const H = window.innerHeight;
          burstData.proj.copy(f.position).project(camera);
          const rp = (0.74 * f.scale.x) / (camera.position.distanceTo(f.position) * Math.tan((camera.fov * Math.PI) / 360)) * (H / 2);
          const txt = lab.textContent;
          if (lab._lastTxt !== txt || Math.abs((lab._lastRp || 0) - rp) > 0.75) {
            let fontSize = Math.max(8, rp * 0.28);
            lab.style.fontSize = `${fontSize}px`;
            const maxW = rp * 1.36;
            if (lab.offsetWidth > maxW && maxW > 0) {
              fontSize = Math.max(8, fontSize * (maxW / lab.offsetWidth));
              lab.style.fontSize = `${fontSize}px`;
            }
            lab._lastTxt = txt;
            lab._lastRp = rp;
          }
          lab.style.left = `${(burstData.proj.x * 0.5 + 0.5) * W}px`;
          lab.style.top = `${(-burstData.proj.y * 0.5 + 0.5) * H}px`;
        }
      });

      if (ringRef.current) {
        ringRef.current.scale.setScalar(1 + st.k * 30);
        ringRef.current.material.opacity = Math.max(0, 0.85 * (1 - st.k / 0.9));
        ringRef.current.visible = st.k < 0.9;
      }

      if (burstRef.current) {
        for (let i = 0; i < BURST_COUNT; i++) {
          burstData.dv[i].multiplyScalar(Math.exp(-1.1 * dt));
          burstData.dp[i].addScaledVector(burstData.dv[i], dt);
          if (st.k > 2.5) burstData.ds[i] *= 1 - 0.35 * dt;
          burstData.dum.position.copy(burstData.dp[i]);
          burstData.dum.rotation.set(
            burstData.dr[i][0] + t * burstData.dr[i][2],
            burstData.dr[i][1] + t * 0.4,
            0
          );
          burstData.dum.scale.setScalar(burstData.ds[i]);
          burstData.dum.updateMatrix();
          burstRef.current.setMatrixAt(i, burstData.dum.matrix);
        }
        burstRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <pointLight ref={plRef} position={[0, 3, 7]} intensity={0} distance={40} color="#ffffff" />
      <mesh ref={bigRef} geometry={bigGeo} material={bigMat} />
      {fragGeos.map((g, i) => (
        <mesh
          key={i}
          ref={(el) => {
            fragRefs.current[i] = el;
          }}
          geometry={g}
          material={rockMat}
          visible={false}
        />
      ))}
      <mesh ref={ringRef} visible={false}>
        <ringGeometry args={[0.92, 1, 64]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <instancedMesh ref={burstRef} args={[burstGeo, rockMat, BURST_COUNT]} visible={false} />
    </group>
  );
}

const PS_TARGETS = [
  { x: -3.75, y: -0.45, z: 0.35, s: 2.18 },
  { x: 3.75, y: -0.45, z: 0.35, s: 2.18 },
];
const PS_BIG_SCALE = [3.95, 3.25, 3.55];
const PS_BURST_COUNT = 75;

function PsAsteroidRig({ scroll, psRef }) {
  const { camera } = useThree();
  const groupRef = useRef();
  const bigRef = useRef();
  const fragRefs = useRef([]);
  const ringRef = useRef();
  const burstRef = useRef();
  const plRef = useRef();
  const hoverFragRef = useRef(-1);

  const { bigGeo, fragGeos, burstGeo, rockMat, bigMat, crackTex } = useMemo(() => {
    const tex = makeRockTexture();
    const cTex = makeCrackTexture();
    const rMat = new THREE.MeshStandardMaterial({
      color: 0x3b3c42,
      map: tex,
      bumpMap: tex,
      bumpScale: 2.1,
      roughness: 0.94,
      metalness: 0.03,
    });
    const bMat = new THREE.MeshStandardMaterial({
      color: 0x3b3c42,
      map: tex,
      bumpMap: tex,
      bumpScale: 2.1,
      roughness: 0.94,
      metalness: 0.03,
      emissive: 0xffffff,
      emissiveMap: cTex,
      emissiveIntensity: 0,
    });
    return {
      bigGeo: makeRock(41),
      fragGeos: [51, 52].map(makeRock),
      burstGeo: makeRock(59),
      rockMat: rMat,
      bigMat: bMat,
      crackTex: cTex,
    };
  }, []);

  const burstData = useMemo(
    () => ({
      dp: Array.from({ length: PS_BURST_COUNT }, () => new THREE.Vector3()),
      dv: Array.from({ length: PS_BURST_COUNT }, () => new THREE.Vector3()),
      dr: Array.from({ length: PS_BURST_COUNT }, () => [Math.random() * 6, Math.random() * 6, (Math.random() - 0.5) * 4]),
      ds: new Float32Array(PS_BURST_COUNT),
      dum: new THREE.Object3D(),
      proj: new THREE.Vector3(),
    }),
    []
  );

  const sim = useRef({
    wasActive: false,
    lastNonce: -1,
    ph: 0,
    a: 0,
    t: 0,
    broken: false,
    k: 0,
    hitPulse: 0,
    lastClicks: 0,
    hoverScale: [1, 1],
  });

  useEffect(() => () => {
    bigGeo.dispose();
    fragGeos.forEach((g) => g.dispose());
    burstGeo.dispose();
    rockMat.dispose();
    bigMat.dispose();
    crackTex.dispose();
  }, [bigGeo, fragGeos, burstGeo, rockMat, bigMat, crackTex]);

  // Direct 3D hover & click on the 2 revealed medium PS rocks
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let downPos = null;

    const pick = (e) => {
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const targets = fragRefs.current.filter(Boolean);
      const hits = ray.intersectObjects(targets, false);
      return hits.length ? hits[0].object.userData.psIdx : -1;
    };

    const onMove = (e) => {
      const ctrl = psRef?.current;
      if (!ctrl || !ctrl.active || !ctrl.broken || e.target?.closest?.(".themes-grid, .rocket-rail, .ps3d-replay, .ps3d-criteria-btn, .themes-toast")) {
        hoverFragRef.current = -1;
        return;
      }
      const idx = pick(e);
      hoverFragRef.current = idx;
      if (idx >= 0) document.body.style.cursor = "pointer";
      else if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
    };

    const onDown = (e) => {
      if (!psRef?.current?.active || !psRef.current.broken) return;
      downPos = [e.clientX, e.clientY];
    };

    const onUp = (e) => {
      const ctrl = psRef?.current;
      if (!ctrl || !ctrl.active || !ctrl.broken || !downPos) {
        downPos = null;
        return;
      }
      const moved = Math.abs(e.clientX - downPos[0]) + Math.abs(e.clientY - downPos[1]);
      downPos = null;
      if (moved > 8 || e.target?.closest?.(".ps3d-rock-link, .themes-grid, .rocket-rail, .ps3d-replay, .ps3d-criteria-btn, .themes-toast")) return;
      const idx = pick(e);
      if (idx >= 0) ctrl.onSelectRock?.(idx);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
    };
  }, [camera, psRef]);

  useFrame(({ clock }, rawDt) => {
    const ctrl = psRef?.current;
    if (!groupRef.current) return;

    if (!ctrl || !ctrl.active) {
      groupRef.current.visible = false;
      sim.current.wasActive = false;
      hoverFragRef.current = -1;
      if (plRef.current) plRef.current.intensity = 0;
      if (ctrl) {
        ctrl.shake = 0;
        ctrl.broken = false;
      }
      return;
    }

    groupRef.current.visible = true;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const st = sim.current;

    if (!st.wasActive || ctrl.replayNonce !== st.lastNonce) {
      st.wasActive = true;
      st.lastNonce = ctrl.replayNonce;
      st.ph = 0;
      st.a = 0;
      st.t = 0;
      st.broken = false;
      st.k = 0;
      st.hitPulse = 0;
      st.lastClicks = 0;
      st.hoverScale = [1, 1];
      ctrl.clicks = 0;
      ctrl.broken = false;
      ctrl.shake = 0;

      // Center camera immediately when PS reveal takes over center stage
      camera.position.x = 0;
      camera.position.y = 0;

      if (plRef.current) plRef.current.intensity = 1.4;
      if (bigRef.current) {
        bigRef.current.visible = true;
        bigRef.current.position.set(0, -0.58, -110);
        bigRef.current.rotation.set(0.28, 0, 0);
      }
      bigMat.emissiveIntensity = 0;
      fragRefs.current.forEach((f) => f && (f.visible = false));
      if (ringRef.current) ringRef.current.visible = false;
      if (burstRef.current) burstRef.current.visible = false;
      burstData.ds.fill(0);
      ctrl.onReset?.();
    }

    const SP = Math.min(1, camera.aspect / 1.6);
    const sf = Math.min(1, camera.aspect / 1.15);

    if (!st.broken) {
      const clicks = ctrl.clicks || 0;
      const ratio = Math.min(1, clicks / 6);

      if (clicks > st.lastClicks) {
        st.lastClicks = clicks;
        st.hitPulse = 1;
        if (st.ph === 0) {
          st.a = Math.min(1, st.a + 0.2);
          if (st.a >= 1) st.ph = 1;
        }
        if (clicks < 6) {
          ctrl.shake = Math.max(ctrl.shake || 0, 0.42 + ratio * 0.95);
          ctrl.onFlash?.(0.08 + ratio * 0.15, 250);
        }
      }

      if (st.ph === 0) {
        st.a = Math.min(1, st.a + dt / 2.1);
        const ez = 1 - Math.pow(1 - st.a, 3);
        if (scroll?.current) scroll.current.target += dt * 1500 * (1 - st.a);
        if (st.a >= 1) {
          st.ph = 1;
          st.t = 0;
        }
        st.t = ez;
      } else {
        st.t = 1;
      }

      const ez = st.t;
      st.hitPulse *= Math.exp(-8 * dt);

      const amp = ratio * ratio * 0.14 + st.hitPulse * 0.08;
      const es = sf * (1 + ratio * 0.08 + st.hitPulse * 0.05);
      if (ratio > 0.25) ctrl.shake = Math.max(ctrl.shake || 0, ratio * ratio * 0.28);
      if (plRef.current) plRef.current.intensity = 1.4 + ratio * ratio * 9.5 + st.hitPulse * 3;

      if (bigRef.current) {
        bigRef.current.scale.set(PS_BIG_SCALE[0] * es, PS_BIG_SCALE[1] * es, PS_BIG_SCALE[2] * es);
        bigRef.current.rotation.y += dt * (0.1 * (1 - 0.5 * ez) + ratio * 0.45 + st.hitPulse * 1.4);
        bigRef.current.rotation.x += dt * (0.05 + st.hitPulse * 0.5);
        bigRef.current.position.set(
          (Math.random() - 0.5) * amp,
          -0.58 * ez + (Math.random() - 0.5) * amp,
          lerp(-110, 0, ez) - st.hitPulse * 0.6 + (Math.random() - 0.5) * amp
        );
      }
      bigMat.emissiveIntensity = (ratio * ratio * 2.8 + st.hitPulse * 1.2) * (0.82 + 0.18 * Math.sin(t * 36));

      if (ctrl.dom?.tag && bigRef.current) {
        const W0 = window.innerWidth;
        const H0 = window.innerHeight;
        burstData.proj.copy(bigRef.current.position).project(camera);
        const dd = camera.position.distanceTo(bigRef.current.position);
        const rp = ((0.74 * PS_BIG_SCALE[0] * es) / (dd * Math.tan((camera.fov * Math.PI) / 360))) * (H0 / 2);
        ctrl.dom.tag.style.left = `${(burstData.proj.x * 0.5 + 0.5) * W0}px`;
        ctrl.dom.tag.style.top = `${(-burstData.proj.y * 0.5 + 0.5) * H0}px`;
        ctrl.dom.tag.style.maxWidth = `${Math.max(120, Math.round(rp * 1.58))}px`;
        ctrl.dom.tag.style.opacity = String(Math.max(0, Math.min(1, (st.a - 0.25) / 0.4)));
        if (ctrl.dom.tagA) ctrl.dom.tagA.style.fontSize = `${Math.max(9, Math.min(22, rp * 0.105))}px`;
      }

      if (clicks >= 6) {
        st.broken = true;
        st.k = 0;
        ctrl.broken = true;
        ctrl.shake = 2.4;
        if (plRef.current) plRef.current.intensity = 1.4;
        if (bigRef.current) bigRef.current.visible = false;
        if (ringRef.current) {
          ringRef.current.position.set(0, -0.58, 0.2);
          ringRef.current.visible = true;
        }
        if (burstRef.current) burstRef.current.visible = true;
        fragRefs.current.forEach((f) => {
          if (!f) return;
          f.visible = true;
          f.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        });
        for (let i = 0; i < PS_BURST_COUNT; i++) {
          burstData.dp[i].set((Math.random() - 0.5) * 1.2, -0.58 + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2);
          burstData.dv[i]
            .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.6 - 0.1)
            .normalize()
            .multiplyScalar(4 + Math.random() * 14);
          burstData.ds[i] = 0.05 + Math.random() * 0.24;
        }
        if (scroll?.current) scroll.current.target += 440;
        if (ctrl.dom?.tag) ctrl.dom.tag.style.opacity = "0";
        ctrl.onBreak?.();
      }
    } else {
      st.k += dt;
      const p = Math.min(1, st.k / 1.35);
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const e = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);

      fragRefs.current.forEach((f, i) => {
        if (!f) return;
        const T = PS_TARGETS[i];
        f.position.set(
          T.x * Math.max(SP, 0.45) * e,
          T.y + Math.sin(t * 0.75 + i * 2.2) * 0.12 * p,
          T.z * e
        );
        const hTarget = hoverFragRef.current === i || ctrl.hoveredIdx === i ? 1.09 : 1;
        st.hoverScale[i] += (hTarget - st.hoverScale[i]) * (1 - Math.exp(-dt * 8));
        const s = T.s * (0.5 + 0.5 * e) * Math.max(0.55, Math.min(1.05, SP * 1.35)) * st.hoverScale[i];
        f.scale.set(s * 1.05, s * 0.94, s);
        f.rotation.y += dt * (2.0 * (1 - p) + 0.16 * (i % 2 ? -1 : 1));
        f.rotation.x += dt * (1.0 * (1 - p) + 0.06);

        const lab = ctrl.dom?.labels?.[i];
        if (lab) {
          const W = window.innerWidth;
          const H = window.innerHeight;
          burstData.proj.copy(f.position).project(camera);
          const rp = ((0.72 * f.scale.x) / (camera.position.distanceTo(f.position) * Math.tan((camera.fov * Math.PI) / 360))) * (H / 2);
          lab.style.fontSize = `${Math.max(9, Math.min(19, rp * 0.145))}px`;
          lab.style.left = `${(burstData.proj.x * 0.5 + 0.5) * W}px`;
          lab.style.top = `${(-burstData.proj.y * 0.5 + 0.5) * H}px`;
        }
      });

      if (ringRef.current) {
        ringRef.current.scale.setScalar(1 + st.k * 26);
        ringRef.current.material.opacity = Math.max(0, 0.85 * (1 - st.k / 0.85));
        ringRef.current.visible = st.k < 0.85;
      }

      if (burstRef.current) {
        for (let i = 0; i < PS_BURST_COUNT; i++) {
          burstData.dv[i].multiplyScalar(Math.exp(-1.2 * dt));
          burstData.dp[i].addScaledVector(burstData.dv[i], dt);
          if (st.k > 2.2) burstData.ds[i] *= 1 - 0.38 * dt;
          burstData.dum.position.copy(burstData.dp[i]);
          burstData.dum.rotation.set(
            burstData.dr[i][0] + t * burstData.dr[i][2],
            burstData.dr[i][1] + t * 0.4,
            0
          );
          burstData.dum.scale.setScalar(burstData.ds[i]);
          burstData.dum.updateMatrix();
          burstRef.current.setMatrixAt(i, burstData.dum.matrix);
        }
        burstRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <pointLight ref={plRef} position={[0, 1, 7]} intensity={0} distance={40} color="#ffffff" />
      <mesh ref={bigRef} geometry={bigGeo} material={bigMat} />
      {fragGeos.map((g, i) => (
        <mesh
          key={i}
          ref={(el) => {
            fragRefs.current[i] = el;
          }}
          geometry={g}
          material={rockMat}
          userData={{ psIdx: i }}
          visible={false}
        />
      ))}
      <mesh ref={ringRef} visible={false}>
        <ringGeometry args={[0.92, 1, 64]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <instancedMesh ref={burstRef} args={[burstGeo, rockMat, PS_BURST_COUNT]} visible={false} />
    </group>
  );
}

function makeFaqRockGeo(seed) {
  const g = makeRock(seed);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cy = (bb.min.y + bb.max.y) * 0.5;
  const hx = Math.max(0.4, (bb.max.x - bb.min.x) * 0.5);
  const hy = Math.max(0.4, (bb.max.y - bb.min.y) * 0.5);
  const sx = 1.08 / hx;
  const sy = 0.92 / hy;

  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, (p.getX(i) - cx) * sx);
    p.setY(i, (p.getY(i) - cy) * sy);
  }
  g.computeVertexNormals();

  // Planar-project UVs normalized to each rock's front extents so text never clips or stretches
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) / 1.25) * 0.5 + 0.5;
    uv[i * 2 + 1] = (p.getY(i) / 1.08) * 0.5 + 0.5;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

function drawFaqLabelCanvas(c, q, nLabel) {
  const S = 1024;
  c.width = c.height = S;
  const g = c.getContext("2d");
  // Pure black background for emissiveMap so surrounding rock keeps exact dark charcoal color
  g.fillStyle = "#000000";
  g.fillRect(0, 0, S, S);

  g.textAlign = "center";
  const maxW = S * 0.38;
  const maxH = S * 0.28;
  let f = 82;
  let lines = [];
  let lh = f * 1.2;
  for (; f >= 24; f -= 2) {
    g.font = `700 ${f}px Orbitron, sans-serif`;
    lh = f * 1.18;
    lines = [];
    let cur = "";
    q.split(" ").forEach((w) => {
      const t = cur ? `${cur} ${w}` : w;
      if (g.measureText(t).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = t;
      }
    });
    if (cur) lines.push(cur);
    if (lines.length * lh <= maxH) break;
  }

  g.fillStyle = "#c8c8d2";
  g.font = "500 32px Silkscreen, monospace";
  g.fillText(`Q ${nLabel}`, S / 2, S / 2 - maxH / 2 - 22);

  g.font = `700 ${f}px Orbitron, sans-serif`;
  g.fillStyle = "#ffffff";
  lines.forEach((s, i) => {
    const y = S / 2 - ((lines.length - 1) * lh) / 2 + i * lh + f * 0.35;
    g.fillText(s, S / 2, y);
  });
}

function makeFaqLabelTexture(q, nLabel) {
  const c = document.createElement("canvas");
  drawFaqLabelCanvas(c, q, nLabel);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return { tex, canvas: c };
}

function FaqRocksRig({ faqRef }) {
  const { camera } = useThree();
  const groupRef = useRef(null);
  const meshRefs = useRef([]);

  const assets = useMemo(() => {
    const rockSurfaceTex = makeRockTexture();
    const baseGeos = [1, 2, 3, 4, 5, 6].map((s) => makeFaqRockGeo(10 + s * 3));
    const rocks = FAQS_LIST.map((item, i) => {
      const label = String(i + 1).padStart(2, "0");
      const { tex, canvas } = makeFaqLabelTexture(item.q, label);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x3b3c42,
        map: rockSurfaceTex,
        bumpMap: rockSurfaceTex,
        bumpScale: 2.1,
        roughness: 0.94,
        metalness: 0.03,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.92,
      });
      return { geo: baseGeos[i % 6], mat, tex, canvas, q: item.q, label };
    });
    return { baseGeos, rocks, rockSurfaceTex };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (document.fonts?.ready) {
      Promise.race([
        Promise.all([
          document.fonts.load("700 40px Orbitron"),
          document.fonts.load("500 20px Silkscreen"),
        ]),
        document.fonts.ready,
      ])
        .catch(() => { })
        .then(() => {
          if (cancelled) return;
          assets.rocks.forEach((r) => {
            drawFaqLabelCanvas(r.canvas, r.q, r.label);
            r.tex.needsUpdate = true;
          });
        });
    }
    return () => {
      cancelled = true;
    };
  }, [assets]);

  const sim = useMemo(() => {
    const aspect = typeof window !== "undefined" ? window.innerWidth / window.innerHeight : 1.6;
    const isNarrow = aspect < 1;
    const xMin = isNarrow ? -4.3 : -9.4;
    const xMax = isNarrow ? 3.8 : 7.6;
    const yMin = isNarrow ? -5.2 : -2.85;
    const yMax = isNarrow ? 4.0 : 2.65;
    const bz0 = -2.6;
    const bz1 = 1.4;

    // Staggered organic constellation slots well clear of top heading, RocketRail (right), and bottom nav
    const anchors = isNarrow
      ? [
        [-2.3, 3.4], [2.1, 3.0],
        [-2.7, 1.3], [1.9, 0.9],
        [-2.1, -0.8], [2.3, -1.1],
        [-2.7, -2.9], [1.7, -3.0],
        [-2.1, -4.6], [2.1, -4.7],
      ]
      : [
        [-7.2, 2.3], [-1.4, 2.4], [4.8, 2.2],
        [-8.8, -0.2], [-3.6, 0.2], [1.6, -0.2], [6.6, 0.1],
        [-7.0, -2.5], [-1.1, -2.4], [5.0, -2.5],
      ];

    const items = FAQS_LIST.map((_, i) => {
      const base = anchors[i % anchors.length];
      const x = Math.max(xMin, Math.min(xMax, base[0] + (Math.random() - 0.5) * 0.45));
      const y = Math.max(yMin, Math.min(yMax, base[1] + (Math.random() - 0.5) * 0.35));
      const z = bz0 + Math.random() * (bz1 - bz0);
      const r = 1.78 + Math.random() * 0.22;
      return {
        pos: new THREE.Vector3(x, y, z),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.35,
          (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 0.22
        ),
        r,
        s: r,
        sw: 1,
        ph: Math.random() * 6.28,
      };
    });

    return { items, camPos: new THREE.Vector3(0, 0, 18), camLook: new THREE.Vector3(0, 0, -1), wasActive: false };
  }, []);

  useEffect(() => {
    return () => {
      assets.rockSurfaceTex.dispose();
      assets.baseGeos.forEach((g) => g.dispose());
      assets.rocks.forEach(({ mat, tex }) => {
        mat.dispose();
        tex.dispose();
      });
    };
  }, [assets]);

  // Direct 3D rock click & cursor hover handling
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let downPos = null;

    const isUiTarget = (target) =>
      Boolean(target?.closest?.(".faq-nav, .faq-panel, .rocket-rail, button, a"));

    const onMove = (e) => {
      const ctrl = faqRef?.current;
      if (!ctrl || !ctrl.active || isUiTarget(e.target)) {
        if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
        return;
      }
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const targets = meshRefs.current.filter(Boolean);
      const hits = ray.intersectObjects(targets, false);
      document.body.style.cursor = hits.length ? "pointer" : "";
    };

    const onDown = (e) => {
      if (!faqRef?.current?.active) return;
      downPos = [e.clientX, e.clientY];
    };

    const onUp = (e) => {
      const ctrl = faqRef?.current;
      if (!ctrl || !ctrl.active || !downPos || isUiTarget(e.target)) {
        downPos = null;
        return;
      }
      const moved = Math.abs(e.clientX - downPos[0]) + Math.abs(e.clientY - downPos[1]);
      downPos = null;
      if (moved > 8) return;
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const targets = meshRefs.current.filter(Boolean);
      const hits = ray.intersectObjects(targets, false);
      if (hits.length) {
        const idx = hits[0].object.userData.faqIndex;
        if (typeof idx === "number") ctrl.onSelect?.(idx);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
    };
  }, [camera, faqRef]);

  useFrame(({ clock }, rawDt) => {
    const ctrl = faqRef?.current;
    if (!groupRef.current) return;

    if (!ctrl || !ctrl.active) {
      groupRef.current.visible = false;
      if (sim.wasActive) {
        sim.wasActive = false;
        if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
      }
      return;
    }

    groupRef.current.visible = true;
    sim.wasActive = true;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const sel = typeof ctrl.selected === "number" ? ctrl.selected : -1;

    const aspect = Math.max(0.5, camera.aspect || window.innerWidth / window.innerHeight);
    const isNarrow = aspect < 1;
    const isMobileGrid = window.innerWidth < 960 || window.innerHeight <= 540;
    const xMin = isNarrow ? -4.3 : -9.4;
    const xMax = isNarrow ? 3.8 : 7.6;
    const yMin = isNarrow ? -5.2 : -2.85;
    const yMax = isNarrow ? 4.0 : 2.65;
    const BZ0 = -2.6;
    const BZ1 = 1.4;

    const tn = Math.tan((27.5 * Math.PI) / 180);
    const fitW = (xMax - xMin) + 5.8;
    const fitH = (yMax - yMin) + 7.2;
    const homeZ = isMobileGrid
      ? isNarrow
        ? Math.max(13.5, 16.5 / (2 * tn))
        : Math.max(10.6, 15.8 / (2 * tn * aspect))
      : Math.max(16.4, fitH / (2 * tn), fitW / (2 * tn * aspect));
    const nearZ = Math.max(5.2, 5.0 / Math.min(aspect, 1.25));

    if (sel < 0 || sel >= sim.items.length) {
      sim.camPos.set(isMobileGrid ? 0 : -0.4, 0, homeZ);
      sim.camLook.set(isMobileGrid ? 0 : -0.4, 0, -1);
    } else {
      const target = sim.items[sel];
      sim.camPos.set(target.pos.x, target.pos.y, target.pos.z + nearZ);
      sim.camLook.copy(target.pos);
    }
    ctrl.camPos = sim.camPos;
    ctrl.camLook = sim.camLook;

    const delta = ctrl.delta || 0;
    const zOffset = Math.abs(delta) < 0.12 ? 0 : delta * 26;
    groupRef.current.position.z = zOffset;

    if (isMobileGrid) {
      // Fixed split half-top / half-bottom (5 top + 5 bottom on landscape, 2x5 on portrait) with ZERO scroll
      const cols = isNarrow ? 2 : 5;
      const rows = Math.ceil(sim.items.length / cols);
      const colGap = isNarrow ? 3.55 : 3.1;
      const rowGap = isNarrow ? 2.6 : 2.95;
      const kSmooth = 1 - Math.exp(-dt * 8.5);
      const mobR = isNarrow ? 1.12 : 1.24;

      sim.items.forEach((o, i) => {
        const m = meshRefs.current[i];
        if (!m) return;
        const active = sel === i;
        const dim = sel >= 0 && !active;
        const colIdx = i % cols;
        const rowIdx = Math.floor(i / cols);
        const tx = (colIdx - (cols - 1) / 2) * colGap;
        const ty = ((rows - 1) / 2 - rowIdx) * rowGap;

        o.pos.x += (tx - o.pos.x) * kSmooth;
        o.pos.y += (ty - o.pos.y) * kSmooth;
        o.pos.z += (0 - o.pos.z) * kSmooth;
        o.vel.set(0, 0, 0);
        m.position.copy(o.pos);

        o.sw += ((active ? 0.08 : 1) - o.sw) * kSmooth;
        m.rotation.y = Math.sin(t * 0.32 + o.ph) * 0.1 * o.sw;
        m.rotation.x = Math.sin(t * 0.25 + o.ph * 1.3) * 0.06 * o.sw;
        m.rotation.z = 0;

        const targetScale = (active ? 1.22 : dim ? 0.8 : 1) * mobR;
        o.s += (targetScale - o.s) * kSmooth;
        m.scale.setScalar(o.s);
      });
      return;
    }

    sim.items.forEach((o, i) => {
      const m = meshRefs.current[i];
      if (!m) return;
      const active = sel === i;
      const dim = sel >= 0 && !active;

      if (active) {
        o.vel.multiplyScalar(Math.exp(-4 * dt));
      } else {
        o.vel.x += (Math.random() - 0.5) * 0.55 * dt;
        o.vel.y += (Math.random() - 0.5) * 0.45 * dt;
        o.vel.z += (Math.random() - 0.5) * 0.25 * dt;
        if (o.pos.x < xMin) o.vel.x += (xMin - o.pos.x + 0.35) * dt * 1.4;
        if (o.pos.x > xMax) o.vel.x -= (o.pos.x - xMax + 0.35) * dt * 1.4;
        if (o.pos.y < yMin) o.vel.y += (yMin - o.pos.y + 0.35) * dt * 1.4;
        if (o.pos.y > yMax) o.vel.y -= (o.pos.y - yMax + 0.35) * dt * 1.4;
        if (o.pos.z < BZ0) o.vel.z += dt * 0.8;
        if (o.pos.z > BZ1) o.vel.z -= dt * 0.8;

        for (let j = 0; j < sim.items.length; j++) {
          if (i === j) continue;
          const p = sim.items[j];
          const dx = o.pos.x - p.pos.x;
          const dy = o.pos.y - p.pos.y;
          const dd = Math.hypot(dx, dy);
          if (dd < 4.95 && dd > 0.01) {
            const f = ((4.95 - dd) * 0.85 * dt) / dd;
            o.vel.x += dx * f;
            o.vel.y += dy * f;
          }
        }
        const spd = o.vel.length();
        if (spd > 0.65) o.vel.multiplyScalar(0.65 / spd);
      }

      o.pos.addScaledVector(o.vel, dt);
      m.position.copy(o.pos);

      const kSmooth = 1 - Math.exp(-dt * 5.8);
      o.sw += ((active ? 0.08 : 1) - o.sw) * kSmooth;
      m.rotation.y = Math.sin(t * 0.35 + o.ph) * 0.18 * o.sw;
      m.rotation.x = Math.sin(t * 0.28 + o.ph * 1.3) * 0.11 * o.sw;
      m.rotation.z = Math.sin(t * 0.22 + o.ph * 0.7) * 0.07 * o.sw;

      const targetScale = (active ? 1.18 : dim ? 0.82 : 1) * o.r;
      o.s += (targetScale - o.s) * kSmooth;
      m.scale.setScalar(o.s);
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      {assets.rocks.map((item, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          geometry={item.geo}
          material={item.mat}
          userData={{ faqIndex: i }}
        />
      ))}
    </group>
  );
}

function drawThemeLabelCanvas(c, item, rankLabel) {
  const S = 1024;
  c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#000000";
  g.fillRect(0, 0, S, S);

  g.textAlign = "center";
  const maxW = S * 0.45;
  const maxH = S * 0.3;
  let f = 84;
  let lines = [];
  let lh = f * 1.18;
  for (; f >= 28; f -= 2) {
    g.font = `700 ${f}px Orbitron, sans-serif`;
    lh = f * 1.16;
    lines = [];
    let cur = "";
    item.title.split(" ").forEach((w) => {
      const t = cur ? `${cur} ${w}` : w;
      if (g.measureText(t).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = t;
      }
    });
    if (cur) lines.push(cur);
    if (lines.length * lh <= maxH) break;
  }

  g.fillStyle = "#e4e4e7";
  g.font = "500 32px Silkscreen, monospace";
  g.fillText(`${rankLabel} • ${(item.tag || "").toUpperCase()}`, S / 2, S / 2 - maxH / 2 - 26);

  g.font = `700 ${f}px Orbitron, sans-serif`;
  g.fillStyle = "#ffffff";
  lines.forEach((s, i) => {
    const y = S / 2 - ((lines.length - 1) * lh) / 2 + i * lh + f * 0.35;
    g.fillText(s, S / 2, y);
  });
}

function makeThemeLabelTexture(item, rankLabel) {
  const c = document.createElement("canvas");
  drawThemeLabelCanvas(c, item, rankLabel);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return { tex, canvas: c };
}

function ThemeRocksRig({ themeRef }) {
  const { camera } = useThree();
  const groupRef = useRef(null);
  const meshRefs = useRef([]);
  const hoverIdxRef = useRef(-1);

  const assets = useMemo(() => {
    const rockSurfaceTex = makeRockTexture();
    const baseGeos = THEMES_LIST.map((_, i) => makeFaqRockGeo(32 + i * 7));
    const rocks = THEMES_LIST.map((item, i) => {
      const rankLabel = item.rank || String(i + 1).padStart(2, "0");
      const { tex, canvas } = makeThemeLabelTexture(item, rankLabel);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x3b3c42,
        map: rockSurfaceTex,
        bumpMap: rockSurfaceTex,
        bumpScale: 2.1,
        roughness: 0.94,
        metalness: 0.03,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.96,
      });
      return {
        geo: baseGeos[i],
        mat,
        tex,
        canvas,
        item,
        rankLabel,
        curScale: 1.5,
        hoverMix: 0,
      };
    });
    return { baseGeos, rocks, rockSurfaceTex };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (document.fonts?.ready) {
      Promise.race([
        Promise.all([
          document.fonts.load("700 40px Orbitron"),
          document.fonts.load("500 20px Silkscreen"),
        ]),
        document.fonts.ready,
      ])
        .catch(() => { })
        .then(() => {
          if (cancelled) return;
          assets.rocks.forEach((r) => {
            drawThemeLabelCanvas(r.canvas, r.item, r.rankLabel);
            r.tex.needsUpdate = true;
          });
        });
    }
    return () => {
      cancelled = true;
    };
  }, [assets]);

  useEffect(() => {
    return () => {
      assets.rockSurfaceTex.dispose();
      assets.baseGeos.forEach((g) => g.dispose());
      assets.rocks.forEach(({ mat, tex }) => {
        mat.dispose();
        tex.dispose();
      });
    };
  }, [assets]);

  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onMove = (e) => {
      const ctrl = themeRef?.current;
      if (!ctrl || !ctrl.active) {
        hoverIdxRef.current = -1;
        return;
      }
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(meshRefs.current.filter(Boolean), false);
      hoverIdxRef.current = hits.length ? hits[0].object.userData.themeIdx : -1;
    };

    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [camera, themeRef]);

  useFrame(({ clock }, rawDt) => {
    const ctrl = themeRef?.current;
    if (!groupRef.current) return;

    if (!ctrl || !ctrl.active || ctrl.isRevealed) {
      groupRef.current.visible = false;
      hoverIdxRef.current = -1;
      return;
    }

    groupRef.current.visible = true;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const aspect = Math.max(0.5, camera.aspect || window.innerWidth / window.innerHeight);
    const isNarrow = aspect < 1;
    const isShortLandscape = !isNarrow && window.innerHeight <= 520;
    const revealed = Boolean(ctrl.isRevealed);

    // Centered non-overlapping 3x2 grid calibrated for desktop, wide landscape phones, and narrow screens
    const narrowX = Math.min(1.75, Math.max(1.28, aspect * 2.55));
    const deskX = Math.max(4.0, Math.min(5.25, aspect * (isShortLandscape ? 2.55 : 2.88)));
    const cols = isNarrow ? [-narrowX, narrowX] : [-deskX, 0, deskX];
    const rows = isNarrow
      ? revealed
        ? [2.62, 0.96, -0.7]
        : [2.52, 0.38, -1.76]
      : isShortLandscape
        ? revealed
          ? [2.08, -0.42]
          : [1.96, -0.88]
        : revealed
          ? [2.46, 0.28]
          : [2.18, -0.78];
    const narrowR = Math.min(0.98, Math.max(0.74, aspect * 1.5));
    const baseRadius = isNarrow
      ? revealed
        ? narrowR * 0.96
        : narrowR * 1.08
      : isShortLandscape
        ? revealed
          ? 1.0
          : 1.14
        : revealed
          ? 1.18
          : 1.34;

    const delta = ctrl.delta || 0;
    groupRef.current.position.z = Math.abs(delta) < 0.12 ? 0 : delta * 26;

    const kSmooth = 1 - Math.exp(-dt * 7.5);
    assets.rocks.forEach((o, i) => {
      const m = meshRefs.current[i];
      if (!m) return;

      const colIdx = isNarrow ? i % 2 : i % 3;
      const rowIdx = isNarrow ? Math.floor(i / 2) : Math.floor(i / 3);
      const tx = cols[colIdx];
      const ty = rows[rowIdx];

      const isHover = hoverIdxRef.current === i;
      o.hoverMix += ((isHover ? 1 : 0) - o.hoverMix) * kSmooth;

      m.position.set(tx, ty, o.hoverMix * 0.65);

      // Gentle fixed breathing orientation — rocks stay anchored at their 3x2 coordinates
      m.rotation.y = Math.sin(t * 0.35 + i * 1.1) * 0.12;
      m.rotation.x = Math.sin(t * 0.28 + i * 1.7) * 0.07;
      m.rotation.z = Math.sin(t * 0.22 + i * 0.9) * 0.04;

      const targetS = baseRadius * (1 + o.hoverMix * 0.12);
      o.curScale += (targetS - o.curScale) * kSmooth;
      m.scale.setScalar(o.curScale);
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      {assets.rocks.map((item, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          geometry={item.geo}
          material={item.mat}
          userData={{ themeIdx: i }}
        />
      ))}
    </group>
  );
}

const GAL_FW = 3.2;
const GAL_FH = 2.4;
const GAL_SX = 4.4;
const GAL_SY = 3.6;
const GAL_TN = Math.tan((27.5 * Math.PI) / 180);

function getGalleryGridConfig() {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const isSmall = vw < 900 || vh < 560;
  if (!isSmall) {
    return { cols: 6, sx: GAL_SX, sy: GAL_SY, isSmall: false };
  }
  const cols = vw > vh && vh < 560 ? 6 : 4;
  return { cols, sx: 3.9, sy: 3.1, isSmall: true };
}

const galleryPhotoVert =
  "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const galleryPhotoFrag = `varying vec2 vUv;uniform sampler2D uMap;uniform float uC,uD,uT;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 c=texture2D(uMap,vUv).rgb;
  float g=dot(c,vec3(.299,.587,.114));
  vec3 col=mix(vec3(g)*.82,c,uC);
  col+=(1.-uC)*.035*sin(vUv.y*420.+uT*1.6);
  col+=(1.-uC)*(h(vUv*vec2(640.,480.)+fract(uT))-.5)*.06;
  float vig=smoothstep(1.05,.35,length(vUv-.5)*1.25)*.4+.6;
  col*=mix(vig,1.0,uC);
  col*=mix(1.,.22,uD);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

function createGalleryPlaceholderTex(i) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d");
  const hue = (i * 47) % 360;
  g.fillStyle = "#0b0b0e";
  g.fillRect(0, 0, 512, 384);
  const x = 130 + ((i * 97) % 250);
  const y = 110 + ((i * 53) % 150);
  const r = 36 + ((i * 13) % 34);
  const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.6);
  gr.addColorStop(0, `hsla(${hue},90%,92%,.95)`);
  gr.addColorStop(0.35, `hsla(${hue},80%,60%,.45)`);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 384);
  g.strokeStyle = `hsla(${hue},90%,80%,.55)`;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(x, y, r * 2.1, r * 0.55, (i % 5) * 0.5 - 1, 0, Math.PI * 2);
  g.stroke();
  for (let k = 0; k < 90; k++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`;
    g.fillRect(Math.random() * 512, Math.random() * 384, 1.5, 1.5);
  }
  return new THREE.CanvasTexture(c);
}

function GallerySlabsRig({ galleryRef }) {
  const { camera } = useThree();
  const groupRef = useRef(null);
  const slabGroupRefs = useRef([]);
  const hoverRef = useRef(-1);
  const localRef = useRef(new THREE.Vector3());

  const assets = useMemo(() => {
    const tex = makeRockTexture();
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x34353b,
      map: tex,
      bumpMap: tex,
      bumpScale: 1.6,
      roughness: 0.95,
      metalness: 0.03,
    });
    const slabGeo = new THREE.BoxGeometry(GAL_FW + 0.34, GAL_FH + 0.34, 0.22);
    const photoGeo = new THREE.PlaneGeometry(GAL_FW, GAL_FH);

    const { cols, sx, sy } = getGalleryGridConfig();
    const rows = Math.ceil(GALLERY_IMAGES.length / cols);

    const items = GALLERY_IMAGES.map((entry, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const ox = (Math.random() - 0.5) * 0.36;
      const oy = (Math.random() - 0.5) * 0.28;
      const placeholderTex = createGalleryPlaceholderTex(i);
      const pm = new THREE.ShaderMaterial({
        vertexShader: galleryPhotoVert,
        fragmentShader: galleryPhotoFrag,
        fog: false,
        uniforms: {
          uMap: { value: placeholderTex },
          uC: { value: 0 },
          uD: { value: 0 },
          uT: { value: 0 },
        },
      });
      return {
        pm,
        placeholderTex,
        src: resolveGalleryPhoto(entry),
        ox,
        oy,
        pos: new THREE.Vector3(
          (c - (cols - 1) / 2) * sx + (r % 2 ? sx * 0.14 : -sx * 0.08) + ox,
          ((rows - 1) / 2 - r) * sy + oy,
          (Math.random() - 0.5) * 2.2
        ),
        rz: (Math.random() - 0.5) * 0.08,
        ph: Math.random() * 6.28,
        h: 0,
        c: 0,
        d: 0,
        rx: 0,
        ry: 0,
      };
    });

    return {
      tex,
      slabMat,
      slabGeo,
      photoGeo,
      items,
      cols,
      rows,
      lastCols: cols,
      camPos: new THREE.Vector3(0, 0, 24),
      camLook: new THREE.Vector3(0, 0.8, 0),
      wasActive: false,
    };
  }, []);

  // Load any user-configured photo URLs over the placeholder textures
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const loaded = [];
    let cancelled = false;
    assets.items.forEach((item) => {
      if (!item.src) return;
      loader.load(
        item.src,
        (t) => {
          if (cancelled) {
            t.dispose();
            return;
          }
          t.colorSpace = THREE.SRGBColorSpace;
          item.pm.uniforms.uMap.value = t;
          loaded.push(t);
        },
        undefined,
        () => { }
      );
    });
    return () => {
      cancelled = true;
      loaded.forEach((t) => t.dispose());
    };
  }, [assets]);

  useEffect(() => {
    return () => {
      assets.tex.dispose();
      assets.slabMat.dispose();
      assets.slabGeo.dispose();
      assets.photoGeo.dispose();
      assets.items.forEach((it) => {
        it.placeholderTex.dispose();
        it.pm.dispose();
      });
    };
  }, [assets]);

  // Direct 3D slab hover + click raycasting
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let downPos = null;

    const isUiTarget = (t) => Boolean(t?.closest?.(".gl-panel, .rocket-rail, button, a"));
    const pick = (e) => {
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const targets = slabGroupRefs.current.filter(Boolean);
      const hit = ray.intersectObjects(targets, true)[0];
      return hit ? { i: hit.object.userData.galleryIdx, p: hit.point, g: hit.object.parent } : null;
    };

    const onMove = (e) => {
      const ctrl = galleryRef?.current;
      if (!ctrl || !ctrl.active || isUiTarget(e.target)) {
        hoverRef.current = -1;
        if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
        return;
      }
      const h = pick(e);
      hoverRef.current = h ? h.i : -1;
      if (h && h.g) localRef.current.copy(h.g.worldToLocal(h.p.clone()));
      document.body.style.cursor = h ? "pointer" : "";
    };

    const onDown = (e) => {
      if (!galleryRef?.current?.active) return;
      downPos = [e.clientX, e.clientY];
    };

    const onUp = (e) => {
      const ctrl = galleryRef?.current;
      if (!ctrl || !ctrl.active || !downPos || isUiTarget(e.target)) {
        downPos = null;
        return;
      }
      const mv = Math.abs(e.clientX - downPos[0]) + Math.abs(e.clientY - downPos[1]);
      downPos = null;
      if (mv > 8) return;
      const h = pick(e);
      if (h && typeof h.i === "number") {
        ctrl.onSelect?.(h.i === ctrl.selected ? -1 : h.i);
      } else if (ctrl.selected >= 0) {
        ctrl.onSelect?.(-1);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
    };
  }, [camera, galleryRef]);

  useFrame(({ clock }, rawDt) => {
    const ctrl = galleryRef?.current;
    if (!groupRef.current) return;

    if (!ctrl || !ctrl.active) {
      groupRef.current.visible = false;
      if (assets.wasActive) {
        assets.wasActive = false;
        hoverRef.current = -1;
        if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
      }
      return;
    }

    groupRef.current.visible = true;
    assets.wasActive = true;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const sel = typeof ctrl.selected === "number" ? ctrl.selected : -1;
    const asp = Math.max(0.5, camera.aspect || window.innerWidth / window.innerHeight);

    // Small devices use tall 3-col vertical layout; laptops/desktops keep classic 6x4 gallery
    const { cols: liveCols, sx, sy, isSmall } = getGalleryGridConfig();
    if (liveCols !== assets.lastCols) {
      assets.lastCols = liveCols;
      assets.cols = liveCols;
      assets.rows = Math.ceil(assets.items.length / liveCols);
      assets.items.forEach((o, i) => {
        const c = i % liveCols;
        const r = Math.floor(i / liveCols);
        o.pos.x = (c - (liveCols - 1) / 2) * sx + (r % 2 ? sx * 0.14 : -sx * 0.08) + o.ox;
        o.pos.y = ((assets.rows - 1) / 2 - r) * sy + o.oy;
      });
    }

    const homeZ = isSmall
      ? Math.max((assets.rows * sy + 4.4) / (2 * GAL_TN), (assets.cols * sx + 3.8) / (2 * GAL_TN * asp), 14)
      : Math.max((assets.rows * sy + 4.8) / (2 * GAL_TN), (assets.cols * sx + 5.6) / (2 * GAL_TN * asp), 14.5);
    const nearZ = Math.max(5.2, (GAL_FH + 0.34) / 2 / GAL_TN / 0.62, (GAL_FW + 0.34) / 2 / GAL_TN / asp / 0.8);

    if (sel >= 0 && sel < assets.items.length) {
      const p = assets.items[sel].pos;
      assets.camPos.set(p.x, p.y, p.z + nearZ);
      assets.camLook.copy(p);
    } else {
      const cx = isSmall ? 0 : 0.35;
      const cy = isSmall ? 0.25 : 0.45;
      assets.camPos.set(cx, cy, homeZ);
      assets.camLook.set(cx, cy, 0);
    }
    ctrl.camPos = assets.camPos;
    ctrl.camLook = assets.camLook;

    const delta = ctrl.delta || 0;
    groupRef.current.position.z = Math.abs(delta) < 0.12 ? 0 : delta * 28;

    assets.items.forEach((o, i) => {
      const g = slabGroupRefs.current[i];
      if (!g) return;
      const on = sel === i || (sel < 0 && hoverRef.current === i);
      const kHover = 1 - Math.exp(-dt * 7.5);
      const kDim = 1 - Math.exp(-dt * 6.5);
      o.h += ((on ? 1 : 0) - o.h) * kHover;
      o.c += ((on ? 1 : 0) - o.c) * kDim;
      o.d += ((sel >= 0 && sel !== i ? 1 : 0) - o.d) * kDim;

      let tx = 0;
      let ty = 0;
      if (hoverRef.current === i && sel < 0) {
        tx = -(localRef.current.y / GAL_FH) * 0.35;
        ty = (localRef.current.x / GAL_FW) * 0.45;
      }
      o.rx += (tx - o.rx) * kDim;
      o.ry += (ty - o.ry) * kDim;

      const calm = sel === i ? 0.05 : 1;
      g.position.set(
        o.pos.x + Math.sin(t * 0.25 + o.ph) * 0.12 * calm,
        o.pos.y + Math.sin(t * 0.4 + o.ph) * 0.14 * calm,
        o.pos.z + o.h * 0.8
      );
      g.rotation.set(
        o.rx + Math.sin(t * 0.3 + o.ph) * 0.05 * calm,
        o.ry + Math.sin(t * 0.22 + o.ph) * 0.08 * calm,
        o.rz * (1 - o.h)
      );
      g.scale.setScalar(1 + o.h * 0.05);

      o.pm.uniforms.uC.value = o.c;
      o.pm.uniforms.uD.value = o.d;
      o.pm.uniforms.uT.value = t;
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      {assets.items.map((o, i) => (
        <group
          key={i}
          ref={(el) => {
            slabGroupRefs.current[i] = el;
          }}
        >
          <mesh geometry={assets.slabGeo} material={assets.slabMat} userData={{ galleryIdx: i }} />
          <mesh
            geometry={assets.photoGeo}
            material={o.pm}
            position={[0, 0, 0.115]}
            userData={{ galleryIdx: i }}
          />
        </group>
      ))}
    </group>
  );
}

export default function SpaceBackground({ scrollRef, prizeRef, psRef, themeRef, galleryRef, faqRef, pause3D = false, children }) {
  const internalScroll = useInfiniteScroll(Boolean(scrollRef));
  const scroll = scrollRef || internalScroll;
  const idleRef = useRef(0);
  const compactGpu =
    typeof window !== "undefined" &&
    (Math.min(window.innerWidth, window.innerHeight) < 620 ||
      (navigator?.hardwareConcurrency && navigator.hardwareConcurrency <= 4));
  return (
    <div style={{ position: "relative", width: "100%", height: "100dvh", minHeight: "100%", overflow: "hidden", background: "#040405", touchAction: "none" }}>
      <Canvas frameloop={pause3D ? "never" : "always"} style={{ position: "absolute", inset: 0 }} camera={{ position: [0, 0, 10], fov: 55, far: 500 }}
        dpr={compactGpu ? [1, 1.15] : [1, 1.5]} gl={{ alpha: true, powerPreference: "high-performance", toneMappingExposure: 1.18 }}>
        <fog attach="fog" args={["#040405", 38, DEPTH * 0.95]} />
        <ambientLight intensity={0.48} />
        <hemisphereLight args={["#94949e", "#121216", 0.92]} />
        <directionalLight position={[-6, 5, 6]} intensity={3.3} color="#f5f5f7" />
        <directionalLight position={[6, -4, -5]} intensity={1.35} color="#b0b0ba" />
        <Ribbon scroll={scroll} />
        <Stars />
        <Rocks scroll={scroll} idleRef={idleRef} prizeRef={prizeRef} psRef={psRef} themeRef={themeRef} galleryRef={galleryRef} faqRef={faqRef} />
        <PrizeAsteroidRig scroll={scroll} prizeRef={prizeRef} />
        <PsAsteroidRig scroll={scroll} psRef={psRef} />
        <ThemeRocksRig themeRef={themeRef} />
        <GallerySlabsRig galleryRef={galleryRef} />
        <FaqRocksRig faqRef={faqRef} />
        <Rig scroll={scroll} idleRef={idleRef} prizeRef={prizeRef} psRef={psRef} themeRef={themeRef} galleryRef={galleryRef} faqRef={faqRef} />
      </Canvas>
      {/* film grain */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none", backgroundImage: grain,
        backgroundRepeat: "repeat", opacity: 0.14, mixBlendMode: "screen"
      }} />
      {/* your page content sits on top */}
      <div style={{ position: "relative", zIndex: 1, height: "100%" }}>{children}</div>
    </div>
  );
}