/* Midnight Snack Club - WebGL2 renderer: passes, targets, instancing. Knows nothing about the game. */
(function (root) {
  'use strict';
  const S = root.MSC.Shaders, { STRIDE, mesh } = root.MSC.Models;
  const LEVELS = {
    high: { tri: 1, block: 12, pcf: 20, ao: 14, mb: 11, msaa: 4, grass: 1, shadow: 2048, scale: 1, pixels: 2.4e6 },
    medium: { tri: 0, block: 8, pcf: 12, ao: 9, mb: 9, msaa: 0, grass: 0.6, shadow: 2048, scale: 1, pixels: 2.4e6 },
    low: { tri: 0, block: 5, pcf: 6, ao: 6, mb: 7, msaa: 0, grass: 0.3, shadow: 1024, scale: 1, pixels: 2.4e6 }
  };

  const NOTHING = new Float32Array(12);

  /* ---------- 4x4 matrices, column major ---------- */
  function perspective(fov, aspect, near, far, sx = 0, sy = 0) { const f = 1 / Math.tan(fov / 2), m = new Float32Array(16); m[0] = f / aspect; m[5] = f; m[8] = -sx; m[9] = -sy; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far); return m; }
  function ortho(r, near, far) { const m = new Float32Array(16); m[0] = m[5] = 1 / r; m[10] = -2 / (far - near); m[14] = -(far + near) / (far - near); m[15] = 1; return m; }
  function look(e, c) {
    const u = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = u([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), s = u(x([0, 1, 0], z)), t = x(z, s);
    return Float32Array.of(s[0], t[0], z[0], 0, s[1], t[1], z[1], 0, s[2], t[2], z[2], 0, -dot(s, e), -dot(t, e), -dot(z, e), 1);
  }
  function mul4(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; }
  function invert(m) {
    const a = Array.from({ length: 4 }, (_, r) => [m[r], m[r + 4], m[r + 8], m[r + 12], +(r === 0), +(r === 1), +(r === 2), +(r === 3)]);
    for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r; [a[c], a[p]] = [a[p], a[c]]; const d = a[c][c] || 1e-9; for (let k = 0; k < 8; k++) a[c][k] /= d; for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; } }
    const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4]; return o;
  }

  /* mirrored in the level plane at height y */
  const flip = y => Float32Array.of(1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1);

  class Engine {
    constructor(canvas) {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (!gl) throw new Error('WebGL2 is not available');
      if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('HDR targets are not available');
      this.gl = gl; this.canvas = canvas; this.lost = false; this.scale = 1; this.meshes = new Map(); this.progs = {}; this.targets = null; this.w = this.h = 0;
      this.par = gl.getExtension('KHR_parallel_shader_compile'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      this.vao0 = gl.createVertexArray(); this.liveSets = [0, 1, 2, 3].map(() => ({ buf: gl.createBuffer(), vaos: new Map() }));
      const cmp = this.cmp = gl.createSampler(), rawS = this.rawS = gl.createSampler(), wet = this.wet = gl.createSampler();
      if (this.aniso) gl.samplerParameterf(wet, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.samplerParameteri(wet, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.samplerParameteri(wet, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const [s, f] of [[cmp, gl.LINEAR], [rawS, gl.NEAREST]]) { gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
      gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.common = { pack: this.program(S.QUAD, S.TEXPACK), sky: this.program(S.QUAD, S.SKY), shadow: this.program(S.SHADOW_V, S.SHADOW_F), pre: this.program(S.PRE_V, S.PRE_F), back: this.program(S.QUAD, S.BACK_F), aoBlur: this.program(S.QUAD, S.AO_BLUR), tile: this.program(S.QUAD, S.TILE), neigh: this.program(S.QUAD, S.NEIGH), dof: this.program(S.QUAD, S.DOF), down: this.program(S.QUAD, S.DOWN), up: this.program(S.QUAD, S.UP), join: this.program(S.QUAD, S.JOIN), ripple: this.program(S.MAIN_V, S.RIPPLE), roam: this.program(S.ROAM_V, S.ROAM), mirror: this.program(S.MIRROR_V, S.MIRROR), water: this.program(S.ROAM_V, S.WATER), final: this.program(S.QUAD, S.FINAL), edge: this.program(S.QUAD, S.EDGE) };
      for (let i = 0; i < 17; i++) this.common['tex' + i] = this.program(S.QUAD, S.TEXTURES(i));
    }
    /* ---------- programs: linked in the background, checked once ready ---------- */
    program(vs, fs) {
      const gl = this.gl, p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
      gl.linkProgram(p); return { p, sh, u: null };
    }
    done(q) {
      const gl = this.gl;
      if (q.u) return true;
      if (this.par && !gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error('Shader: ' + (q.sh.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(q.p)));
      q.u = {}; let unit = 0; gl.useProgram(q.p);
      for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const a = gl.getActiveUniform(q.p, i), name = a.name.replace('[0]', ''), at = gl.getUniformLocation(q.p, a.name);
        const e = q.u[name] = { at, type: a.type, unit: -1 };
        if ([gl.SAMPLER_2D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW].includes(a.type)) { e.unit = unit; gl.uniform1i(at, unit++); }
      }
      return true;
    }
    setQuality(name) {
      this.next = null; if (this.quality === name) return;
      if (!this.progs[name]) { const q = LEVELS[name]; this.progs[name] = { main: this.program(S.MAIN_V, S.MAIN_F(q)), ao: this.program(S.QUAD, S.AO(q)), motion: this.program(S.QUAD, S.MOTION(q)) }; }
      if (this.quality) this.next = name; /* keep drawing the old way until the new programs are ready */
      else this.quality = name;
    }
    ready() {
      if (this.lost || !this.quality) return false;
      if (this.next && Object.values(this.progs[this.next]).map(q => this.done(q)).every(Boolean)) { this.quality = this.next; this.next = null; this.free(); }
      let ok = true;
      for (const q of [...Object.values(this.common), ...Object.values(this.progs[this.quality])]) if (!this.done(q)) ok = false;
      if (ok && !this.texA) this.makeTextures();
      return ok;
    }
    use(q, vals) {
      const gl = this.gl; gl.useProgram(q.p);
      for (const k in vals) {
        const e = q.u[k], v = vals[k]; if (!e) continue;
        if (e.unit >= 0) { const [t, sampler] = Array.isArray(v) ? v : [v, null]; gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(e.type === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.bindSampler(e.unit, sampler); }
        else if (e.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(e.at, false, v); else if (e.type === gl.FLOAT_VEC4) gl.uniform4fv(e.at, v); else if (e.type === gl.FLOAT_VEC3) gl.uniform3fv(e.at, v); else if (e.type === gl.FLOAT_VEC2) gl.uniform2fv(e.at, v); else if (e.type === gl.INT) gl.uniform1i(e.at, v); else gl.uniform1f(e.at, v);
      }
    }
    quad() { const gl = this.gl; gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    /* ---------- textures and targets ---------- */
    texture(w, h, fmt, o = {}) {
      const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, o.mips || 1, fmt, w, h);
      const f = o.nearest ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    target(w, h, fmt, o = {}) {
      const gl = this.gl, f = gl.createFramebuffer(), t = fmt ? this.texture(w, h, fmt, o) : null, d = o.depth ? this.texture(w, h, gl.DEPTH_COMPONENT24, { nearest: true }) : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
      if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0);
      const bad = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE; if (bad && !gl.isContextLost()) throw new Error('Render target ' + w + 'x' + h + ' failed');
      return { f, t, d, w, h };
    }
    drop(...list) { const gl = this.gl; for (const q of list) if (q) { gl.deleteFramebuffer(q.f); if (q.t) gl.deleteTexture(q.t); if (q.d) gl.deleteTexture(q.d); if (q.r) for (const r of q.r) gl.deleteRenderbuffer(r); } }
    free() { if (this.targets) { const t = this.targets; this.drop(t.still, t.soon, t.still && t.still.mirror, t.soon && t.soon.mirror, t.pre, t.ao, t.ao2, t.hdr, t.hdr2, t.ms, t.tile, t.neigh, t.ldr, t.mirror, ...t.bloom); for (const q of [t.lit, t.flat && t.flat.f]) if (q) this.gl.deleteFramebuffer(q); this.targets = null; } if (this.shadowT) { this.drop(this.shadowT, this.shadowS, this.shadowL); this.shadowT = this.shadowS = this.shadowL = this.shadowKey = null; } }
    makeTextures() {
      const gl = this.gl, N = 512, L = 17, mips = 10;
      const arr = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mips, gl.RGBA8, N, N, L); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
      const a = arr(), b = arr(), f = gl.createFramebuffer(), f2 = gl.createFramebuffer(), h = this.texture(N, N, gl.RGBA16F, { nearest: true }), k = this.texture(N, N, gl.RGBA16F, { nearest: true }), both = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1];
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, N, N);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, both[0], gl.TEXTURE_2D, h, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, both[1], gl.TEXTURE_2D, k, 0); gl.drawBuffers(both);
      for (let i = 0; i < L; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f2); this.use(this.common['tex' + i], {}); this.quad();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, both[0], a, 0, i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, both[1], b, 0, i); gl.drawBuffers(both); this.use(this.common.pack, { uT: h, uB: k }); this.quad();
      }
      gl.deleteFramebuffer(f2); gl.deleteTexture(h); gl.deleteTexture(k);
      for (const t of [a, b]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
      gl.deleteFramebuffer(f); this.texA = a; this.texB = b;
    }
    /* a picture painted by the processor, as a texture */
    paper(data, w, h) { const gl = this.gl, one = data.length === w * h, t = this.texture(w, h, one ? gl.R8 : gl.RGBA8); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, data); return t; }
    /* bake the sky for one mood; returns a texture to pass back in as `sky` */
    bakeSky(m) {
      const gl = this.gl, t = this.target(256, 128, gl.RGBA16F, { mips: 8, wrap: true });
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, 256, 128);
      this.use(this.common.sky, { uSun: m.sun, uSunTint: m.tint, uZenith: m.zenith, uHorizon: m.horizon, uGround: m.ground, uAir: m.air }); this.quad();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(t.f); return t.t;
    }
    resize(w, h, dpr) {
      const gl = this.gl, q = LEVELS[this.quality], cw = Math.max(2, Math.round(w * dpr)), ch = Math.max(2, Math.round(h * dpr));
      const s = Math.min(q.scale, Math.sqrt(q.pixels / (cw * ch))) * this.scale, rw = Math.max(16, Math.round(cw * s / 8) * 8), rh = Math.max(16, Math.round(ch * s / 8) * 8);
      if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
      if (!this.shadowT) { this.shadowT = this.target(q.shadow, q.shadow, 0, { depth: true }); this.shadowS = this.target(q.shadow, q.shadow, 0, { depth: true }); this.shadowKey = null; }
      if (this.targets && this.targets.w === rw && this.targets.h === rh) return;
      const keep = this.shadowT; this.shadowT = null; this.free(); this.shadowT = keep;
      const H = gl.RGBA16F, hw = rw >> 1, hh = rh >> 1, t = this.targets = { w: rw, h: rh, pre: this.target(rw, rh, H, { depth: true, nearest: true }), ao: this.target(hw, hh, gl.RG16F), ao2: this.target(hw, hh, gl.RG16F), hdr: this.target(rw, rh, H), hdr2: this.target(rw, rh, H), tile: this.target(Math.ceil(rw / 16), Math.ceil(rh / 16), gl.RG16F, { nearest: true }), neigh: this.target(Math.ceil(rw / 16), Math.ceil(rh / 16), gl.RG16F, { nearest: true }), ldr: this.target(rw, rh, gl.RGBA8), bloom: [] };
      for (let i = 0, a = q.msaa ? hw : hw >> 1, b = q.msaa ? hh : hh >> 1; i < (q.msaa ? 6 : 4) && Math.min(a, b) > 6; i++, a >>= 1, b >>= 1) t.bloom.push(this.target(a, b, H));
      const join = (c, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; };
      t.flat = { f: join(t.ldr.t, t.pre.d), w: rw, h: rh }; if (!q.msaa) t.lit = join(t.hdr.t, t.pre.d);
      if (q.msaa) {
        t.ms = this.smooth(rw, rh, q.msaa);
      }
    }
    /* a target with several samples a pixel, for smooth edges */
    smooth(w, h, want) {
      const gl = this.gl, n = Math.min(want, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])));
      const f = gl.createFramebuffer(), r = [gl.createRenderbuffer(), gl.createRenderbuffer()]; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([k, at], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, r[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, k, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r[i]); });
      return { f, r, w, h };
    }
    /* one plain white dot, for parts that skip the corner shading step */
    get white() { if (!this.dot) { const gl = this.gl; this.dot = this.texture(1, 1, gl.RGBA8, { nearest: true }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); } return this.dot; }

    /* ---------- geometry ---------- */
    geo(name) {
      let m = this.meshes.get(name);
      if (!m) { const gl = this.gl, g = mesh(name), mk = (k, d) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); return b; }; m = { p: mk(gl.ARRAY_BUFFER, g.pos), n: mk(gl.ARRAY_BUFFER, g.nor), i: mk(gl.ELEMENT_ARRAY_BUFFER, g.idx), c: g.idx.length }; this.meshes.set(name, m); }
      return m;
    }
    vao(m) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); [[m.p, 0], [m.n, 1]].forEach(([b, l]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); for (let k = 2; k < 11; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } return v; }
    point(buf, at) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let k = 0; k < 9; k++) gl.vertexAttribPointer(k + 2, 4, gl.FLOAT, false, STRIDE * 4, at * 4 + k * 16); }
    /* things that never move: uploaded once */
    freeze(parts) {
      const gl = this.gl, list = [];
      for (const [name, b] of parts.batches) if (b.n) { const m = this.geo(name), v = this.vao(m), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.n * STRIDE), gl.STATIC_DRAW); this.point(buf, 0); const q = { name, v, buf, c: m.c, n: b.n }; list.push(q);
        if (name.startsWith('box:')) { const s = this.geo(name + '~'); q.lite = { v: this.vao(s), c: s.c }; this.point(buf, 0); } /* weaker settings draw this one, even if the setting changes mid-round */ }
      gl.bindVertexArray(null); return list;
    }
    /* the same for wide scenery, sorted into patches with a ball round each, so what is out of view can be skipped.
       Weather moves on the graphics card, so it stays in one piece. What moves never shares a piece with what stands
       still, because still pieces are drawn only once */
    freezeWide(parts, size = 7) {
      const gl = this.gl, list = []; list.where = new Map(); /* where each part ended up, for hide() */
      for (const [name, b] of parts.batches) if (b.n) {
        const m = this.geo(name + '~'), g = mesh(name + '~'), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.pos.length; i++) { const v = g.pos[i], k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
        const mid = lo.map((v, k) => (v + hi[k]) / 2), rad = Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2, cells = new Map(), d = b.data, whole = name === 'flake';
        for (let i = 0; i < b.n; i++) {
          const o = i * STRIDE, at = [0, 4, 8].map(r => d[o + r] * mid[0] + d[o + r + 1] * mid[1] + d[o + r + 2] * mid[2] + d[o + r + 3]), s = Math.max(...[0, 1, 2].map(k => Math.hypot(d[o + k], d[o + 4 + k], d[o + 8 + k]))) * rad;
          const kind = d[o + 34], moves = kind > 5, wet = kind === 1, key = (whole ? '' : Math.floor(at[0] / size) + ',' + Math.floor(at[2] / size)) + moves + wet; let q = cells.get(key); if (!q) cells.set(key, q = { moves, wet, ids: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
          q.ids.push(o); for (let k = 0; k < 3; k++) { q.lo[k] = Math.min(q.lo[k], at[k] - s); q.hi[k] = Math.max(q.hi[k], at[k] + s); }
        }
        const out = new Float32Array(b.n * STRIDE), buf = gl.createBuffer(), to = new Int32Array(b.n); let n = 0; list.where.set(name, { buf, out, to });
        /* only the first part of a patch of grass or weather may be drawn, so any first part must be spread evenly */
        if (name === 'tuft' || whole) for (const q of cells.values()) q.ids = q.ids.map((o, i) => [i * 0.618034 % 1, o]).sort((a, c) => a[0] - c[0]).map(a => a[1]);
        for (const q of cells.values()) { const at = n; for (const o of q.ids) { to[o / STRIDE] = n; out.set(d.subarray(o, o + STRIDE), STRIDE * n++); } const v = this.vao(m); this.point(buf, at * STRIDE); list.push({ name, v, buf, c: m.c, n: q.ids.length, moves: q.moves, wet: q.wet, ball: whole ? null : [...q.lo.map((a, k) => (a + q.hi[k]) / 2), Math.hypot(...q.lo.map((a, k) => q.hi[k] - a)) / 2 + (name === 'tuft' ? 0.4 : 0)] }); }
        gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
      }
      gl.bindVertexArray(null); return list;
    }
    /* take parts out of a frozen list, or put them back. bits: [mesh, first, past the last] as they were added */
    hide(list, bits, gone) {
      const gl = this.gl; gl.bindVertexArray(null);
      for (const [name, a, z] of bits) { const w = list.where.get(name); gl.bindBuffer(gl.ARRAY_BUFFER, w.buf); for (let i = a; i < z; i++) { const o = w.to[i] * STRIDE; gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, gone ? NOTHING : w.out.subarray(o, o + 12)); } }
    }
    /* only the pieces a camera can see: its left, right, bottom and top sides, and the near one */
    seen(list, vp) {
      const P = [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2]].map(([s, r]) => { const p = [0, 4, 8, 12].map(c => vp[c + 3] + s * vp[c + r]), l = Math.hypot(p[0], p[1], p[2]); return p.map(v => v / l); });
      return list.filter(q => !q.ball || P.every(p => p[0] * q.ball[0] + p[1] * q.ball[1] + p[2] * q.ball[2] + p[3] > -q.ball[3]));
    }
    thaw(list) { for (const q of list || []) { this.gl.deleteVertexArray(q.v); if (q.lite) this.gl.deleteVertexArray(q.lite.v); this.gl.deleteBuffer(q.buf); } }
    stream(parts, set) {
      const gl = this.gl, list = [], { buf, vaos } = this.liveSets[set]; let total = 0;
      for (const b of parts.batches.values()) total += b.n * STRIDE;
      if (!total) return list;
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, total * 4, gl.STREAM_DRAW);
      let at = 0;
      for (const [name, b] of parts.batches) if (b.n) { gl.bufferSubData(gl.ARRAY_BUFFER, at * 4, b.data.subarray(0, b.n * STRIDE)); list.push({ name, at, n: b.n }); at += b.n * STRIDE; }
      for (const q of list) { const m = this.geo(set ? q.name + '~' : q.name); let v = vaos.get(q.name); if (!v) vaos.set(q.name, v = this.vao(m)); gl.bindVertexArray(v); this.point(buf, q.at); q.v = v; q.c = m.c; }
      return list;
    }
    /* `solid` leaves out grass and weather, which cast no shadows. Weaker settings draw fewer of both */
    draw(lists, solid) { const gl = this.gl, few = LEVELS[this.quality].grass; for (const l of lists) for (const q of l) { const thin = q.name === 'tuft' || q.name === 'flake'; if (thin && solid) continue; const s = q.lite && this.quality !== 'high' ? q.lite : q; gl.bindVertexArray(s.v); gl.drawElementsInstanced(gl.TRIANGLES, s.c, gl.UNSIGNED_SHORT, 0, thin ? Math.ceil(q.n * few) : q.n); } }

    /* ---------- one frame ----------
       f: { w,h,dpr, near: frozen kitchen lists, far: frozen scenery lists (freezeWide), parts: what moves in the kitchen, wild: what moves outside it, scene: wind, weather and ground colours, cam:{eye,at,fov,sx,sy}, mood, sky, center, radius, lights, time, dt, blur, dof, cut, icon,
            hold: the camera is still, so what never moves is drawn once; fixed: how many of the lights never change; soon: the next still camera,
            roam: the camera travels over open land; landAt, reach: middle and half size of the land's shadow map;
            ground: the land's painted picture and where it lies; ghosts: see-through things, how much of each shows in the first number of its last frame's matrix; sheets: the waters that mirror, see mirror(); skies: weather, each { list, ball, air } } */
    render(f) {
      const stop = f.stop || 9; /* for timing one stage at a time */
      const gl = this.gl, C = this.common, Q = this.progs[this.quality], q = LEVELS[this.quality]; this.resize(f.w, f.h, f.dpr);
      const T = this.targets, { eye, at, fov, sx = 0, sy = 0 } = f.cam, view = look(eye, at), proj = perspective(fov, f.w / f.h, 1, f.cam.far || 160, sx, sy), vp = mul4(proj, view), old = f.cut || f.icon || !this.oldVP ? vp : this.oldVP;
      const live = f.parts ? this.stream(f.parts, f.roam ? 2 : 0) : [], wild = f.wild ? this.stream(f.wild, 1) : [], near = [...f.near, live], land = f.far || [], view1 = land.map(q => this.seen(q, vp)), all = [...near, ...view1, wild], m = f.mood, res = [T.w, T.h];
      const into = (t, w = t.w, h = t.h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, w, h); }, pass = (t, p, v) => { into(t); this.use(p, v); this.quad(); };
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.colorMask(true, true, true, true);
      /* 1. shadow map: things that never move are drawn once and copied in, then the moving ones on top */
      const R = f.radius, l = m.light, c = f.center, lv = look([c[0] + l[0] * 30, c[1] + l[1] * 30, c[2] + l[2] * 30], c), lp = ortho(R, 30 - R - 2, 30 + R + 4), lvp = mul4(lp, lv);
      const still = f.near[0] || null, sk = this.shadowKey, same = sk && still && sk.still === still && sk.R === R && c.every((v, i) => v === sk.c[i]);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.use(C.shadow, { uVP: lvp });
      if (!same) { into(this.shadowS); gl.clear(gl.DEPTH_BUFFER_BIT); this.draw(f.near); this.shadowKey = { still, R, c: [...c] }; }
      const hold = f.hold && !f.icon && !q.msaa, roam = f.roam;
      if (!hold && !roam) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.shadowS.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.shadowT.f); gl.blitFramebuffer(0, 0, q.shadow, q.shadow, 0, 0, q.shadow, q.shadow, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      into(this.shadowT); this.draw([live]); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      /* the landscape's own shadow map never changes, so it is drawn once per kitchen */
      const FR = f.reach || 27, lc = f.landAt || c, flvp = mul4(ortho(FR, 4, 116), look([lc[0] + l[0] * 60, l[1] * 60 - 3, lc[2] + l[2] * 60], [lc[0], -3, lc[2]]));
      if (land.length && this.farKey !== land[0]) { if (!this.shadowF) this.shadowF = this.target(2048, 2048, 0, { depth: true }); into(this.shadowF); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); this.use(C.shadow, { uVP: flvp }); this.draw([...f.near, ...land], true); gl.disable(gl.POLYGON_OFFSET_FILL); this.farKey = land[0]; }
      const S0 = f.scene || {}, air = { uTime: f.time, uPrevT: f.time - (f.dt || 0), uEye: eye, uWind: S0.wind || [1, 0, 0, 1], uBox: S0.box || [0, 1, 0, 1], uSpan: S0.span || [1, 1, 0], uRect: S0.rect || [0, 0, 0, 0] };
      if (hold || roam) return this[hold ? 'held' : 'roam'](f, { vp, view, proj, eye, lvp, flvp, air, live, wild, land, R, span: 2 * R + 6, l, S0 });
      if (stop < 2) return;
      /* 2. depth, normals, velocity */
      into(T.pre); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.use(C.pre, { uVP: vp, uPrevVP: old, uView: view, ...air }); this.draw(all);
      const vz = { uDepth: T.pre.d, uProj: [proj[0], proj[5], proj[8], proj[9]], uZ: [proj[10], proj[14]] };
      if (stop < 3) return;
      /* 3. ambient occlusion at half size */
      gl.disable(gl.DEPTH_TEST);
      pass(T.ao, Q.ao, { ...vz, uGeo: T.pre.t, uRad: 0.6 }); pass(T.ao2, C.aoBlur, { uT: T.ao.t, uDir: [1 / T.ao.w, 0] }); pass(T.ao, C.aoBlur, { uT: T.ao2.t, uDir: [0, 1 / T.ao.h] });
      if (stop < 4) return;
      /* 4. light everything in HDR */
      into(T.ms || { f: T.lit }, T.w, T.h); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | (T.ms ? gl.DEPTH_BUFFER_BIT : 0));
      const PL = new Float32Array(32), PC = new Float32Array(32), ln = f.lights.slice(0, 8); ln.forEach((k, i) => { PL.set([k[0], k[1], k[2], k[3]], i * 4); PC.set([k[4], k[5], k[6], 0], i * 4); });
      const span = 2 * R + 6, flat = !f.icon && S0.flat !== undefined && view1.some(p => p.some(e => e.wet)); if (flat) { this.mirror(f, { vp, flvp, l }, [{ y: S0.flat, list: [...near.flat(), ...view1.flat().filter(e => !e.wet), ...wild] }], this.glass()); into(T.ms || { f: T.lit }, T.w, T.h); }
      this.use(Q.main, { uMirror: flat ? T.mirror.t : this.white, uFlat: flat ? S0.flat : -99, uPlate: 0, uTone: 0, uTwo: 0, uLive: [this.shadowT.d, this.cmp], uVP: vp, uLight: lvp, uTexA: this.texA, uTexB: this.texB, uSky: f.sky, uAO: T.ao.t, uDepthL: [this.shadowT.d, this.rawS], uShadow: [this.shadowT.d, this.cmp], uShadowF: [(this.shadowF || this.shadowT).d, this.cmp], uLightF: flvp, uCap: S0.cap || [0, 0, 0, 0], uCliff: [...(S0.cliff || [0.2, 0.2, 0.2]), 1], uSecond: S0.second || [0.2, 0.2, 0.2], uRain: S0.rain || 0, uFar: 0, ...air, uL: l, uSunC: m.sunlight, uAmb: m.ambient, uFog: f.icon ? [0, 99, 0, 0] : m.fog, uPL: PL, uPC: PC, uN: ln.length, uShadowK: [0.55 / (2 * R), span * 0.16 / (2 * R), 0.02], uRes: res });
      this.draw(near); gl.uniform1i(Q.main.u.uFar.at, 1); this.draw(view1); gl.uniform1i(Q.main.u.uFar.at, 2); this.draw([wild]);
      if (!f.icon) { this.use(C.back, { uInv: invert(vp), uSky: f.sky, uEye: eye, uDisc: m.sun, uMoon: m.disc, uTime: f.time, uTone: 0 }); gl.depthMask(false); this.quad(); gl.depthMask(true); }
      gl.disable(gl.DEPTH_TEST);
      if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.hdr.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      if (stop < 5) return;
      let a = T.hdr, b = T.hdr2; const flip = () => { [a, b] = [b, a]; };
      if (f.dof && !f.icon) { pass(b, C.dof, { ...vz, uT: a.t, uFocus: f.dof, uRes: res }); flip(); }
      /* 5. motion blur: a 1/40 s shutter whatever the frame rate */
      if (f.blur && f.dt > 0 && !f.icon && !f.cut) {
        const k = Math.min(3, 0.5 / 40 / f.dt), s = [T.w * k, T.h * k], mx = T.h / 42;
        pass(T.tile, C.tile, { uT: T.pre.t, uScale: s, uMax: mx }); pass(T.neigh, C.neigh, { uT: T.tile.t }); pass(b, Q.motion, { ...vz, uT: a.t, uGeo: T.pre.t, uTile: T.neigh.t, uScale: s, uRes: res, uMax: mx }); flip();
      }
      /* 6. bloom */
      if (!f.icon) {
        const B = T.bloom; let src = a;
        B.forEach((t, i) => { pass(t, C.down, { uT: src.t, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); src = t; });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) pass(B[i - 1], C.up, { uT: B[i].t, uPx: [1 / B[i].w, 1 / B[i].h] }); gl.disable(gl.BLEND);
      }
      /* 7. ACES and grading, then smooth edges if there was no MSAA */
      const screen = { f: null, w: this.canvas.width, h: this.canvas.height }, fin = { uT: a.t, uBloom: T.bloom[0].t, uGrade: [m.exposure, 0.16, m.saturation, f.vignette === undefined ? 0.3 : f.vignette], uIcon: f.icon ? 1 : 0, uMask: 0 };
      if (q.msaa) pass(screen, C.final, fin); else { pass(T.ldr, C.final, fin); pass(screen, C.edge, { uIcon: f.icon ? 1 : 0, uT: T.ldr.t, uPx: [1 / T.w, 1 / T.h] }); }
      gl.bindVertexArray(null); for (let i = 0; i < 8; i++) gl.bindSampler(i, null);
      if (!f.icon) this.oldVP = vp;
      this.vp = vp;
    }
    /* the shared settings of the main program for the two light paths, held() and roam() */
    dress(f, k, o) {
      const m = f.mood, T = this.targets; return { uVP: k.vp, uLight: k.lvp, uTexA: this.texA, uTexB: this.texB, uSky: f.sky, uAO: this.white, uMirror: this.white, uFlat: -99, uTwo: 1, uLive: [this.shadowL.d, this.cmp], uDepthL: [this.shadowS.d, this.rawS], uShadow: [this.shadowS.d, this.cmp], uShadowF: [(this.shadowF || this.shadowS).d, this.cmp], uLightF: k.flvp, uCap: k.S0.cap || [0, 0, 0, 0], uCliff: [...(k.S0.cliff || [0.2, 0.2, 0.2]), 1], uSecond: k.S0.second || [0.2, 0.2, 0.2], uRain: k.S0.rain || 0, uFar: 0, ...k.air, uL: k.l, uSunC: m.sunlight, uAmb: m.ambient, uFog: m.fog, uShadowK: [0.55 / (2 * k.R), k.span * 0.16 / (2 * k.R), 0.02], uRes: [T.w, T.h], uPlate: 0, uTone: 1, uGrade: this.film(f, 0), ...o };
    }
    film(f, glow) { return [f.mood.exposure, glow, f.mood.saturation, (f.vignette === undefined ? 0.3 : f.vignette) * 0.6]; }
    lamps(list) { const a = new Float32Array(32), b = new Float32Array(32), n = list.slice(0, 8); n.forEach((v, i) => { a.set([v[0], v[1], v[2], v[3]], i * 4); b.set([v[4], v[5], v[6], 0], i * 4); }); return { uPL: a, uPC: b, uN: n.length }; }
    into(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); }
    pass(t, p, v) { this.into(t); this.use(p, v); this.quad(); }
    glow(src) {
      const gl = this.gl, C = this.common, B = this.targets.bloom;
      B.forEach((t, i) => { this.pass(t, C.down, { uT: src.t, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); src = t; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) this.pass(B[i - 1], C.up, { uT: B[i].t, uPx: [1 / B[i].w, 1 / B[i].h] }); gl.disable(gl.BLEND);
    }
    /* the picture mirrors are drawn in, half as wide and high as the screen's */
    glass() { const T = this.targets, gl = this.gl; return T.mirror || (T.mirror = this.target(T.w >> 1, T.h >> 1, gl.RGBA8, { depth: true })); }
    /* The world upside down below flat water, as its surface shows it: only what stands close enough to be seen in it.
       sheets: [{ y: height of the water, list: frozen, x, z, r: where a pond is (none: everywhere), live: more lists }] */
    mirror(f, k, sheets, t) {
      const gl = this.gl, m = f.mood, C = this.common; this.into(t); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); let n = 0;
      this.use(C.mirror, { uSky: f.sky, uShadowF: [(this.shadowF || this.shadowS).d, this.cmp], uLightF: k.flvp, uL: k.l, uSunC: m.sunlight, uAmb: m.ambient });
      for (const s of sheets) {
        if (s.r) { const [x0, y0, x1, y1] = this.frame(s, k.vp, t); if (x1 <= x0 || y1 <= y0) continue; gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.clear(gl.DEPTH_BUFFER_BIT); }
        const vp = mul4(k.vp, flip(s.y)); gl.uniformMatrix4fv(C.mirror.u.uVP.at, false, vp); gl.uniform1f(C.mirror.u.uFlat.at, s.y + 0.015); this.draw([this.seen(s.list, vp), ...(s.live || [])], true); n++;
        gl.disable(gl.SCISSOR_TEST);
      }
      return n;
    }
    /* the box a round pond fills in a picture, in its pixels, with a little room for the waves */
    frame(s, vp, t) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const a of [-1, 1]) for (const c of [-1, 1]) { const x = s.x + a * s.r, z = s.z + c * s.r, q = [0, 1, 3].map(r => vp[r] * x + vp[r + 4] * s.y + vp[r + 8] * z + vp[r + 12]); if (q[2] < 1) return [0, 0, 0, 0]; x0 = Math.min(x0, q[0] / q[2]); x1 = Math.max(x1, q[0] / q[2]); y0 = Math.min(y0, q[1] / q[2]); y1 = Math.max(y1, q[1] / q[2]); }
      const at = (v, n, e) => Math.max(0, Math.min(n, Math.round((v * 0.5 + 0.5) * n + e))); return [at(x0, t.w, -8), at(y0, t.h, -8), at(x1, t.w, 8), at(y1, t.h, 8)];
    }
    /* the shadows of moving things alone */
    cast(k) { const gl = this.gl; gl.enable(gl.DEPTH_TEST); this.into(this.shadowL); gl.clear(gl.DEPTH_BUFFER_BIT); this.use(this.common.shadow, { uVP: k.lvp }); this.draw([k.live]); }
    show() { const gl = this.gl, T = this.targets; gl.disable(gl.DEPTH_TEST); this.pass({ f: null, w: this.canvas.width, h: this.canvas.height }, this.common.edge, { uIcon: 0, uT: T.ldr.t, uPx: [1 / T.w, 1 / T.h] }); gl.bindVertexArray(null); for (let i = 0; i < 8; i++) gl.bindSampler(i, null); }

    /* Everything that never moves, seen from one camera: drawn once with smooth edges, glow and final colours, and kept
       with its depth. Alpha remembers how much of the light is sun, so moving things can shade it later */
    still(f, k, cam, slot) {
      const gl = this.gl, C = this.common, Q = this.progs[this.quality], T = this.targets, m = f.mood, fixed = f.fixed === undefined ? f.lights.length : f.fixed;
      const key = [this.quality, fixed, ...cam.eye, ...cam.at, cam.fov, cam.sx, cam.sy].join(), fits = p => p && p.key === key && p.near === f.near[0] && p.far === k.land[0] && p.sky === f.sky;
      if (slot === 'still' && !fits(T.still) && fits(T.soon)) [T.still, T.soon] = [T.soon, T.still];
      if (fits(T[slot])) return T[slot];
      const S = T[slot] || (T[slot] = this.target(T.w, T.h, gl.RGBA8, { depth: true, nearest: true })), view = look(cam.eye, cam.at), proj = perspective(cam.fov, f.w / f.h, 1, 160, cam.sx || 0, cam.sy || 0), vp = mul4(proj, view), air = { ...k.air, uEye: cam.eye };
      const seen = k.land.map(p => this.seen(p, vp)), firm = [...f.near, ...seen.map(p => p.filter(e => !e.moves))], n = f.near.length; this.stills = (this.stills || 0) + 1;
      Object.assign(S, { key, near: f.near[0], far: k.land[0], sky: f.sky, moving: seen.map(p => p.filter(e => e.moves)), wet: seen.map(p => p.filter(e => e.wet)) });
      gl.enable(gl.DEPTH_TEST); this.into(T.pre); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.use(C.pre, { uVP: vp, uPrevVP: vp, uView: view, ...air }); this.draw(firm);
      gl.disable(gl.DEPTH_TEST);
      this.pass(T.ao, Q.ao, { uDepth: T.pre.d, uProj: [proj[0], proj[5], proj[8], proj[9]], uZ: [proj[10], proj[14]], uGeo: T.pre.t, uRad: 0.6 }); this.pass(T.ao2, C.aoBlur, { uT: T.ao.t, uDir: [1 / T.ao.w, 0] }); this.pass(T.ao, C.aoBlur, { uT: T.ao2.t, uDir: [0, 1 / T.ao.h] });
      const ms = this.smooth(T.w, T.h, 4); gl.enable(gl.DEPTH_TEST); this.into(ms); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.use(Q.main, { ...this.dress(f, k, { uVP: vp, ...air, uPlate: 1, uTwo: 0, uTone: 0, uAO: T.ao.t }), ...this.lamps(f.lights.slice(0, fixed)) });
      this.draw(firm.slice(0, n)); gl.uniform1i(Q.main.u.uFar.at, 1); this.draw(firm.slice(n));
      this.use(C.back, { uInv: invert(vp), uSky: f.sky, uEye: cam.eye, uDisc: m.sun, uMoon: m.disc, uTime: 0, uTone: 0 }); gl.depthMask(false); this.quad(); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      if (k.S0.flat !== undefined) { if (!S.mirror) S.mirror = this.target(T.w >> 1, T.h >> 1, gl.RGBA8, { depth: true }); this.mirror(f, { ...k, vp }, [{ y: k.S0.flat, list: firm.flat().filter(e => !e.wet) }], S.mirror); gl.disable(gl.DEPTH_TEST); }
      const copy = (a, b, what) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, what, gl.NEAREST); };
      copy(ms, T.hdr, gl.COLOR_BUFFER_BIT); copy(T.pre, S, gl.DEPTH_BUFFER_BIT); this.drop(ms);
      this.glow(T.hdr); this.pass(S, C.final, { uT: T.hdr.t, uBloom: T.bloom[0].t, uGrade: this.film(f, 0.09), uIcon: 0, uMask: 1 });
      return S;
    }
    /* A frame from a camera that is not moving: the still picture, the shadows of moving things laid over it, then
       only what moves (chefs, food, animals, water, grass, weather), written straight in screen colours */
    held(f, k) {
      const gl = this.gl, C = this.common, Q = this.progs[this.quality], T = this.targets, m = f.mood, fixed = f.fixed === undefined ? f.lights.length : f.fixed, far = n => gl.uniform1i(Q.main.u.uFar.at, n), old = this.stills;
      if (!this.shadowL) this.shadowL = this.target(1024, 1024, 0, { depth: true });
      const S = this.still(f, k, f.cam, 'still'); if (f.soon && old === this.stills) this.still(f, k, f.soon, 'soon'); /* get the next shot ready, so cutting to it does not stall */
      this.cast(k);
      gl.depthFunc(gl.ALWAYS); /* writes the kept depth along with the picture */
      this.pass(T.flat, C.join, { uT: S.t, uDepth: S.d, uLive: [this.shadowL.d, this.cmp], uInv: invert(k.vp), uLight: k.lvp, uSoft: 0.05 / (2 * k.R), ...this.lamps(f.lights.slice(fixed)) });
      gl.depthFunc(gl.LEQUAL);
      if (S.wet.some(p => p.length)) {
        const flat = k.S0.flat !== undefined; if (flat) { this.mirror(f, k, [{ y: k.S0.flat, list: k.wild }], this.glass()); this.into(T.flat); }
        this.use(C.ripple, { uVP: k.vp, ...k.air, uTexB: [this.texB, this.wet], uSky: f.sky, uT: S.t, uL: k.l, uSunC: m.sunlight, uFog: m.fog, uRain: k.S0.rain || 0, uRes: [T.w, T.h], uFlat: flat ? k.S0.flat : -99, uMirror: flat ? S.mirror.t : this.white, uMirrorL: flat ? T.mirror.t : this.white });
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); this.draw(S.wet); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      this.use(Q.main, { ...this.dress(f, k), ...this.lamps(f.lights) }); this.draw([k.live]); far(1); this.draw(S.moving); far(2); this.draw([k.wild]);
      this.show(); this.oldVP = this.vp = k.vp;
    }
    /* A frame from a camera that travels: one pass straight in screen colours, nearest patches first so that what is
       hidden costs little. The land's shadows were drawn once; only what moves is drawn into the small map */
    roam(f, k) {
      const gl = this.gl, C = this.common, T = this.targets, m = f.mood, under = n => n.startsWith('road:') ? 1e3 : n.startsWith('kerb:') ? 2e3 : n.startsWith('route:') ? 3e3 : 0,
        /* near things first, so what they hide is never worked out; then what lies flat, from the top down: road, kerb, ground, and at the end the sea and the table */
        away = q => !q.ball ? 0 : q.ball[3] > 25 ? 1e4 + q.ball[3] : under(q.name) + Math.hypot(q.ball[0] - k.eye[0], q.ball[2] - k.eye[2]) - q.ball[3];
      if (!this.shadowL) this.shadowL = this.target(1024, 1024, 0, { depth: true });
      this.cast(k);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); this.mirror(f, k, (f.sheets || []).map(s => ({ ...s, live: [...(s.bus ? [k.live] : []), ...(s.wild ? [k.wild] : [])] })), this.glass()); gl.cullFace(gl.BACK); /* mirrored, front sides turn into back sides */
      this.into(T.flat); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); /* the far side of a thing is never seen: skipping it saves a quarter of the time */
      const look = { ...this.dress(f, k, { uTexA: [this.texA, this.wet], uTexB: [this.texB, this.wet] }), ...this.lamps(f.lights), uGround: f.ground.t, uGroundAt: f.ground.at, uBus: f.center, uGhost: 0 };
      this.use(C.roam, look); this.draw([k.live]); const land = k.land.map(p => this.seen(p, k.vp).sort((a, b) => away(a) - away(b))), blade = q => q.name === 'tuft';
      this.draw(land.map(p => p.filter(q => !blade(q) && !q.wet))); this.draw([k.wild]); gl.disable(gl.CULL_FACE); this.draw(land.map(p => p.filter(blade))); gl.enable(gl.CULL_FACE); /* blades of grass are flat */
      for (const s of f.skies || []) if (this.seen([s], k.vp).length) { this.use(C.roam, s.air); this.draw([s.list]); }
      const wet = land.map(p => p.filter(q => q.wet)); if (wet.some(p => p.length)) { this.use(C.water, { ...look, uWake: f.wake || [0, 0, 0, 0], uTexB: [this.texB, this.wet], uMirror: T.mirror.t, uShore: f.ground.shore }); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.draw(wet); gl.disable(gl.BLEND); }
      gl.disable(gl.CULL_FACE);
      this.use(C.back, { uInv: invert(k.vp), uSky: f.sky, uEye: k.eye, uDisc: m.sun, uMoon: m.disc, uTime: f.time, uTone: 1, uGrade: this.film(f, 0) }); gl.depthMask(false); this.quad(); gl.depthMask(true);
      /* what the bus drives through: first only its depth, so that one sees through it once and not into it */
      if (f.ghosts && f.ghosts.count) {
        const list = [this.stream(f.ghosts, 3)]; this.use(C.roam, { ...look, uGhost: 1 }); gl.enable(gl.CULL_FACE); gl.colorMask(false, false, false, false); this.draw(list); gl.colorMask(true, true, true, true);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.draw(list); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      }
      this.show(); this.oldVP = this.vp = k.vp;
    }
  }
  /* If frames stay slow, Automatic drops a level first, because a soft picture tires the eyes. Only then are fewer
     pixels drawn, and never far fewer. A step that does not help is taken back and nothing more is tried: then the
     screen itself is slow (30 Hz, battery saver). The first slow spell is let pass, it may be a hiccup */
  class Pace {
    constructor() { this.reset(); }
    reset() { this.slow = this.frames = this.spent = this.before = this.spells = 0; this.undo = null; this.settled = false; }
    tick(dt, e, auto) {
      if (dt > 0.09 || this.settled || e.next) return;
      this.frames++; this.spent += dt; this.slow += dt > 0.0215 ? 1 : 0; if (this.frames < 70) return;
      const mean = this.spent / this.frames, bad = this.slow > 38; this.slow = this.frames = this.spent = 0;
      if (!bad) { this.spells = 0; this.undo = null; return; }
      if (this.undo && mean > this.before * 0.96) { this.undo(); this.undo = null; this.settled = true; return; }
      this.undo = null; if (++this.spells < 2) return;
      const { quality, scale } = e; this.before = mean;
      if (auto && quality !== 'low') { this.undo = () => e.setQuality(quality); e.setQuality(quality === 'high' ? 'medium' : 'low'); }
      else if (scale > 0.9 && mean > 0.025) { this.undo = () => { e.scale = scale; }; e.scale = scale * 0.86; }
    }
  }
  root.MSC.Engine = { Engine, Pace, look, perspective, mul4, invert, LEVELS };
})(window);
