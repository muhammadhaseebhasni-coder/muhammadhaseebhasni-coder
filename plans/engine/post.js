// Cinematic post-processing for the corner engine (three.js r149, plain script):
// screen-space ambient occlusion, bloom, depth of field, ACES tone mapping, vignette.
// The scene is rendered once into an HDR, multisampled target with a depth texture; every effect reads from that.
(function () {
  const VS = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const DEPTH = `
    uniform sampler2D tDepth; uniform mat4 uInvProj;
    vec3 viewPos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }`;

  const AO_FS = DEPTH + `
    uniform mat4 uProj; uniform vec2 uTexel; uniform float uRadius; uniform vec3 uKernel[16]; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 p = viewPos(vUv);
      if (p.z < -120.0) { gl_FragColor = vec4(1.0); return; }
      // normal from the neighbour with the smaller depth step on each axis (no halos at edges)
      vec3 px1 = viewPos(vUv + vec2(uTexel.x, 0.0)) - p, px2 = p - viewPos(vUv - vec2(uTexel.x, 0.0));
      vec3 py1 = viewPos(vUv + vec2(0.0, uTexel.y)) - p, py2 = p - viewPos(vUv - vec2(0.0, uTexel.y));
      vec3 dx = abs(px1.z) < abs(px2.z) ? px1 : px2, dy = abs(py1.z) < abs(py2.z) ? py1 : py2;
      vec3 n = normalize(cross(dx, dy));
      float a = hash(gl_FragCoord.xy) * 6.2831853;
      vec3 rv = vec3(cos(a), sin(a), 0.0);
      vec3 t = normalize(rv - n * dot(rv, n)), b = cross(n, t);
      mat3 tbn = mat3(t, b, n);
      float occ = 0.0;
      for (int i = 0; i < 16; i++) {
        vec3 s = p + tbn * uKernel[i] * uRadius;
        vec4 c = uProj * vec4(s, 1.0); vec2 suv = c.xy / c.w * 0.5 + 0.5;
        float sz = viewPos(suv).z;
        float range = smoothstep(0.0, 1.0, uRadius / max(abs(p.z - sz), 1e-3));
        occ += (sz >= s.z + 0.015 ? 1.0 : 0.0) * range;
      }
      gl_FragColor = vec4(vec3(1.0 - occ / 16.0), 1.0);
    }`;

  const AOBLUR_FS = DEPTH + `
    uniform sampler2D tAO; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      float z0 = viewPos(vUv).z, s = 0.0, w = 0.0;
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
        vec2 uv = vUv + vec2(float(x), float(y)) * uTexel;
        float wt = 1.0 / (1.0 + abs(viewPos(uv).z - z0) * 8.0);
        s += texture2D(tAO, uv).r * wt; w += wt;
      }
      gl_FragColor = vec4(vec3(s / w), 1.0);
    }`;

  const BRIGHT_FS = `
    uniform sampler2D tColor; uniform float uThreshold, uKnee; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tColor, vUv).rgb; float l = max(c.r, max(c.g, c.b));
      float soft = clamp(l - uThreshold + uKnee, 0.0, 2.0 * uKnee); soft = soft * soft / (4.0 * uKnee + 1e-4);
      gl_FragColor = vec4(c * max(soft, l - uThreshold) / max(l, 1e-4), 1.0);
    }`;

  const DOWN_FS = `
    uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    void main() { vec2 o = uTexel * 0.5; gl_FragColor = 0.25 * (texture2D(tSrc, vUv + vec2(-o.x, -o.y)) + texture2D(tSrc, vUv + vec2(o.x, -o.y)) + texture2D(tSrc, vUv + vec2(-o.x, o.y)) + texture2D(tSrc, vUv + vec2(o.x, o.y))); }`;

  const BLUR_FS = `
    uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
    void main() {
      vec3 s = texture2D(tSrc, vUv).rgb * 0.2270270;
      s += (texture2D(tSrc, vUv + uDir * 1.3846153).rgb + texture2D(tSrc, vUv - uDir * 1.3846153).rgb) * 0.3162162;
      s += (texture2D(tSrc, vUv + uDir * 3.2307692).rgb + texture2D(tSrc, vUv - uDir * 3.2307692).rgb) * 0.0702702;
      gl_FragColor = vec4(s, 1.0);
    }`;

  const FINAL_FS = DEPTH + `
    uniform sampler2D tColor, tAO, tB1, tB2, tB3, tB4, tB5;
    uniform vec2 uTexel; uniform float uAO, uBloom, uFocus, uRange, uMaxBlur, uExposure, uVignette;
    varying vec2 vUv;
    float coc(float z) { return clamp(abs(z - uFocus) / max(uFocus * uRange, 1e-3) - 0.08, 0.0, 1.0) * uMaxBlur; }
    vec3 shade(vec2 uv) { return texture2D(tColor, uv).rgb * mix(1.0, texture2D(tAO, uv).r, uAO); }
    vec3 cineFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
    vec3 cineAces(vec3 c) {
      const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      c *= uExposure / 0.6; c = I * c; c = cineFit(c); c = O * c; return clamp(c, 0.0, 1.0);
    }
    vec3 toSRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
    void main() {
      float z0 = -viewPos(vUv).z, c0 = coc(z0);
      vec3 col = shade(vUv);
      if (c0 > 0.6) {
        // depth of field: golden-angle disc gather; a sample only counts where its own blur reaches this pixel
        vec3 acc = col; float wsum = 1.0;
        for (int i = 0; i < 40; i++) {
          float fi = float(i) + 0.5, rr = sqrt(fi / 40.0) * c0, an = fi * 2.3999632;
          vec2 uv = vUv + vec2(cos(an), sin(an)) * rr * uTexel;
          float zs = -viewPos(uv).z, cs = coc(zs);
          float w = clamp(cs - rr + 1.0, 0.0, 1.0);
          acc += shade(uv) * w; wsum += w;
        }
        col = acc / wsum;
      }
      vec3 bloom = texture2D(tB1, vUv).rgb * 0.30 + texture2D(tB2, vUv).rgb * 0.25 + texture2D(tB3, vUv).rgb * 0.20 + texture2D(tB4, vUv).rgb * 0.15 + texture2D(tB5, vUv).rgb * 0.10;
      col += bloom * uBloom;
      col = toSRGB(cineAces(col));
      vec2 q = vUv - 0.5; q.x *= 0.75;
      col *= 1.0 - uVignette * smoothstep(0.25, 0.75, length(q));
      gl_FragColor = vec4(col, 1.0);
    }`;

  class Post {
    constructor(renderer, w, h) {
      this.r = renderer; this.w = w; this.h = h;
      // ao: strength, aoRadius: feet, bloom: strength, bloomThreshold: HDR level, dof: max blur in px (0 = off),
      // dofRange: how quickly things blur away from the focus (fraction of the focus distance), focus: feet (null = auto)
      this.opts = { ao: 0.7, aoRadius: 0.9, bloom: 0.6, bloomThreshold: 1.1, dof: 12, dofRange: 0.45, focus: null, exposure: 1.08, vignette: 0.2 };
      const HF = THREE.HalfFloatType, lin = THREE.LinearFilter;
      const rt = (w, h, type = HF) => new THREE.WebGLRenderTarget(w, h, { type, minFilter: lin, magFilter: lin, depthBuffer: false });
      this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: 4, minFilter: lin, magFilter: lin });
      this.sceneRT.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      const hw = Math.round(w / 2), hh = Math.round(h / 2);
      this.aoRT = rt(hw, hh, THREE.UnsignedByteType); this.aoRT2 = rt(hw, hh, THREE.UnsignedByteType);
      this.levels = []; let lw = hw, lh = hh;
      for (let i = 0; i < 6; i++) { this.levels.push({ a: rt(lw, lh), b: rt(lw, lh), w: lw, h: lh }); lw = Math.max(1, Math.round(lw / 2)); lh = Math.max(1, Math.round(lh / 2)); }
      const kernel = []; let s = 7;
      const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      for (let i = 0; i < 16; i++) {
        const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 0.85 + 0.15).normalize();
        const k = i / 16; v.multiplyScalar(0.1 + 0.9 * k * k); kernel.push(v);
      }
      const mk = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
      const dt = this.sceneRT.depthTexture;
      this.mAO = mk(AO_FS, { tDepth: { value: dt }, uInvProj: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2(1 / w, 1 / h) }, uRadius: { value: 1 }, uKernel: { value: kernel } });
      this.mAOBlur = mk(AOBLUR_FS, { tDepth: { value: dt }, uInvProj: this.mAO.uniforms.uInvProj, tAO: { value: this.aoRT.texture }, uTexel: { value: new THREE.Vector2(1 / hw, 1 / hh) } });
      this.mBright = mk(BRIGHT_FS, { tColor: { value: this.sceneRT.texture }, uThreshold: { value: 1 }, uKnee: { value: 0.5 } });
      this.mDown = mk(DOWN_FS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
      this.mBlur = mk(BLUR_FS, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
      this.mFinal = mk(FINAL_FS, {
        tDepth: { value: dt }, uInvProj: this.mAO.uniforms.uInvProj, tColor: { value: this.sceneRT.texture }, tAO: { value: this.aoRT2.texture },
        tB1: { value: this.levels[1].a.texture }, tB2: { value: this.levels[2].a.texture }, tB3: { value: this.levels[3].a.texture }, tB4: { value: this.levels[4].a.texture }, tB5: { value: this.levels[5].a.texture },
        uTexel: { value: new THREE.Vector2(1 / w, 1 / h) }, uAO: { value: 1 }, uBloom: { value: 1 }, uFocus: { value: 10 }, uRange: { value: 0.5 }, uMaxBlur: { value: 8 },
        uExposure: { value: 1 }, uVignette: { value: 0.25 } });
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mFinal); this.quad.frustumCulled = false;
      this.qScene = new THREE.Scene(); this.qScene.add(this.quad); this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qScene, this.qCam); }
    // renders the scene with all effects to the screen; `scissorX` limits the final image to x < scissorX (before/after slider)
    render(scene, camera, scissorX) {
      const o = this.opts, r = this.r;
      r.setScissorTest(false);
      r.setRenderTarget(this.sceneRT); r.render(scene, camera);
      this.mAO.uniforms.uProj.value.copy(camera.projectionMatrix); this.mAO.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
      this.mAO.uniforms.uRadius.value = o.aoRadius;
      if (o.ao > 0) { this.pass(this.mAO, this.aoRT); this.pass(this.mAOBlur, this.aoRT2); }
      if (o.bloom > 0) {
        this.mBright.uniforms.uThreshold.value = o.bloomThreshold; this.pass(this.mBright, this.levels[0].a);
        for (let i = 1; i < this.levels.length; i++) {
          const L = this.levels[i], P = this.levels[i - 1];
          this.mDown.uniforms.tSrc.value = P.a.texture; this.mDown.uniforms.uTexel.value.set(1 / P.w, 1 / P.h); this.pass(this.mDown, L.b);
          this.mBlur.uniforms.tSrc.value = L.b.texture; this.mBlur.uniforms.uDir.value.set(1 / L.w, 0); this.pass(this.mBlur, L.a);
          this.mBlur.uniforms.tSrc.value = L.a.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / L.h); this.pass(this.mBlur, L.b);
          [L.a, L.b] = [L.b, L.a];
        }
      }
      const u = this.mFinal.uniforms;
      for (let i = 1; i <= 5; i++) u["tB" + i].value = this.levels[i].a.texture;
      u.uAO.value = o.ao; u.uBloom.value = o.bloom; u.uFocus.value = o.focus || 10; u.uRange.value = o.dofRange; u.uMaxBlur.value = o.dof;
      u.uExposure.value = o.exposure; u.uVignette.value = o.vignette;
      if (scissorX !== undefined) { r.setScissorTest(true); r.setScissor(0, 0, Math.round(scissorX), this.h); }
      this.pass(this.mFinal, null);
      r.setScissorTest(false);
    }
  }
  THREE.CinematicPost = Post;
})();
