'use strict';
/* 中途岛小英雄 · 儿童版 —— 四个一根手指就能玩的小关卡 */
(function () {
  const $ = id => document.getElementById(id);
  const rnd = (a, b) => a + (b - a) * Math.random(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let W = 1, H = 1, renderer, scene, camera, ocean, world, points;
  let team = 'US', hard = 0, level = null, L = null, playing = false, tNow = 0, sndOn = true;
  const hold = { down: false, x: 0, y: 0 }, keys = {};
  let save = { US: [0, 0, 0, 0], JP: [0, 0, 0, 0] };
  try { const s = JSON.parse(localStorage.getItem('mwkids') || 'null'); if (s && s.US && s.JP) save = s; } catch (_) { }
  const foe = () => team === 'US' ? 'JP' : 'US';

  /* ---------- 模型 ---------- */
  class GB {
    constructor() { this.p = []; this.c = []; }
    tri(a, b, c, col) { this.p.push(...a, ...b, ...c); const r = (col >> 16 & 255) / 255, g = (col >> 8 & 255) / 255, bl = (col & 255) / 255; for (let i = 0; i < 3; i++) this.c.push(r, g, bl); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    box(w, h, d, x, y, z, col) {
      const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
      const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
      this.quad(v[4], v[5], v[6], v[7], col); this.quad(v[1], v[0], v[3], v[2], col); this.quad(v[5], v[1], v[2], v[6], col);
      this.quad(v[0], v[4], v[7], v[3], col); this.quad(v[7], v[6], v[2], v[3], col); this.quad(v[0], v[1], v[5], v[4], col);
    }
    prism(pts, y0, y1, col, top) {
      const n = pts.length; let cx = 0, cz = 0; for (const q of pts) { cx += q[0]; cz += q[1]; } cx /= n; cz /= n;
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col); this.tri([cx, y1, cz], [a[0], y1, a[1]], [b[0], y1, b[1]], top); }
    }
    disc(r, x, y, z, col, n) { n = n || 16; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; this.tri([x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], col); } }
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
  }
  let MAT;
  const TC = { US: { hull: 0x3d8bea, dark: 0x2a63b0, sup: 0xeaf3ff, mark: 0xffffff, dot: 0x2a63b0 }, JP: { hull: 0xee5a4a, dark: 0xb23a2e, sup: 0xfff0ea, mark: 0xffffff, dot: 0xd62c20 } };
  const geoCache = {};
  function shipGeo(kind, tm) {
    const key = kind + tm; if (geoCache[key]) return geoCache[key];
    const g = new GB(), c = TC[tm], Lh = { cv: 38, dd: 22, sub: 18 }[kind], B = { cv: 9, dd: 5, sub: 3.4 }[kind], Hh = { cv: 4, dd: 2.6, sub: 1.5 }[kind], b = B / 2;
    g.prism([[0, -Lh / 2], [b * .75, -Lh * .36], [b, -Lh * .18], [b, Lh * .38], [b * .7, Lh / 2], [-b * .7, Lh / 2], [-b, Lh * .38], [-b, -Lh * .18], [-b * .75, -Lh * .36]], -1, Hh, c.hull, kind === 'dd' ? 0xe8c98a : c.dark);
    if (kind === 'cv') {
      g.box(B * 1.25, .8, Lh * .96, 0, Hh, 0, 0xf1d79a);
      for (let i = -3; i <= 3; i++) g.box(.7, .12, 2.6, 0, Hh + .8, i * 4.6, 0xffffff);
      g.disc(3.2, 0, Hh + .95, -Lh * .34, c.mark); g.disc(2, 0, Hh + 1.05, -Lh * .34, c.dot);
      g.box(2.4, 4.5, 6, B * .5, Hh + .8, -2, c.sup); g.box(1.4, 2.4, 2.4, B * .5, Hh + 5.3, -2.6, c.sup); g.box(1.6, 3.4, 2.2, B * .5, Hh + .8, 2.6, 0x3a4652);
    } else if (kind === 'dd') {
      g.box(B * .6, 2.6, 5, 0, Hh, -3, c.sup); g.box(B * .4, 1.8, 2.4, 0, Hh + 2.6, -3.4, c.sup);
      g.box(1.5, 3, 1.8, 0, Hh, 1.5, 0x3a4652); g.box(1.5, 2.6, 1.8, 0, Hh, 4.5, 0x3a4652);
      for (const z of [-7.5, 8]) { g.box(2.2, 1.1, 2.4, 0, Hh, z, c.dark); g.box(.4, .4, 3, 0, Hh + .5, z + (z < 0 ? -2.2 : 2.2), 0x3a4652); }
      g.disc(1.4, 0, Hh + .05, -Lh * .4, c.mark, 10);
    } else { g.box(B * .5, 2.6, 4.2, 0, Hh, -1, c.dark); g.box(.3, 3, .3, 0, Hh + 2.6, -1.6, 0x3a4652); g.disc(1, 0, Hh + .05, 5, c.mark, 10); }
    return geoCache[key] = g.build();
  }
  function planeGeo(tm) {
    const key = 'pl' + tm; if (geoCache[key]) return geoCache[key];
    const g = new GB(), c = TC[tm];
    g.box(1.5, 1.5, 8, 0, 0, 0, c.hull); g.box(1.7, 1.7, 1.2, 0, -.1, -4.4, 0xffd23f); g.box(1.1, .8, 2.2, 0, 1.5, -.8, 0x9fd8ff);
    g.box(12, .35, 2.8, 0, .3, -.8, c.hull); g.box(4.4, .3, 1.5, 0, .7, 3.6, c.hull); g.box(.35, 2, 1.6, 0, .9, 3.6, c.dark);
    for (const sx of [-1, 1]) { g.disc(1.15, sx * 4, .7, -.8, c.mark, 12); g.disc(.7, sx * 4, .76, -.8, c.dot, 12); }
    return geoCache[key] = g.build();
  }
  function mkShip(kind, tm, x, z, hdg, sc) { sc = sc || 1; const m = new THREE.Mesh(shipGeo(kind, tm), MAT); m.position.set(x, 0, z); m.rotation.y = -hdg; m.scale.setScalar(sc); m.userData = { kind, tm, hdg, hp: 1, sink: 0, half: { cv: 19, dd: 11, sub: 9 }[kind] * sc, beam: { cv: 6, dd: 3, sub: 2 }[kind] * sc }; world.add(m); return m; }
  function mkPlane(tm, s) { const m = new THREE.Mesh(planeGeo(tm), MAT); m.rotation.order = 'YXZ'; if (s) m.scale.setScalar(s); world.add(m); return m; }
  function mkCloud(x, y, z, s) {
    const g = new THREE.Group(), mat = mkCloud.m || (mkCloud.m = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9fb4c6, fog: false })), geo = mkCloud.g || (mkCloud.g = new THREE.SphereGeometry(1, 10, 8));
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(geo, mat); b.position.set((i - 1.5) * 9 * s, rnd(-1, 2) * s, rnd(-4, 4) * s); b.scale.set(rnd(8, 12) * s, rnd(4.5, 6.5) * s, rnd(7, 10) * s); g.add(b); }
    g.position.set(x, y, z); world.add(g); return g;
  }

  /* ---------- 粒子 ---------- */
  const NP = 1500, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pSize = new Float32Array(NP), pAl = new Float32Array(NP), pV = new Float32Array(NP * 3), pLife = new Float32Array(NP), pMax = new Float32Array(NP), pGrow = new Float32Array(NP), pG = new Float32Array(NP);
  let pNext = 0;
  function emit(x, y, z, vx, vy, vz, life, size, grow, col, grav) {
    const i = pNext; pNext = (pNext + 1) % NP; pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pV[i * 3] = vx; pV[i * 3 + 1] = vy; pV[i * 3 + 2] = vz;
    pLife[i] = pMax[i] = life; pSize[i] = size; pGrow[i] = grow; pG[i] = grav || 0; pCol[i * 3] = (col >> 16 & 255) / 255; pCol[i * 3 + 1] = (col >> 8 & 255) / 255; pCol[i * 3 + 2] = (col & 255) / 255;
  }
  function updParticles(dt) {
    for (let i = 0; i < NP; i++) { if (pLife[i] <= 0) { pAl[i] = 0; continue; } pLife[i] -= dt; const j = i * 3; pV[j + 1] -= pG[i] * dt; pPos[j] += pV[j] * dt; pPos[j + 1] += pV[j + 1] * dt; pPos[j + 2] += pV[j + 2] * dt; pSize[i] += pGrow[i] * dt; pAl[i] = pLife[i] > 0 ? Math.min(1, pLife[i] / pMax[i] * 1.8) : 0; }
    const g = points.geometry; g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aSize.needsUpdate = g.attributes.aAl.needsUpdate = true;
  }
  const fx = {
    puff(x, y, z, col, n, s) { for (let i = 0; i < (n || 8); i++) emit(x + rnd(-1, 1), y + rnd(-1, 1), z + rnd(-1, 1), rnd(-4, 4), rnd(1, 7), rnd(-4, 4), rnd(.6, 1.3), (s || 5) * rnd(.7, 1.2), 6, col); },
    boom(x, y, z) { for (let i = 0; i < 12; i++) emit(x, y, z, rnd(-9, 9), rnd(4, 16), rnd(-9, 9), rnd(.4, .8), 7, 10, i % 2 ? 0xffb02e : 0xfff2a8, 14); fx.puff(x, y + 2, z, 0xffffff, 8, 8); },
    splash(x, z) { for (let i = 0; i < 10; i++) emit(x + rnd(-1.5, 1.5), .5, z + rnd(-1.5, 1.5), rnd(-3, 3), rnd(12, 24), rnd(-3, 3), rnd(.7, 1.2), 4.5, 3, 0xffffff, 34); },
    stars(x, y, z) { for (let i = 0; i < 14; i++) emit(x, y, z, rnd(-14, 14), rnd(6, 22), rnd(-14, 14), rnd(.7, 1.2), 4, 1, 0xffd23f, 22); }
  };

  /* ---------- 声音 ---------- */
  let ac = null, master = null, nbuf = null, hum = null;
  function sInit() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      ac = new AC(); master = ac.createGain(); master.gain.value = sndOn ? .8 : 0; master.connect(ac.destination);
      nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      hum = ac.createGain(); hum.gain.value = 0; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; f.connect(hum); hum.connect(master);
      for (const fr of [95, 99]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); }
    } catch (_) { ac = null; }
  }
  function tone(f0, f1, dur, type, vol, delay) { if (!ac || !sndOn) return; const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .15, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05); }
  function noise(dur, f0, f1, vol) { if (!ac || !sndOn) return; const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nbuf; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f); f.connect(g); g.connect(master); n.start(t, 0, dur); }
  const sfx = {
    ding() { tone(880, 880, .12, 'sine', .16); tone(1320, 1320, .25, 'sine', .16, .1); },
    pop() { tone(520, 260, .09, 'square', .08); }, boom() { noise(.5, 700, 80, .35); tone(120, 45, .35, 'sine', .25); },
    splash() { noise(.35, 2500, 600, .14); }, drop() { tone(900, 300, .5, 'sine', .08); }, oops() { tone(300, 180, .3, 'triangle', .14); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, 'triangle', .16, i * .13)); }, click() { tone(700, 900, .06, 'sine', .1); }
  };
  function speak(t) { try { const ss = window.speechSynthesis; if (!ss) return; ss.cancel(); if (!sndOn) return; const u = new SpeechSynthesisUtterance(t.replace(/[🔵🔴]/g, '')); u.lang = 'zh-CN'; u.rate = .9; ss.speak(u); } catch (_) { } }

  /* ---------- 场景 ---------- */
  function init() {
    THREE.ColorManagement.enabled = false;
    renderer = createGameRenderer({ canvas: $('c'), antialias: true });
    if(!renderer)return; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.useLegacyLights = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd3ff); scene.fog = new THREE.Fog(0xc9ecff, 250, 1100);
    camera = new THREE.PerspectiveCamera(55, 1, 1, 3000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6fb7e6, .78)); const sun = new THREE.DirectionalLight(0xfff3d0, .5); sun.position.set(.5, 1, .3); scene.add(sun);
    ocean = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 40, 40), new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform float time;uniform vec3 cam;varying vec3 wp;
void main(){vec2 p=wp.xz*.05;float t=time;float d=distance(cam,wp);
float w=sin(p.x*1.3+t)+sin(p.y*1.7-t*1.2)+sin((p.x+p.y)*.9+t*.7)+sin((p.x-p.y)*2.3-t*1.5)*.5;
vec3 c=mix(vec3(.10,.50,.86),vec3(.22,.68,.95),smoothstep(-1.5,2.,w));
c=mix(c,vec3(1.),smoothstep(2.55,2.9,w)*clamp(1.-d/500.,0.,1.)*.8);
float bands=sin(p.x*.23+sin(p.y*.15)+t*.24);
c=mix(c,vec3(.03,.78,.78),.27*max(0.,bands));
float sparkle=sin(p.x*4.8+p.y*3.+t*1.4)+cos(p.y*7.1-t)+w*.45;
c+=vec3(.88,1.,1.)*smoothstep(2.25,3.15,sparkle)*(1.-smoothstep(50.,350.,d));
c=mix(c,vec3(.79,.925,1.),clamp((d-250.)/850.,0.,1.));gl_FragColor=vec4(c,1.);}`
    }));
    ocean.rotation.x = -Math.PI / 2; scene.add(ocean);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3)); pg.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1)); pg.setAttribute('aAl', new THREE.BufferAttribute(pAl, 1));
    points = new THREE.Points(pg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { sc: { value: 500 } },
      vertexShader: 'attribute vec3 aCol;attribute float aSize,aAl;uniform float sc;varying vec3 c;varying float al;void main(){c=aCol;al=aAl;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*sc/max(1.,-mv.z);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 c;varying float al;void main(){float d=length(gl_PointCoord-.5);if(d>.5||al<=0.)discard;gl_FragColor=vec4(c,al*smoothstep(.5,.3,d));}'
    })); points.frustumCulled = false; scene.add(points);
    world = new THREE.Group(); scene.add(world);
    resize(); window.addEventListener('resize', resize);
  }
  function resize() { W = window.innerWidth; H = window.innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < H ? 62 : 50; camera.updateProjectionMatrix(); points.material.uniforms.sc.value = H / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  function clearWorld() { while (world.children.length) world.remove(world.children[0]); pLife.fill(0); }
  const v3 = new THREE.Vector3();
  function toScreen(x, y, z) { v3.set(x, y, z).project(camera); return v3.z > 1 ? null : [(v3.x * .5 + .5) * W, (-v3.y * .5 + .5) * H]; }

  /* ---------- 界面小工具 ---------- */
  function pop(t, ms) { const e = $('pop'); e.textContent = t; e.classList.add('on'); clearTimeout(pop.h); pop.h = setTimeout(() => e.classList.remove('on'), ms || 900); }
  function prog(icons, hint) { const k = icons + '|' + hint; if (k === prog.k) return; prog.k = k; $('prog').innerHTML = icons + (hint ? '<small>' + hint + '</small>' : ''); }
  function show(id) { for (const k of ['title', 'menu', 'story', 'res']) $(k).style.display = k === id ? 'flex' : 'none'; $('hud').style.display = id ? 'none' : 'flex'; if (id) { $('arrow').style.display = 'none'; $('act').style.display = 'none'; $('hand').style.display = 'none'; } }
  function sinkTick(m, dt) { const u = m.userData; if (!u.sink) return; u.sink += dt * .22; m.position.y = -u.sink * 9; m.rotation.z = u.sink * .5; if (Math.random() < .5) emit(m.position.x + rnd(-6, 6), 1, m.position.z + rnd(-6, 6), rnd(-1, 1), rnd(3, 7), rnd(-1, 1), 1.2, 4, 5, 0xffffff); if (u.sink > 1.3) { m.visible = false; } }
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function steer(dt) {
    let t = 0; if (hold.down) t = clamp((hold.x - W / 2) / (W * .32), -1, 1); if (keys.ArrowLeft) t = -1; if (keys.ArrowRight) t = 1;
    L.turn += (t - L.turn) * Math.min(1, dt * 6); L.h += L.turn * 1.25 * dt;
    const p = L.plane, fx_ = Math.sin(L.h), fz = -Math.cos(L.h); p.position.x += fx_ * L.v * dt; p.position.z += fz * L.v * dt; p.position.y = 42 + Math.sin(tNow * 1.3) * .8;
    p.rotation.set(0, -L.h, -L.turn * .55);
    camera.position.lerp(v3.set(p.position.x - fx_ * 52, 66, p.position.z - fz * 52), Math.min(1, dt * 5)); camera.lookAt(p.position.x + fx_ * 34, 18, p.position.z + fz * 34);
    if(!reducedMotion)camera.rotateZ(-.07*L.turn);
    if(Math.abs(L.turn)>.28)L.turned=true;
    if (L.turned) $('hand').style.display = 'none';
  }
  function arrowTo(t) { const p = L.plane.position, a = Math.atan2(t.x - p.x, -(t.z - p.z)) - L.h; $('arrow').style.display = 'flex'; $('arrow').firstChild.style.transform = 'rotate(' + a + 'rad)'; }
  function fleet(tm, x, z, hdg, n) { const c = mkShip('cv', tm, x, z, hdg), esc = []; for (let i = 0; i < n; i++) { const a = hdg + (i ? 2.2 : -2.2), d = 34; esc.push(mkShip('dd', tm, x + Math.sin(a) * d, z - Math.cos(a) * d, hdg)); } c.userData.esc = esc; return c; }

  /* ---------- 四个关卡 ---------- */
  const LV = [
    {
      ico: '🔭', name: '侦察机', story: '大海上有个小岛叫中途岛。对面的舰队藏在白云下面。开着侦察机，把它们找出来吧！', how: '手指按住屏幕左边或右边，飞机就会转弯。跟着箭头飞！',
      setup() {
        L.plane = mkPlane(team); L.plane.position.set(0, 42, 0); L.h = 0; L.turn = 0; L.v = 46; L.need = hard ? 4 : 3; L.found = 0; L.targets = [];
        let a = rnd(0, 6.28); for (let i = 0; i < L.need; i++) { a += rnd(1.2, 2.2); const d = hard ? rnd(380, 520) : rnd(240, 330); const c = fleet(foe(), Math.sin(a) * d * (i + 1) * .62, -Math.cos(a) * d * (i + 1) * .62, rnd(0, 6.28), 2); c.userData.found = false; c.userData.cl = []; L.targets.push(c); for (let k = 0; k < 3; k++) c.userData.cl.push(mkCloud(c.position.x + rnd(-45, 45), 24, c.position.z + rnd(-45, 45), 1.3)); }
        for (let i = 0; i < 26; i++) mkCloud(rnd(-1400, 1400), rnd(20, 30), rnd(-1400, 1400), rnd(.9, 1.6));
        $('hand').style.display = 'block';
      },
      update(dt) {
        steer(dt); let near = null, nd = 1e9; const p = L.plane.position;
        for (const c of L.targets) { if (c.userData.found) continue; const d = Math.hypot(c.position.x - p.x, c.position.z - p.z); if (d < nd) { nd = d; near = c; } if (d < 60) { c.userData.found = true; L.found++; for (const q of c.userData.cl) { fx.puff(q.position.x, 24, q.position.z, 0xffffff, 10, 12); world.remove(q); } fx.stars(c.position.x, 16, c.position.z); sfx.ding(); pop('发现了！'); } }
        if (near) arrowTo(near.position); else $('arrow').style.display = 'none';
        prog('🚢'.repeat(L.found) + '❔'.repeat(L.need - L.found), (hard ? L.t < 6 : !L.turned) ? '按住左边或右边转弯，跟着箭头飞' : '');
        if (L.found >= L.need && !L.done) finish(L.t < (hard ? 100 : 90) ? 3 : 2, '舰队全找到了！');
      }
    },
    {
      ico: '💣', name: '轰炸机', story: '找到了！现在换上轰炸机，飞到对面航空母舰的上空。黄圈对准大船，炸弹就能命中！', how: '',
      setup() {
        L.plane = mkPlane(team); L.plane.position.set(0, 42, 160); L.h = 0; L.turn = 0; L.v = hard ? 44 : 38; L.need = hard ? 4 : 3; L.sunk = 0; L.bombs = []; L.used = 0; L.cool = 0; L.ships = [];
        for (let i = 0; i < L.need; i++) { const c = mkShip('cv', foe(), (i - (L.need - 1) / 2) * 95 + rnd(-15, 15), -120 - rnd(0, 120), 1.57 + rnd(-.4, .4)); c.userData.hp = hard ? 3 : 2; L.ships.push(c); }
        for (let i = 0; i < 5; i++) mkShip('dd', foe(), rnd(-260, 260), -60 - rnd(0, 240), 1.57);
        for (let i = 0; i < 14; i++) mkCloud(rnd(-900, 900), 95, rnd(-900, 900), rnd(1, 1.6));
        L.ret = new THREE.Mesh(new THREE.RingGeometry(7, 9.5, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, fog: false, transparent: true, opacity: .95, depthTest: false })); L.ret.rotation.x = -Math.PI / 2; L.ret.renderOrder = 9; world.add(L.ret);
        if (hard) { const a = $('act'); a.textContent = '💣'; a.style.display = 'block'; }
        this.how = hard ? '按住左右转弯。黄圈对准大船时，按红色按钮投弹！' : '按住左右转弯，让黄圈压到大船上，炸弹会自己掉下去。';
        $('hand').style.display = 'block';
      },
      over(x, z, g) { for (const c of L.ships) { const u = c.userData; if (u.sink) continue; const dx = x - c.position.x, dz = z - c.position.z, al = dx * Math.sin(u.hdg) - dz * Math.cos(u.hdg), cr = dx * Math.cos(u.hdg) + dz * Math.sin(u.hdg); if (Math.abs(al) < u.half + g && Math.abs(cr) < u.beam + g) return c; } return null; },
      act() { if (L.cool > 0 || L.done) return; L.cool = hard ? .55 : .9; L.used++; const p = L.plane.position, b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), new THREE.MeshLambertMaterial({ color: 0x2b3440 })); b.position.copy(p); world.add(b); L.bombs.push({ m: b, x0: p.x, z0: p.z, x1: L.ret.position.x, z1: L.ret.position.z, t: 0 }); sfx.drop(); },
      update(dt) {
        steer(dt); L.cool -= dt; const p = L.plane.position, fx_ = Math.sin(L.h), fz = -Math.cos(L.h);
        L.ret.position.set(p.x + fx_ * L.v * 1.0, .6, p.z + fz * L.v * 1.0);
        const on = this.over(L.ret.position.x, L.ret.position.z, hard ? 3 : 7); L.ret.material.color.setHex(on ? 0x43e07a : 0xffd23f); L.ret.scale.setScalar(on ? 1.25 : 1);
        if (!hard && on) this.act();
        let near = null, nd = 1e9;
        for (const c of L.ships) { const u = c.userData; sinkTick(c, dt); if (u.sink) continue; c.position.x += Math.sin(u.hdg) * 3 * dt; c.position.z -= Math.cos(u.hdg) * 3 * dt; if (u.hp < (hard ? 3 : 2) && Math.random() < .3) emit(c.position.x + rnd(-8, 8), 6, c.position.z + rnd(-3, 3), rnd(-1, 1), rnd(5, 9), rnd(-1, 1), 1.6, 6, 7, 0x6b7785); const d = Math.hypot(c.position.x - p.x, c.position.z - p.z); if (d < nd) { nd = d; near = c; } }
        for (let i = L.bombs.length - 1; i >= 0; i--) {
          const b = L.bombs[i]; b.t += dt; const k = Math.min(1, b.t / 1.0); b.m.position.set(b.x0 + (b.x1 - b.x0) * k, 42 * (1 - k * k), b.z0 + (b.z1 - b.z0) * k);
          if (k >= 1) { world.remove(b.m); L.bombs.splice(i, 1); const c = this.over(b.x1, b.z1, hard ? 4 : 9); if (c) { fx.boom(b.x1, 6, b.z1); sfx.boom(); c.userData.hp--; if (c.userData.hp <= 0) { c.userData.sink = .01; L.sunk++; fx.stars(c.position.x, 14, c.position.z); sfx.ding(); pop('击沉啦！'); } else pop('打中了！', 600); } else { fx.splash(b.x1, b.z1); sfx.splash(); } }
        }
        if (near && nd > 90) arrowTo(near.position); else $('arrow').style.display = 'none';
        prog('💥'.repeat(L.sunk) + '🚢'.repeat(L.need - L.sunk), L.t < 7 ? this.how : '');
        if (L.sunk >= L.need && !L.done) finish(hard ? (L.used <= L.need * 5 ? 3 : L.used <= L.need * 8 ? 2 : 1) : (L.t < 80 ? 3 : 2), '航母都被打中了！');
      }
    },
    {
      ico: '🛡️', name: '驱逐舰', story: '对面的飞机来了！你是驱逐舰上的炮手。点一点飞机，把它们赶跑，保护我们的航空母舰！', how: '看到飞机就点它！',
      setup() {
        L.cv = mkShip('cv', team, 0, 0, 0); L.dd = [mkShip('dd', team, -34, -8, 0), mkShip('dd', team, 34, -8, 0), mkShip('dd', team, 0, 40, 0)];
        L.total = hard ? 26 : 14; L.spawned = 0; L.gone = 0; L.hearts = L.max = hard ? 3 : 5; L.en = []; L.next = 1.2; L.shake = 0;
        for (let i = 0; i < 10; i++) mkCloud(rnd(-500, 500), 70, rnd(-700, -200), rnd(1, 1.5));
        camera.position.set(0, 150, 120); camera.lookAt(0, 0, -12);
      },
      tap(x, y) {
        let best = null, bd = hard ? 62 : 85; for (const e of L.en) { if (e.away) continue; const s = toScreen(e.m.position.x, e.m.position.y, e.m.position.z); if (!s) continue; const d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = e; } }
        if (!best) { sfx.pop(); return; }
        best.away = true; best.h += Math.PI + rnd(-.5, .5); L.gone++; sfx.pop(); sfx.boom(); const p = best.m.position, d = L.dd[L.gone % 3].position;
        for (let i = 1; i <= 8; i++) emit(d.x + (p.x - d.x) * i / 8, 4 + (p.y - 4) * i / 8, d.z + (p.z - d.z) * i / 8, 0, 0, 0, .25, 2.5, 0, 0xfff2a8);
        fx.puff(p.x, p.y, p.z, 0xffffff, 10, 7); pop(['赶跑了！', '好准！', '真棒！'][L.gone % 3], 500);
      },
      update(dt) {
        L.next -= dt; const act = L.en.filter(e => !e.away).length;
        if (L.spawned < L.total && L.next <= 0 && act < (hard ? 5 : 3)) { L.next = hard ? rnd(.7, 1.5) : rnd(1.6, 2.6); const a = rnd(-2.2, 2.2), R = 230, m = mkPlane(foe(), 2.1); m.position.set(Math.sin(a) * R, 26, -Math.cos(a) * R); L.en.push({ m, h: a + Math.PI, v: hard ? rnd(26, 36) : rnd(17, 22), away: false }); L.spawned++; }
        for (let i = L.en.length - 1; i >= 0; i--) {
          const e = L.en[i], p = e.m.position, v = e.away ? 70 : e.v; p.x += Math.sin(e.h) * v * dt; p.z -= Math.cos(e.h) * v * dt; e.m.rotation.set(0, -e.h, e.away ? .5 : 0);
          if (e.away) { if (Math.random() < .6) emit(p.x, p.y, p.z, 0, 1, 0, .9, 4, 5, 0xdfe6ee); if (Math.hypot(p.x, p.z) > 330) { world.remove(e.m); L.en.splice(i, 1); } }
          else if (Math.hypot(p.x, p.z) < 14) { e.away = true; L.gone++; fx.boom(0, 8, rnd(-10, 10)); sfx.boom(); sfx.oops(); L.shake = .5; if (L.hearts > 1) L.hearts--; pop('哎呀！', 500); }
        }
        L.shake = Math.max(0, L.shake - dt); camera.position.set(rnd(-1, 1) * L.shake * 8, 150, 120 + rnd(-1, 1) * L.shake * 8); camera.lookAt(0, 0, -12);
        prog('❤️'.repeat(L.hearts) + '🤍'.repeat(L.max - L.hearts), L.t < 6 ? this.how : '✈️ 还有 ' + (L.total - L.gone) + ' 架');
        if (L.gone >= L.total && !L.done) finish(L.hearts >= L.max ? 3 : L.hearts >= L.max / 2 ? 2 : 1, '航母安全了！');
      }
    },
    {
      ico: '🐟', name: '潜艇', story: '你是潜艇艇长，悄悄藏在水下。等对面的军舰开到正前方，就发射鱼雷！', how: '军舰快到中间时，点一下屏幕发射！',
      setup() {
        L.sub = mkShip('sub', team, 0, 60, 0, 1.3); L.sub.position.y = -.4; L.need = hard ? 8 : 5; L.hit = 0; L.used = 0; L.cool = 0; L.tp = []; L.ships = [];
        L.rows = hard ? [[-40, 'dd', 26], [-95, 'cv', 17], [-150, 'dd', 34]] : [[-45, 'dd', 15], [-105, 'cv', 11]];
        L.rows.forEach((r, i) => this.spawn(i, true));
        for (let i = 0; i < 10; i++) mkCloud(rnd(-600, 600), 80, rnd(-900, -300), rnd(1, 1.5));
        camera.position.set(0, 82, 138); camera.lookAt(0, 0, -62);
        const a = $('act'); a.textContent = '🚀'; a.style.display = 'block';
      },
      spawn(i, first) { const r = L.rows[i], dir = Math.random() < .5 ? 1 : -1, x = first ? rnd(-120, 120) : -dir * 200, m = mkShip(r[1], foe(), x, r[0], dir > 0 ? 1.5708 : -1.5708, 1.5); m.userData.row = i; m.userData.vx = dir * r[2] * rnd(.85, 1.15); L.ships.push(m); },
      act() { if (L.cool > 0 || L.done) return; L.cool = .7; L.used++; sfx.pop(); sfx.splash(); L.tp.push({ x: 0, z: 46 }); },
      tap() { this.act(); },
      update(dt) {
        L.cool -= dt;
        for (let i = L.ships.length - 1; i >= 0; i--) { const m = L.ships[i], u = m.userData; sinkTick(m, dt); if (u.sink) { if (!m.visible) { world.remove(m); L.ships.splice(i, 1); } continue; } m.position.x += u.vx * dt; if (Math.abs(m.position.x) > 210) { world.remove(m); L.ships.splice(i, 1); this.spawn(u.row); } }
        for (let i = L.tp.length - 1; i >= 0; i--) {
          const t = L.tp[i]; t.z -= 85 * dt; emit(t.x + rnd(-.6, .6), .4, t.z + 3, 0, .2, 0, .8, 3.2, 1.5, 0xffffff); let gone = t.z < -200;
          for (const m of L.ships) { const u = m.userData; if (u.sink) continue; if (Math.abs(t.z - m.position.z) < 5 && Math.abs(t.x - m.position.x) < u.half + (hard ? 1 : 6)) { gone = true; u.sink = .01; L.hit++; fx.boom(t.x, 4, m.position.z); fx.splash(t.x, m.position.z); sfx.boom(); sfx.ding(); pop('命中！', 600); this.spawn(u.row); break; } }
          if (gone) L.tp.splice(i, 1);
        }
        prog('💥'.repeat(L.hit) + '🚢'.repeat(Math.max(0, L.need - L.hit)), L.t < 7 ? this.how : '');
        if (L.hit >= L.need && !L.done) finish(L.used <= L.need * 1.6 ? 3 : L.used <= L.need * 2.6 ? 2 : (hard ? 1 : 2), '鱼雷全中！');
      }
    }
  ];

  /* ---------- 流程 ---------- */
  function finish(stars, text) {
    L.done = true; sfx.win(); pop('🎉 ' + text, 1500); const i = level; if (stars > save[team][i]) { save[team][i] = stars; try { localStorage.setItem('mwkids', JSON.stringify(save)); } catch (_) { } }
    setTimeout(() => { if (level !== i || !playing) return; playing = false; if (hum) hum.gain.value = 0; $('rsT').textContent = text; $('rsS').innerHTML = '<span>⭐</span>'.repeat(stars) + '<span style="opacity:.25">⭐</span>'.repeat(3 - stars); $('rsP').textContent = ['', '完成啦，再试试能拿更多星星！', '很棒！', '太厉害了，满分！'][stars]; $('rsNext').textContent = i < 3 ? '下一关 ▶' : '🏅 看奖章'; show('res'); }, 1900);
  }
  function story(i) { level = i; const lv = LV[i]; $('stI').textContent = lv.ico; $('stT').textContent = '第 ' + (i + 1) + ' 关 · ' + lv.name; $('stP').textContent = lv.story; $('stGo').textContent = '▶ 出发'; show('story'); speak(lv.story); }
  function play() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (_) { } clearWorld(); prog.k = ''; L = { t: 0, done: false }; show(null); LV[level].setup(); playing = true; if (hum) hum.gain.value = level < 2 ? .05 : 0; }
  function menu() {
    playing = false; if (hum) hum.gain.value = 0; level = null; $('menuT').textContent = (team === 'US' ? '🔵 蓝队' : '🔴 红队') + ' · 选一关';
    $('lvs').innerHTML = LV.map((l, i) => `<button class="lv" data-i="${i}"><b>${l.ico}</b>${l.name}<i>${'⭐'.repeat(save[team][i])}</i></button>`).join(''); show('menu'); backdrop();
  }
  function facts() {
    level = null; $('stI').textContent = '📖'; $('stT').textContent = '中途岛的故事'; $('stGo').textContent = '好的 👍';
    const t = '1942 年 6 月，美国和日本的舰队在太平洋的中途岛附近打了一仗。美国有 3 艘航空母舰，日本有 4 艘。两边离得很远，谁也看不见谁，全靠侦察机去找。美国的飞机先找到了对方，最后赢了这一仗。打仗会让很多人回不了家，所以今天的我们要记住历史，珍惜和平。';
    $('stP').textContent = t; show('story'); $('story').dataset.back = '1'; speak(t);
  }
  function medal() { const n = save[team].reduce((a, b) => a + b, 0); $('stI').textContent = n >= 12 ? '🏆' : '🏅'; $('stT').textContent = '小英雄奖章'; $('stGo').textContent = '好的 👍'; const t = '你一共拿到了 ' + n + ' 颗星星！真正的中途岛海战发生在 1942 年。记住历史，是为了珍惜和平。'; $('stP').textContent = t; level = null; show('story'); $('story').dataset.back = '1'; sfx.win(); speak(t); }
  function backdrop() { clearWorld(); L = null; fleet(team, 0, 0, .4, 2); for (let i = 0; i < 8; i++) mkCloud(rnd(-300, 300), 60, rnd(-400, -100), rnd(1, 1.5)); camera.position.set(60, 34, 80); camera.lookAt(0, 6, 0); }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; tNow = now / 1000;
    if (playing && L) { L.t += dt; LV[level].update(dt); }
    else if (!L) { const a = tNow * .12; camera.position.set(Math.sin(a) * 95, 36, Math.cos(a) * 95); camera.lookAt(0, 6, 0); }
    updParticles(dt); ocean.material.uniforms.time.value = tNow % 1000; ocean.material.uniforms.cam.value.copy(camera.position); ocean.position.set(Math.round(camera.position.x / 126) * 126, 0, Math.round(camera.position.z / 126) * 126);
    renderer.render(scene, camera);
  }

  function boot() {
    init(); if(!renderer)return; backdrop();
    const cv = $('c'); let downAt = 0, dx0 = 0, dy0 = 0;
    cv.addEventListener('pointerdown', e => { hold.down = true; hold.x = e.clientX; hold.y = e.clientY; downAt = performance.now(); dx0 = e.clientX; dy0 = e.clientY; sInit(); if (playing && LV[level].tap && !L.done) LV[level].tap(e.clientX, e.clientY); });
    cv.addEventListener('pointermove', e => { if (hold.down) { hold.x = e.clientX; hold.y = e.clientY; } });
    const up = () => { hold.down = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
    window.addEventListener('keydown', e => { keys[e.key] = true; if (e.key === ' ' && playing && LV[level].act) { LV[level].act(); e.preventDefault(); } }); window.addEventListener('keyup', e => keys[e.key] = false);
    document.addEventListener('click', e => { if (e.target.closest('button')) { sInit(); sfx.click(); } }, true);
    $('act').addEventListener('pointerdown', e => { e.preventDefault(); sInit(); if (playing && LV[level].act) LV[level].act(); });
    $('ages').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; hard = +b.dataset.age; document.querySelectorAll('#ages button').forEach(x => x.classList.toggle('on', x === b)); });
    document.querySelectorAll('.team').forEach(b => b.onclick = () => { team = b.dataset.team; menu(); });
    $('lvs').addEventListener('click', e => { const b = e.target.closest('.lv'); if (b) story(+b.dataset.i); });
    $('bTeam').onclick = () => { show('title'); }; $('bStory').onclick = facts;
    $('stGo').onclick = () => { if (level == null) { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (_) { } menu(); } else play(); }; $('stRead').onclick = () => speak($('stP').textContent);
    $('rsNext').onclick = () => { if (level < 3) story(level + 1); else medal(); }; $('rsAgain').onclick = play; $('rsHome').onclick = menu; $('bHome').onclick = menu;
    $('bSnd').onclick = () => { sndOn = !sndOn; sInit(); if (master) master.gain.value = sndOn ? .8 : 0; $('bSnd').textContent = sndOn ? '🔊' : '🔇'; if (!sndOn) try { window.speechSynthesis.cancel(); } catch (_) { } };
    document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend().catch(() => { }); else ac.resume().catch(() => { }); } });
    show('title'); requestAnimationFrame(frame);
    window.__cam = camera; window.__k = { LV, get L() { return L; }, hold, play, story, menu, set hard(v) { hard = v; }, set team(v) { team = v; } };
  }
  boot();
})();
