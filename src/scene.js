import * as THREE from 'three';

const DENSITY = { Light: 1800, Full: 3400, Lush: 5600 };

/**
 * Builds the whole particle-universe scene inside `mount` and draws the cursor trail on `trail`.
 * `api` connects it to React:
 *   props()      -> { density, rotationSpeed, cursorTrail }
 *   state()      -> current UI state { gift, hintGone, novaText, ... }
 *   set(partial) -> merge into UI state
 *   novaSound(power)
 * Returns { buildTree, reset, dispose }.
 */
export function createScene(mount, trail, api) {
  let alive = true, raf = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  if (fine) mount.style.cursor = 'none';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = window.innerWidth, H = window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr); renderer.setSize(W, H); renderer.setClearColor(0x02040b, 1);
  mount.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);

  const U = { uTime: { value: 0 }, uPR: { value: dpr }, uMotion: { value: reduce ? 0.25 : 1 } };
  const add = (o) => (scene.add(o), o);

  // Nebula + sky gradient
  const neb = new THREE.Mesh(new THREE.PlaneGeometry(300, 160), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime },
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=.5; } return v; }
      void main(){
        vec2 uv=vUv; vec2 p=uv*vec2(5.,2.7);
        float t=uTime*.012;
        float c1=fbm(p+vec2(t,-t*.6)+fbm(p*1.4-t)*1.2);
        float c2=fbm(p*1.7+vec2(-t*.8,t*.4)+3.1);
        vec3 base=mix(vec3(.008,.016,.045), vec3(.035,.06,.14), smoothstep(.0,.75,uv.y)*.6 + (1.-length((uv-vec2(.5,.55))*vec2(1.,1.8)))*.5);
        vec3 col=base;
        col+=vec3(.10,.08,.26)*smoothstep(.5,.95,c1)*.55*smoothstep(.15,.6,uv.y);
        col+=vec3(.05,.14,.22)*smoothstep(.55,.95,c2)*.45;
        col+=vec3(.20,.12,.06)*smoothstep(.62,.95,c1*c2*1.6)*.25;
        float v=length((uv-.5)*vec2(1.,1.6)); col*=1.-smoothstep(.35,.8,v)*.55;
        gl_FragColor=vec4(col,1.);
      }`
  }));
  neb.position.z = -92; neb.renderOrder = -10; add(neb);

  // Background star layers
  const starVS = `attribute float aSize; attribute float aSeed; attribute vec3 aColor;
    uniform float uTime,uPR,uMotion; varying vec3 vColor; varying float vA;
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
      float sp=.3+aSeed*2.4; float tw=.5+.5*sin(uTime*sp*uMotion+aSeed*91.);
      vA=mix(1.,tw,.35+.65*fract(aSeed*7.3))*(.35+.65*fract(aSeed*13.7));
      vColor=aColor; gl_PointSize=aSize*uPR; }`;
  const starFS = `varying vec3 vColor; varying float vA;
    void main(){ float r=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,r); a*=a; gl_FragColor=vec4(vColor,a*vA); }`;
  const layers = [];
  const makeLayer = (count, z, sMin, sMax, par) => {
    const d = 13 + Math.abs(z), hh = 0.42 * d * 1.35, hw = 0.95 * d * 1.35;
    const p = new Float32Array(count * 3), s = new Float32Array(count), sd = new Float32Array(count), c = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() * 2 - 1) * hw; p[i * 3 + 1] = (Math.random() * 2 - 1) * hh; p[i * 3 + 2] = z + (Math.random() - .5) * 6;
      s[i] = sMin + Math.pow(Math.random(), 3) * (sMax - sMin); sd[i] = Math.random();
      const k = Math.random(); const col = k < .6 ? [.85, .9, 1] : k < .85 ? [1, .95, .85] : [1, .85, .62];
      c.set(col, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(s, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1)); g.setAttribute('aColor', new THREE.BufferAttribute(c, 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: starVS, fragmentShader: starFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.userData.par = par; layers.push(pts); add(pts);
  };
  const mob = Math.min(W, H) < 600 ? 0.6 : 1;
  makeLayer(Math.round(2800 * mob), -75, 1, 2.6, 1.2);
  makeLayer(Math.round(1300 * mob), -45, 1.2, 3.4, 2.4);
  makeLayer(Math.round(380 * mob), -20, 1.6, 4.4, 4);

  // Floating dust
  {
    const n = Math.round(520 * mob);
    const p = new Float32Array(n * 3), s = new Float32Array(n), sd = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([(Math.random() * 2 - 1) * 13, (Math.random() * 2 - 1) * 8, -12 + Math.random() * 18], i * 3); s[i] = 1.2 + Math.random() * 3; sd[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSize; attribute float aSeed; uniform float uTime,uPR,uMotion; varying float vA;
        void main(){ float sp=.5+aSeed; vec3 p=position;
          p+=vec3(.12,.32,0.)*uTime*uMotion*sp; p.x+=sin(uTime*.4+aSeed*20.)*.4;
          p.y=mod(p.y+8.,16.)-8.; p.x=mod(p.x+13.,26.)-13.;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          vA=(.15+.4*fract(aSeed*17.))*smoothstep(8.,6.,abs(p.y))*(.6+.4*sin(uTime*1.3+aSeed*50.));
          gl_PointSize=aSize*uPR*(14./-mv.z); }`,
      fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5); float a=exp(-r*r*28.); gl_FragColor=vec4(1.,.88,.66,a*vA); }`
    })));
  }

  // Shooting stars
  const shootGeo = new THREE.PlaneGeometry(1, 1); shootGeo.translate(-0.5, 0, 0);
  const shooters = [0, 1].map(() => {
    const m = new THREE.Mesh(shootGeo, new THREE.ShaderMaterial({
      uniforms: { uLife: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uLife; void main(){ float w=1.-abs(vUv.y-.5)*2.; float a=pow(vUv.x,2.6)*w*w*uLife; a+=exp(-pow((1.-vUv.x)*40.,2.))*w*uLife; gl_FragColor=vec4(1.,.93,.8,a); }`
    }));
    m.visible = false; m.userData = { t: 0, dur: 1, vx: 0, vy: 0 }; add(m); return m;
  });
  let nextShoot = 3 + Math.random() * 4;
  const spawnShoot = () => {
    const m = shooters.find(s => !s.visible); if (!m) return;
    const dir = Math.random() < .5 ? -1 : 1, ang = (0.32 + Math.random() * 0.3);
    const speed = 38 + Math.random() * 18;
    m.position.set(-dir * (10 + Math.random() * 40), 12 + Math.random() * 18, -50 - Math.random() * 10);
    m.userData = { t: 0, dur: 1.1 + Math.random() * .6, vx: dir * Math.cos(ang) * speed, vy: -Math.sin(ang) * speed };
    m.rotation.z = Math.atan2(m.userData.vy, m.userData.vx);
    m.scale.set(9 + Math.random() * 6, 0.09, 1); m.visible = true;
  };

  // Tree
  const tilt = new THREE.Group(), spin = new THREE.Group();
  tilt.add(spin); add(tilt);
  const TU = {
    uTime: U.uTime, uPR: U.uPR, uMotion: U.uMotion, uReveal: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) }, uMouseOn: { value: 0 }, uAspect: { value: W / H }, uCamDist: { value: 13 },
    uExplode: { value: 0 }, uGalaxy: { value: 0 }, uGalT: { value: 0 }, uPower: { value: 1 }, uCharge: { value: 0 }, uFlash: { value: 0 }, uGalScale: { value: 1 }, uTop: { value: new THREE.Vector3(0, 3.07, 0) }
  };
  const treeMat = new THREE.ShaderMaterial({
    uniforms: TU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize; attribute float aSeed; attribute float aH; attribute float aFlare; attribute vec3 aColor; attribute vec3 aGal; attribute vec3 aDir;
      uniform float uTime,uPR,uMotion,uReveal,uMouseOn,uAspect,uCamDist,uExplode,uGalaxy,uGalT,uPower,uCharge,uFlash,uGalScale; uniform vec2 uMouse; uniform vec3 uTop;
      varying vec3 vColor; varying float vA; varying float vFlare; varying float vBoost;
      void main(){
        vec3 p=position+vec3(sin(uTime*.7+aSeed*30.),sin(uTime*.5+aSeed*17.),cos(uTime*.6+aSeed*23.))*.03*uMotion;
        p+=(uTop-p)*uCharge*.1*(.4+aSeed)+vec3(sin(uTime*37.+aSeed*90.),cos(uTime*41.+aSeed*70.),sin(uTime*33.+aSeed*50.))*.035*uCharge;
        p=mix(p,position+aDir*(3.+aSeed*8.)*uPower,uExplode);
        float gr=length(aGal.xz); float ga=uGalT*1.1/(.5+gr);
        vec3 gq=vec3(aGal.x*cos(ga)-aGal.z*sin(ga),aGal.y,aGal.x*sin(ga)+aGal.z*cos(ga))*uGalScale+vec3(0.,.4*uGalScale,0.);
        p=mix(p,gq,uGalaxy);
        float sa=uGalaxy*(1.-uGalaxy)*5.; p.xz=mat2(cos(sa),-sin(sa),sin(sa),cos(sa))*p.xz;
        vec4 mv=modelViewMatrix*vec4(p,1.); vec4 clip=projectionMatrix*mv;
        vec2 ndc=clip.xy/clip.w; vec2 d=uMouse-ndc; vec2 da=d; da.x*=uAspect;
        float infl=smoothstep(.32,0.,length(da))*uMouseOn;
        clip.xy+=d*infl*.14*clip.w;
        gl_Position=clip;
        float rv=smoothstep(aH,aH+.14,uReveal);
        float tw=.62+.38*sin(uTime*(.6+aSeed*2.4)*uMotion+aSeed*40.);
        float df=mix(1.,.38,smoothstep(uCamDist-1.8,uCamDist+2.6,-mv.z));
        vA=tw*rv*df; vBoost=infl; vFlare=aFlare*(1.-uGalaxy*.6); vColor=mix(aColor,mix(vec3(1.,.92,.78),vec3(.72,.8,1.),smoothstep(.6,3.6,gr)),uGalaxy*.55); vA*=1.+uCharge*.8+uFlash*1.4;
        float pop=1.+(1.-rv)*rv*3.;
        gl_PointSize=aSize*uPR*(28./-mv.z)*(1.+infl*.9)*pop; if(-mv.z<.8) gl_PointSize=0.;
      }`,
    fragmentShader: `varying vec3 vColor; varying float vA; varying float vFlare; varying float vBoost;
      void main(){ vec2 p=gl_PointCoord-.5; float r=length(p);
        float core=exp(-r*r*150.); float halo=exp(-r*r*20.)*.32;
        float sx=exp(-abs(p.y)*80.)*smoothstep(.5,0.,abs(p.x)); float sy=exp(-abs(p.x)*80.)*smoothstep(.5,0.,abs(p.y));
        float a=(core*1.5+halo+(sx+sy)*vFlare)*vA*(1.+vBoost*1.8);
        vec3 c=mix(vColor,vec3(1.,.98,.94),min(1.,core*.55+vBoost*.35));
        gl_FragColor=vec4(c,a); }`
  });
  const treePts = new THREE.Points(new THREE.BufferGeometry(), treeMat); spin.add(treePts);
  const TH = 6.2, BASE = -3.25, R = 2.5;
  const radiusAt = (h) => { const tier = 1 - ((h * 5.2) % 1); return R * Math.pow(1 - h, 0.95) * (0.8 + 0.2 * tier); };
  const pal = [[1, .80, .45], [1, .95, .86], [.95, .86, .66], [1, .68, .34], [.62, .86, .66]], pw = [.34, .27, .21, .1, .08];
  const pick = () => { let r = Math.random(); for (let i = 0; i < pw.length; i++) { if ((r -= pw[i]) < 0) return pal[i]; } return pal[0]; };
  const novaAttrs = (p) => {
    const n = p.length / 3, gal = new Float32Array(n * 3), dir = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1] - 3.07, z = p[i * 3 + 2];
      const dx = x * .5 + Math.random() * 2 - 1, dy = y * .12 + Math.random() * 2 - 1, dz = (z * .5 + Math.random() * 2 - 1) * .6, L = Math.hypot(dx, dy, dz) || 1;
      dir.set([dx / L, dy / L, dz / L], i * 3);
      if (Math.random() < .14) { const r = Math.pow(Math.random(), 1.5) * .7, a = Math.random() * 6.283; gal.set([Math.cos(a) * r, (Math.random() * 2 - 1) * .35 * (1 - r / .8), Math.sin(a) * r], i * 3); }
      else {
        const arm = Math.floor(Math.random() * 3), r = .4 + Math.pow(Math.random(), .8) * 3.8;
        const a = arm * 2.094 + r * 1.25 + (Math.random() + Math.random() + Math.random() - 1.5) * .45 * (1.2 - r / 5);
        gal.set([Math.cos(a) * r + (Math.random() - .5) * .15, (Math.random() - .5) * .18 * (1 - r / 5), Math.sin(a) * r + (Math.random() - .5) * .15], i * 3);
      }
    }
    return { gal, dir };
  };
  const buildTree = () => {
    const N = DENSITY[api.props().density ?? 'Full'] || 3400;
    const p = new Float32Array(N * 3), c = new Float32Array(N * 3), s = new Float32Array(N), sd = new Float32Array(N), hh = new Float32Array(N), fl = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const t = Math.random(); let h, r, a, col = pick(), size = 1.6 + Math.pow(Math.random(), 2.6) * 3.6, flare = 0;
      if (t < .15) { h = Math.random(); a = h * Math.PI * 13 + (i % 2) * Math.PI; r = radiusAt(h) * (0.98 + Math.random() * .06); col = pal[1]; size = 1.4 + Math.random() * 1.8; }
      else if (t < .2) { h = Math.random() * 1.02; r = radiusAt(Math.min(h, 1)) * (1.08 + Math.random() * .45) + .15; a = Math.random() * 6.283; size *= .7; }
      else if (t < .235) { h = 0; const q = Math.pow(Math.random(), .7); r = q * R * 1.35; a = Math.random() * 6.283; size = 1.2 + Math.random() * 2; col = Math.random() < .5 ? pal[2] : pal[0]; }
      else {
        h = 1 - Math.sqrt(Math.random()); r = radiusAt(h) * Math.pow(Math.random(), .38); a = Math.random() * 6.283;
        if (Math.random() < .05) { flare = .7 + Math.random() * .4; size = 10 + Math.random() * 12; col = Math.random() < .6 ? pal[0] : pal[1]; }
      }
      const y = t >= .2 && t < .235 ? BASE - .15 + (Math.random() - .5) * .12 : BASE + h * TH;
      p.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); c.set(col, i * 3);
      s[i] = size; sd[i] = Math.random(); hh[i] = Math.min(h, 1) * .95; fl[i] = flare;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    g.setAttribute('aH', new THREE.BufferAttribute(hh, 1)); g.setAttribute('aFlare', new THREE.BufferAttribute(fl, 1));
    const na = novaAttrs(p); g.setAttribute('aGal', new THREE.BufferAttribute(na.gal, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(na.dir, 3));
    treePts.geometry.dispose(); treePts.geometry = g;
  };
  buildTree();

  // Gifts
  const GIFTS = [
    { a: .5, r: 2.15, w: .82, h: .6, d: .82, col: [.96, .86, .66], rib: [1, .8, .45] },
    { a: 1.75, r: 2.4, w: .58, h: .5, d: .58, col: [.62, .86, .66], rib: [1, .95, .86] },
    { a: 3.0, r: 2.05, w: .95, h: .52, d: .7, col: [1, .66, .52], rib: [1, .92, .75] },
    { a: 4.2, r: 2.35, w: .55, h: .72, d: .55, col: [1, .95, .86], rib: [1, .78, .42] },
    { a: 5.3, r: 2.1, w: .74, h: .46, d: .74, col: [1, .8, .45], rib: [1, .97, .9] },
  ];
  const gp = [], gc = [], gs = [], gsd = [], gh = [], gf = [], gi = [];
  GIFTS.forEach((g, k) => {
    const ry = Math.random() * Math.PI, cy = Math.cos(ry), sy = Math.sin(ry);
    const ox = Math.cos(g.a) * g.r, oz = Math.sin(g.a) * g.r, oy = BASE - .12;
    g.c = new THREE.Vector3(ox, oy + g.h / 2, oz);
    const push = (x, y, z, col, size, fl = 0) => { gp.push(ox + x * cy - z * sy, oy + y, oz + x * sy + z * cy); gc.push(...col); gs.push(size); gsd.push(Math.random()); gh.push(.96); gf.push(fl); gi.push(k); };
    const hw = g.w / 2, hd = g.d / 2, h = g.h;
    const C = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (let e = 0; e < 4; e++) {
      const A = C[e], B = C[(e + 1) % 4];
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t; push(x, 0, z, g.col, 2.2); push(x, h, z, g.col, 2.4); }
      for (let i = 1; i < 14; i++) push(A[0], h * i / 14, A[1], g.col, 2.2);
    }
    for (let i = 0; i < 70; i++) {
      const f = Math.floor(Math.random() * 5), u = Math.random() * 2 - 1, v = Math.random(); let x, y, z;
      if (f === 0) { x = u * hw; y = h; z = (v * 2 - 1) * hd; } else if (f === 1) { x = u * hw; y = v * h; z = hd; } else if (f === 2) { x = u * hw; y = v * h; z = -hd; } else if (f === 3) { x = hw; y = v * h; z = u * hd; } else { x = -hw; y = v * h; z = u * hd; }
      push(x, y, z, g.col, 1.3 + Math.random() * 1.4);
    }
    for (let i = 0; i <= 20; i++) { const t = i / 20 * 2 - 1; push(t * hw, h + .005, 0, g.rib, 2.6); push(0, h + .005, t * hd, g.rib, 2.6); }
    for (let i = 0; i <= 12; i++) { const y = h * i / 12; push(0, y, hd + .005, g.rib, 2.4); push(0, y, -hd - .005, g.rib, 2.4); push(hw + .005, y, 0, g.rib, 2.4); push(-hw - .005, y, 0, g.rib, 2.4); }
    const bs = Math.min(g.w, g.d) * .28;
    for (let i = 0; i < 22; i++) { const t = i / 22 * Math.PI * 2, lx = Math.cos(t) * bs * .5 + bs * .5, ly = Math.sin(t) * bs * .32 + bs * .32; push(lx, h + ly, 0, g.rib, 2.2); push(-lx, h + ly, 0, g.rib, 2.2); }
    push(0, h + .05, 0, [1, .97, .9], 11, 1);
  });
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('aColor', new THREE.Float32BufferAttribute(gc, 3));
  gg.setAttribute('aSize', new THREE.Float32BufferAttribute(gs, 1)); gg.setAttribute('aSeed', new THREE.Float32BufferAttribute(gsd, 1));
  gg.setAttribute('aH', new THREE.Float32BufferAttribute(gh, 1)); gg.setAttribute('aFlare', new THREE.Float32BufferAttribute(gf, 1));
  gg.setAttribute('aGift', new THREE.Float32BufferAttribute(gi, 1));
  { const na = novaAttrs(gp); gg.setAttribute('aGal', new THREE.BufferAttribute(na.gal, 3)); gg.setAttribute('aDir', new THREE.BufferAttribute(na.dir, 3)); }
  const giftMat = new THREE.ShaderMaterial({
    uniforms: { ...TU, uHover: { value: -1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: treeMat.vertexShader.replace('attribute vec3 aColor;', 'attribute vec3 aColor; attribute float aGift; uniform float uHover;')
      .replace('vBoost=infl;', 'vBoost=infl*.5+(1.-step(.5,abs(aGift-uHover)))*(.6+.3*sin(uTime*4.));'),
    fragmentShader: treeMat.fragmentShader
  });
  spin.add(new THREE.Points(gg, giftMat));
  const gv = new THREE.Vector3();
  const pickGift = (px, py) => {
    let best = -1, bd = 1e9;
    GIFTS.forEach((g, i) => {
      gv.copy(g.c); spin.localToWorld(gv); gv.project(camera);
      const sx = (gv.x + 1) / 2 * W, sy = (1 - gv.y) / 2 * H, d = Math.hypot(sx - px, sy - py), rad = .8 * g.w * H / S.zoom + 8;
      if (d < rad && d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const pickStar = (px, py) => !!S.starScr && Math.hypot(px - S.starScr.x, py - S.starScr.y) < .7 * H / S.zoom + 16;

  // Billboards: tree aura, base glow, top star
  const bb = (w, h, frag, extra = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uReveal: TU.uReveal, ...extra }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: frag
    }));
    add(m); return m;
  };
  const aura = bb(11, 12, `varying vec2 vUv; uniform float uReveal; uniform float uTime;
    uniform float uFlash; void main(){ vec2 p=(vUv-vec2(.5,.45))*vec2(1.5,1.); float r=length(p); float e=smoothstep(.5,.3,abs(vUv.x-.5))*smoothstep(.5,.3,abs(vUv.y-.5)); float a=exp(-r*r*7.)*.13*e*min(uReveal,1.)*(1.+uFlash*5.)*(.9+.1*sin(uTime*.8)); gl_FragColor=vec4(1.,.72,.35,a); }`, { uFlash: TU.uFlash });
  aura.renderOrder = -1;
  const baseGlow = bb(9, 2.2, `varying vec2 vUv; uniform float uReveal;
    uniform float uGalaxy; void main(){ vec2 p=(vUv-.5)*vec2(1.,3.6); float r=length(p); float e=smoothstep(.5,.25,abs(vUv.x-.5))*smoothstep(.5,.25,abs(vUv.y-.5)); float a=(exp(-r*r*9.)*.32+exp(-r*r*40.)*.25)*e*smoothstep(0.,.4,uReveal)*(1.-uGalaxy); gl_FragColor=vec4(1.,.78,.45,a); }`, { uGalaxy: TU.uGalaxy });
  const topStar = bb(2.8, 2.8, `varying vec2 vUv; uniform float uReveal; uniform float uTime;
    uniform float uStarVis,uCharge; void main(){ vec2 p=vUv-.5; float r=length(p);
      float core=exp(-r*r*900.); float glow=exp(-r*r*55.)*.5+exp(-r*r*10.)*.14;
      float s4=exp(-abs(p.y)*110.)*pow(1.-min(abs(p.x)*2.,1.),2.)+exp(-abs(p.x)*110.)*pow(1.-min(abs(p.y)*2.,1.),2.);
      vec2 q=mat2(.7071,-.7071,.7071,.7071)*p;
      float s8=(exp(-abs(q.y)*160.)*pow(1.-min(abs(q.x)*3.2,1.),2.)+exp(-abs(q.x)*160.)*pow(1.-min(abs(q.y)*3.2,1.),2.))*.6;
      float pulse=.82+.18*sin(uTime*1.5)+.06*sin(uTime*4.3);
      float a=(core*2.2+glow+s4*1.3+s8)*pulse*smoothstep(.9,1.15,uReveal)*uStarVis*(1.+uCharge*1.2);
      gl_FragColor=vec4(mix(vec3(1.,.8,.48),vec3(1.,.98,.92),min(1.,core+s4*.4)),a); }`, { uStarVis: { value: 1 }, uCharge: TU.uCharge });
  const ring = bb(1, 1, `varying vec2 vUv; uniform float uA; void main(){ float r=length(vUv-.5)*2.; float a=(exp(-pow((r-.86)*16.,2.))+exp(-pow((r-.7)*30.,2.))*.4)*uA; gl_FragColor=vec4(1.,.85,.6,a); }`, { uA: { value: 0 } });
  ring.visible = false;
  const core = bb(3.4, 3.4, `varying vec2 vUv; uniform float uA; uniform float uTime; void main(){ float r=length(vUv-.5); float a=(exp(-r*r*140.)*.6+exp(-r*r*18.)*.25)*uA*(.9+.1*sin(uTime*2.))*smoothstep(.5,.35,r); gl_FragColor=vec4(1.,.86,.62,a); }`, { uA: { value: 0 } });
  const topLocal = new THREE.Vector3(0, BASE + TH + 0.12, 0), baseLocal = new THREE.Vector3(0, BASE - 0.2, 0), tmp = new THREE.Vector3();

  // Interaction state
  const S = {
    charge: 0, charging: false, nova: null, spinY: 0, velY: 0, tiltX: 0, velX: 0, dragging: false, resetting: false,
    baseZ: 13, zoom: 13, zoomT: 13, par: { x: 0, y: 0 }, mouse: { x: 0, y: 0, px: -999, py: -999, on: 0 }
  };
  const pointers = new Map(); let pinch0 = 0, zoom0 = 13;
  const setBase = () => { const asp = W / H; S.baseZ = asp < .75 ? 15.5 + (0.75 - asp) * 14 : 15.5 + Math.max(0, 760 - H) * 0.014; S.zoomT = S.zoom = S.baseZ; };
  setBase();
  const clampZoom = (z) => Math.max(S.baseZ * .68, Math.min(S.baseZ * 1.35, z));

  // Trail particles (2D canvas overlay)
  const tctx = trail.getContext('2d');
  const glowSpr = document.createElement('canvas'); glowSpr.width = glowSpr.height = 64;
  {
    const g = glowSpr.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,246,225,1)'); gr.addColorStop(.18, 'rgba(255,214,140,.55)'); gr.addColorStop(.5, 'rgba(255,190,100,.12)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  const parts = []; const cursor = { x: -999, y: -999, rx: -999, ry: -999 };
  const burst = (x, y) => {
    for (let i = 0; i < (reduce ? 14 : 46); i++) {
      const a = Math.random() * 6.283, sp = .6 + Math.random() * 2.6;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - .6, life: 1, decay: .008 + Math.random() * .012, size: 1 + Math.random() * 2.6, star: Math.random() < .35, ph: Math.random() * 6 });
    }
  };
  const sizeTrail = () => { trail.width = W * dpr; trail.height = H * dpr; tctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  sizeTrail();

  const startNova = () => {
    S.charging = false; if (S.nova) return; const power = .55 + .75 * S.charge;
    TU.uPower.value = power; S.nova = { t: 0 }; api.set({ nova: true, gift: -1, hintGone: true });
    if (S.starScr) { burst(S.starScr.x, S.starScr.y); burst(S.starScr.x, S.starScr.y); }
    api.novaSound(power);
  };
  const onDown = (e) => {
    if (!S.nova && pickStar(e.clientX, e.clientY)) { S.charging = true; S.chargeId = e.pointerId; S.charge = 0; mount.setPointerCapture && mount.setPointerCapture(e.pointerId); return; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    mount.setPointerCapture && mount.setPointerCapture(e.pointerId);
    S.dragging = true; S.resetting = false; S.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = S.zoomT; }
    if (!api.state().hintGone) setTimeout(() => alive && api.set({ hintGone: true }), 6000);
  };
  const onMoveDrag = (e) => {
    const prev = pointers.get(e.pointerId); if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    if (pointers.size === 1) {
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      S.velY = dx * 0.0055; S.velX = dy * 0.0042;
      S.spinY += S.velY; S.tiltX = Math.max(-1.1, Math.min(1.1, S.tiltX + S.velX));
    }
    pointers.set(e.pointerId, cur);
    if (pointers.size === 2 && pinch0) { const [a, b] = [...pointers.values()]; S.zoomT = clampZoom(zoom0 * pinch0 / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))); }
  };
  const onUp = (e) => {
    if (S.charging && e.pointerId === S.chargeId) { startNova(); return; }
    const d = S.down;
    if (d && pointers.size === 1 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 && performance.now() - d.t < 450) {
      const g = pickGift(e.clientX, e.clientY);
      if (g >= 0) { api.set({ gift: g, hintGone: true }); burst(e.clientX, e.clientY); }
      else if (api.state().gift >= 0) api.set({ gift: -1 });
    }
    S.down = null; pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0; if (!pointers.size) S.dragging = false; if (e.pointerType !== 'mouse') S.mouse.on = 0;
  };
  const onWheel = (e) => { e.preventDefault(); S.zoomT = clampZoom(S.zoomT + e.deltaY * 0.008); };
  const onMove = (e) => {
    const m = S.mouse;
    m.x = (e.clientX / W) * 2 - 1; m.y = -(e.clientY / H) * 2 + 1; m.on = 1;
    if (cursor.rx < -900) { cursor.rx = e.clientX; cursor.ry = e.clientY; }
    cursor.x = e.clientX; cursor.y = e.clientY;
    if (api.props().cursorTrail !== false && m.px > -900) {
      const dx = e.clientX - m.px, dy = e.clientY - m.py, dist = Math.hypot(dx, dy);
      const n = Math.min(reduce ? 1 : 5, Math.floor(dist / 7));
      for (let i = 0; i < n && parts.length < 260; i++) {
        const k = Math.random();
        parts.push({
          x: m.px + dx * k + (Math.random() - .5) * 6, y: m.py + dy * k + (Math.random() - .5) * 6, vx: (Math.random() - .5) * .35, vy: -(.15 + Math.random() * .45),
          life: 1, decay: .010 + Math.random() * .016, size: .8 + Math.random() * 2.4, star: Math.random() < .22, ph: Math.random() * 6
        });
      }
    }
    m.px = e.clientX; m.py = e.clientY;
    onMoveDrag(e);
  };
  const onLeave = () => { if (S.charging) startNova(); S.mouse.on = 0; S.mouse.px = -999; cursor.x = cursor.rx = -999; };
  const onResize = () => {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); TU.uAspect.value = W / H;
    const z = S.zoomT / S.baseZ; setBase(); S.zoomT = clampZoom(S.baseZ * z); sizeTrail();
  };
  mount.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  document.addEventListener('pointerleave', onLeave); window.addEventListener('blur', onLeave);
  mount.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onResize);

  const reset = () => { S.resetting = true; S.velX = 0; S.zoomT = S.baseZ; };

  // Loop
  const t0 = performance.now(); let last = t0; let mouseOn = 0, novaText = false;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000), f = dt * 60; last = now;
    const time = (now - t0) / 1000; U.uTime.value = time;
    const rv = Math.min(1.3, time / (reduce ? 1.2 : 3.4)); TU.uReveal.value = 1.3 * (1 - Math.pow(1 - rv / 1.3, 2.2));

    const auto = 0.0032 * (api.props().rotationSpeed ?? 1) * (reduce ? .35 : 1);
    if (!S.dragging) {
      S.velY += (auto - S.velY) * (1 - Math.pow(.975, f)); S.spinY += S.velY * f;
      S.velX *= Math.pow(.92, f); S.tiltX = Math.max(-1.1, Math.min(1.1, S.tiltX + S.velX * f));
      if (S.resetting) { S.tiltX += (0 - S.tiltX) * (1 - Math.pow(.94, f)); if (Math.abs(S.tiltX) < .001) S.resetting = false; }
    }
    if (S.charging) S.charge = Math.min(1, S.charge + dt / 2.2); else S.charge = Math.max(0, S.charge - dt * 3);
    let nEx = 0, nGl = 0, nFl = 0, nSv = 1, nRg = -1; const N = S.nova;
    if (N) {
      N.t += dt; const t = N.t, eo = x => 1 - Math.pow(1 - x, 4), io = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      nEx = t < 1.4 ? eo(t / 1.4) : t < 3.2 ? 1 : 0;
      nGl = t < 1 ? 0 : t < 3.2 ? io((t - 1) / 2.2) : t < 7.8 ? 1 : t < 10.6 ? 1 - io((t - 7.8) / 2.8) : 0;
      nFl = Math.max(0, 1 - t / .7); nSv = t < .5 ? 1 - t / .5 : t < 9.8 ? 0 : Math.min(1, (t - 9.8) / 1); nRg = t < 1.8 ? t / 1.8 : -1;
      TU.uGalT.value = t * .9;
      const txt = t > 3 && t < 7.9; if (txt !== novaText) { novaText = txt; api.set({ novaText: txt }); }
      if (t > 11) { S.nova = null; api.set({ nova: false }); }
    }
    TU.uExplode.value = nEx; TU.uGalaxy.value = nGl; TU.uFlash.value = nFl; TU.uCharge.value = S.charge;
    topStar.material.uniforms.uStarVis.value = nSv; TU.uGalScale.value = Math.min(1, W / H * 1.25);
    spin.rotation.y = S.spinY; tilt.rotation.x = S.tiltX + nGl * 1.05;
    S.zoom += (S.zoomT - S.zoom) * (1 - Math.pow(.9, f));
    const tp = S.mouse.on ? S.mouse : { x: 0, y: 0 };
    const pk = reduce ? .3 : 1;
    S.par.x += (tp.x * pk - S.par.x) * (1 - Math.pow(.95, f)); S.par.y += (tp.y * pk - S.par.y) * (1 - Math.pow(.95, f));
    camera.position.set(S.par.x * .9, .25 + S.par.y * .55, S.zoom); camera.lookAt(0, .45, 0);
    TU.uCamDist.value = S.zoom;
    layers.forEach(l => { l.position.x = -S.par.x * l.userData.par; l.position.y = -S.par.y * l.userData.par * .6; l.rotation.z = time * .004 * l.userData.par * (reduce ? 0 : 1); });
    mouseOn += ((S.mouse.on && !S.dragging ? 1 : 0) - mouseOn) * (1 - Math.pow(.9, f));
    TU.uMouseOn.value = mouseOn; TU.uMouse.value.set(S.mouse.x, S.mouse.y);

    tilt.updateMatrixWorld();
    [aura, baseGlow, topStar, ring, core].forEach(m => m.quaternion.copy(camera.quaternion));
    topStar.position.copy(spin.localToWorld(tmp.copy(topLocal)));
    baseGlow.position.copy(spin.localToWorld(tmp.copy(baseLocal)));
    aura.position.set(0, .2, -.5);
    gv.copy(topStar.position).project(camera); S.starScr = { x: (gv.x + 1) / 2 * W, y: (1 - gv.y) / 2 * H };
    S.starHov = fine && !S.nova && S.mouse.on && !S.dragging && pickStar(cursor.x, cursor.y);
    topStar.scale.setScalar(1 + S.charge * .9 + (S.starHov ? .18 : 0) + nFl * 1.5);
    ring.visible = nRg >= 0; if (nRg >= 0) { ring.position.copy(topStar.position); ring.scale.setScalar(.5 + nRg * 26); ring.material.uniforms.uA.value = (1 - nRg) * (1 - nRg) * TU.uPower.value; }
    core.material.uniforms.uA.value = nGl; core.position.copy(spin.localToWorld(tmp.set(0, .4 * TU.uGalScale.value, 0)));

    if (!reduce) { nextShoot -= dt; if (nextShoot <= 0) { spawnShoot(); nextShoot = 5 + Math.random() * 8; } }
    shooters.forEach(m => {
      if (!m.visible) return; const u = m.userData; u.t += dt; const k = u.t / u.dur;
      m.position.x += u.vx * dt; m.position.y += u.vy * dt; m.material.uniforms.uLife.value = Math.sin(Math.min(1, k) * Math.PI) * .9; if (k >= 1) m.visible = false;
    });

    S.hov = fine && S.mouse.on && !S.dragging && cursor.x > -900 ? pickGift(cursor.x, cursor.y) : -1;
    giftMat.uniforms.uHover.value = S.hov >= 0 ? S.hov : api.state().gift;
    renderer.render(scene, camera);

    // 2D trail + cursor
    tctx.clearRect(0, 0, W, H); tctx.globalCompositeOperation = 'lighter';
    if (S.charging && S.starScr && !reduce && parts.length < 420) for (let i = 0; i < 3; i++) {
      const a = Math.random() * 6.283, rr = 90 + Math.random() * 130, sp = rr / 26;
      parts.push({ x: S.starScr.x + Math.cos(a) * rr, y: S.starScr.y + Math.sin(a) * rr, vx: -Math.cos(a) * sp, vy: -Math.sin(a) * sp, life: 1, decay: .035, size: .8 + Math.random() * 1.8, star: Math.random() < .2, ph: Math.random() * 6 });
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (cursor.x > -900) { p.vx += (cursor.x - p.x) * .00045 * f; p.vy += (cursor.y - p.y) * .00045 * f; }
      p.vx *= Math.pow(.985, f); p.x += p.vx * f; p.y += p.vy * f; p.life -= p.decay * f;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      const a = Math.sin(Math.min(1, p.life) * Math.PI) * (.55 + .45 * Math.sin(time * 9 + p.ph));
      tctx.globalAlpha = Math.max(0, a); const s = p.size * 7;
      tctx.drawImage(glowSpr, p.x - s / 2, p.y - s / 2, s, s);
      if (p.star) {
        const L = p.size * 3.2 * p.life; tctx.strokeStyle = 'rgba(255,240,210,.9)'; tctx.lineWidth = .6;
        tctx.beginPath(); tctx.moveTo(p.x - L, p.y); tctx.lineTo(p.x + L, p.y); tctx.moveTo(p.x, p.y - L); tctx.lineTo(p.x, p.y + L); tctx.stroke();
      }
    }
    if (fine && cursor.x > -900) {
      cursor.rx += (cursor.x - cursor.rx) * (1 - Math.pow(.78, f)); cursor.ry += (cursor.y - cursor.ry) * (1 - Math.pow(.78, f));
      tctx.globalAlpha = .9; tctx.drawImage(glowSpr, cursor.x - 14, cursor.y - 14, 28, 28);
      tctx.globalCompositeOperation = 'source-over'; tctx.globalAlpha = 1;
      tctx.fillStyle = '#FFF8EC'; tctx.beginPath(); tctx.arc(cursor.x, cursor.y, 1.8, 0, 6.283); tctx.fill();
      tctx.strokeStyle = 'rgba(233,216,180,.35)'; tctx.lineWidth = 1; tctx.beginPath();
      tctx.arc(cursor.rx, cursor.ry, S.charging ? 22 - S.charge * 14 : S.dragging ? 10 : (S.hov >= 0 || S.starHov) ? 22 : 15, 0, 6.283); tctx.stroke();
    }
    tctx.globalAlpha = 1; tctx.globalCompositeOperation = 'source-over';
  };
  raf = requestAnimationFrame(loop);

  const dispose = () => {
    alive = false; cancelAnimationFrame(raf);
    mount.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
    document.removeEventListener('pointerleave', onLeave); window.removeEventListener('blur', onLeave);
    mount.removeEventListener('wheel', onWheel); window.removeEventListener('resize', onResize);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    renderer.dispose(); renderer.domElement.remove();
    mount.style.cursor = '';
  };

  return { buildTree, reset, dispose };
}
