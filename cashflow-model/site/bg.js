(() => {
  const root = document.documentElement;
  const wrap = document.createElement('div'); wrap.className = 'og-field'; wrap.setAttribute('aria-hidden', 'true');
  const grain = document.createElement('div'); grain.className = 'og-grain'; grain.setAttribute('aria-hidden', 'true');
  document.body.prepend(wrap, grain);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `precision highp float;
  varying vec2 v;
  uniform vec2 res; uniform float t, intro;
  uniform vec3 base, c1, c2, c3; uniform float amt;
  uniform vec2 mouse; uniform vec3 glow; uniform float glowAmt;
  vec2 hash(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1. + 2. * fract(sin(p) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
    return mix(mix(dot(hash(i), f), dot(hash(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
               mix(dot(hash(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y); }
  float blob(vec2 p, vec2 c, float r){ vec2 d = p - c; return exp(-dot(d, d) / (r * r)); }
  vec3 field(vec2 p){
    float ra = res.x / res.y;
    vec2 q = vec2(p.x * ra, p.y);
    vec2 w = vec2(noise(q * 1.3 + t * .03), noise(q * 1.3 + 7.1 - t * .025)) * .22;
    q += w;
    vec2 a = vec2(.25 * ra + sin(t * .05) * .18, .78 + cos(t * .04) * .1);
    vec2 b = vec2(.82 * ra + cos(t * .045) * .16, .3 + sin(t * .06) * .12);
    vec2 c = vec2(.55 * ra + sin(t * .035 + 2.) * .22, .55 + cos(t * .05 + 1.) * .16);
    vec3 col = base;
    col = mix(col, c1, blob(q, a, .42) * amt);
    col = mix(col, c2, blob(q, b, .48) * amt);
    col = mix(col, c3, blob(q, c, .36) * amt * .8);
    return col;
  }
  void main(){
    float ra = res.x / res.y;
    vec3 col = field(v);
    vec2 dm = (v - mouse) * vec2(ra, 1.);
    col = mix(col, glow, exp(-dot(dm, dm) * 5.) * glowAmt);
    col = mix(base, col, 1. - intro * .9);
    gl_FragColor = vec4(col, 1.);
  }`;

  const PAL = {
    light: { base: [.91, .93, .96], c1: [.72, .8, .93], c2: [.8, .84, .95], c3: [.93, .89, .82], amt: 1, glow: [1, 1, 1], glowAmt: .22 },
    dark:  { base: [.027, .05, .094], c1: [.05, .12, .28], c2: [.08, .08, .24], c3: [.18, .15, .09], amt: 1, glow: [.12, .16, .24], glowAmt: .25 },
  };

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
  const prog = gl.createProgram();
  try { gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); } catch (e) { console.warn('bg', e); return; }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const u = { res: U('res'), t: U('t'), intro: U('intro'), mouse: U('mouse'), glow: U('glow'), glowAmt: U('glowAmt'), base: U('base'), c1: U('c1'), c2: U('c2'), c3: U('c3'), amt: U('amt') };

  let cur = null;
  const target = () => PAL[root.dataset.theme === 'dark' ? 'dark' : 'light'];
  const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const stepPalette = () => {
    const tg = target();
    if (!cur) cur = JSON.parse(JSON.stringify(tg));
    ['base', 'c1', 'c2', 'c3', 'glow'].forEach(k => { cur[k] = lerp(cur[k], tg[k], .08); gl.uniform3fv(u[k], cur[k]); });
    cur.amt += (tg.amt - cur.amt) * .08; gl.uniform1f(u.amt, cur.amt);
    cur.glowAmt += (tg.glowAmt - cur.glowAmt) * .08;
  };

  const m = { x: .5, y: .5, tx: .5, ty: .5, on: 0, ton: 0 };
  addEventListener('pointermove', e => { m.tx = e.clientX / innerWidth; m.ty = 1 - e.clientY / innerHeight; m.ton = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { m.ton = 0; });

  wrap.appendChild(canvas);
  requestAnimationFrame(() => canvas.classList.add('on'));
  const t0 = performance.now();
  let raf = 0;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf) raf = requestAnimationFrame(frame); });
  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    const dpr = Math.min(devicePixelRatio || 1, 1) * .75;
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(u.res, w, h);
    const t = (now - t0) / 1000;
    stepPalette();
    m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06; m.on += (m.ton - m.on) * .05;
    gl.uniform2f(u.mouse, m.x, m.y);
    gl.uniform1f(u.glowAmt, cur.glowAmt * m.on);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.intro, Math.max(0, 1 - t / 2.4) ** 3);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
})();
