'use strict';
/* ============================================================
   中途岛 1942 — 3D 渲染、海图与指挥界面
   ============================================================ */
(function () {
  const $ = id => document.getElementById(id);
  const SCL = 7;
  let SCN = 'midway';
  const ghostAge = () => S.scn === 'pursuit' ? 3000 : 200;
  let P = 'US', started = false, sel = null, mode = null, speed = 1, mapOpen = false, dlgOpen = false, lastTouch = 0;
  const cine = { on: true, active: false, override: false, idle: 0 };
  const cam = { x: 0, y: 0, z: 0, dist: 600, yaw: .7, pitch: .42, follow: null };
  const mp = { x: 0, z: -2600, s: .05 };
  let renderer, scene, camera, ocean, sky, sunL, hemi, selRing, W = 1, H = 1;
  const views = new Map(), v3 = new THREE.Vector3();
  const labels = $('labels');

  /* ---------- 几何构建器：把方块/棱柱合并成单个带顶点色的网格 ---------- */
  class GB {
    constructor() { this.p = []; this.c = []; }
    tri(a, b, c, col) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); const r = (col >> 16 & 255) / 255, g = (col >> 8 & 255) / 255, bl = (col & 255) / 255; for (let i = 0; i < 3; i++) this.c.push(r, g, bl); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    box(w, h, d, x, y, z, col) {
      const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
      const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
      this.quad(v[4], v[5], v[6], v[7], col); this.quad(v[1], v[0], v[3], v[2], col); this.quad(v[5], v[1], v[2], v[6], col);
      this.quad(v[0], v[4], v[7], v[3], col); this.quad(v[7], v[6], v[2], v[3], col); this.quad(v[0], v[1], v[5], v[4], col);
    }
    prism(pts, y0, y1, col, top) {
      const n = pts.length; let cx = 0, cz = 0; for (const q of pts) { cx += q[0]; cz += q[1]; } cx /= n; cz /= n;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col);
        this.tri([cx, y1, cz], [a[0], y1, a[1]], [b[0], y1, b[1]], top);
      }
    }
    disc(r, x, y, z, col, n) { n = n || 14; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; this.tri([x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], col); } }
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
  }
  const skin=IslandArt.material();
  const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // Reflect only visible nearby hulls. Mirror the meshes and clip below-water geometry.
  const mirrored=new THREE.Scene(),flipY=new THREE.Matrix4().makeScale(1,-1,1);
  const reflectionSkin=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,vertexColors:true,
    vertexShader:`varying vec3 tint;varying float height;
      void main(){vec4 p=modelMatrix*vec4(position,1.);height=-p.y;tint=color;
      gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 tint;varying float height;
      void main(){if(height<0.)discard;gl_FragColor=vec4(tint*.32,1.);}`
  });
  const reflectEnabled=Island.load().quality!=='eco';
  let mirrorTarget;
  function reflectHulls(){
    const uniforms=ocean.material.uniforms;
    uniforms.reflection.value=0;
    if(!reflectEnabled||camera.position.y>44)return;
    let nearest=110;
    for(const v of views.values()){
      if(!v.hull)continue;
      const dist=v.mesh.position.distanceTo(camera.position);
      if(!v.mesh.visible||dist>110||v.dive>.85){
        if(v.copy)v.copy.visible=false;
        continue
      }
      nearest=Math.min(nearest,dist);
      if(!v.copy){
        v.copy=new THREE.Mesh(v.hull.geometry,reflectionSkin);
        v.copy.matrixAutoUpdate=false;mirrored.add(v.copy)
      }
      v.hull.updateWorldMatrix(true,false);
      v.copy.visible=true;v.copy.matrix.multiplyMatrices(flipY,v.hull.matrixWorld);
      v.copy.matrixWorldNeedsUpdate=true
    }
    if(nearest>=110)return;
    const w=Math.min(640,Math.ceil(W*.56)),h=Math.max(1,Math.round(w*H/W));
    if(!mirrorTarget)mirrorTarget=new THREE.WebGLRenderTarget(w,h);
    mirrorTarget.setSize(w,h);
    const alpha=renderer.getClearAlpha();
    renderer.setClearAlpha(0);renderer.setRenderTarget(mirrorTarget);
    renderer.render(mirrored,camera);
    renderer.setRenderTarget(null);renderer.setClearAlpha(alpha);
    uniforms.mirror.value=mirrorTarget.texture;
    uniforms.reflection.value=(1-THREE.MathUtils.smoothstep(nearest,48,110))*(1-THREE.MathUtils.smoothstep(camera.position.y,20,44))
  }
  const WAKE = new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{time:{value:0},opacity:{value:.4}},
    vertexShader:Pacific.swellGLSL+`varying vec2 flow;uniform float time;
      void main(){
        flow=uv;vec4 w=modelMatrix*vec4(position,1.);
        w.y+=waveHeight(w.xz,time)*(1.-smoothstep(35.,83.,length(cameraPosition-w.xyz)));
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`varying vec2 flow;uniform float time,opacity;
      void main(){
        float x=flow.x*2.-1.,y=flow.y;
        if(y<0.){
          float a=-y;
          float broken=sin(x*7.+a*61.-time*5.)*sin(a*37.-time*3.+x*4.);
          broken+=.42*cos(a*116.-time*7.+x*9.);
          float streak=abs(x+.18*broken+.1*sin(27.*a-time*4.));
          float foam=(1.-smoothstep(.15,.97,streak))*(1.-smoothstep(.28,1.,a));
          gl_FragColor=vec4(.8,.96,1.,foam*opacity*(1.47+.64*broken));
          return;
        }
        float f=sin(23.*x+45.*y-time*3.)+sin(34.*y-time*4.-x*7.);
        float line=abs(abs(x)-(.52+.27*y+.04*f));
        float edge=1.-smoothstep(.04,.16+.06*y,line);
        float wash=(1.-smoothstep(.12,.72,abs(x)))*(.54+.22*f);
        float fade=smoothstep(.0,.12,y)*(1.-smoothstep(.35,1.,y));
        float turbulence=sin(93.*x+f*2.)*sin(127.*y+3.*f-time*7.);
        float crossWave=pow(.5+.5*cos(64.*y-9.*time-13.*abs(x)+f),3.);
        gl_FragColor=vec4(.76,.94,1.,(edge*(.47+.53*crossWave)+wash)*fade*opacity*(.92+.28*turbulence));
      }`
  });

  /* ---------- 舰艇模型 ---------- */
  function shipGeo(s) {
    const L = s.len / 100 * SCL, jp = s.side === 'JP';
    const variant=s.isCV?s.name:s.variant||(s.name==='坦博尔'?'tambor':s.name==='绿鹃（拖船）'?'tug':s.name==='彭萨科拉'?'pensacola':
      ['哈曼','休斯','莫里斯','安德森','拉塞尔'].includes(s.name)?'sims':'');
    return IslandArt.geometry(s.cls,L,jp,s.isl||1,false,variant);
  }
  function planeGeo(type, side, variant="") {
    const scale=type==='B17'?2.3:type==='PBY'?2:type==='TBF'?1.35:1;
    return IslandArt.geometry(type,2.2*scale,side==='JP',1,false,variant);
  }
  function wakeGeo(L) {
    const g=new THREE.BufferGeometry(),pos=[],uv=[],idx=[];
    function ribbon(n,point){
      const start=pos.length/3;
      for(let j=0;j<=n;j++)for(let i=0;i<=4;i++){
        const [x,y,z,v]=point(j/n,i*.5-1);
        pos.push(L*x,L*y,L*z);uv.push(i*.25,v);
        const k=start+5*j+i;
        if(i&&j)idx.push(k-6,k-5,k,k-6,k,k-1)
      }
    }
    ribbon(24,(t,u)=>[u*(.078+.26*t),0,.31+1.69*t,t]);
    for(const sign of [-1,1])ribbon(24,(t,u)=>{
      const spread=.008+.16*t+.025*Math.sin(t*3.14);
      const rise=.009*(1-u*u)*(1-t);
      return [sign*(spread+u*(.022+.048*t)),rise,-.51+t*.83,-.001-t]
    });
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);return g
  }
  function midwayModel() {
    const grp = new THREE.Group(), g = new GB(), sand = 0xd9c79a, grn = 0x6f8a5a, rw = 0x8b8f93;
    const blob = (cx, cz, rx, rz, y, col, n) => { const pts = []; for (let i = 0; i < n; i++) { const a = -i / n * 6.2832, k = 1 + .14 * Math.sin(i * 2.3); pts.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]); } g.prism(pts, -.3, y, col, col); };
    blob(-22, 8, 17, 11, .7, sand, 18); blob(-22, 8, 12, 7, .9, grn, 14);       // 沙岛
    blob(16, 4, 13, 9, .7, sand, 16);                                             // 东岛
    g.box(20, .1, 1.6, 16, .7, 4, rw); g.box(1.6, .1, 14, 14, .7, 4, rw); g.box(15, .1, 1.4, 17, .72, 1, rw);
    for (let i = 0; i < 6; i++) g.box(1.2, .9, 2, -28 + i * 2.5, .9, 5 + (i % 2) * 3, 0x9a9a92);
    grp.add(new THREE.Mesh(g.build(), MAT));
    const lag = new THREE.Mesh(new THREE.CircleGeometry(48, 40), new THREE.MeshBasicMaterial({ color: 0x3fb7b0, transparent: true, opacity: .55, depthWrite: false })); lag.rotation.x = -Math.PI / 2; lag.position.y = .3; grp.add(lag);
    const reef = new THREE.Mesh(new THREE.RingGeometry(46, 50, 48), new THREE.MeshBasicMaterial({ color: 0xdff3ee, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide })); reef.rotation.x = -Math.PI / 2; reef.position.y = .35; grp.add(reef);
    return grp;
  }

  /* ---------- 粒子：烟、火、水柱、高炮炸点 ---------- */
  const NP = 3200, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pSize = new Float32Array(NP), pAl = new Float32Array(NP);
  const pV = new Float32Array(NP * 3), pLife = new Float32Array(NP), pMax = new Float32Array(NP), pGrow = new Float32Array(NP), pA0 = new Float32Array(NP), pG = new Float32Array(NP);
  let pNext = 0, points, fallers = [];
  function emit(x, y, z, vx, vy, vz, life, size, grow, col, a, grav) {
    const i = pNext; pNext = (pNext + 1) % NP;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pV[i * 3] = vx; pV[i * 3 + 1] = vy; pV[i * 3 + 2] = vz;
    pLife[i] = pMax[i] = life; pSize[i] = size; pGrow[i] = grow; pA0[i] = a; pG[i] = grav || 0;
    pCol[i * 3] = (col >> 16 & 255) / 255; pCol[i * 3 + 1] = (col >> 8 & 255) / 255; pCol[i * 3 + 2] = (col & 255) / 255;
  }
  function updParticles(dt) {
    for (let i = 0; i < NP; i++) {
      if (pLife[i] <= 0) { pAl[i] = 0; continue; }
      pLife[i] -= dt; const j = i * 3; pV[j + 1] -= pG[i] * dt;
      if(pCol[j]<.32){
        const age=pMax[i]-pLife[i];
        pV[j]+=(1.85+.38*Math.sin(pPos[j+2]+age)-pV[j])*dt*.85;
        pV[j+1]*=1.-dt*.27;
      }
      pPos[j] += pV[j] * dt; pPos[j + 1] += pV[j + 1] * dt; pPos[j + 2] += pV[j + 2] * dt;
      pSize[i] += pGrow[i] * dt; pAl[i] = pLife[i] > 0 ? pA0[i] * Math.min(1, pLife[i] / pMax[i] * 1.6) : 0;
    }
    for (let i = fallers.length - 1; i >= 0; i--) {
      const f = fallers[i]; f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      emit(f.x, f.y, f.z, 0, .5, 0, 1.6, .9, 1.2, 0x2a2a2a, .7); emit(f.x, f.y, f.z, 0, 0, 0, .25, .8, 0, 0xff9a3a, .9);
      if (f.y <= 0) { fxSplash(f.x, f.z, 1.2); fallers.splice(i, 1); }
    }
    const g = points.geometry; g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aSize.needsUpdate = g.attributes.aAl.needsUpdate = true;
  }
  function visAt(x, z) {
    if (!S) return false;
    for (const s of S.ships) if (!s.dead || S.T - s.sinkT < 3) { const d = Math.hypot(s.x - x, s.z - z); if (s.side === P ? d < 420 : (d < 40 && (s.isBase || seenNow(s, P)))) return true; }
    for (const f of S.flights) if (f.side === P && Math.hypot(f.x - x, f.z - z) < 320) return true;
    return false;
  }

  /* ---------- 音效：全部用 WebAudio 实时合成，无外部素材 ---------- */
  const SND = { ctx: null, on: true, last: {} };
  try { SND.on = !Island.muted && localStorage.getItem('mw_snd') !== '0'; } catch (_) { }
  function sndInit() {
    if (SND.ctx) { if (SND.ctx.state === 'suspended') SND.ctx.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = SND.ctx = new AC(); SND.master = c.createGain(); SND.master.gain.value = SND.on ? .9 : 0;
      const comp = c.createDynamicsCompressor(); SND.master.connect(comp); comp.connect(c.destination);
      const nb = SND.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); let b = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .02 * w) / 1.02; d[i] = w * .6 + b * 6; }
      /* 海浪底噪 */
      const sea = c.createBufferSource(); sea.buffer = nb; sea.loop = true; const sf = c.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 520;
      SND.seaG = c.createGain(); SND.seaG.gain.value = .05; sea.connect(sf); sf.connect(SND.seaG); SND.seaG.connect(SND.master); sea.start();
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .13; lg.gain.value = .025; lfo.connect(lg); lg.connect(SND.seaG.gain); lfo.start();
      /* 引擎轰鸣（两个失谐锯齿波）与俯冲尖啸 */
      SND.engG = c.createGain(); SND.engG.gain.value = 0; const ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 420; ef.connect(SND.engG); SND.engG.connect(SND.master);
      SND.eng = [88, 91.5, 132].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(ef); o.start(); return o; });
      SND.diveG = c.createGain(); SND.diveG.gain.value = 0; SND.dive = c.createOscillator(); SND.dive.type = 'sawtooth'; SND.dive.frequency.value = 180;
      const df = c.createBiquadFilter(); df.type = 'bandpass'; df.frequency.value = 700; df.Q.value = 1.2; SND.dive.connect(df); df.connect(SND.diveG); SND.diveG.connect(SND.master); SND.dive.start();
      SND.shipG = c.createGain(); SND.shipG.gain.value = 0; const so = c.createOscillator(); so.type = 'triangle'; so.frequency.value = 46; so.connect(SND.shipG); SND.shipG.connect(SND.master); so.start();
    } catch (_) { SND.ctx = null; }
  }
  function sndVol(x, z) { const d = Math.hypot(camera.position.x - x, camera.position.z - z, camera.position.y); return clamp(1.7 - d / (cam.dist + 160), 0, 1) / (1 + cam.dist / 700); }
  function sndOk(key, gap) { const c = SND.ctx; if (!c || !SND.on || c.state !== 'running') return false; if (c.currentTime - (SND.last[key] || 0) < gap) return false; SND.last[key] = c.currentTime; return true; }
  function sndNoise(vol, dur, type, f0, f1, delay) {
    const c = SND.ctx, t = c.currentTime + (delay || 0), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = SND.noise; n.playbackRate.value = rnd(.8, 1.2); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    n.connect(f); f.connect(g); g.connect(SND.master); n.start(t, rnd(0, 1.2), dur + .05);
  }
  function sndTone(vol, f0, f1, dur, type, delay) {
    const c = SND.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(SND.master); o.start(t); o.stop(t + dur + .05);
  }
  const SFX = {
    boom(x, z, s) { const v = sndVol(x, z) * Math.min(1, .35 + s * .16); if (v < .02 || !sndOk('boom', .07)) return; sndNoise(v * .9, .9 + s * .25, 'lowpass', 900, 60); sndTone(v * .8, 95, 32, .55 + s * .1); sndNoise(v * .35, .18, 'highpass', 1800, 900); },
    splash(x, z, s) { const v = sndVol(x, z) * .32; if (v < .02 || !sndOk('splash', .09)) return; sndNoise(v, .7, 'bandpass', 1500, 500); },
    flak(x, z) { const v = sndVol(x, z) * .3; if (v < .015 || !sndOk('flak', .06)) return; sndNoise(v, .22, 'bandpass', 900, 300); sndTone(v * .5, 140, 60, .12); },
    gun(x, z) { const v = sndVol(x, z) * .6; if (v < .02 || !sndOk('gun', .12)) return; sndNoise(v, .5, 'lowpass', 500, 70); sndTone(v * .7, 70, 30, .3); },
    down(x, z) { const v = sndVol(x, z) * .28; if (v < .02 || !sndOk('down', .25)) return; sndTone(v, 620, 150, 1.5, 'sawtooth'); },
    alert(lvl) {
      if (lvl >= 3) { if (!sndOk('al3', 1.6)) return; for (let i = 0; i < 3; i++) { sndTone(.11, 520, 520, .16, 'square', i * .24); sndTone(.07, 392, 392, .16, 'square', i * .24); } }
      else if (lvl === 2) { if (!sndOk('al2', .8)) return; sndTone(.09, 740, 740, .09, 'sine'); sndTone(.09, 988, 988, .14, 'sine', .1); }
      else { if (!sndOk('al1', .8)) return; sndTone(.06, 660, 660, .08, 'sine'); }
    },
    click() { if (sndOk('ck', .03)) sndTone(.05, 1200, 900, .04, 'square'); },
    launch() { if (sndOk('ln', .5)) { sndNoise(.18, 1.6, 'bandpass', 300, 900); sndTone(.1, 80, 150, 1.4, 'sawtooth'); } }
  };
  function sndFrame() {
    const c = SND.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; let near = 1e9, n = 0, dive = 0, ship = 1e9;
    if (started && !mapOpen) {
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (const f of S.flights) { if (!shown(f)) continue; const d = Math.hypot(f.x - cx, f.alt - cy, f.z - cz); if (d < 260) n += f.n; if (d < near) near = d; if (f.pitch < 0 && d < 320) dive = Math.max(dive, f.atk ? f.atk.t / .8 : .5); }
      for (const s of S.ships) { if (s.isBase || s.dead || !shown(s) || s.spd < 3) continue; const d = Math.hypot(s.x - cx, cy, s.z - cz); if (d < ship) ship = d; }
    }
    const paused = speed === 0 ? .35 : 1;
    SND.engG.gain.setTargetAtTime(clamp(1 - near / 260, 0, 1) * Math.min(.16, .05 + n * .006) * paused, t, .25);
    const k = speed === 0 ? 1 : cine.active ? .92 : 1; SND.eng[0].frequency.setTargetAtTime(88 * k, t, .3); SND.eng[1].frequency.setTargetAtTime(91.5 * k, t, .3); SND.eng[2].frequency.setTargetAtTime(132 * k, t, .3);
    SND.diveG.gain.setTargetAtTime(dive > 0 ? .07 * paused : 0, t, .12); if (dive > 0) SND.dive.frequency.setTargetAtTime(190 + dive * 420, t, .08);
    SND.shipG.gain.setTargetAtTime(clamp(1 - ship / 140, 0, 1) * .07 * paused, t, .4);
    SND.seaG.gain.setTargetAtTime(mapOpen ? .02 : clamp(.09 - cam.dist / 20000, .025, .09), t, .5);
  }
  function sndToggle() { SND.on = !SND.on; sndInit(); if (SND.master) SND.master.gain.value = SND.on ? .9 : 0; try { localStorage.setItem('mw_snd', SND.on ? '1' : '0'); } catch (_) { } $('bSnd').classList.toggle('on', SND.on); $('bSnd').textContent = SND.on ? '音效' : '静音'; }
  function fxSplash(x, z, s) { for (let i = 0; i < 9; i++) emit(x + rnd(-.4, .4) * s, .2, z + rnd(-.4, .4) * s, rnd(-.6, .6) * s, rnd(4, 9) * s, rnd(-.6, .6) * s, rnd(.9, 1.6), 1.2 * s, 1.2, 0xf2f8ff, .85, 10 * s); }
  FX.splash = (x, z, s) => { if (visAt(x, z)) { fxSplash(x, z, s); SFX.splash(x, z, s); } };
  FX.boom = (x, y, z, s) => {
    if (!visAt(x, z)) return;
    SFX.boom(x, z, s);
    emit(x,y,z,0,1,0,.18,4*s,9*s,0xfff5ce,1);
    for(let i=0;i<13;i++){
      const a=i*2.4,r=rnd(2,7)*s;
      emit(x,y,z,Math.sin(a)*r,rnd(3,9)*s,Math.cos(a)*r,rnd(.35,1.14),.34*s,-.12*s,0xffb044,1,12*s)
    }
    for (let i = 0; i < 14; i++) emit(x, y, z, rnd(-2, 2) * s, rnd(1, 5) * s, rnd(-2, 2) * s, rnd(.4, .9), 1.6 * s, 2.5 * s, i % 3 ? 0xff8a2a : 0xffe08a, 1, 4);
    for (let i = 0; i < 12; i++) emit(x + rnd(-1, 1), y + 1, z + rnd(-1, 1), rnd(-1, 1), rnd(2, 5), rnd(-1, 1), rnd(2.5, 5), 2 * s, 2.2, 0x1c1c1c, .75);
  };
  FX.flak = (x, y, z) => { if (visAt(x, z)) { SFX.flak(x, z); emit(x, y, z, 0, .3, 0, 2.2, 1.4, 1.1, 0x15171a, .8); emit(x, y, z, 0, 0, 0, .12, 1.2, 0, 0xffd27a, 1); } };
  FX.muzzle = (x, y, z) => { if (visAt(x, z)) SFX.gun(x, z); if (visAt(x, z)) for (let i = 0; i < 4; i++) emit(x + rnd(-2, 2), y + rnd(0, 1), z + rnd(-2, 2), rnd(-1, 1), rnd(0, 1), rnd(-1, 1), .25, 1.8, 3, 0xffc45a, 1); };
  FX.down = f => { if (f.side === P || seenNow(f, P)) SFX.down(f.x, f.z); if ((f.side === P || seenNow(f, P)) && fallers.length < 40) fallers.push({ x: f.x + rnd(-4, 4), y: f.alt, z: f.z + rnd(-4, 4), vx: Math.sin(f.hdg) * 9 + rnd(-2, 2), vz: -Math.cos(f.hdg) * 9 + rnd(-2, 2), vy: rnd(0, 3) }); };

  /* ---------- 场景 ---------- */
  function init3D() {
    THREE.ColorManagement.enabled = false;
    renderer = createGameRenderer({ canvas: $('c3d'), antialias: true, powerPreference: 'high-performance' });
    if(!renderer)return;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.useLegacyLights = true;

    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xc4d9ea, .0003);
    camera = new THREE.PerspectiveCamera(48, 1, 1, 90000);
    hemi = new THREE.HemisphereLight(0xcfe2ff, 0x0b2a44, .8); scene.add(hemi);
    sunL = new THREE.DirectionalLight(0xffffff, 1.1); scene.add(sunL);
    sky=Pacific.skyMesh(); ocean=Pacific.water(false);
    scene.add(sky,ocean);
    coast=coastViewer(renderer,false);flightShow=Aviation.viewer(renderer);

    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3)); pg.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1)); pg.setAttribute('aAl', new THREE.BufferAttribute(pAl, 1));
    points = new THREE.Points(pg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { sc: { value: 500 } },
      vertexShader: 'attribute vec3 aCol;attribute float aSize,aAl;uniform float sc;varying vec3 c;varying float al;void main(){c=aCol;al=aAl;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*sc/max(1.,-mv.z);gl_Position=projectionMatrix*mv;}',
      fragmentShader: `varying vec3 c;varying float al;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          float d=length(uv)*2.;
          if(d>1.||al<=0.)discard;
          float billow=sin(uv.x*19.+sin(uv.y*14.))*cos(uv.y*16.+uv.x*9.);
          float eddy=sin(uv.y*33.+3.*billow+al*3.)*cos(uv.x*26.+al*2.);
          float density=1.-smoothstep(.14,1.,d+(.17*billow+.09*eddy)*d);
          vec3 color=c;
          if(c.r<.32)color+=vec3(.115,.12,.13)*(.64-uv.y+.32*billow);
          else if(c.b<.9)color=mix(c*vec3(.85,.49,.22),vec3(1.,.95,.66),density*al);
          gl_FragColor=vec4(color,al*density*(1.-smoothstep(.87,1.,d)));
        }`
    }));
    points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
    selRing = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xe8dcc0, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    selRing.rotation.x = -Math.PI / 2; selRing.visible = false; scene.add(selRing);
    resize(); window.addEventListener('resize', resize);
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight; renderer.setPixelRatio(Pacific.pixelRatio()); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    points.material.uniforms.sc.value = H * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
    const m = $('map'), dpr = Math.min(window.devicePixelRatio || 1, 2); m.width = W * dpr; m.height = H * dpr;
  }
  const TOD = [[0, -30, 0x040913, 0x0c1424, 0x8fa3c8, .1, .3], [238, -12, 0x07101f, 0x1a2036, 0x8fa3c8, .1, .32], [270, -3, 0x14264a, 0x8a6258, 0xff9a66, .35, .6], [318, 5, 0x27457a, 0xe8a47a, 0xffb070, .75, .68], [395, 20, 0x3a72b8, 0xc4d9ea, 0xfff0d8, 1.12, .78], [720, 80, 0x3570ba, 0xc8dcec, 0xffffff, 1.2, .82], [1020, 26, 0x3a72b8, 0xc4d9ea, 0xfff0d8, 1.1, .78], [1115, 5, 0x2c4a86, 0xeea272, 0xff9a60, .7, .55], [1200, -5, 0x0c1830, 0x5c4450, 0xff7755, .2, .35], [1250, -12, 0x07101f, 0x1a2036, 0x8fa3c8, .1, .32], [1440, -30, 0x040913, 0x0c1424, 0x8fa3c8, .1, .3]];
  const cA = new THREE.Color(), cB = new THREE.Color();
  function lighting(T) {
    T = T % 1440;
    let i = 0; while (i < TOD.length - 2 && T > TOD[i + 1][0]) i++;
    const a = TOD[i], b = TOD[i + 1], k = clamp((T - a[0]) / (b[0] - a[0]), 0, 1), L = (x, y) => x + (y - x) * k;
    const el = L(a[1], b[1]) * D2R, ph = Math.PI * clamp((T - 290) / 860, 0, 1), ch = Math.cos(el);
    const dir = v3.set(Math.cos(ph) * ch, Math.sin(el), .3 * ch).normalize();
    const zen = cA.setHex(a[2]).lerp(cB.setHex(b[2]), k); sky.material.uniforms.zen.value.copy(zen);
    const hor = cA.setHex(a[3]).lerp(cB.setHex(b[3]), k); sky.material.uniforms.hor.value.copy(hor); ocean.material.uniforms.hor.value.copy(hor); scene.fog.color.copy(hor);
    const sc = cA.setHex(a[4]).lerp(cB.setHex(b[4]), k), I = L(a[5], b[5]);
    sky.material.uniforms.sunCol.value.copy(sc); ocean.material.uniforms.sunCol.value.copy(sc).multiplyScalar(I);
    sky.material.uniforms.sunDir.value.copy(dir); ocean.material.uniforms.sunDir.value.copy(dir);
    sunL.color.copy(sc); sunL.intensity = I * (1.5-.82*Math.min(I,1)); sunL.position.copy(dir).multiplyScalar(1000); hemi.intensity = L(a[6], b[6]) * (1.3-.39*Math.min(I,1));
    ocean.material.uniforms.deep.value.setHex(0x0a2f52).multiplyScalar(.3 + .7 * I / 1.2);
  }

  /* ---------- 模型与标签同步 ---------- */
  function mkLabel(u) { const d = document.createElement('div'); d.className = 'lb ' + u.side + (u.isFlight ? ' fl' : ''); labels.appendChild(d); return d; }
  function shipView(s) {
    const v = { lb: mkLabel(s), txt: '', sink: 0 };
    if (s.isBase) { v.mesh = midwayModel(); v.h = 6; }
    else {
      const L = s.len / 100 * SCL; v.L = L; v.h = L * .22 + 2;
      v.mesh = new THREE.Group(); v.hull = new THREE.Mesh(shipGeo(s), skin); v.mesh.add(v.hull);
      v.wake = new THREE.Mesh(wakeGeo(L), WAKE.clone()); v.wake.position.y = .054; v.mesh.add(v.wake);
    }
    scene.add(v.mesh); return v;
  }
  function flightView(f) {
    const v = { lb: mkLabel(f), txt: '', mesh: new THREE.Group(), pl: [], h: 2.5 }, geo = planeGeo(f.type, f.side), big = ['B17', 'PBY'].includes(f.type) ? 2 : 1;
    v.near=geo;
    v.far=IslandArt.hasDistant(f.type)?planeGeo(f.type,f.side,'distant'):geo;
    for (let i = 0; i < f.n0; i++) { const m = new THREE.Mesh(geo, skin), r = Math.ceil(i / 2), sx = i % 2 ? 1 : -1; m.userData.o = [sx * r * 3.1 * big, (i % 3) * .25, r * 2.6 * big]; m.position.set(...m.userData.o); v.mesh.add(m); v.pl.push(m); }
    v.mesh.rotation.order = 'YXZ'; scene.add(v.mesh); return v;
  }
  function dropView(u, v) { if(v.copy)mirrored.remove(v.copy); if(v.wake){v.wake.material.dispose();v.wake.geometry.dispose()} scene.remove(v.mesh); v.lb.remove(); views.delete(u); }
  function shown(u) { return u.side === P || u.isBase || seenNow(u, P); }
  // Use local deck coordinates to keep smoke and spray attached as the hull lists.
  const plumePoint=new THREE.Vector3();
  function damagePlumes(s,v,dt){
    if(!s.dead&&s.fire<=.3)return;
    const L=v.L,phase=v.sink;
    const rate=Pacific.still?4:s.dead?25:Math.min(28,8+s.fire*2);
    v.plume=(v.plume||0)+dt*rate;
    if(v.plume<1)return;
    v.hull.updateWorldMatrix(true,false);
    while(v.plume>=1){
      v.plume--;
      const o=(Math.random()<.5?-.16:.13)+rnd(-.05,.05);
      const point=plumePoint.set(0,L*(s.isCV?.078:.052),L*o).applyMatrix4(v.hull.matrixWorld);
      if(point.y>0&&phase<.64){
        const size=Math.min(1.55,L*.092);
        emit(point.x,point.y,point.z,rnd(.15,.54),rnd(1.65,2.8),rnd(-.32,.32),rnd(3.9,6.2),size,1.28*size,0x191c22,.72);
        if((s.fire>2||s.dead)&&phase<.38)
          emit(point.x,point.y,point.z,rnd(-.25,.25),1.55,rnd(-.25,.25),.51,size,.54,0xff8722,.9)
      }
      if(!s.dead||Pacific.still)continue;
      // Sweep the contact point from the bow towards the exposed stern.
      const z=L*(-.45+.88*THREE.MathUtils.smoothstep(phase,.05,.86)+rnd(-.065,.065));
      const side=Math.random()<.5?-1:1;
      point.set(side*L*.055,0,z).applyMatrix4(v.hull.matrixWorld);
      const speed=.42+phase*1.2;
      emit(point.x,.12,point.z,rnd(-.52,.52),speed,rnd(-.52,.52),.85,.052*L,.9,0xd4eff6,.72,3.8);
      emit(point.x,.07,point.z,side*.26,.03,.12,1.85,.064*L,1.25,0xb3dce7,.44)
    }
  }
  // The tactical clock can dispatch several formations in one frame.
  // Show one representative departure or recovery per active deck.
  function deckEvent(f,recovery){
    const h=f.home,v=views.get(h);
    if(!v||!h.isCV||h.dead||h.side!==P||Pacific.still||!IslandArt.hasDistant(f.type))return;
    if(v.operation&&(!recovery||v.operation.recovery))return;
    if(v.operation)v.hull.remove(v.operation.plane);
    const plane=Aviation.aircraft(f.type,h.side==='JP',5.3,skin);
    const unit=v.L/100;
    plane.scale.setScalar(unit);v.hull.add(plane);
    v.operation={plane,recovery,unit,time:0}
  }
  function animateDeck(v,s,dt){
    const op=v.operation;
    if(!op)return;
    op.time+=dt;
    if(s.dead||op.time>=6){
      v.hull.remove(op.plane);v.operation=null;return
    }
    Aviation.onDeck(op.plane,op.time,op.recovery);
    op.plane.position.multiplyScalar(op.unit)
  }
  function sync(dtR, now) {
    for(const [f] of views)if(f.isFlight&&f.landed)deckEvent(f,true);
    for(const f of S.flights)if(!views.has(f)&&f.alt<10&&f.mission!=='rtb')deckEvent(f,false);
    const far = cam.dist > 750, vfar = cam.dist > 3200;
    for (const s of S.ships) {
      let v = views.get(s); if (!v) { v = shipView(s); views.set(s, v); }
      const vis = shown(s) && v.sink < 1; v.mesh.visible = vis;
      if (!vis) { v.lb.style.display = 'none'; continue; }
      if (s.isBase) { if (s.fire > .5 && Math.random() < .3) emit(rnd(-25, 20), 1, rnd(0, 10), rnd(.5, 1.5), rnd(2, 4), rnd(-.3, .3), rnd(3, 6), 3, 2.5, 0x222222, .6); }
      else {
        animateDeck(v,s,dtR);
        const geo=v.hull.geometry;
        // One named hull per battle. Never disclose enemy readiness through its appearance.
        if(geo.userData.deckStarts){
          let count=6;
          if(s.side===P){
            let ready=0;
            for(const type in s.air)ready+=s.air[type].ready;
            count=Math.min(6,Math.ceil(ready/10))
          }
          geo.setDrawRange(0,geo.userData.deckStarts[s.dead||v.operation?0:count]??Infinity)
        }
        const depth=s.sub?.sm?1:0;
        v.dive=Pacific.still?depth:(v.dive??depth);
        v.dive+=(depth-v.dive)*(1-Math.exp(-dtR*1.65));
        let y=-v.L*.115*v.dive,roll=0;
        let pitch=0;
        if(s.dead){
          v.sink=Math.min(1,v.sink+dtR*.09);
          const list=THREE.MathUtils.smoothstep(v.sink,0,.66);
          const plunge=THREE.MathUtils.smoothstep(v.sink,.45,1);
          const direction=Math.sin(s.x*.17+s.z*.09)<0?-1:1;
          roll=Pacific.still?0:direction*(.49*list+.46*plunge);
          pitch=Pacific.still?0:-.29*list*(1-.34*plunge);
          y-=v.L*(.066*v.sink+.044*list+.245*plunge)
        }
        v.mesh.position.set(s.x,y,s.z);
        v.mesh.rotation.y=-s.hdg;
        // Rock the hull in ship space, keeping the wake on the sea plane.
        const motion=Pacific.still||s.dead||s.sub?.sm?0:s.cls==='DD'?1.45:s.cls==='BB'?.65:1;
        const phase=now*.001+s.x*.012+s.z*.025;
        v.hull.position.y=motion*v.L*.0024*Math.sin(phase*1.17);
        v.hull.rotation.set(pitch+motion*.007*Math.sin(phase*.82)-.074*(depth-v.dive),0,roll+motion*.019*Math.sin(phase*1.1+.6));
        v.wake.visible=!s.dead&&s.spd>3&&v.dive<.4;
        v.wake.material.uniforms.opacity.value=Math.min(.64,s.spd/41)*Math.max(0,1-v.dive*2.5);
        v.wake.material.uniforms.time.value=Pacific.still?0:now*.001;
        damagePlumes(s,v,dtR);
      }
      const cap = s.isCV || s.isBase || s.cls === 'SS' || s === sel;
      if ((far && !cap) || (vfar && s.cls === 'BB')) { v.lb.style.display = 'none'; continue; }
      const t = s.name + (s.dead ? ' ✕' : '') + '|' + Math.round(s.hp / s.maxHp * 20) + (s.fire > .5 ? 'f' : '') + (s === sel ? 's' : '');
      if (t !== v.txt) { v.txt = t; v.lb.innerHTML = s.name + (s.dead ? ' ✕' : '') + '<b style="width:' + Math.max(0, Math.round(s.hp / s.maxHp * 100)) + '%"></b>'; v.lb.className = 'lb ' + s.side + (s.fire > .5 ? ' fire' : '') + (s === sel ? ' sel' : ''); }
      place(v.lb, s.x, v.h, s.z);
    }
    for (const f of S.flights) {
      let v = views.get(f); if (!v) { v = flightView(f); views.set(f, v); }
      const vis = shown(f); v.mesh.visible = vis; if (!vis) { v.lb.style.display = 'none'; continue; }
      const k=1-Math.exp(-dtR*6);
      const turn=angDiff(v.heading??f.hdg,f.hdg);
      v.heading=(v.heading??f.hdg)+turn*k;
      v.bank=(v.bank||0)+k*(clamp(-turn*1.6,-.76,.76)-(v.bank||0));
      const climb=(f.alt-(v.alt??f.alt))/Math.max(.001,dtR);
      v.alt=f.alt;
      const pitch=f.pitch||clamp(Math.atan2(climb,48),-.24,.29);
      v.pitch=(v.pitch||0)+(pitch-(v.pitch||0))*(1-Math.exp(-dtR*10));
      v.mesh.position.set(f.x,f.alt,f.z);
      v.mesh.rotation.set(0,-v.heading,0);
      const distance=camera.position.distanceTo(v.mesh.position);
      const screenSpan=2.2*H/(.89*Math.max(1,distance));
      v.distant=screenSpan<(v.distant?26:20);
      const swirl = S.T - f.engT < .5 && PT[f.type].role === 'F';
      for (let i = 0; i < v.pl.length; i++) {
        const m = v.pl[i]; m.visible = i < f.n; if (!m.visible) continue;
        m.geometry=v.distant?v.far:v.near;
        if (swirl) { const a = now * .0022 * (i % 2 ? 1 : -1) + i * 1.3, r = 3 + (i % 3) * 2; m.position.set(Math.cos(a) * r, Math.sin(a * 1.7) * 1.5, Math.sin(a) * r); m.rotation.set(0, -a + (i % 2 ? Math.PI : 0), .6 * (i % 2 ? 1 : -1)); }
        else {
          const o=m.userData.o,phase=now*.0014+i*1.73;
          const bob=Pacific.still?0:.115*Math.sin(phase);
          const stagger=Math.min(1,i*.13);
          const dive=clamp(-v.pitch,0,1);
          m.position.set(o[0],o[1]+bob+o[2]*dive*.61,o[2]*(1-.35*dive));
          m.rotation.set(v.pitch*(1-stagger*.12),0,Pacific.still?0:v.bank+bob*.31,'YXZ')
        }
      }
      const minor = f.mission === 'cap' || f.mission === 'escort' || (f.mission === 'rtb' && f.mission0 === 'cap');
      if (f !== sel && ((minor && cam.dist > 450) || (vfar && f.mission === 'scout'))) { v.lb.style.display = 'none'; continue; }
      const t = PT[f.type].n + '×' + f.n + (f === sel ? 's' : '');
      if (t !== v.txt) { v.txt = t; v.lb.textContent = '✈ ' + PT[f.type].n + '×' + f.n; v.lb.className = 'lb fl ' + f.side + (f === sel ? ' sel' : ''); }
      place(v.lb, f.x, f.alt + v.h, f.z);
    }
    for (const [u, v] of views) if (u.isFlight && u.dead) {
      if(u===sel){
        sel=null;
        if(u.landed&&u.side===P&&u.home&&!u.home.dead)select(u.home);
        else drawPanel(true)
      }
      dropView(u, v)
    }
    if (sel && (sel.isFlight ? !sel.dead : true) && shown(sel) && !(sel.dead && views.get(sel) && views.get(sel).sink >= 1)) {
      selRing.visible = true; const r = sel.isBase ? 55 : sel.isFlight ? 6 : sel.len / 100 * SCL * .75; selRing.material.opacity=.8*THREE.MathUtils.smoothstep(cam.dist/r,1.7,4.8); selRing.scale.set(r, r, 1); selRing.position.set(sel.x, sel.isFlight ? sel.alt : .25, sel.z);
    } else selRing.visible = false;
  }
  function place(el, x, y, z) {
    if (mapOpen) { el.style.display = 'none'; return; }
    v3.set(x, y, z).project(camera);
    if (v3.z > 1 || v3.z < -1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { el.style.display = 'none'; return; }
    el.style.display = 'block'; el.style.transform = 'translate(' + ((v3.x * .5 + .5) * W + 6).toFixed(1) + 'px,' + ((-v3.y * .5 + .5) * H - 22).toFixed(1) + 'px)';
  }
  let dollyStart=-Infinity;
  let chase=null;
  function updCamera(dt) {
    const f = cam.follow;
    if (f) { if ((f.isFlight && f.dead) || !shown(f)) cam.follow = null; else { cam.x = f.x; cam.z = f.z; cam.y = f.isFlight ? f.alt : 0; } }
    else cam.y += (0 - cam.y) * .1;
    if(chase&&chase!==cam.follow)chase=null;
    if(chase){
      const k=1-Math.exp(-dt*4);
      cam.yaw+=angDiff(cam.yaw,.53-chase.hdg)*k;
      cam.pitch+=(.18-.35*(chase.pitch||0)-cam.pitch)*k
    }
    const intro=Pacific.still?0:Math.max(0,1-(performance.now()-dollyStart)/1800)**3;
    const yaw=cam.yaw+intro*.37;
    const cp = Math.cos(cam.pitch+intro*.12)*(1+intro*.54);
    camera.position.set(cam.x + Math.sin(yaw) * cp * cam.dist, cam.y + Math.sin(cam.pitch+intro*.12) * cam.dist*(1+intro*.54), cam.z + Math.cos(yaw) * cp * cam.dist);
    camera.lookAt(cam.x, cam.y, cam.z);
    camera.near = clamp(cam.dist * .04, .5, 60); camera.far = Math.max(30000, cam.dist * 14); camera.updateProjectionMatrix();
    sky.position.copy(camera.position); sky.scale.setScalar(camera.far * .9);
    ocean.position.set(camera.position.x, 0, camera.position.z); ocean.scale.set(camera.far * 2.2, camera.far * 2.2, 1);
    const fd = 1 / Math.max(2600, cam.dist * 5); ocean.material.uniforms.fogD.value = fd; scene.fog.density = fd * .8;
    ocean.material.uniforms.camPos.value.copy(camera.position);
  }
  function focus(u, d) { cam.follow = u; cam.x = u.x; cam.z = u.z; if (d) cam.dist = d; }

  /* ---------- 选取 ---------- */
  function pickables(forMap) {
    const out = [];
    for (const s of S.ships) {
      if (s.dead && S.T - s.sinkT > 5) continue;
      if (shown(s)) out.push({ u: s, x: s.x, y: 2, z: s.z, w: s.isCV || s.isBase ? 14 : s.cls === 'SS' ? 6 : 0 });
      else if (forMap && s.seen[P] && S.T - s.seen[P].t < ghostAge()) out.push({ u: s, x: s.seen[P].x, y: 0, z: s.seen[P].z, w: s.isCV ? 14 : 0 });
    }
    for (const f of S.flights) if (shown(f)) out.push({ u: f, x: f.x, y: f.alt, z: f.z, w: f.mission === 'strike' ? 2 : -4 });
    return out;
  }
  function pick3D(px, py) {
    let best = null, bd = 40;
    for (const c of pickables(false)) { v3.set(c.x, c.y, c.z).project(camera); if (v3.z > 1) continue; const d = Math.hypot((v3.x * .5 + .5) * W - px, (-v3.y * .5 + .5) * H - py) - c.w; if (d < bd) { bd = d; best = c.u; } }
    return best;
  }
  function seaAt(px, py) {
    v3.set(px / W * 2 - 1, -(py / H) * 2 + 1, .5).unproject(camera); const o = camera.position, dx = v3.x - o.x, dy = v3.y - o.y, dz = v3.z - o.z;
    if (dy >= -1e-6) return null; const t = -o.y / dy; return { x: o.x + dx * t, z: o.z + dz * t };
  }
  const w2m = (x, z) => [W / 2 + (x - mp.x) * mp.s, H / 2 + (z - mp.z) * mp.s];
  const m2w = (px, py) => ({ x: (px - W / 2) / mp.s + mp.x, z: (py - H / 2) / mp.s + mp.z });
  function pickMap(px, py) {
    let best = null, bd = 30;
    for (const c of pickables(true)) { const [sx, sy] = w2m(c.x, c.z), d = Math.hypot(sx - px, sy - py) - c.w; if (d < bd) { bd = d; best = c.u; } }
    return best;
  }
  function select(u, noFocus) {
    sel = u; panelKey = ''; if (u && !noFocus && !mapOpen && shown(u)) focus(u, u.isFlight ? Math.min(cam.dist, 160) : null);
    drawPanel(true);
  }
  function tip(t, ms) { const e = $('tip'); e.textContent = t; e.style.display = 'block'; clearTimeout(tip.h); tip.h = setTimeout(() => e.style.display = 'none', ms || 2200); }
  function setMode(m) {
    mode = m; $('mode').style.display = m ? 'flex' : 'none'; $('panel').style.visibility = m ? 'hidden' : 'visible';
    if (m) { $('modeTxt').textContent = m.txt; if (m.map && !mapOpen) toggleMap(true); }
  }
  function handleTap(u, pos) {
    if (mode) {
      const m = mode;
      if (m.type === 'move' || m.type === 'smove') {
        if (!pos) return; if (m.type === 'smove') { sel.detached = true; sel.autoDet = false; }
        cmdMove(sel, pos); setMode(null); tip('航向已设定'); return;
      }
      if (m.type === 'scout') { if (!pos) return; const e = cmdScout(sel, pos); setMode(null); tip(e || '侦察机已起飞，方位 ' + Math.round(brgDeg(sel, pos)) + '°'); return; }
      if (m.type === 'strike') { if (u && u.side !== P && !u.isFlight) { setMode(null); strikeDlg(sel, u); } else tip('请点选一个敌方舰艇或基地（红色标记）'); return; }
      if (m.type === 'subatk') { if (u && u.side !== P && !u.isFlight && !u.isBase) { sel.sub.tgt = u; setMode(null); tip('「' + sel.name + '」开始接敌，进入射程后自动齐射'); } else tip('请点选一艘敌舰'); return; }
      return;
    }
    if (u) select(u);
  }

  /* ---------- 指挥面板 ---------- */
  let panelKey = '', panelHold = false, mini = false;
  function airborne(c, k) { let n = 0; for (const f of S.flights) if (f.home === c && f.type === k) n += f.n; return n; }
  function panelHTML() {
    const u = sel; if (!u) return '';
    const own = u.side === P, T = S.T; let h = '<button class="x" data-a="close">×</button>';
    if (u.isFlight) {
      const pt = PT[u.type], ms = { strike: u.state === 'attack' ? '攻击中' : u.state === 'search' ? '搜索敌舰' : '飞往目标', escort: '护航', cap: u.intercept ? '拦截敌机' : '战斗空中巡逻', scout: u.shadow ? '跟踪敌舰队' : '索敌', rtb: '返航' }[u.mission];
      h += `<h3 data-a="mini">${pt.n} ×${u.n}<small>${u.side === 'US' ? '美' : '日'} · ${ROLE_N[pt.role]}</small></h3><div class="note">${pt.full || ''}</div>`;
      h += `<div class="chips"><span>${ms}</span><span>高度 ${Math.round(u.alt * 100)} 米</span>${own ? `<span>燃油 ${Math.max(0, Math.round(u.fuel))} 分钟</span><span>母舰 ${u.home.name}</span>` : ''}${u.ord === 'land' ? '<span class="w">陆用炸弹</span>' : ''}</div>`;
      h += '<div class="acts"><button class="btn" data-a="follow">跟随镜头</button>' + (own && u.mission !== 'rtb' ? '<button class="btn" data-a="recall">返航</button>' : '') + '</div>';
      return h;
    }
    const live = own || u.isBase || seenNow(u, P);
    h += `<h3 data-a="mini">${u.name}<small>${u.side === 'US' ? '美' : '日'} · ${CLS[u.cls].n}${u.isBase ? '' : ' · ' + S.groups[u.grp].name}</small></h3>`;
    if (u.note && own) h += `<div class="note">${u.note}</div>`;
    if (!live) { h += `<div class="note">最后目击：${fmtT(u.seen[P].t)}（${Math.round(T - u.seen[P].t)} 分钟前）</div>`; return h; }
    h += `<div class="bar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%;background:${u.hp / u.maxHp < .35 ? 'var(--bad)' : u.hp / u.maxHp < .7 ? 'var(--warn)' : 'var(--ok)'}"></i></div><div class="chips">`;
    if (u.dead) h += '<span class="b">已沉没</span>';
    else {
      if (!u.isBase) h += `<span>${Math.round(u.spd)} 节</span>`;
      if (u.fire > 8) h += '<span class="b">大火失控</span>'; else if (u.fire > .5) h += '<span class="w">起火</span>';
      if (u.flood > 5) h += '<span class="w">进水</span>';
      if (u.isCV && u.deckOut) h += '<span class="b">甲板损毁</span>';
      if (u.isBase && u.hp <= 35) h += '<span class="b">跑道瘫痪</span>';
      if (u.sub) h += `<span>${u.sub.sm ? '潜航' : '水面航行'}</span>` + (own ? `<span>鱼雷 ${u.sub.torps}</span>` + (u.sub.tgt ? `<span class="w">目标 ${u.sub.tgt.name}</span>` : '') : '');
      if (u.detached) h += '<span class="w">单舰行动</span>'; if (u.hunt) h += '<span class="w">反潜中</span>';
    }
    h += '</div>';
    if (!own || u.dead) return h;
    if (u.air) {
      h += '<table class="air"><tr><th>机型</th><th>待命</th><th>整备</th><th>空中</th></tr>';
      for (const k in u.air) { const a = u.air[k]; let sv = 0; for (const q of a.svc) sv += q.n; h += `<tr><td>${PT[k].n}</td><td>${a.ready}</td><td>${sv}</td><td>${airborne(u, k)}</td></tr>`; }
      h += '</table>';
      if (u.pending.length) h += `<div class="warnl">攻击队正在${u.isBase ? '跑道' : '甲板'}列队，预计 ${fmtT(u.pending[0].at)} 起飞${u.isBase ? '' : '（此前返航机无法降落）'}</div>`;
      if (u.isCV && u.side === 'JP') h += `<div class="note">舰攻兵装：${u.ordNext ? '换装中 → ' + (u.ordNext === 'torp' ? '鱼雷' : '陆用炸弹') + '，' + fmtT(u.ordUntil) + ' 完成（期间极易殉爆）' : u.ord === 'torp' ? '航空鱼雷（对舰）' : '800kg 陆用炸弹（对地）'}</div>`;
      h += '<div class="acts"><button class="btn pri" data-a="strike">攻击</button><button class="btn" data-a="scout">侦察</button>';
      if (u.isCV) h += `<span class="step"><button data-a="capm">−</button><span>巡逻 ${u.capTarget}</span><button data-a="capp">+</button></span>`;
      if (u.isCV && u.side === 'JP') h += '<button class="btn" data-a="ord">换装</button>';
      h += '</div>';
    }
    if (!u.isBase) {
      const g = S.groups[u.grp]; h += '<div class="acts">';
      if (u.sub) h += `<button class="btn pri" data-a="move">航向</button><button class="btn" data-a="dive">${u.sub.sm ? '上浮' : '下潜'}</button><button class="btn" data-a="subatk">鱼雷攻击</button>`;
      else {
        h += `<button class="btn${u.air ? '' : ' pri'}" data-a="move">编队航向</button><span class="step"><button data-a="spdm">−</button><span>${g.spd} 节</span><button data-a="spdp">+</button></span>`;
        if (!u.isCV) h += u.detached ? '<button class="btn" data-a="smove">单舰航向</button><button class="btn" data-a="rejoin">归队</button>' : '<button class="btn" data-a="smove">单舰出击</button>';
      }
      h += '</div>';
    }
    return h;
  }
  function drawPanel(force) {
    const p = $('panel'); if (panelHold && !force) return;
    if (!sel || !started) { p.style.display = 'none'; return; }
    const h = panelHTML(); if (h !== panelKey) { panelKey = h; p.innerHTML = h; } p.style.display = 'block'; p.classList.toggle('mini', mini);
  }
  function panelAct(a) {
    const u = sel; if (!u) return;
    switch (a) {
      case 'close': sel = null; cam.follow = null; break;
      case 'mini': mini = !mini; break;
      case 'follow': if (mapOpen) toggleMap(false); focus(u, W<H?23:14);mini=true;cine.override=true;
        chase=Pacific.still?null:u;cam.pitch=.18;cam.yaw=.53-u.hdg;break;
      case 'recall': goHome(u); break;
      case 'strike': if (!canOp(u)) { tip(u.isBase ? '跑道无法使用' : '飞行甲板无法使用'); break; } setMode({ type: 'strike', txt: '点选攻击目标（敌舰或基地）', map: true }); break;
      case 'scout': setMode({ type: 'scout', txt: '点选侦察方向', map: true }); break;
      case 'capm': u.capTarget = Math.max(0, u.capTarget - 3); break;
      case 'capp': u.capTarget = Math.min(27, u.capTarget + 3); break;
      case 'ord': { const e = cmdOrd(u); tip(e || '开始换装为' + (u.ordNext === 'torp' ? '航空鱼雷' : '陆用炸弹') + '，约需 ' + Math.round(u.ordUntil - S.T) + ' 分钟'); break; }
      case 'move': setMode({ type: 'move', txt: '点选目的地', map: true }); break;
      case 'smove': setMode({ type: 'smove', txt: '点选「' + u.name + '」的目的地', map: true }); break;
      case 'rejoin': u.detached = false; u.autoDet = false; u.dest = null; break;
      case 'spdm': case 'spdp': { const g = S.groups[u.grp]; g.spd = clamp(g.spd + (a === 'spdp' ? 5 : -5), 10, 30); break; }
      case 'dive': u.sub.sm = !u.sub.sm; break;
      case 'subatk': setMode({ type: 'subatk', txt: '点选鱼雷攻击目标', map: true }); break;
    }
    drawPanel(true);
  }

  /* ---------- 攻击编成对话框 ---------- */
  function strikeDlg(c, tg) {
    const kp = tg.isBase ? tg : tg.seen[P], d = dist(c, kp), nm = d / NMI, max = strikeRange(c) / NMI;
    let h = `<h2>攻击编成 · ${c.name}</h2><div class="note">目标：${tg.isBase ? '中途岛机场' : '敌' + CLS[tg.cls].n + (seenNow(tg, P) ? '' : '（' + Math.round(S.T - kp.t) + ' 分钟前的位置）')} · 距离 ${Math.round(nm)} 海里 · 方位 ${Math.round(brgDeg(c, kp))}°</div>`;
    let slow = 999, any = false;
    for (const k in c.air) {
      const pt = PT[k], a = c.air[k]; if (pt.role === 'S' || a.ready <= 0) continue;
      let def = pt.role === 'F' ? clamp(a.ready - 6, 0, 9) : a.ready, dis = '';
      if (pt.role === 'TB' && c.isCV && (c.ordNext || (tg.isBase && c.ord === 'torp'))) { def = 0; dis = c.ordNext ? '（换装中）' : '（鱼雷无法攻击陆上目标）'; }
      if (pt.role !== 'F' && def > 0) { slow = Math.min(slow, pt.spd); any = true; }
      h += `<div class="row"><span>${pt.n}${dis}</span><input type="range" min="0" max="${dis ? 0 : a.ready}" value="${def}" data-k="${k}"><output>${def}</output></div>`;
    }
    if (nm > max) h += `<div class="warnl">超出攻击半径（${Math.round(max)} 海里），需先接近目标。</div>`;
    else if (c.side === 'US' && c.isCV && nm > 160) h += '<div class="warnl">距离超过 160 海里：F4F 护航机与 TBD 鱼雷机燃油可能不足以返航。</div>';
    if (c.side === 'JP' && c.isCV && c.ord === 'land' && !tg.isBase) h += '<div class="warnl">舰攻挂的是陆用炸弹，只能水平轰炸，对舰命中率很低。</div>';
    if (any) h += `<div class="note">预计飞行 ${Math.round(d / (slow * KN))} 分钟。${c.isCV ? '甲板列队起飞期间，返航飞机无法降落。' : ''}</div>`;
    const others = c.isCV ? S.groups[c.grp].ships.filter(s => s.isCV && s !== c && canOp(s) && !s.pending.length && readyBombers(s) > 0) : [];
    if (others.length) h += `<label class="note" style="display:block;margin-top:8px"><input type="checkbox" id="dAll" checked> 同编队航母一同出击（${others.map(s => s.name).join('、')}，全部待命攻击机）</label>`;
    h += '<div class="acts"><button class="btn pri" id="dGo">出击</button><button class="btn" id="dNo">取消</button></div>';
    $('dlgCard').innerHTML = h; $('dlg').style.display = 'flex'; dlgOpen = true;
    $('dlgCard').querySelectorAll('input[type=range]').forEach(i => i.oninput = () => i.nextElementSibling.textContent = i.value);
    const close = () => { $('dlg').style.display = 'none'; dlgOpen = false; };
    $('dNo').onclick = close;
    $('dGo').onclick = () => {
      const comp = {}; $('dlgCard').querySelectorAll('input[type=range]').forEach(i => comp[i.dataset.k] = +i.value);
      const all = $('dAll') && $('dAll').checked, e = orderStrike(c, comp, tg); let n = e ? 0 : 1;
      if (all) for (const o of others) { const cc = fullComp(o, 6, 9); if (tg.isBase && o.ord === 'torp') for (const k in cc) if (PT[k].role === 'TB') cc[k] = 0; if (!orderStrike(o, cc, tg)) n++; }
      close(); tip(n ? `${n} 艘航母/基地开始准备攻击队，预计 ${fmtT(c.pending.length ? c.pending[0].at : S.T)} 起飞` : e, 3200); drawPanel(true);
    };
  }

  /* ---------- 海图 ---------- */
  function drawMap() {
    const cv = $('map'), ctx = cv.getContext('2d'), dpr = cv.width / W, T = S.T;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0a1a2b'; ctx.fillRect(0, 0, W, H);
    const step = 50 * NMI, a = m2w(0, 0), b = m2w(W, H); ctx.strokeStyle = 'rgba(232,220,192,.08)'; ctx.lineWidth = 1; ctx.fillStyle = 'rgba(232,220,192,.3)'; ctx.font = '10px ui-monospace,monospace';
    for (let x = Math.ceil(a.x / step) * step; x < b.x; x += step) { const [sx] = w2m(x, 0); ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke(); }
    for (let z = Math.ceil(a.z / step) * step; z < b.z; z += step) { const [, sy] = w2m(0, z); ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke(); }
    const [mx, my] = w2m(0, 0); ctx.strokeStyle = 'rgba(232,220,192,.14)'; ctx.setLineDash([3, 5]);
    for (const r of [100, 200, 300]) { ctx.beginPath(); ctx.arc(mx, my, r * NMI * mp.s, 0, 6.3); ctx.stroke(); ctx.fillText(r + ' 海里', mx + 4, my - r * NMI * mp.s + 12); }
    ctx.setLineDash([]);
    const colOf = s => s === 'US' ? '#6fb1f0' : '#ef6a55';
    const lab = (t, x, y, c) => { ctx.font = '600 11px system-ui,sans-serif'; ctx.fillStyle = 'rgba(7,17,28,.75)'; const w = ctx.measureText(t).width; ctx.fillRect(x + 7, y - 15, w + 6, 14); ctx.fillStyle = c; ctx.fillText(t, x + 10, y - 4); };
    /* 选中单位：攻击半径、航向 */
    if (sel && sel.side === P && !sel.isFlight && !sel.dead) {
      const [sx, sy] = w2m(sel.x, sel.z);
      if (sel.air) { ctx.strokeStyle = 'rgba(232,220,192,.5)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(sx, sy, strikeRange(sel) * mp.s, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(232,220,192,.6)'; ctx.font = '10px system-ui'; ctx.fillText('攻击半径 ' + Math.round(strikeRange(sel) / NMI) + ' 海里', sx - 40, sy - strikeRange(sel) * mp.s - 5); }
      if (!sel.isBase) { const g = S.groups[sel.grp], d = (g.solo || sel.detached) ? sel.dest : g.dest; if (d) { const [dx, dy] = w2m(d.x, d.z); ctx.strokeStyle = 'rgba(232,220,192,.7)'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(dx, dy); ctx.stroke(); ctx.strokeRect(dx - 4, dy - 4, 8, 8); } }
    }
    ctx.fillStyle = '#d9c79a'; ctx.beginPath(); ctx.arc(mx, my, 5, 0, 6.3); ctx.fill(); lab('中途岛 ' + Math.round(S.base.hp) + '%', mx, my, '#d9c79a');
    /* 飞行队 */
    for (const f of S.flights) {
      if (!shown(f)) continue; const [sx, sy] = w2m(f.x, f.z), c = colOf(f.side), big = f.mission === 'strike' || f.mission === 'scout';
      if (f.side === P && f.mission === 'strike' && f.state !== 'attack') { const k = f.target.isBase ? f.target : f.nav; if (k) { const [tx, ty] = w2m(k.x, k.z); ctx.strokeStyle = 'rgba(232,220,192,.18)'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); } }
      if (f.side === P && f.mission === 'scout' && f.wp && f.wp[0]) { const [tx, ty] = w2m(f.wp[0].x, f.wp[0].z); ctx.strokeStyle = 'rgba(232,220,192,.1)'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); }
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(f.hdg); ctx.fillStyle = c; ctx.globalAlpha = big ? 1 : .6; const r = big ? 6 : 4; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * .7, r); ctx.lineTo(-r * .7, r); ctx.closePath(); ctx.fill(); ctx.restore();
      if (f === sel) { ctx.strokeStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(sx, sy, 10, 0, 6.3); ctx.stroke(); }
      if ((big && mp.s > .035) || f === sel) { ctx.font = '10px system-ui'; ctx.fillStyle = c; ctx.fillText(PT[f.type].n + '×' + f.n, sx + 8, sy + 4); }
    }
    /* 舰艇与接触 */
    for (const s of S.ships) {
      if (s.isBase || (s.dead && T - s.sinkT > 30)) continue; const live = shown(s), k = live ? s : s.seen[P];
      if (!k || (!live && T - k.t > ghostAge())) continue;
      const [sx, sy] = w2m(k.x, k.z), c = colOf(s.side); ctx.globalAlpha = live ? 1 : Math.max(.35, 1 - (T - k.t) / 200);
      ctx.fillStyle = s.dead ? '#777' : c; ctx.strokeStyle = c;
      if (s.isCV) { ctx.save(); ctx.translate(sx, sy); ctx.rotate(s.hdg || 0); ctx.fillRect(-3.5, -8, 7, 16); ctx.restore(); }
      else if (s.cls === 'SS') { ctx.beginPath(); ctx.arc(sx, sy, 4, 0, 6.3); live && !(s.sub.sm) ? ctx.fill() : ctx.stroke(); }
      else { const r = s.cls === 'BB' ? 3.5 : s.cls === 'DD' ? 1.8 : 2.6; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.3); ctx.fill(); }
      if (s.fire > .5 && live) { ctx.fillStyle = '#f2b84b'; ctx.beginPath(); ctx.arc(sx + 5, sy - 6, 2.5, 0, 6.3); ctx.fill(); }
      if (s === sel) { ctx.strokeStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(sx, sy, 13, 0, 6.3); ctx.stroke(); }
      if (s.isCV || s.cls === 'SS' || s.cls === 'CA' && S.scn === 'pursuit' || s === sel || mp.s > .5) lab(s.name + (live ? '' : ' ?' + (T - k.t > 90 ? Math.round((T - k.t) / 60) + 'h' : Math.round(T - k.t) + '′')) + (s.dead ? ' ✕' : ''), sx, sy, c);
      ctx.globalAlpha = 1;
    }
    for (const t of S.torps) { if (t.side !== P && !seenNow(t.tg, P)) continue; const [sx, sy] = w2m(t.x, t.z); ctx.fillStyle = '#fff'; ctx.fillRect(sx - 1, sy - 1, 2, 2); }
    ctx.fillStyle = 'rgba(232,220,192,.7)'; ctx.font = '10px system-ui'; const bar = 100 * NMI * mp.s; ctx.fillRect(12, H - 16, bar, 2); ctx.fillText('100 海里', 12, H - 22); ctx.fillText('北 ↑', W - 40, H - 14);
  }
  function toggleMap(on) {
    mapOpen = on == null ? !mapOpen : on; $('map').style.display = mapOpen ? 'block' : 'none'; $('bMap').classList.toggle('on', mapOpen); $('bMap').textContent = mapOpen ? '3D' : '海图';
    if (mapOpen && sel && shown(sel)) { mp.x = sel.x; mp.z = sel.z; }
    mini = mapOpen; drawPanel(true);
    if (!mapOpen && sel && shown(sel)) focus(sel);
  }

  /* ---------- 手势 ---------- */
  function gestures(el, h) {
    const pts = new Map(); let moved = 0, t0 = 0, lastD = 0, lastC = null;
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (_) { } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { moved = 0; t0 = performance.now(); } lastD = 0; lastTouch = performance.now(); });
    el.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; lastTouch = performance.now();
      if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 7) h.drag(dx, dy, e); }
      else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (lastD) { h.pinch(d / lastD, c); h.pan(c.x - lastC.x, c.y - lastC.y); } lastD = d; lastC = c; moved = 99; }
    });
    const up = e => { if (!pts.has(e.pointerId)) return; const single = pts.size === 1; pts.delete(e.pointerId); lastD = 0; if (single && moved <= 7 && performance.now() - t0 < 600 && e.type === 'pointerup') h.tap(e.clientX, e.clientY); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture',up);
    Island.cancel(()=>{pts.clear();lastD=0;lastC=null;panelHold=false});
    el.addEventListener('wheel', e => { e.preventDefault(); lastTouch = performance.now(); h.pinch(e.deltaY > 0 ? .87 : 1.15, { x: e.clientX, y: e.clientY }); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function pan3D(dx, dy) { const k = cam.dist * .0017; cam.follow = null; cam.x -= Math.cos(cam.yaw) * dx * k + Math.sin(cam.yaw) * dy * k; cam.z -= -Math.sin(cam.yaw) * dx * k + Math.cos(cam.yaw) * dy * k; }

  /* ---------- HUD ---------- */
  function hud() {
    $('clk').textContent = fmtT(S.T).replace(/^\d+日 /, ''); const dl = '1942 年 6 月 ' + (S.day0 + Math.floor(S.T / 1440)) + ' 日' + (isNight(S.T) ? ' · 夜' : ''); if (dl !== hud.d) { hud.d = dl; $('date').textContent = dl; }
    let h = '';
    for (const side of [P, foeOf(P)]) {
      h += `<span class="${side}">${side === 'US' ? '美' : '日'}`;
      for (const s of (S.key ? S.key[side] : S.ships.filter(q => q.side === side && q.isCV))) { const known = side === P || s.ever[P] || s.dead; h += `<i class="${s.dead ? 'x' : (known && s.fire > .5) || (known && s.deckOut) ? 'f' : ''}"></i>`; }
      h += '</span>';
    }
    if (h !== hud.k) { hud.k = h; $('cv').innerHTML = h; }
  }
  UI.msg = m => {
    const box = $('toasts'), d = document.createElement('div'); d.className = 'toast l' + m.lvl; d.innerHTML = '<time>' + fmtT(m.t) + '</time>' + m.text;
    d.onclick = () => { jump(m); d.remove(); }; box.appendChild(d); if (started) { if (/攻击队起飞/.test(m.text)) SFX.launch(); else SFX.alert(m.lvl); } while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => d.remove(), m.lvl >= 3 ? 11000 : 7000);
  };
  function jump(m) { if (m.x == null) return; if (mapOpen) { mp.x = m.x; mp.z = m.z; } else { cam.follow = null; cam.x = m.x; cam.z = m.z; cam.dist = Math.min(cam.dist, 260); } }
  function chronicle(host){
    host.querySelector('.chronicle')?.remove();
    const events=S.msgs.filter(m=>m.side==null||m.side===P);
    const frame=document.createElement('div');frame.className='chronicle';
    const label=document.createElement('strong'),line=document.createElement('p');
    const slider=document.createElement('input');slider.type='range';slider.setAttribute('aria-label','本局时间轴');
    slider.min=0;slider.max=events.length+1;slider.value=slider.max;
    const draw=()=>{
      const i=Number(slider.value),event=events[i-1];
      label.textContent='本局回顾　'+fmtT(event?event.t:i?S.T:openingTime);
      line.textContent=event?event.text:i?(S.over?'本局结束。拖动时间轴回看这次航程。':'记录到此刻。拖动时间轴回看较早的消息。'):'船队启航。';
    };
    slider.oninput=draw;draw();frame.append(label,slider,line);
    host.querySelector('h2')?.after(frame);
    if(!frame.isConnected)host.prepend(frame);
  }
  let openingTime=0;
  function showLog() {
    chronicle($('log').querySelector('.card'));
    const l = $('loglist'); l.innerHTML = '';
    S.msgs.filter(m => m.side == null || m.side === P).slice(-80).reverse().forEach(m => { const d = document.createElement('div'); d.innerHTML = '<time>' + fmtT(m.t) + '</time>' + m.text; d.onclick = () => { $('log').style.display = 'none'; jump(m); }; l.appendChild(d); });
    $('log').style.display = 'flex';
  }
  function showEnd() {
    if(SND.on)Chapters.theme(SND.ctx,SND.master,'ocean',true);
    $('brief').hidden=true;
    const r = S.result, me = P === 'US' ? r.us : r.jp, foe = P === 'US' ? r.jp : r.us, names = t => t.ships.length ? t.ships.map(s => s.name).join('、') : '无';
    const meN = P === 'US' ? '美方' : '日方', foeN = P === 'US' ? '日方' : '美方', pur = S.scn === 'pursuit';
    const yk = pur && S.ships.find(q => q.name === '约克城');
    $('endCard').innerHTML = `<div class="note">战斗结束 · 6 月 ${pur ? '' : '4 日 '}${fmtT(S.T)}${pur ? ' · 评级以史实结果为基准' : ''}</div><div class="grade">${r.grade}</div>
<table class="res"><tr><th></th><th>${meN}（你）</th><th>${foeN}</th><th>史实（美 / 日）</th></tr>
${pur ? `<tr><td>约克城</td><td colspan="2">${yk.dead ? '沉没' : '保住了（完好度 ' + Math.round(yk.hp / yk.maxHp * 100) + '%）'}</td><td>6 日 13:36 被伊-168 雷击，7 日晨沉没</td></tr>` : `<tr><td>航母损失</td><td>${me.ships.filter(s => s.isCV).length}</td><td>${foe.ships.filter(s => s.isCV).length}</td><td>1 / 4</td></tr>`}
<tr><td>损失舰艇</td><td>${names(me)}</td><td>${names(foe)}</td><td>${pur ? '约克城、哈曼 / 三隈（最上、朝潮、荒潮受创；谷风躲过所有炸弹）' : '约克城、哈曼 / 赤城、加贺、苍龙、飞龙、三隈'}</td></tr>
<tr><td>飞机损失</td><td>${me.ac}</td><td>${foe.ac}</td><td>${pur ? '数架 / —' : '约 150 / 约 250'}</td></tr>
<tr><td>中途岛机场</td><td colspan="2">${Math.round(S.base.hp)}%${S.base.hp < 35 ? '（瘫痪）' : ''}</td><td>受创但仍可使用</td></tr></table>
<div class="note">${pur ? '史实中，第 16 特混舰队 5 日下午追击“燃烧的航母”扑空，58 架 SBD 只找到谷风且无一命中；6 日三波共 81 架次 SBD 击沉三隈、重创最上。同日 13:36 伊-168 穿过五艘驱逐舰的警戒圈，四枚鱼雷击沉哈曼、击中约克城。</div><div class="note" style="display:none">' : ''}史实中，美军俯冲轰炸机在 10:22–10:26 的五分钟内击中赤城、加贺、苍龙——三舰机库里都停满了正在换装、加满油的飞机。飞龙随后两次反击重创约克城，自己在 17:03 被击中。</div>
<div class="acts"><button class="btn pri" id="again">再战一局</button><button class="btn" id="endLog">查看战报</button></div>`;
    chronicle($('endCard'));
    $('end').style.display = 'flex'; $('again').onclick = () => { $('end').style.display = 'none'; $('start').style.display = 'flex'; started = false; };
    $('endLog').onclick = showLog;
  }

  /* ---------- 开始 / 主循环 ---------- */
  function start(side) { Island.start();
    chase=null;mini=false;dollyStart=performance.now();
    sndInit();if(SND.on)Chapters.theme(SND.ctx,SND.master,'ocean');
    for (const [u, v] of views) dropView(u, v);
    $('toasts').innerHTML = ''; fallers = []; pLife.fill(0);
    P = side; newGame(side, SCN); openingTime=S.T;sel = null; mode = null; setMode(null); mapOpen = true; toggleMap(false);
    const flag = S.flag ? S.flag[P] : S.ships.find(s => s.side === P && s.isCV); cam.dist = 105; cam.yaw = P === 'US' ? 2.4 : -.9; cam.pitch = .33; select(flag);
    mp.x = -300; mp.z = -2800; mp.s = Math.min(W, H) / 9500; if (SCN === 'pursuit') { mp.x = -800; mp.z = -1500; }
    setSpeed(1); cine.active = false; cine.override = false; $('start').style.display = 'none'; started = true;
    $('brief').hidden=false;$('brief').open=true;
    $('briefText').textContent=SCN === 'pursuit' ? (P === 'US' ? '西面有两艘受伤的重巡在逃；约克城在东北方被拖带，小心潜艇。夜间无法出击，可用 40× 快进' : '三隈、最上只能以 14 节西撤（可让三隈单舰脱队）。伊-168 去东北方猎杀约克城，她正以 3 节向东漂') : (P === 'US' ? '等待 PBY 的接触报告，然后在海图上点选敌航母发动攻击' : '第一波正飞往中途岛。派出侦察机，留意东北方向');
  }
  function setSpeed(v) { speed = v; document.querySelectorAll('#spd button').forEach(b => b.classList.toggle('on', +b.dataset.s === v)); }
  function cycle(dir) {
    const list = S.ships.filter(s => s.side === P && !s.dead && (s.isCV || s.isBase || s.cls === 'SS' || (S.scn === 'pursuit' && (s.cls === 'CA' && s.side === 'JP' || S.groups[s.grp] && S.groups[s.grp].solo)))).concat(S.flights.filter(f => f.side === P && (f.mission === 'strike' || f.mission === 'scout')));
    if (!list.length) return; let i = list.indexOf(sel); i = (i + dir + list.length) % list.length; if (mapOpen) { mp.x = list[i].x; mp.z = list[i].z; } select(list[i]);
  }
  let coast,flightShow;
  let last = 0, uiAt = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dtR = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if(flightShow(dtR)||coast(dtR,!started))return;skin.userData.propAngle.value=Pacific.still?0:now*.024;
    if (!S) { renderer.render(scene, camera); return; }
    if (started && !S.over) {
      let att = null;
      for (const f of S.flights) if (f.state === 'attack' && f.atk) { const tg = f.atk.tgt, d = Math.hypot(tg.x - f.x, tg.z - f.z); if (d < 130 && (f.side === P || tg.side === P || seenNow(f, P))) { att = tg; break; } }
      if (att) { cine.idle = 0; if (!cine.active) { cine.active = true; if (cine.on && !chase && !mapOpen && !mode && !dlgOpen && now - lastTouch > 3500 && shown(att)) { focus(att, 85); cam.pitch = .32; cam.yaw = Math.PI / 2 - att.hdg + .5; } } }
      else if (cine.active) { cine.idle += dtR; if (cine.idle > 1.5) { cine.active = false; cine.override = false; } }
      const slow = cine.on && cine.active && !cine.override && speed > .15; $('cine').style.display = slow ? 'block' : 'none';
      let g = dtR * (dlgOpen ? 0 : slow ? .15 : speed); while (g > 1e-6) { const st = Math.min(g, .2); step(st); g -= st; }
    }
    if (started && S.over && !S.endShown) { S.endShown = true; showEnd(); }
    lighting(S.T); updCamera(dtR); sync(dtR, now); updParticles(dtR);
    sky.material.uniforms.time.value=ocean.material.uniforms.time.value=Pacific.still?0:now/1000;
    if(!mapOpen&&Island.draw(now,dlgOpen)){reflectHulls();renderer.render(scene, camera)}
    sndFrame();
    if (mapOpen) drawMap();
    if (now > uiAt) { uiAt = now + 300; hud(); drawPanel(); const hh = $('hud').offsetHeight; $('toasts').style.top = (hh + 2) + 'px'; $('cine').style.top = (hh + 2) + 'px'; }
  }

  function boot() {
    init3D();
    if(!renderer)return;
    for(const event of ['pointerdown','wheel'])$('c3d').addEventListener(event,()=>{dollyStart=-Infinity;chase=null},{passive:true});
    gestures($('c3d'), {
      drag: (dx, dy, e) => { if (e.buttons & 2 || e.shiftKey) pan3D(dx, dy); else { cam.yaw -= dx * .006; cam.pitch = clamp(cam.pitch + dy * .005, .04, 1.52); } },
      pinch: f => { cam.dist = clamp(cam.dist / f, cam.follow?.isFlight?7:25, 9000); }, pan: pan3D,
      tap: (x, y) => { if (!started) return; handleTap(pick3D(x, y), seaAt(x, y)); }
    });
    gestures($('map'), {
      drag: (dx, dy) => { mp.x -= dx / mp.s; mp.z -= dy / mp.s; }, pan: (dx, dy) => { mp.x -= dx / mp.s; mp.z -= dy / mp.s; },
      pinch: (f, c) => { const a = m2w(c.x, c.y); mp.s = clamp(mp.s * f, .012, 2.5); const b = m2w(c.x, c.y); mp.x += a.x - b.x; mp.z += a.z - b.z; },
      tap: (x, y) => { if (!started) return; handleTap(pickMap(x, y), m2w(x, y)); }
    });
    const pn = $('panel');
    pn.addEventListener('pointercancel',()=>panelHold=false);pn.addEventListener('pointerdown', () => panelHold = true); window.addEventListener('pointerup', () => setTimeout(() => panelHold = false, 60)); window.addEventListener('pointercancel', () => panelHold = false);
    pn.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) panelAct(b.dataset.a); });
    $('spd').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setSpeed(+b.dataset.s); if (cine.active) cine.override = true; });
    $('bMap').onclick = () => toggleMap(); $('bLog').onclick = showLog; $('logX').onclick = () => $('log').style.display = 'none';
    $('bCine').onclick = () => { cine.on = !cine.on; $('bCine').classList.toggle('on', cine.on); tip(cine.on ? '战斗镜头：开（交战时自动慢放）' : '战斗镜头：关'); };
    $('modeX').onclick = () => setMode(null);
    $('bSnd').onclick = sndToggle; $('bSnd').classList.toggle('on', SND.on); $('bSnd').textContent = SND.on ? '音效' : '静音';
    document.addEventListener('click', e => { if (e.target.closest('button')) { sndInit(); SFX.click(); } }, true);
    document.addEventListener('visibilitychange', () => { if (SND.ctx) { if (document.hidden) SND.ctx.suspend().catch(() => { }); else if (started) SND.ctx.resume().catch(() => { }); } });
    $('bPrev').onclick = () => started && cycle(-1); $('bNext').onclick = () => started && cycle(1);
    $('bFleet').onclick = () => { if (!started) return; const f = (S.flag && !S.flag[P].dead) ? S.flag[P] : S.ships.find(s => s.side === P && (s.isCV || s.cls === 'CA') && !s.dead && !s.derelict); if (f) { select(f); cam.dist = 420; if (mapOpen) { mp.x = f.x; mp.z = f.z; } } };
    document.querySelectorAll('.side').forEach(b => b.onclick = () => start(b.dataset.side));
    const scnTxt = {
      midway: ['6 月 4 日 04:30', '太平洋战争的转折点。四艘日本航母对三艘美国航母，胜负取决于谁先发现对方、谁的甲板上正停着加满油挂好弹的飞机。', '企业 · 大黄蜂 · 约克城', '第 16 / 17 特混舰队 + 中途岛基地 + 潜艇鹦鹉螺号。你有雷达和破译的情报，但鱼雷机老旧、协同很差。', '赤城 · 加贺 · 苍龙 · 飞龙', '第一机动部队 + 潜艇伊-168。飞行员精锐，但没有雷达，索敌薄弱，第一波正飞往中途岛。'],
      pursuit: ['6 月 5 日 04:30 — 6 日 20:00', '四艘日本航母已被击毁，山本下令撤退。相撞受伤的三隈、最上正以 14 节向西逃；东北方，重伤的约克城被拖船缓缓拖向珍珠港，一艘日本潜艇正在找她。', '企业 · 大黄蜂 · 约克城救援队', '追上并击沉西撤的日本巡洋舰，同时保住约克城。另有中途岛基地与潜艇坦博尔号。别被“燃烧的航母”报告带偏。', '三隈 · 最上 · 伊-168', '没有一架飞机。带着伤舰逃出美军舰载机的攻击半径，或者丢下最上；再用伊-168 潜过驱逐舰警戒圈，击沉约克城。']
    };
    const setScn = k => { SCN = k; document.querySelectorAll('#scn button').forEach(b => b.classList.toggle('on', b.dataset.scn === k)); const t = scnTxt[k]; $('scnSub').textContent = 'BATTLE OF MIDWAY — ' + t[0]; $('scnP').textContent = t[1]; const sd = document.querySelectorAll('.side'); sd[0].querySelector('span').textContent = t[2]; sd[0].querySelector('small').textContent = t[3]; sd[1].querySelector('span').textContent = t[4]; sd[1].querySelector('small').textContent = t[5]; };
    document.querySelectorAll('#scn button').forEach(b => b.onclick = () => setScn(b.dataset.scn)); setScn('midway');
    window.addEventListener('keydown', e => { if (!started) return; if (e.key === 'm') toggleMap(); if (e.key === ' ') { setSpeed(speed ? 0 : 1); e.preventDefault(); } if (e.key === 'Escape') setMode(null); });
    /* 标题画面背景：黎明前的海面 */
    newGame('US'); S.over = true; P = 'US'; cam.x = S.groups.TF16.x; cam.z = S.groups.TF16.z; cam.dist = 300; cam.pitch = .2;
    requestAnimationFrame(frame);
    window.__mw = { SND, cam, start, w2m, mp, get S() { return S; }, toggleMap, select, setSpeed, strikeDlg, handleTap, cine };
  }
  boot();
})();
