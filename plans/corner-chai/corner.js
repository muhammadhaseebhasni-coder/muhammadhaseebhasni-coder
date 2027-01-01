// Corner makeover: winter chai corner, terracotta walls + oak slat panel, brass tea trolley, jar shelves, two armchairs, floor lamp.
// Units are feet. Back wall is z = 0, left wall is x = 0, floor y = 0.
// Timed to the ElevenLabs voiceover in voice.mp3 (pauses found with ffmpeg silencedetect); soundtrack in sound.json.
// The first 5 seconds show the finished corner at night (hook), then the story starts from the empty corner.
//   node plans/engine/render.js plans/corner-chai --check
(function () {
  const OAK = () => H.wood("#C99E6E", { tile: 3, clearcoat: 0.3, rot: Math.PI / 2 });
  const WALNUT = () => H.wood("#6B4426", { tile: 2, clearcoat: 0.4, dark: "#3a2414", light: "#8a5a35", tex: "american_walnut_veneer" });
  const BRASS = () => H.mat("#D4AF37", { metalness: 1, roughness: 0.28 });
  const GLASS = () => H.phys("#f4f1ea", { roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false });
  const WARM = "#ffc27a";
  const INTRO = 5.0;                 // before this the finished corner is shown (night)
  let REAL = 0;                      // real video time (animations use it, the build state may differ)
  const obj = name => { H.curObj = name; };
  const grp = (g, x, y, z, ry) => { const s = new THREE.Group(); s.position.set(x, y, z); if (ry) s.rotation.y = ry; g.add(s); return s; };
  function rod(g, a, b, r, m, o) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const mesh = H.cyl(g, 0, 0, 0, r, len, m, Object.assign({ seg: 12 }, o || {}));
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    return mesh;
  }

  // ---------- textures ----------
  const kilimTex = H.canvasTex(1024, 768, (c, w, h) => {           // flat-woven kilim: terracotta, cream, indigo, mustard
    const red = "#9a3f2c", cream = "#e3d3b4", ind = "#2c3550", mus = "#c0903a";
    c.fillStyle = cream; c.fillRect(0, 0, w, h); c.fillStyle = red; c.fillRect(24, 24, w - 48, h - 48);
    c.fillStyle = cream; c.fillRect(60, 60, w - 120, h - 120); c.fillStyle = ind; c.fillRect(74, 74, w - 148, h - 148);
    const dia = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - ry); c.lineTo(x + rx, y); c.lineTo(x, y + ry); c.lineTo(x - rx, y); c.closePath(); c.fill(); };
    for (let x = 40; x < w; x += 44) { dia(x, 42, 14, 14, mus); dia(x, h - 42, 14, 14, mus); }
    for (let y = 86; y < h - 60; y += 44) { dia(42, y, 14, 14, mus); dia(w - 42, y, 14, 14, mus); }
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
      const x = 190 + col * 215, y = 190 + row * 195;
      dia(x, y, 92, 84, red); dia(x, y, 66, 60, cream); dia(x, y, 42, 38, mus); dia(x, y, 18, 16, ind);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => dia(x + dx * 106, y + dy * 96, 10, 10, cream));
    }
    for (let i = 0; i < 24000; i++) { c.fillStyle = `rgba(${H.rand() < 0.5 ? "0,0,0" : "255,240,220"},${H.rand() * 0.08})`; c.fillRect(H.rand() * w, H.rand() * h, 2, 2); }
    for (let y = 0; y < h; y += 3) { c.fillStyle = "rgba(0,0,0,.05)"; c.fillRect(0, y, w, 1); }
  });
  function labelTex(urdu, en) {                                  // paper label for a glass jar
    return H.textTex(256, 192, (c, w, h) => {
      c.fillStyle = "#efe4cc"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "#7a4a2a"; c.lineWidth = 5; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 2; c.strokeRect(20, 20, w - 40, h - 40);
      c.fillStyle = "#4a2a18"; c.textAlign = "center"; c.direction = "rtl";
      c.font = '54px "NotoNastaliqUrdu"'; c.fillText(urdu, w / 2, 104);
      c.direction = "ltr"; c.font = '22px "Cinzel"'; c.fillText(en, w / 2, 158);
    });
  }
  const signTex = H.textTex(512, 256, (c, w, h) => {              // small wooden sign on the top shelf
    c.fillStyle = "#3b2416"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#d4a24e"; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = "#f0c46a"; c.textAlign = "center"; c.direction = "rtl"; c.font = '104px "NotoNastaliqUrdu"'; c.fillText("چائے", w / 2, 150);
    c.direction = "ltr"; c.font = '28px "Cinzel"'; c.fillText("GARAM  •  MEETHI", w / 2, 222);
  });
  const leafTex = H.canvasTex(256, 256, (c, w) => {               // granules inside the jars: chai patti (UV only for colour noise)
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 5000; i++) { const v = 60 + H.rand() * 160; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(H.rand() * w, H.rand() * w, 2 + H.rand() * 3, 2 + H.rand() * 3); }
  });

  // ---------- captions (Urdu) timed to the voice ----------
  const CAPS = [
    [0.0, 1.17, "سردیوں کی <b>شام</b> ہو،"], [1.53, 3.32, "اور ہاتھ میں <b>گرم چائے</b> کا کپ..."], [3.6, 4.87, "تو مزہ ہی کچھ اور ہے!"],
    [5.34, 6.56, "لیکن یہ کونا دیکھیے،"], [6.96, 8.74, "بالکل <b>خالی</b> اور <b>بے رنگ</b>۔"], [9.15, 10.23, "آئیے اسے بناتے ہیں،"],
    [10.62, 13.13, "سردیوں کا سب سے پیارا <b>چائے کارنر</b>!"], [13.71, 17.33, "دیوار پر گرم <b>ٹیراکوٹا رنگ</b> اور <b>لکڑی کے پینل</b>۔"],
    [17.88, 19.36, "پھر ایک خوبصورت <b>چائے ٹرالی</b>،"], [19.72, 21.37, "جس پر <b>کیتلی</b> اور <b>کپ</b> سجے ہیں۔"],
    [21.79, 25.76, "اوپر شیلف پر <b>چائے پتی</b>، <b>چینی</b> اور <b>الائچی</b> کے شیشے کے جار۔"],
    [26.14, 28.25, "ساتھ میں دو <b>آرام دہ کرسیاں</b>،"], [28.61, 29.65, "نرم <b>کشن</b> کے ساتھ۔"],
    [30.17, 30.97, "تھوڑے سے <b>پودے</b>،"], [31.22, 32.74, "اور ایک گرم روشنی والا <b>لیمپ</b>۔"],
    [33.33, 33.73, "اور اب..."], [34.11, 36.42, "جب شام کو <b>بتی جلتی</b> ہے، تو دیکھیے!"],
    [37.05, 38.46, "پہلے... اور <b>اب</b>!"], [39.04, 40.06, "<b>ماشاءاللہ!</b>"], [40.42, 41.68, "اگلا کونا کون سا بناؤں؟"],
    [42.04, 44.7, "<b>کمنٹ</b> میں ضرور بتائیے، اور <b>فالو</b> کر لیجیے!"]
  ];
  const CUTS = [3.55, INTRO, 13.66, 17.82, 21.72, 26.02, 30.08, 33.28, 36.95];
  let grainCtx = null, capEls = null;

  // armchair placements (shared by the chairs and their cushions)
  const CH1 = [1.95, 3.85, 1.1], CH2 = [6.55, 3.25, -0.25];
  const LAMP = [5.5, 0.85];

  window.CORNER = {
    room: { wall: "#ECE8E1", height: 15, floorTex: "herringbone_parquet", floorTile: 6, floorColor: "#8a6242" },
    assets: { textures: ["herringbone_parquet:2k"], models: ["tea_set_01", "ArmChair_01", "potted_plant_01", "potted_plant_04", "wicker_basket_02", "plastic_monobloc_chair_01", "brass_pot_01", "jug_01"] },
    title: "", subtitle: "", footer: "Concept 3D design · Check your room size before buying",
    endLine1: "CHAI CORNER",
    endLine2: "اگلا کونا کون سا بناؤں؟",
    button: "FOLLOW FOR MORE",
    duration: 45.6,
    night: [34.6, 0.8],
    slider: [36.95, 40.3],
    end: 40.4,
    beforeAt: 6.0,
    stateTime(t) { REAL = t; return t < INTRO ? 44 : t; },
    post: { dof: 14 },
    pills: [],
    stills: [{ name: "hook.png", t: 1.5 }, { name: "before.png", t: 7.0 }, { name: "after-day.png", t: 33.0 }, { name: "after-night.png", t: 36.3 }, { name: "slider.png", t: 38.7 }],
    // [t, azimuth°, elevation°, radius, target x, y, z, rest?] — equal times = hard cut
    camera: [
      [0, 24, 13, 7.2, 3.15, 3.35, 1.05, true], [3.5, 34, 11, 6.0, 3.2, 3.35, 1.05],
      [3.55, 47, 11, 22, 3.7, 4.0, 2.6, true], [4.95, 44, 10, 21, 3.7, 4.0, 2.6],
      [INTRO, 40, 9, 25, 3.6, 4.2, 2.5, true], [8.8, 44, 10, 23.5, 3.6, 4.2, 2.5], [13.62, 47, 12, 22.5, 3.6, 4.4, 2.5, true],
      [13.66, 18, 5, 17.5, 3.2, 4.8, 0.5, true], [17.78, 27, 8, 15.5, 3.3, 4.7, 0.5, true],
      [17.82, 52, 14, 11.5, 3.3, 2.4, 1.1, true], [21.68, 38, 16, 8.6, 3.3, 3.0, 1.0, true],
      [21.72, 28, 3, 9.6, 3.1, 5.35, 0.5, true], [25.98, 40, 2, 8.6, 3.1, 5.35, 0.5, true],
      [26.02, 44, 38, 20, 4.0, 1.5, 2.9, true], [30.04, 48, 30, 19, 4.0, 1.7, 2.8, true],
      [30.08, 62, 8, 15, 4.4, 3.6, 1.5, true], [33.24, 52, 9, 16.5, 4.0, 3.7, 1.7, true],
      [33.28, 44, 10, 23.5, 3.7, 4.1, 2.6, true], [36.9, 44, 10, 22.2, 3.7, 4.1, 2.6, true],
      [36.95, 44, 10, 23.5, 3.7, 4.1, 2.6, true], [40.3, 44, 10, 23.5, 3.7, 4.1, 2.6, true], [45.6, 47, 12, 21.5, 3.7, 4.3, 2.6, true]
    ],
    camHook(t, cam) {
      cam.fov = 36; cam.updateProjectionMatrix();
      cam.rotateX(0.0022 * Math.sin(t * 1.3) + 0.0012 * Math.sin(t * 3.1 + 1));
      cam.rotateY(0.0025 * Math.sin(t * 0.9 + 2) + 0.001 * Math.sin(t * 2.7));
    },
    css: `
      .banner, .title, .sub, .pill, .foot { display: none; }
      .vig { background: radial-gradient(ellipse 80% 62% at 50% 52%, rgba(0,0,0,0) 50%, rgba(0,0,0,.55) 100%); }
      #topgrad { position:absolute; left:0; right:0; top:0; height:330px; background: linear-gradient(rgba(18,9,5,.85), rgba(18,9,5,0)); }
      #toptitle { position:absolute; top:58px; width:100%; text-align:center; }
      #toptitle .en { font-family:"Cinzel"; font-weight:700; font-size:60px; letter-spacing:12px; color:#F2B766; text-shadow:0 2px 14px rgba(0,0,0,.6); }
      #toptitle .ur { font-family:"NotoNastaliqUrdu"; font-size:38px; color:#fff; opacity:.9; margin-top:-4px; direction:rtl; }
      #toptitle .ln { width:420px; height:2px; margin:6px auto 0; background:linear-gradient(90deg, rgba(242,183,102,0), #F2B766, rgba(242,183,102,0)); }
      #bigtitle { position:absolute; top:640px; width:100%; text-align:center; }
      #bigtitle .ur { font-family:"NotoNastaliqUrdu"; font-size:96px; line-height:2; color:#fff; direction:rtl; text-shadow:0 6px 30px rgba(0,0,0,.7); }
      #bigtitle .en { font-family:"Cinzel"; font-weight:700; font-size:78px; letter-spacing:16px; color:#F2B766; text-shadow:0 4px 24px rgba(0,0,0,.7); }
      #bigtitle .ln { width:620px; height:3px; margin:18px auto; background:linear-gradient(90deg, rgba(242,183,102,0), #F2B766, rgba(242,183,102,0)); }
      #chip { position:absolute; top:236px; left:50%; transform:translateX(-50%); font-family:"Cinzel"; font-weight:700; font-size:30px; letter-spacing:8px;
        padding:8px 30px; border-radius:40px; border:2px solid #F2B766; color:#F2B766; background:rgba(18,9,5,.55); }
      #caps { position:absolute; left:40px; right:40px; bottom:250px; text-align:center; }
      .cap { position:absolute; left:0; right:0; bottom:0; font-family:"NotoNastaliqUrdu"; font-size:52px; line-height:2.15; color:#fff; direction:rtl;
        text-shadow:0 3px 14px rgba(0,0,0,.95), 0 0 2px rgba(0,0,0,.9); }
      .cap span { background:rgba(18,9,5,.45); padding:0 26px 10px; border-radius:22px; box-decoration-break:clone; -webkit-box-decoration-break:clone; }
      .cap b { color:#F6C27A; font-weight:700; }
      #lights { position:absolute; top:760px; width:100%; text-align:center; font-family:"Cinzel"; font-weight:700; font-size:118px; letter-spacing:14px;
        color:#FFE2A8; text-shadow:0 0 40px rgba(255,180,90,.95), 0 0 90px rgba(255,140,60,.8); opacity:0; }
      #flash { position:absolute; inset:0; background:radial-gradient(ellipse at 70% 30%, rgba(255,210,150,.95), rgba(255,140,70,.35) 45%, rgba(0,0,0,0) 75%); opacity:0; mix-blend-mode:screen; }
      #grain { position:absolute; inset:0; width:1080px; height:1920px; opacity:.075; mix-blend-mode:overlay; }
      #disc { position:absolute; bottom:24px; width:100%; text-align:center; font-size:20px; color:rgba(255,255,255,.55); font-family:Inter; }
      .tag { background:rgba(18,9,5,.62); border:1.5px solid rgba(242,183,102,.95); border-radius:12px; font-size:24px; letter-spacing:2.5px; padding:8px 18px; }
      .tag small { color:#F2B766; }
      .side { font-family:"Cinzel"; letter-spacing:6px; }
      .end { top:610px; bottom:auto; background:rgba(18,9,5,.78); border:2px solid rgba(242,183,102,.85); }
      .end .l1 { font-family:"Cinzel"; color:#F2B766; letter-spacing:8px; font-size:54px; }
      .end .l2 { font-family:"NotoNastaliqUrdu"; font-size:46px; line-height:2.2; direction:rtl; margin-top:4px; }
      .end .btn { background:#F2B766; color:#1a0d06; }
    `,
    overlay: `<div id="topgrad"></div>
      <div id="toptitle"><div class="en">CHAI CORNER</div><div class="ur">چائے کارنر</div><div class="ln"></div></div>
      <div id="bigtitle"><div class="ur">سردیوں کا چائے کارنر</div><div class="ln"></div><div class="en">CHAI CORNER</div></div>
      <div id="chip">BEFORE</div><div id="caps"></div><div id="lights">LIGHTS ON</div>
      <canvas id="grain" width="360" height="640"></canvas><div id="flash"></div><div id="disc">Concept 3D design · Check your room size before buying</div>`,
    onFrame(t, api) {
      const { prog, eo, eob } = api;
      const $ = id => document.getElementById(id);
      // colour grade: warm hook, dull & cold before, warm after
      const g = t < INTRO ? 1 : eo(prog(t, 9.3, 1.2)), n = api.night();
      api.canvas.style.filter = `saturate(${(0.3 + 0.78 * g - 0.1 * n).toFixed(3)}) contrast(${(0.92 + 0.14 * g).toFixed(3)}) brightness(${(0.9 + 0.1 * g).toFixed(3)}) sepia(${(0.12 * (1 - g)).toFixed(3)})`;
      // titles
      const big = Math.min(eo(prog(t, 10.6, 0.6)), 1 - prog(t, 13.1, 0.4));
      $("bigtitle").style.opacity = big;
      $("bigtitle").style.transform = `scale(${(0.92 + 0.08 * eo(prog(t, 10.6, 3))).toFixed(4)})`;
      $("bigtitle").style.filter = `blur(${((1 - eo(prog(t, 10.6, 0.6))) * 14).toFixed(1)}px)`;
      const top = t < INTRO ? Math.min(eo(prog(t, 0.3, 0.6)), 1 - prog(t, 4.7, 0.3)) : Math.min(eo(prog(t, 13.7, 0.6)), 1 - prog(t, 36.9, 0.2));
      $("toptitle").style.opacity = top;
      $("topgrad").style.opacity = t > 10.4 && t < 13.5 ? 0.6 : 1;
      // BEFORE / AFTER chip
      const chip = $("chip");
      if (t >= INTRO && t < 9.4) { chip.textContent = "BEFORE"; chip.style.opacity = Math.min(prog(t, INTRO + 0.2, 0.4), 1 - prog(t, 9.1, 0.3)); chip.style.top = "236px"; }
      else if (t >= 35.2 && t < 36.95) { chip.textContent = "AFTER"; chip.style.opacity = Math.min(prog(t, 35.3, 0.4), 1 - prog(t, 36.7, 0.25)); chip.style.top = "236px"; }
      else chip.style.opacity = 0;
      // LIGHTS ON
      const lo = $("lights"), lp = prog(t, 34.55, 1.3);
      lo.style.opacity = lp > 0 && lp < 1 ? Math.min(lp * 6, 1, (1 - lp) * 3) : 0;
      lo.style.transform = `scale(${(0.8 + 0.25 * eob(Math.min(lp * 2, 1), 1.2)).toFixed(4)})`;
      lo.style.letterSpacing = `${(14 + lp * 12).toFixed(1)}px`;
      // light-leak flash on every cut (+ the lights-on moment)
      let fl = 0;
      CUTS.concat([34.6, 9.3]).forEach(c => { fl = Math.max(fl, 1 - Math.abs(t - c) / 0.2); });
      $("flash").style.opacity = (Math.max(0, fl) * 0.55).toFixed(3);
      // captions
      if (!capEls) {
        capEls = CAPS.map(([a, b, txt]) => { const d = document.createElement("div"); d.className = "cap"; d.innerHTML = `<span>${txt}</span>`; $("caps").appendChild(d); return d; });
      }
      CAPS.forEach(([a, b], i) => {
        const nextA = i + 1 < CAPS.length ? CAPS[i + 1][0] : 99, end = Math.min(b + 0.3, nextA - 0.02);
        const op = Math.min(prog(t, a - 0.05, 0.15), 1 - prog(t, end - 0.12, 0.12));
        capEls[i].style.opacity = op > 0 ? op : 0;
        capEls[i].style.transform = `translateY(${((1 - eo(prog(t, a - 0.05, 0.25))) * 26).toFixed(1)}px)`;
      });
      $("caps").style.bottom = t > 40.3 ? "200px" : "250px";
      // film grain (seeded per frame so renders are repeatable)
      if (!grainCtx) grainCtx = $("grain").getContext("2d");
      const img = grainCtx.createImageData(360, 640), d = img.data; let s = (Math.floor(t * 30) * 7919 + 13) % 2147483647;
      for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s & 255); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      grainCtx.putImageData(img, 0, 0);
    },
    items: [
      // ---- BEFORE: plastic chair + carton in a plain white corner ----
      { id: "clutter", beforeOnly: true, at: 9.3, dur: 0.45, build(g) {
        H.model(g, "plastic_monobloc_chair_01", 3.4, 0, 2.6, { height: 2.9, rotY: 0.5 });
        H.rbox(g, 1.2, 2.5, 0, 1.1, 0.6, 1.6, H.phys("#c49a64", { roughness: 0.9 }), 0.02);
        H.box(g, 1.18, 2.52, 0.98, 1.0, 1.0, 1.2, H.mat("#d9c8a0", { roughness: 0.6 }));
        H.contact(g, 3.4, 2.6, 2.4, 2.4, 0.45); H.contact(g, 1.85, 1.1, 1.8, 1.4, 0.45);
      } },

      // ---- terracotta paint (rolls up from the corner, both walls) ----
      { id: "paint", at: 13.8, dur: 1.7, anim: "sweep", build(g) {
        const m = H.pbr("plastered_wall", { color: "#9A5A42", noMap: true, tile: 6, roughness: 1, normal: 0.4 }) || H.mat("#9A5A42", { roughness: 0.95 });
        for (let i = 0; i < 14; i++) {
          H.box(g, i * 0.6, (i + 1) * 0.6, 0, 15, 0, 0.015, m, { cast: false, noCheck: true });
          H.box(g, 0, 0.015, 0, 15, 0.015 + i * 0.6, 0.015 + (i + 1) * 0.6, m, { cast: false, noCheck: true });
        }
      } },

      // ---- sunbeams + dust (day), always on ----
      { id: "air", at: 0, dur: 0.1, build(g) {
        const beamTex = H.canvasTex(64, 256, (c, w, h) => {
          const gx = c.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "rgba(255,255,255,0)"); gx.addColorStop(0.5, "rgba(255,255,255,1)"); gx.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = gx; c.fillRect(0, 0, w, h);
          const gy = c.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, "rgba(0,0,0,1)"); gy.addColorStop(0.25, "rgba(0,0,0,0)"); gy.addColorStop(0.8, "rgba(0,0,0,0)"); gy.addColorStop(1, "rgba(0,0,0,1)");
          c.globalCompositeOperation = "destination-out"; c.fillStyle = gy; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "source-over";
        });
        const sunDir = new THREE.Vector3(13, 17, 6.5).normalize(), camDir = new THREE.Vector3(0.7, 0.17, 0.7).normalize();
        const w = camDir.clone().sub(sunDir.clone().multiplyScalar(camDir.dot(sunDir))).normalize(), v = new THREE.Vector3().crossVectors(sunDir, w);
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v, sunDir, w));
        this.beams = [[2.8, 2.6, 1.1], [3.8, 3.4, 0.7], [4.6, 2.0, 1.4], [2.2, 4.0, 0.6]].map(([x, z, wd]) => {
          const m = new THREE.MeshBasicMaterial({ map: beamTex, color: "#fff0d2", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
          const p = new THREE.Mesh(new THREE.PlaneGeometry(wd, 13), m);
          p.quaternion.copy(q); p.position.set(x, 0, z).addScaledVector(sunDir, 6.5); p.userData.noCheck = true; g.add(p); return p;
        });
        this.dust = [];
        for (let i = 0; i < 70; i++) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: H.glowTex, color: "#fff3dc", transparent: true, depthWrite: false, opacity: 0 }));
          const sz = 0.03 + H.rand() * 0.05; s.scale.set(sz, sz, 1);
          s.userData = { noCheck: true, b: [1.2 + H.rand() * 5, H.rand() * 8, 0.6 + H.rand() * 4], ph: H.rand() * 9, sp: 0.04 + H.rand() * 0.06 };
          g.add(s); this.dust.push(s);
        }
      }, animate(t) {
        const T = REAL, day = T < INTRO ? 0 : Math.min(1, Math.max(0, (T - 9.3) / 1.2)), n = Math.min(1, Math.max(0, (t - 34.6) / 0.8));
        this.beams.forEach((b, i) => { b.material.opacity = day * (1 - n) * (0.08 + 0.02 * Math.sin(T * 0.7 + i * 2)); });
        this.dust.forEach(s => {
          const u = s.userData, y = (u.b[1] + T * u.sp) % 8;
          s.position.set(u.b[0] + Math.sin(T * 0.21 + u.ph) * 0.35, 0.6 + y, u.b[2] + Math.cos(T * 0.17 + u.ph) * 0.35);
          s.material.opacity = (0.15 + 0.55 * day * (1 - n) + 0.35 * n) * (0.5 + 0.5 * Math.sin(T * 1.3 + u.ph)) * Math.min(1, y / 0.8, (8 - y) / 0.8);
          s.material.color.set(n > 0.5 ? "#ffd08a" : "#fff3dc");
        });
      } },

      // ---- 1. oak slat panel on the back wall ----
      { id: "panel", at: 15.55, dur: 1.7, anim: "sweep", tag: { text: "WOODEN SLAT PANEL", pos: [3.3, 9.0, 0.3], hold: 1.4 }, build(g) {
        obj("panel"); const oak = OAK(), wal = WALNUT();
        H.rbox(g, 1.2, 5.4, 0, 0.3, 0.015, 0.11, wal, 0.015);
        for (let x = 1.25; x + 0.15 <= 5.36; x += 0.2) H.rbox(g, x, x + 0.15, 0.3, 8.45, 0.04, 0.1, oak, 0.03);
        H.box(g, 1.2, 5.4, 0, 8.6, 0.015, 0.04, H.mat("#4a2e1a", { roughness: 0.9 }), { cast: false });   // dark backing goes in last
        H.rbox(g, 1.15, 5.45, 8.45, 8.6, 0.015, 0.14, wal, 0.02);
      } },

      // ---- 2. brass + walnut tea trolley (rolls in from the right) ----
      { id: "trolley", at: 17.95, dur: 1.1, tag: { text: "TEA TROLLEY", pos: [3.3, 3.55, 1.9], hold: 1.2 }, build(g) {
        obj("trolley"); const br = BRASS(), wal = WALNUT();
        const X0 = 2.1, X1 = 4.5, Z0 = 0.3, Z1 = 1.8;
        [[X0 + 0.06, Z0 + 0.06], [X1 - 0.06, Z0 + 0.06], [X0 + 0.06, Z1 - 0.06], [X1 - 0.06, Z1 - 0.06]].forEach(([x, z]) => {
          H.cyl(g, x, 0.36, z, 0.035, 2.62, br, { seg: 16 });
          H.cyl(g, x, 0.3, z, 0.05, 0.06, br, { seg: 16 });
          H.cyl(g, x, 0.15, z, 0.15, 0.07, H.mat("#1d1d1d", { roughness: 0.6 }), { axis: "x", seg: 20 });
        });
        // trays with a raised rim
        [[1.05, 1.15], [2.85, 2.95]].forEach(([y0, y1]) => {
          H.rbox(g, X0 + 0.02, X1 - 0.02, y0, y1, Z0 + 0.02, Z1 - 0.02, wal, 0.02);
          H.box(g, X0 + 0.02, X1 - 0.02, y1, y1 + 0.1, Z0 + 0.02, Z0 + 0.05, br); H.box(g, X0 + 0.02, X1 - 0.02, y1, y1 + 0.1, Z1 - 0.05, Z1 - 0.02, br);
          H.box(g, X0 + 0.02, X0 + 0.05, y1, y1 + 0.1, Z0 + 0.05, Z1 - 0.05, br); H.box(g, X1 - 0.05, X1 - 0.02, y1, y1 + 0.1, Z0 + 0.05, Z1 - 0.05, br);
        });
        // handle bar on the right
        rod(g, [X1 + 0.02, 2.98, Z0 + 0.2], [X1 + 0.3, 2.98, Z0 + 0.2], 0.03, br); rod(g, [X1 + 0.02, 2.98, Z1 - 0.2], [X1 + 0.3, 2.98, Z1 - 0.2], 0.03, br);
        rod(g, [X1 + 0.3, 2.98, Z0 + 0.2], [X1 + 0.3, 2.98, Z1 - 0.2], 0.035, br);
        H.contact(g, 3.3, 1.05, 3.0, 2.0, 0.5, 0.004);
      }, animate(t, p, h) { const k = 1 - eo(p); h.position.x = 5.5 * k; } },

      // ---- 3. teapot, cups + saucers, sugar pot (top tier), biscuit basket + milk jug (lower tier) ----
      { id: "teaset", at: 19.8, dur: 0.5, anim: "popEach", stagger: 0.22, tag: { text: "KETTLE & CUPS", pos: [3.3, 4.3, 1.1], hold: 1.3 }, build(g) {
        obj("teapot"); const tp = grp(g, 2.8, 2.95, 0.7); H.model(tp, "tea_set_01", 0, 0, 0, { only: ["teapot_01"], height: 0.7, rotY: Math.PI / 2 });
        obj("cup1"); const c1 = grp(g, 2.75, 2.95, 1.4);
        H.model(c1, "tea_set_01", 0, 0, 0, { only: ["saucer_circular_04"], scale: 1.15 }); H.model(c1, "tea_set_01", 0, 0.065, 0, { only: ["cup_small_01"], scale: 1.15, rotY: 0.6 });
        obj("cup2"); const c2 = grp(g, 3.55, 2.95, 1.4);
        H.model(c2, "tea_set_01", 0, 0, 0, { only: ["saucer_circular_03"], scale: 1.15 }); H.model(c2, "tea_set_01", 0, 0.065, 0, { only: ["cup_small_02"], scale: 1.15, rotY: 1.2 });
        obj("sugar"); const su = grp(g, 4.05, 2.95, 0.7); H.model(su, "tea_set_01", 0, 0, 0, { only: ["sugar_cup_01"], scale: 1.4 });
        obj("basket"); const bk = grp(g, 2.75, 1.15, 1.05); H.model(bk, "wicker_basket_02", 0, 0, 0, { only: ["base"], height: 0.75 });
        [[-0.12, 0.03], [0.1, -0.08], [0.02, 0.12]].forEach(([dx, dz], i) => H.rbox(bk, dx - 0.13, dx + 0.13, 0.62 + i * 0.03, 0.68 + i * 0.03, dz - 0.07, dz + 0.07, H.phys("#c98a45", { roughness: 0.8 }), 0.02, { noCheck: true }));
        obj("jug"); const jg = grp(g, 3.95, 1.15, 1.05); H.model(jg, "jug_01", 0, 0, 0, { height: 0.62, rotY: 2.4 });
        // steam (teapot spout + the two cups)
        this.steam = [];
        [[2.8, 3.6, 0.7, 0.9], [2.75, 3.25, 1.4, 0.7], [3.55, 3.25, 1.4, 0.7]].forEach(([x, y, z, s], j) => {
          for (let i = 0; i < 12; i++) {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: H.aoTex, color: "#f4efe8", transparent: true, depthWrite: false, opacity: 0 }));
            sp.userData = { noCheck: true, ph: i / 12, b: [x, y, z, s], j }; g.add(sp); this.steam.push(sp);
          }
        });
        H.contact(g, 2.8, 0.72, 1.2, 0.8, 0.4, 2.952); H.contact(g, 3.15, 1.4, 1.8, 0.8, 0.3, 2.952);
      }, animate(t, p, h, inner) {
        const kids = inner.children; let j = 0;
        kids.forEach(m => { if (m.isSprite || m.userData.noCheck) return; const pj = prog(t, this.at + j * this.stagger, this.dur), k = Math.max(eob(pj, 1.2), 0.001); m.visible = pj > 0; m.scale.set(k, k, k); j++; });
        const T = REAL, age = REAL < INTRO ? 5 : t - this.at;
        this.steam.forEach((s, i) => {
          const [x, y, z, sc] = s.userData.b, u = (s.userData.ph + T * 0.32) % 1, sz = (0.06 + u * 0.32) * sc;
          s.visible = true;
          s.position.set(x + Math.sin(T * 1.4 + i) * 0.04 * u * 3 - u * 0.1, y + u * 1.3 * sc, z + Math.cos(T * 1.1 + i * 1.7) * 0.04 * u * 3);
          s.scale.set(sz, sz * 1.3, 1); s.material.opacity = Math.min(1, Math.max(0, age - 0.4)) * Math.sin(u * Math.PI) * (0.1 + 0.08 * clamp((t - 34.6) / 0.8));
        });
      } },

      // ---- 4. walnut floating shelves with hanging mugs ----
      { id: "shelves", at: 21.85, dur: 0.7, anim: "drop", tag: { text: "FLOATING SHELVES", pos: [3.1, 7.35, 0.6], hold: 1.0 }, build(g) {
        obj("shelves"); const wal = WALNUT(), br = BRASS();
        [4.85, 6.25].forEach(y => {
          H.rbox(g, 1.6, 4.6, y, y + 0.15, 0.11, 1.0, wal, 0.02);
          H.box(g, 1.75, 4.45, y - 0.02, y, 0.85, 0.9, H.led("#ffd59a", 0.1, 2.4), { cast: false, noCheck: true });
          H.glowLine(g, [1.9, y - 0.12, 0.92], [4.3, y - 0.12, 0.92], 6, 0.9, WARM, 0.3);
          H.glow(g, 3.1, y - 0.7, 0.2, 2.6, WARM, 0.22);
        });
        // brass hooks + mugs under the lower shelf
        const mugC = ["#b5533a", "#efe6d6", "#2f5a5a", "#d09a3c"];
        [2.0, 2.6, 3.6, 4.2].forEach((x, i) => {
          obj("mug" + i); H.cyl(g, x, 4.6, 0.6, 0.015, 0.25, br, { seg: 8 });
          const mg = grp(g, x, 4.55, 0.6, 0.7 + i * 0.15);
          const cm = H.phys(mugC[i], { roughness: 0.25, clearcoat: 0.6, side: THREE.DoubleSide });
          H.cyl(mg, 0, -0.2, 0, 0.14, 0.34, cm, { axis: "x", open: true, seg: 28 }); H.cyl(mg, -0.16, -0.2, 0, 0.135, 0.02, cm, { axis: "x", seg: 28 });
          H.torus(mg, 0, 0, 0, 0.07, 0.018, cm, [0, 0, 0]);
        });
        H.light(3.1, 4.5, 1.2, WARM, 0.55, 5); H.light(3.1, 5.9, 1.2, WARM, 0.4, 5);
      } },
      // ---- 5. glass jars: chai patti, cheeni, elaichi ----
      { id: "jars", at: 22.95, dur: 0.5, anim: "popEach", stagger: 0.7, tag: { text: "GLASS JARS", pos: [3.1, 6.05, 0.9], hold: 2.0 }, build(g) {
        const jars = [["chaipatti", 2.25, "#3a2010", 0.72, "چائے پتی", "CHAI PATTI"], ["cheeni", 3.15, "#f3f0ea", 0.78, "چینی", "CHEENI"], ["elaichi", 4.05, "#7f8f3a", 0.66, "الائچی", "ELAICHI"]];
        jars.forEach(([id, x, col, fill, ur, en]) => {
          obj(id); const j = grp(g, x, 5.0, 0.52);
          const content = new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, bumpMap: leafTex, bumpScale: 0.02 });
          H.cyl(j, 0, 0.02, 0, 0.27, 0.9 * fill, content, { seg: 32 });
          H.cyl(j, 0, 0, 0, 0.3, 0.95, GLASS(), { seg: 40 });
          H.cyl(j, 0, 0.95, 0, 0.31, 0.12, WALNUT(), { seg: 40 }); H.cyl(j, 0, 1.07, 0, 0.09, 0.06, BRASS(), { seg: 24 });
          const a = 0.55, lm = new THREE.MeshStandardMaterial({ map: labelTex(ur, en), roughness: 0.8 });
          H.plane(j, 0.36, 0.27, lm, [Math.sin(a) * 0.305, 0.5, Math.cos(a) * 0.305], [0, a, 0], { noCheck: true });
        });
        // top shelf: brass pot + wooden sign
        obj("brasspot"); const bp = grp(g, 2.1, 6.4, 0.55); H.model(bp, "brass_pot_01", 0, 0, 0, { height: 0.62 });
        obj("sign"); const sg = grp(g, 3.25, 6.4, 0.46); sg.rotation.x = -0.12;
        H.box(sg, -0.56, 0.56, 0, 0.56, -0.04, 0.04, WALNUT()); H.plane(sg, 1.08, 0.54, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.7 }), [0, 0.28, 0.042], [0, 0, 0], { noCheck: true });
        H.contact(g, 3.15, 0.52, 2.8, 0.9, 0.35, 5.002);
      } },

      // ---- 6. kilim rug (unrolls) ----
      { id: "rug", at: 25.95, dur: 0.6, build(g) {
        obj("rug"); const side = H.fabric("#7a3424"), top = H.phys("#c2b6a8", { map: kilimTex, roughness: 1, sheen: 0.3, sheenRoughness: 0.8, sheenColor: new THREE.Color("#6a4030") });
        H.box(g, 0.9, 7.6, 0, 0.025, 1.95, 5.9, [side, side, top, side, side, side], { cast: false, noCheck: true });
      }, animate(t, p, h) { const k = Math.max(eo(p), 0.001); h.scale.set(1, 1, k); h.position.z = 1.95 * (1 - k); } },
      // ---- 7. two armchairs ----
      { id: "chair1", at: 26.35, dur: 0.7, anim: "drop", tag: { text: "ARMCHAIRS", pos: [4.2, 4.2, 3.4], hold: 1.8 }, build(g) {
        obj("chair1"); H.model(g, "ArmChair_01", CH1[0], 0.025, CH1[1], { height: 3.4, rotY: CH1[2], tint: "#d9b48a" });
        H.contact(g, CH1[0], CH1[1], 3.2, 3.2, 0.55, 0.03);
      } },
      { id: "chair2", at: 27.25, dur: 0.7, anim: "drop", build(g) {
        obj("chair2"); H.model(g, "ArmChair_01", CH2[0], 0.025, CH2[1], { height: 3.4, rotY: CH2[2], tint: "#d9b48a" });
        H.contact(g, CH2[0], CH2[1], 3.2, 3.2, 0.55, 0.03);
      } },
      // ---- 8. cushions + throw ----
      { id: "cushions", at: 28.65, dur: 0.45, anim: "popEach", stagger: 0.25, tag: { text: "SOFT CUSHIONS", pos: [1.9, 3.6, 3.75], hold: 1.2 }, build(g) {
        obj("cushions");
        const mk = ([x, z, ry], col, col2) => {
          const c = grp(g, x, 0, z, ry), k = grp(c, 0, 2.15, -0.62); k.rotation.x = -0.28;
          H.rbox(k, -0.55, 0.55, -0.4, 0.4, -0.13, 0.13, H.fabric(col), 0.12, { noCheck: true });
          H.rbox(k, -0.18, 0.18, -0.18, 0.18, 0.11, 0.15, H.fabric(col2), 0.03, { noCheck: true });
        };
        mk(CH1, "#a8472f", "#e0b05a"); mk(CH2, "#2f4f5a", "#e0b05a");
      } },
      // ---- 9. plants: tall floor plant (corner) + small one on the top shelf ----
      { id: "plants", at: 30.2, dur: 0.55, anim: "popEach", stagger: 0.35, tag: { text: "GREEN PLANTS", pos: [0.85, 4.3, 1.15], hold: 1.2 }, build(g) {
        obj("plant1"); const p1 = grp(g, 0.85, 0, 1.15); H.model(p1, "potted_plant_01", 0, 0, 0, { height: 3.7 });
        obj("plant2"); const p2 = grp(g, 4.2, 6.4, 0.55); H.model(p2, "potted_plant_04", 0, 0, 0, { height: 0.8 });
        H.contact(g, 0.85, 1.15, 1.8, 1.8, 0.5, 0.004);
      } },
      // ---- 10. floor lamp with a linen drum shade ----
      { id: "lamp", at: 31.5, dur: 0.6, anim: "drop", tag: { text: "WARM FLOOR LAMP", pos: [5.5, 6.3, 0.85], hold: 1.3 }, build(g) {
        obj("lamp"); const br = BRASS(), [x, z] = LAMP;
        H.cyl(g, x, 0, z, 0.38, 0.08, H.phys("#2b2622", { roughness: 0.3, clearcoat: 0.6 }), { seg: 40 });
        H.cyl(g, x, 0.08, z, 0.035, 4.8, br, { seg: 16 });
        const shade = H.nightMat(new THREE.MeshPhysicalMaterial({ color: "#ddcdb0", roughness: 0.95, side: THREE.DoubleSide, emissive: "#ffb766", emissiveIntensity: 0, sheen: 0.3 }), 0, 1.5);
        H.cyl(g, x, 4.85, z, 0.72, 0.95, shade, { open: true, seg: 48, rTop: 0.62, noCheck: true });
        H.sph(g, x, 5.15, z, 0.1, H.led("#fff1c1", 0.2, 3.0), [1, 1, 1], { noCheck: true });
        H.glow(g, x, 5.3, z, 3.2, "#ffbf6a", 0.55); H.glow(g, x, 4.0, z, 5.0, "#ff9f50", 0.15);
        H.light(x, 5.25, z, "#ffb566", 2.3, 14); H.light(4.2, 4.5, 5.2, "#ffb070", 0.9, 14);
        H.contact(g, x, z, 1.1, 1.1, 0.5, 0.004);
      } },
      // ---- night: string lights above the panel ----
      { id: "fairy", at: 34.2, dur: 0.6, anim: "none", build(g) {
        obj("fairy"); const bulb = H.led("#ffd79a", 0.05, 3.0), wire = H.mat("#3a2a1a", { roughness: 0.7 });
        const pts = [1.3, 2.7, 4.1, 5.35];
        for (let s = 0; s < 3; s++) {
          const a = pts[s], b = pts[s + 1];
          for (let i = 0; i <= 10; i++) {
            const u = i / 10, x = a + (b - a) * u, y = 8.75 - Math.sin(u * Math.PI) * 0.5;
            if (i < 10) { const u2 = (i + 1) / 10; rod(g, [x, y, 0.2], [a + (b - a) * u2, 8.75 - Math.sin(u2 * Math.PI) * 0.5, 0.2], 0.008, wire, { noCheck: true }); }
            if (i % 2 === 1) { H.sph(g, x, y - 0.06, 0.2, 0.04, bulb, [1, 1.3, 1], { noCheck: true }); H.glow(g, x, y - 0.06, 0.24, 0.45, WARM, 0.7); }
          }
        }
        H.glowLine(g, [1.3, 8.4, 0.1], [5.35, 8.4, 0.1], 8, 2.2, WARM, 0.12);
      } }
    ]
  };
})();
