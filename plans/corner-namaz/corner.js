// Corner makeover: cinematic namaz (prayer) corner, 6' x 6', emerald wall + fluted oak panel + brass mihrab arch.
// Units are feet. Back wall is z = 0 (qibla side), left wall is x = 0, floor y = 0.
// Timed to the ElevenLabs voiceover in voice.mp3 (pauses found with ffmpeg silencedetect); soundtrack in sound.json.
//   node plans/engine/render.js plans/corner-namaz --check
(function () {
  const OAK_V = () => H.wood("#C8A27A", { tile: 3, clearcoat: 0.35, rot: Math.PI / 2 });
  const OAK_Z = () => H.wood("#C8A27A", { tile: 3, clearcoat: 0.35, rot: Math.PI / 2 });
  const WALNUT = () => H.wood("#6B4426", { tile: 2, clearcoat: 0.4, dark: "#3a2414", light: "#8a5a35" });
  const BRASS = () => H.mat("#D4AF37", { metalness: 1, roughness: 0.26 });
  const CERAMIC = c => H.phys(c, { roughness: 0.3, clearcoat: 0.5 });
  const GOLD = "#ffcf8a";
  const obj = name => { H.curObj = name; };
  const grp = (g, x, y, z) => { const s = new THREE.Group(); s.position.set(x, y, z); g.add(s); return s; };
  function rod(g, a, b, r, m, o) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const mesh = H.cyl(g, 0, 0, 0, r, len, m, Object.assign({ seg: 12 }, o || {}));
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    return mesh;
  }

  // ---------- pointed (mihrab) arch outline ----------
  const AX = 3.2, AY0 = 0.3, AYS = 5.9, APEX = 7.6, AW = 1.25, AT = 0.13;
  function archShape(w, ys, apex, y0) {
    const h = apex - ys, R = (w * w + h * h) / (2 * w), th = Math.atan2(h, w - R), s = new THREE.Shape();
    s.moveTo(-w, y0); s.lineTo(-w, ys); s.absarc(R - w, ys, R, Math.PI, th, true);
    s.absarc(w - R, ys, R, Math.PI - th, 0, true); s.lineTo(w, y0); s.lineTo(-w, y0);
    return s;
  }
  function archPoints(w, ys, apex, y0, n) {
    return archShape(w, ys, apex, y0).getSpacedPoints(n).filter(p => p.y > y0 + 0.2);
  }

  // ---------- textures ----------
  const goldGrad = (c, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#fff0b0"); g.addColorStop(0.45, "#e2b84e"); g.addColorStop(1, "#a8741f"); return g; };
  function star(c, x, y, r, k = 8) {
    c.beginPath();
    for (let i = 0; i <= k * 2; i++) { const a = i * Math.PI / k, rr = i % 2 ? r * 0.55 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath();
  }
  const callig = H.textTex(800, 1040, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = goldGrad(c, h); c.strokeStyle = goldGrad(c, h);
    star(c, w / 2, 120, 46); c.lineWidth = 5; c.stroke();
    star(c, w / 2, 120, 22); c.fill();
    c.lineWidth = 7; c.beginPath(); c.arc(w / 2, 470, 250, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.arc(w / 2, 470, 228, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; c.beginPath(); c.arc(w / 2 + Math.cos(a) * 270, 470 + Math.sin(a) * 270, 7, 0, Math.PI * 2); c.fill(); }
    c.textAlign = "center"; c.textBaseline = "middle"; c.direction = "rtl";
    c.font = '700 300px "Amiri-Bold"'; c.fillText("الله", w / 2, 450);
    c.font = '700 92px "Amiri-Bold"'; c.fillText("بسم الله الرحمن الرحيم", w / 2, 860);
    c.lineWidth = 4; c.beginPath(); c.moveTo(150, 960); c.lineTo(650, 960); c.stroke();
    star(c, w / 2, 960, 16); c.fill();
  });
  const pattern = H.canvasTex(512, 512, (c, w) => {      // lantern cut-out pattern (alpha)
    c.fillStyle = "#c9a24a"; c.fillRect(0, 0, w, w);
    c.globalCompositeOperation = "destination-out";
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      star(c, x * 128 + 64, y * 128 + 64, 40); c.fill();
      c.beginPath(); c.arc(x * 128, y * 128, 14, 0, Math.PI * 2); c.fill();
    }
    c.globalCompositeOperation = "source-over";
  }, [2, 2]);
  const starDecal = H.canvasTex(512, 512, (c, w) => {     // light pattern thrown by the lantern at night
    c.clearRect(0, 0, w, w);
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)");
    for (let i = 0; i < 70; i++) {
      const a = H.rand() * Math.PI * 2, r = Math.sqrt(H.rand()) * w * 0.45, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r;
      c.fillStyle = `rgba(255,255,255,${0.9 - r / w})`; star(c, x, y, 9 + H.rand() * 8); c.fill();
    }
    c.globalCompositeOperation = "destination-in"; c.fillStyle = g; c.fillRect(0, 0, w, w); c.globalCompositeOperation = "source-over";
  });
  const rugTex = H.canvasTex(600, 1040, (c, w, h) => {
    c.fillStyle = "#5e1420"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#cdb98a"; c.fillRect(18, 18, w - 36, h - 36);
    c.fillStyle = "#1f4a3c"; c.fillRect(34, 34, w - 68, h - 68);
    c.fillStyle = "#5e1420"; c.fillRect(60, 60, w - 120, h - 120);
    for (let y = 44; y < h - 40; y += 26) { c.fillStyle = "#e2b84e"; c.fillRect(40, y, 14, 14); c.fillRect(w - 54, y, 14, 14); }
    // mihrab arch at the qibla end (top of the texture faces the wall)
    c.fillStyle = "#3f0d16"; c.strokeStyle = "#d4a843"; c.lineWidth = 8;
    c.beginPath(); c.moveTo(110, 760); c.lineTo(110, 330); c.quadraticCurveTo(110, 170, w / 2, 110); c.quadraticCurveTo(w - 110, 170, w - 110, 330); c.lineTo(w - 110, 760); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e2b84e"; c.fillRect(w / 2 - 3, 150, 6, 110); star(c, w / 2, 290, 34); c.fill();
    for (let y = 400; y < 740; y += 70) for (let x = 170; x < w - 140; x += 70) { c.save(); c.translate(x + 14, y); c.rotate(Math.PI / 4); c.fillStyle = (x + y) % 140 ? "#c9a24a" : "#e9d7a8"; c.fillRect(-9, -9, 18, 18); c.restore(); }
    c.fillStyle = "#1f4a3c"; c.fillRect(110, 800, w - 220, 150);
    for (let x = 130; x < w - 130; x += 48) { star(c, x + 20, 875, 16); c.fillStyle = "#e2b84e"; c.fill(); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(0,0,0,${H.rand() * 0.08})`; c.fillRect(H.rand() * w, H.rand() * h, 2, 2); }
  });
  const beamTex = H.canvasTex(128, 512, (c, w, h) => {
    const gx = c.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "rgba(255,255,255,0)"); gx.addColorStop(0.5, "rgba(255,255,255,1)"); gx.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gx; c.fillRect(0, 0, w, h);
    const gy = c.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, "rgba(0,0,0,1)"); gy.addColorStop(0.25, "rgba(0,0,0,0)"); gy.addColorStop(0.8, "rgba(0,0,0,0)"); gy.addColorStop(1, "rgba(0,0,0,1)");
    c.globalCompositeOperation = "destination-out"; c.fillStyle = gy; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "source-over";
  });

  // ---------- captions (Urdu) timed to the voice ----------
  const CAPS = [
    [0.0, 1.28, "یہ کونا دیکھیے..."], [1.77, 3.04, "خالی اور <b>سُونا</b>۔"], [3.42, 6.53, "آج اسے بناتے ہیں ایک <b>پُرسکون نماز کارنر</b>!"],
    [7.09, 7.7, "سب سے پہلے،"], [8.02, 10.05, "دیوار پر <b>لکڑی کا</b> خوبصورت <b>پینل</b>،"], [10.49, 12.48, "اور اس پر <b>سنہری اسلامی کیلیگرافی</b>۔"],
    [13.05, 14.5, "کونے میں ایک چھوٹی سی <b>شیلف</b>،"], [14.84, 17.7, "جس میں <b>قرآن پاک</b>، <b>تسبیح</b> اور <b>دعاؤں کی کتابیں</b>۔"],
    [18.23, 19.75, "نیچے نرم <b>جائے نماز</b>،"], [20.1, 21.7, "ساتھ میں ایک آرام دہ <b>گدی</b>،"], [21.97, 23.06, "اور ایک چھوٹی سی <b>چوکی</b>۔"],
    [23.58, 25.9, "اوپر سے ہلکی ہلکی روشنی والا <b>لالٹین</b>،"], [26.0, 27.39, "اور ایک <b>ہرا بھرا پودا</b>۔"],
    [27.85, 28.4, "اور اب..."], [28.6, 29.38, "<b>لائٹس آن!</b>"], [29.9, 31.38, "گرم اور ہلکی <b>روشنی</b>،"], [31.88, 33.41, "بالکل <b>سکون</b> بھرا ماحول۔"],
    [34.0, 34.94, "پہلے اور بعد میں..."], [35.2, 37.32, "<b>سبحان اللہ</b>، کیا فرق ہے!"], [37.75, 38.97, "اگلا کونا کون سا بناؤں؟"],
    [39.37, 41.2, "<b>کمنٹ</b> کریں اور <b>فالو</b> ضرور کریں!"]
  ];
  const CUTS = [7.09, 13.05, 18.23, 23.58, 27.85, 33.95];
  let grainCtx = null, capEls = null;

  window.CORNER = {
    room: { wall: "#E4DED3", height: 15 },
    title: "", subtitle: "", footer: "Concept 3D design · Check your room size before buying",
    endLine1: "NAMAZ CORNER",
    endLine2: "اگلا کونا کون سا بناؤں؟",
    button: "FOLLOW FOR MORE",
    duration: 42.3,
    night: [28.6, 0.7],
    slider: [33.95, 37.4],
    end: 37.6,
    beforeAt: 0.5,
    pills: [],
    stills: [{ name: "before.png", t: 1.5 }, { name: "after-day.png", t: 27.6 }, { name: "after-night.png", t: 29.3 }, { name: "slider.png", t: 35.9 }],
    // [t, azimuth°, elevation°, radius, target x, y, z, rest?] — equal times = hard cut
    camera: [
      [0, 40, 9, 24, 3.0, 4.4, 2.4, true], [3.42, 43, 10, 22.5, 3.0, 4.4, 2.4], [7.05, 49, 16, 24, 3.0, 4.7, 2.4, true],
      [7.09, 10, 4, 16, 3.0, 4.2, 0.5, true], [10.45, 17, 7, 14.5, 3.2, 4.6, 0.5], [12.95, 21, 8, 9.5, 3.2, 6.0, 0.3, true],
      [13.05, 80, 3, 11.5, 0.5, 5.05, 1.8, true], [17.7, 66, 6, 10, 0.5, 5.0, 1.8, true],
      [18.23, 38, 50, 15, 3.0, 0.6, 2.8, true], [21.0, 50, 42, 15.5, 3.2, 0.8, 2.8], [23.5, 57, 33, 16.5, 3.6, 1.0, 2.6, true],
      [23.58, 62, -8, 10.5, 4.7, 6.7, 2.1, true], [25.9, 54, 1, 12.5, 4.8, 6.0, 1.8], [27.8, 47, 8, 20, 3.5, 4.4, 2.2, true],
      [27.85, 44, 10, 23, 3.1, 4.4, 2.4, true], [29.4, 44, 10, 22.5, 3.1, 4.4, 2.4], [33.9, 30, 6, 17.5, 3.0, 4.6, 1.8, true],
      [33.95, 44, 10, 23, 3.1, 4.4, 2.4, true], [37.4, 44, 10, 23, 3.1, 4.4, 2.4, true], [42.3, 47, 12, 21, 3.1, 4.6, 2.4, true]
    ],
    camHook(t, cam) {
      cam.fov = 36; cam.updateProjectionMatrix();
      // gentle handheld drift + a small dutch angle on the low lantern shot
      cam.rotateX(0.0022 * Math.sin(t * 1.3) + 0.0012 * Math.sin(t * 3.1 + 1));
      cam.rotateY(0.0025 * Math.sin(t * 0.9 + 2) + 0.001 * Math.sin(t * 2.7));
      const dutch = t >= 23.58 && t < 27.85 ? 0.035 * (1 - Math.min(1, Math.max(0, (t - 25.9) / 1.9))) : 0;
      cam.rotateZ(dutch);
    },
    css: `
      .banner, .title, .sub, .pill, .foot { display: none; }
      .vig { background: radial-gradient(ellipse 80% 62% at 50% 52%, rgba(0,0,0,0) 50%, rgba(0,0,0,.55) 100%); }
      #topgrad { position:absolute; left:0; right:0; top:0; height:330px; background: linear-gradient(rgba(5,10,9,.85), rgba(5,10,9,0)); }
      #toptitle { position:absolute; top:58px; width:100%; text-align:center; }
      #toptitle .en { font-family:"Cinzel"; font-weight:700; font-size:60px; letter-spacing:12px; color:#E8C766; text-shadow:0 2px 14px rgba(0,0,0,.6); }
      #toptitle .ur { font-family:"NotoNastaliqUrdu"; font-size:38px; color:#fff; opacity:.9; margin-top:-4px; direction:rtl; }
      #toptitle .ln { width:420px; height:2px; margin:6px auto 0; background:linear-gradient(90deg, rgba(232,199,102,0), #E8C766, rgba(232,199,102,0)); }
      #bigtitle { position:absolute; top:640px; width:100%; text-align:center; }
      #bigtitle .ur { font-family:"NotoNastaliqUrdu"; font-size:96px; line-height:2; color:#fff; direction:rtl; text-shadow:0 6px 30px rgba(0,0,0,.7); }
      #bigtitle .en { font-family:"Cinzel"; font-weight:700; font-size:78px; letter-spacing:16px; color:#E8C766; text-shadow:0 4px 24px rgba(0,0,0,.7); }
      #bigtitle .ln { width:620px; height:3px; margin:18px auto; background:linear-gradient(90deg, rgba(232,199,102,0), #E8C766, rgba(232,199,102,0)); }
      #chip { position:absolute; top:236px; left:50%; transform:translateX(-50%); font-family:"Cinzel"; font-weight:700; font-size:30px; letter-spacing:8px;
        padding:8px 30px; border-radius:40px; border:2px solid #E8C766; color:#E8C766; background:rgba(6,12,10,.55); }
      #caps { position:absolute; left:40px; right:40px; bottom:250px; text-align:center; }
      .cap { position:absolute; left:0; right:0; bottom:0; font-family:"NotoNastaliqUrdu"; font-size:52px; line-height:2.15; color:#fff; direction:rtl;
        text-shadow:0 3px 14px rgba(0,0,0,.95), 0 0 2px rgba(0,0,0,.9); }
      .cap span { background:rgba(6,12,10,.45); padding:0 26px 10px; border-radius:22px; box-decoration-break:clone; -webkit-box-decoration-break:clone; }
      .cap b { color:#F2D27A; font-weight:700; }
      #lights { position:absolute; top:760px; width:100%; text-align:center; font-family:"Cinzel"; font-weight:700; font-size:118px; letter-spacing:14px;
        color:#FFE6A3; text-shadow:0 0 40px rgba(255,190,90,.95), 0 0 90px rgba(255,160,60,.8); opacity:0; }
      #flash { position:absolute; inset:0; background:radial-gradient(ellipse at 70% 30%, rgba(255,214,150,.95), rgba(255,150,80,.35) 45%, rgba(0,0,0,0) 75%); opacity:0; mix-blend-mode:screen; }
      #grain { position:absolute; inset:0; width:1080px; height:1920px; opacity:.075; mix-blend-mode:overlay; }
      #disc { position:absolute; bottom:24px; width:100%; text-align:center; font-size:20px; color:rgba(255,255,255,.55); font-family:Inter; }
      .tag { background:rgba(8,14,12,.62); border:1.5px solid rgba(232,199,102,.95); border-radius:12px; font-size:24px; letter-spacing:2.5px; padding:8px 18px; }
      .tag small { color:#E8C766; }
      .side { font-family:"Cinzel"; letter-spacing:6px; }
      .end { top:610px; bottom:auto; background:rgba(6,12,10,.78); border:2px solid rgba(232,199,102,.85); }
      .end .l1 { font-family:"Cinzel"; color:#E8C766; letter-spacing:8px; font-size:54px; }
      .end .l2 { font-family:"NotoNastaliqUrdu"; font-size:46px; line-height:2.2; direction:rtl; margin-top:4px; }
      .end .btn { background:#E8C766; color:#0a1512; }
    `,
    overlay: `<div id="topgrad"></div>
      <div id="toptitle"><div class="en">NAMAZ CORNER</div><div class="ur">نماز کارنر</div><div class="ln"></div></div>
      <div id="bigtitle"><div class="ur">پُرسکون نماز کارنر</div><div class="ln"></div><div class="en">NAMAZ CORNER</div></div>
      <div id="chip">BEFORE</div><div id="caps"></div><div id="lights">LIGHTS ON</div>
      <canvas id="grain" width="360" height="640"></canvas><div id="flash"></div><div id="disc">Concept 3D design · Check your room size before buying</div>`,
    onFrame(t, api) {
      const { clamp, prog, eo, eob } = api;
      const $ = id => document.getElementById(id);
      // colour grade: dull & cold before, warm after
      const g = eo(prog(t, 3.42, 0.8)), n = api.night();
      api.canvas.style.filter = `saturate(${(0.28 + 0.84 * g + 0.08 * n).toFixed(3)}) contrast(${(0.92 + 0.14 * g).toFixed(3)}) brightness(${(0.9 + 0.1 * g).toFixed(3)}) sepia(${(0.12 * (1 - g)).toFixed(3)})`;
      // titles
      const big = Math.min(eo(prog(t, 3.5, 0.6)), 1 - prog(t, 6.2, 0.4));
      $("bigtitle").style.opacity = big;
      $("bigtitle").style.transform = `scale(${(0.92 + 0.08 * eo(prog(t, 3.5, 3))).toFixed(4)})`;
      $("bigtitle").style.filter = `blur(${((1 - eo(prog(t, 3.5, 0.6))) * 14).toFixed(1)}px)`;
      const top = Math.min(eo(prog(t, 6.5, 0.6)), 1 - prog(t, 33.9, 0.2)) + (t > 37.4 ? 0 : 0);
      $("toptitle").style.opacity = t < 33.9 ? top : 0;
      $("topgrad").style.opacity = t < 3.4 || t > 6.4 ? 1 : 0.6;
      // BEFORE / AFTER chip
      const chip = $("chip");
      if (t < 3.3) { chip.textContent = "BEFORE"; chip.style.opacity = Math.min(prog(t, 0.2, 0.4), 1 - prog(t, 3.0, 0.3)); chip.style.top = "236px"; }
      else if (t >= 28.6 && t < 33.9) { chip.textContent = "AFTER"; chip.style.opacity = Math.min(prog(t, 28.7, 0.4), 1 - prog(t, 33.6, 0.3)); chip.style.top = "236px"; }
      else chip.style.opacity = 0;
      // LIGHTS ON
      const lo = $("lights"), lp = prog(t, 28.55, 1.3);
      lo.style.opacity = lp > 0 && lp < 1 ? Math.min(lp * 6, 1, (1 - lp) * 3) : 0;
      lo.style.transform = `scale(${(0.8 + 0.25 * eob(Math.min(lp * 2, 1), 1.2)).toFixed(4)})`;
      lo.style.letterSpacing = `${(14 + lp * 12).toFixed(1)}px`;
      // light-leak flash on every cut (+ the lights-on moment)
      let fl = 0;
      CUTS.concat([28.6, 3.42]).forEach(c => { fl = Math.max(fl, 1 - Math.abs(t - c) / 0.2); });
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
      $("caps").style.bottom = t > 37.6 ? "200px" : "250px";
      // film grain (seeded per frame so renders are repeatable)
      if (!grainCtx) grainCtx = $("grain").getContext("2d");
      const img = grainCtx.createImageData(360, 640), d = img.data; let s = (Math.floor(t * 30) * 7919 + 13) % 2147483647;
      for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s & 255); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      grainCtx.putImageData(img, 0, 0);
    },
    items: [
      // ---- BEFORE: plain cold corner, plastic chair + laundry basket ----
      { id: "clutter", beforeOnly: true, at: 3.5, dur: 0.45, build(g) {
        const pl = H.phys("#f2f2ef", { roughness: 0.35 });
        H.rbox(g, 2.3, 3.8, 1.4, 1.52, 1.8, 3.3, pl, 0.04); H.rbox(g, 2.3, 3.8, 1.52, 3.0, 1.72, 1.84, pl, 0.04);
        [[2.4, 1.9], [3.7, 1.9], [2.4, 3.2], [3.7, 3.2]].forEach(([x, z]) => H.cyl(g, x, 0, z, 0.06, 1.4, pl, { rTop: 0.05 }));
        H.cyl(g, 5.1, 0, 1.6, 0.55, 1.2, H.phys("#4f7fb8", { roughness: 0.4, side: THREE.DoubleSide }), { rTop: 0.62, open: true });
        H.contact(g, 3.05, 2.55, 2.0, 2.0, 0.45); H.contact(g, 5.1, 1.6, 1.5, 1.5, 0.45);
      } },

      // ---- emerald paint (rolls up from the corner) ----
      { id: "paint", at: 3.75, dur: 2.6, anim: "sweep", build(g) {
        const m = H.mat("#2E5A4D", { roughness: 0.9 });
        for (let i = 0; i < 14; i++) {
          H.box(g, i * 0.55, (i + 1) * 0.55, 0, 15, 0, 0.015, m, { cast: false });
          H.box(g, 0, 0.015, 0, 15, 0.015 + i * 0.55, 0.015 + (i + 1) * 0.55, m, { cast: false });
        }
      } },

      // ---- sunbeams + dust (day), always on ----
      { id: "air", at: 0, dur: 0.1, build(g) {
        const sunDir = new THREE.Vector3(13, 17, 6.5).normalize(), camDir = new THREE.Vector3(0.7, 0.17, 0.7).normalize();
        const w = camDir.clone().sub(sunDir.clone().multiplyScalar(camDir.dot(sunDir))).normalize(), v = new THREE.Vector3().crossVectors(sunDir, w);
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v, sunDir, w));
        this.beams = [[2.6, 2.2, 1.1], [3.6, 3.2, 0.7], [4.4, 1.8, 1.4], [2.2, 3.8, 0.6]].map(([x, z, wd]) => {
          const m = new THREE.MeshBasicMaterial({ map: beamTex, color: "#fff0d2", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
          const p = new THREE.Mesh(new THREE.PlaneGeometry(wd, 13), m);
          p.quaternion.copy(q); p.position.set(x, 0, z).addScaledVector(sunDir, 6.5); p.userData.noCheck = true; g.add(p); return p;
        });
        this.dust = [];
        for (let i = 0; i < 80; i++) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: H.glowTex, color: "#fff3dc", transparent: true, depthWrite: false, opacity: 0 }));
          const sz = 0.03 + H.rand() * 0.05; s.scale.set(sz, sz, 1);
          s.userData = { noCheck: true, b: [1.2 + H.rand() * 4.6, H.rand() * 8, 0.6 + H.rand() * 4], ph: H.rand() * 9, sp: 0.04 + H.rand() * 0.06 };
          g.add(s); this.dust.push(s);
        }
      }, animate(t) {
        const day = Math.min(1, Math.max(0, (t - 3.6) / 1.2)), n = Math.min(1, Math.max(0, (t - 28.6) / 0.7));
        this.beams.forEach((b, i) => { b.material.opacity = day * (1 - n) * (0.085 + 0.02 * Math.sin(t * 0.7 + i * 2)); });
        this.dust.forEach(s => {
          const u = s.userData, y = (u.b[1] + t * u.sp) % 8;
          s.position.set(u.b[0] + Math.sin(t * 0.21 + u.ph) * 0.35, 0.6 + y, u.b[2] + Math.cos(t * 0.17 + u.ph) * 0.35);
          s.material.opacity = (0.15 + 0.6 * day * (1 - n) + 0.35 * n) * (0.5 + 0.5 * Math.sin(t * 1.3 + u.ph)) * Math.min(1, y / 0.8, (8 - y) / 0.8);
          s.material.color.set(n > 0.5 ? "#ffd08a" : "#fff3dc");
        });
      } },

      // ---- 1. fluted oak wall panel ----
      { id: "panel", at: 8.05, dur: 2.1, anim: "sweep", tag: { text: "FLUTED WOOD PANEL", pos: [1.7, 9.1, 0.3], hold: 1.6 }, build(g) {
        obj("panel"); const oak = OAK_V(), wal = WALNUT();
        H.box(g, 0.9, 5.5, 0, 8.6, 0.015, 0.04, H.mat("#2a1c12", { roughness: 0.9 }), { cast: false });
        H.rbox(g, 0.9, 5.5, 0, 0.3, 0.015, 0.13, wal, 0.015);
        for (let x = 0.95; x + 0.15 <= 5.46; x += 0.2) H.rbox(g, x, x + 0.15, 0.3, 8.45, 0.04, 0.11, oak, 0.03);
        H.rbox(g, 0.85, 5.55, 8.45, 8.6, 0.015, 0.16, wal, 0.02);
      } },
      // ---- 2. brass mihrab arch (rises) ----
      { id: "arch", at: 10.5, dur: 0.9, build(g) {
        obj("arch");
        const outer = archShape(AW, AYS, APEX, AY0), inner = archShape(AW - AT, AYS, APEX - AT * 1.1, AY0 + AT);
        const ring = outer.clone(); ring.holes = [new THREE.Path(inner.getPoints(64))];
        const fg = new THREE.ExtrudeGeometry(ring, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 48 });
        const frame = new THREE.Mesh(fg, BRASS()); frame.position.set(AX, 0, 0.118); H.mark(frame); g.add(frame);
        const insetM = H.nightMat(new THREE.MeshStandardMaterial({ color: "#22463a", roughness: 0.85, emissive: "#3f8f6c", emissiveIntensity: 0 }), 0, 0.22);
        const ig = new THREE.ExtrudeGeometry(inner, { depth: 0.006, bevelEnabled: false, curveSegments: 48 });
        const inset = new THREE.Mesh(ig, insetM); inset.position.set(AX, 0, 0.111); H.mark(inset); g.add(inset);
      }, animate(t, p, h) { const k = Math.max(eob(p), 0.001); h.scale.set(1, k, 1); h.position.y = AY0 * (1 - k); } },
      // ---- 3. golden calligraphy (fades in with a shimmer) ----
      { id: "callig", at: 10.95, dur: 1.4, tag: { text: "GOLD CALLIGRAPHY", pos: [3.2, 8.15, 0.4], hold: 1.5 }, build(g) {
        obj("arch");
        this.m = H.nightMat(new THREE.MeshStandardMaterial({ map: callig, transparent: true, opacity: 0, metalness: 0.85, roughness: 0.3, emissive: "#ffcc66", emissiveMap: callig, emissiveIntensity: 0.15, depthWrite: false }), 0.15, 1.0);
        H.plane(g, 2.0, 2.6, this.m, [AX, 5.95, 0.121], [0, 0, 0], { noCheck: true });
        this.sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: H.glowTex, color: "#fff2c0", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
        this.sh.scale.set(1.3, 1.3, 1); this.sh.userData.noCheck = true; g.add(this.sh);
      }, animate(t, p) {
        this.m.opacity = eo(p);
        const q = clamp((p - 0.15) / 0.85); this.sh.position.set(AX - 1.1 + 2.2 * q, 6.6 - 1.2 * q, 0.3);
        this.sh.material.opacity = q > 0 && q < 1 ? Math.sin(q * Math.PI) * 0.8 : 0;
      } },
      // ---- night glows: arch halo, cove light above the panel ----
      { id: "leds", at: 12.4, dur: 0.1, anim: "none", build(g) {
        archPoints(AW + 0.02, AYS, APEX + 0.02, AY0, 44).forEach(p => H.glow(g, AX + p.x, p.y, 0.2, 0.75, GOLD, 0.28));
        H.glow(g, AX, 3.6, 0.25, 3.6, GOLD, 0.1);
        H.box(g, 0.95, 5.45, 8.43, 8.45, 0.12, 0.15, H.led("#ffd59a", 0.1, 2.4), { cast: false, noCheck: true });
        H.glowLine(g, [1.0, 8.75, 0.25], [5.4, 8.75, 0.25], 10, 1.5, GOLD, 0.3);
        H.glowLine(g, [1.2, 9.6, 0.05], [5.2, 9.6, 0.05], 4, 2.6, GOLD, 0.2);
        H.light(AX, 4.5, 1.4, GOLD, 0.9, 8); H.light(AX, 8.2, 1.0, GOLD, 0.5, 6);
      } },

      // ---- 4. floating shelves on the left wall ----
      { id: "shelf", at: 13.1, dur: 0.7, anim: "drop", tag: { text: "CORNER SHELF", pos: [0.6, 6.55, 1.75], hold: 1.7 }, build(g) {
        obj("shelf"); const oak = OAK_Z(), br = BRASS();
        [4.3, 5.6].forEach(y => {
          H.rbox(g, 0.015, 0.85, y, y + 0.12, 0.5, 2.9, oak, 0.025);
          [0.62, 2.74].forEach(z => H.box(g, 0.015, 0.6, y - 0.05, y, z, z + 0.04, br));
          H.box(g, 0.7, 0.76, y - 0.018, y - 0.002, 0.6, 2.8, H.led("#ffd59a", 0.1, 2.4), { cast: false, noCheck: true });
          H.glowLine(g, [0.8, y - 0.13, 0.7], [0.8, y - 0.13, 2.7], 5, 0.9, GOLD, 0.3);
          H.glow(g, 0.1, y - 0.6, 1.7, 2.2, GOLD, 0.2);
        });
        H.light(1.3, 4.9, 1.7, GOLD, 0.6, 5);
      } },
      // ---- 5. Quran on a rehal + attar bottle ----
      { id: "quran", at: 14.85, dur: 0.5, anim: "popEach", stagger: 0.3, tag: { text: "QURAN PAK", pos: [0.5, 5.15, 1.35], hold: 1.4 }, build(g) {
        obj("quran");
        const r = grp(g, 0.45, 4.42, 1.35), wood = WALNUT(), page = H.phys("#f3ead3", { roughness: 0.8 }), cover = H.phys("#1d4a3a", { roughness: 0.45, clearcoat: 0.3 });
        [-1, 1].forEach(s => {
          const arm = H.rbox(r, -0.25, 0.25, -0.0125, 0.0125, -0.31, 0.31, wood, 0.008); arm.position.set(0, 0.215, 0); arm.rotation.x = -s * 0.7;
          const c = H.rbox(r, -0.23, 0.23, -0.006, 0.006, -0.16, 0.16, cover, 0.004); c.position.set(0, 0.329, s * 0.107); c.rotation.x = -s * 0.7;
          const pg = H.rbox(r, -0.21, 0.21, -0.02, 0.02, -0.15, 0.15, page, 0.008); pg.position.set(0, 0.349, s * 0.09); pg.rotation.x = -s * 0.7;
        });
        obj("attar");
        const a = grp(g, 0.45, 4.42, 0.78);
        H.cyl(a, 0, 0, 0, 0.07, 0.16, H.phys("#b8742a", { roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 }), { rTop: 0.05 });
        H.cyl(a, 0, 0.16, 0, 0.028, 0.08, BRASS()); H.sph(a, 0, 0.27, 0, 0.035, BRASS());
      } },
      // ---- 6. tasbeeh ----
      { id: "tasbeeh", at: 16.45, dur: 0.45, anim: "popEach", tag: { text: "TASBEEH", pos: [0.5, 4.78, 2.45], hold: 1.2 }, build(g) {
        obj("tasbeeh");
        const s = grp(g, 0.42, 4.42, 2.38), bead = H.phys("#1f5c4a", { roughness: 0.2, clearcoat: 1 });
        for (let i = 0; i < 33; i++) { const a = i / 33 * Math.PI * 2; H.sph(s, Math.cos(a) * 0.13, 0.022, Math.sin(a) * 0.2, 0.022, bead); }
        H.sph(s, 0.13, 0.03, 0, 0.03, BRASS());
        H.cyl(s, 0.21, 0.02, 0, 0.02, 0.14, H.fabric("#c9a24a"), { axis: "x" });
      } },
      // ---- 7. dua books + brass dome on the top shelf ----
      { id: "books", at: 16.85, dur: 0.8, anim: "cascade", from: [1.2, 0, 0], tag: { text: "DUA BOOKS", pos: [0.75, 6.4, 1.2], hold: 0.9 }, build(g) {
        obj("books"); H.books(g, "z", 0.6, 1.85, 5.72, 0.08, 0.62, 0.85, ["#1d4a3a", "#7b1e2b", "#e9d7a8", "#2b3a55", "#c9a24a", "#3f2a1d", "#1f5c4a"]);
        obj("bookend"); H.box(g, 0.1, 0.55, 5.72, 6.2, 1.9, 1.94, BRASS());
        obj("dome"); { const d = grp(g, 0.42, 5.72, 2.45); H.cyl(d, 0, 0, 0, 0.17, 0.2, BRASS()); H.sph(d, 0, 0.2, 0, 0.17, BRASS(), [1, 1.15, 1]); H.cyl(d, 0, 0.38, 0, 0.012, 0.14, BRASS()); H.sph(d, 0, 0.54, 0, 0.025, BRASS()); }
      } },

      // ---- 8. jaa-e-namaz (unrolls towards the room) ----
      { id: "rug", at: 18.3, dur: 0.9, tag: { text: "JAA-E-NAMAZ", pos: [3.2, 0.45, 3.4], hold: 1.4 }, build(g) {
        obj("rug");
        const side = H.fabric("#6b1a25"), top = H.phys("#d2c8c8", { map: rugTex, roughness: 1, sheen: 0.2, sheenRoughness: 0.9, sheenColor: new THREE.Color("#6a3038") });
        H.box(g, 2.05, 4.35, 0, 0.03, 0.65, 4.65, [side, side, top, side, side, side], { cast: false });
        const fringe = H.canvasTex(256, 32, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = "#efe3c4"; for (let x = 0; x < w; x += 5) c.fillRect(x, 0, 2.5, h - (x % 3) * 3); });
        H.plane(g, 2.2, 0.16, H.mat("#ffffff", { map: fringe, transparent: true, alphaTest: 0.4, roughness: 1 }), [3.2, 0.012, 4.73], [-Math.PI / 2, 0, 0], { noCheck: true });
      }, animate(t, p, h) { const k = Math.max(eo(p), 0.001); h.scale.set(1, 1, k); h.position.z = 0.65 * (1 - k); } },
      // ---- 9. floor gaddi + bolster ----
      { id: "gaddi", at: 20.15, dur: 0.6, anim: "drop", tag: { text: "GADDI", pos: [1.25, 1.15, 3.2], hold: 1.3 }, build(g) {
        obj("gaddi");
        H.rbox(g, 0.48, 2.0, 0, 0.42, 2.3, 4.1, H.fabric("#C8A35E"), 0.16);
        [[0.86, 2.75], [1.62, 2.75], [0.86, 3.65], [1.62, 3.65], [1.24, 3.2]].forEach(([x, z]) => H.sph(g, x, 0.41, z, 0.03, H.fabric("#8f6f35")));
        H.cyl(g, 0.24, 0.2, 3.2, 0.2, 1.7, H.fabric("#7b1e2b"), { axis: "z" });
        [2.34, 4.06].forEach(z => H.cyl(g, 0.24, 0.2, z, 0.12, 0.02, BRASS(), { axis: "z" }));
        H.contact(g, 1.15, 3.2, 2.4, 2.4, 0.45);
      } },
      // ---- 10. low wooden chowki with tray + bakhoor (smoke) ----
      { id: "chowki", at: 21.95, dur: 0.7, tag: { text: "CHOWKI", pos: [5.1, 1.85, 2.0], hold: 1.0 }, build(g) {
        obj("chowki"); const wal = WALNUT();
        H.rbox(g, 4.55, 5.6, 0.95, 1.05, 1.45, 2.45, wal, 0.025);
        H.rbox(g, 4.63, 5.52, 0.82, 0.95, 1.53, 2.37, wal, 0.015);
        [[4.65, 1.55], [5.5, 1.55], [4.65, 2.35], [5.5, 2.35]].forEach(([x, z]) => H.cyl(g, x, 0, z, 0.05, 0.82, wal, { rTop: 0.065 }));
        obj("tray"); H.cyl(g, 5.07, 1.05, 1.95, 0.32, 0.03, BRASS(), { seg: 48 });
        obj("bakhoor"); { const b = grp(g, 5.18, 1.08, 1.88); H.cyl(b, 0, 0, 0, 0.08, 0.06, BRASS()); H.cyl(b, 0, 0.06, 0, 0.06, 0.12, BRASS(), { rTop: 0.11 });
          H.sph(b, 0, 0.19, 0, 0.1, BRASS(), [1, 0.7, 1]); H.cyl(b, 0, 0.25, 0, 0.012, 0.08, BRASS()); H.sph(b, 0, 0.34, 0, 0.02, BRASS()); }
        H.glow(g, 5.18, 1.3, 1.88, 0.5, "#ff9a4a", 0.7);
        obj("attar2"); H.cyl(g, 4.92, 1.08, 2.1, 0.05, 0.14, H.phys("#2f6b62", { roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 }), { rTop: 0.035 });
        H.cyl(g, 4.92, 1.22, 2.1, 0.02, 0.06, BRASS());
        H.contact(g, 5.07, 1.95, 1.5, 1.5, 0.45);
        this.smoke = [];
        for (let i = 0; i < 18; i++) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: H.aoTex, color: "#d9d4cc", transparent: true, depthWrite: false, opacity: 0 }));
          s.userData = { noCheck: true, ph: i / 18 }; g.add(s); this.smoke.push(s);
        }
      }, animate(t, p, h) {
        const k = 1 - eo(p); h.position.set(2 * k, 0, 2 * k);
        const age = t - this.at;
        this.smoke.forEach((s, i) => {
          const u = (s.userData.ph + t * 0.18) % 1, sz = 0.08 + u * 0.5;
          s.position.set(5.18 + Math.sin(t * 1.1 + i) * 0.06 * u * 4 + u * 0.25, 1.45 + u * 2.4, 1.88 + Math.cos(t * 0.8 + i * 1.7) * 0.05 * u * 4);
          s.scale.set(sz, sz, 1); s.material.opacity = Math.min(1, age) * Math.sin(u * Math.PI) * 0.16;
        });
      } },

      // ---- 11. hanging lantern (drops in on its chain, swings, settles) ----
      { id: "lantern", at: 23.6, dur: 1.8, tag: { text: "LANTERN", pos: [5.0, 8.4, 2.2], hold: 1.5 }, build(g) {
        obj("lantern");
        const br = BRASS(), perf = H.mat("#c9a24a", { map: pattern, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.9, roughness: 0.3 });
        const L = grp(g, 5.0, 6.3, 2.2);
        H.cyl(L, 0, 0, 0, 0.02, 0.2, br, { rTop: 0.14 });
        H.cyl(L, 0, 0.2, 0, 0.36, 0.05, br, { seg: 6 });
        H.cyl(L, 0, 0.25, 0, 0.38, 0.85, perf, { seg: 6, open: true });
        H.cyl(L, 0, 0.25, 0, 0.34, 0.85, H.nightMat(new THREE.MeshStandardMaterial({ color: "#d99a3e", emissive: "#ffb04d", emissiveIntensity: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0.05, 1.3), { seg: 6, open: true, noCheck: true });
        H.cyl(L, 0, 1.1, 0, 0.38, 0.05, br, { seg: 6 });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 8, 0, Math.PI * 2, 0, Math.PI / 2), perf); dome.position.y = 1.15; dome.scale.y = 0.85; H.mark(dome); L.add(dome);
        H.cyl(L, 0, 1.45, 0, 0.03, 0.16, br); H.sph(L, 0, 1.64, 0, 0.045, br);
        for (let k = 0; k < 34; k++) { const lk = H.torus(L, 0, 1.78 + k * 0.17, 0, 0.055, 0.012, br, [0, k % 2 ? Math.PI / 2 : 0, 0]); lk.scale.y = 1.6; }
        H.sph(L, 0, 0.65, 0, 0.12, H.led("#fff1c1", 0.2, 3.2), [1, 1, 1], { noCheck: true });
        H.glow(L, 0, 0.68, 0, 3.0, "#ffbf6a", 0.6);
        const decal = (pos, rot, size, str) => { const m = new THREE.MeshBasicMaterial({ map: starDecal, color: "#ffc477", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
          const p = H.plane(g, size, size, m, pos, rot, { noCheck: true }); p.userData.strength = str; H.glows.push(p); };
        decal([5.0, 0.036, 2.4], [-Math.PI / 2, 0, 0], 5.5, 0.32);
        decal([5.0, 6.9, 0.18], [0, 0, 0], 5.0, 0.3);
        decal([0.02, 6.6, 2.4], [0, Math.PI / 2, 0], 4.5, 0.18);
        H.light(5.0, 6.95, 2.2, "#ffb860", 1.5, 11);
      }, animate(t, p, h) {
        const land = this.at + 0.75, drop = (1 - eo(clamp((t - this.at) / 0.75))) * 5;
        const a = t > land ? 0.11 * Math.exp(-1.6 * (t - land)) * Math.sin(5.2 * (t - land)) : 0;
        const P = [5.0, 15, 2.2], c = Math.cos(a), s = Math.sin(a);
        h.rotation.set(0, 0, a); h.position.set(P[0] - (P[0] * c - P[1] * s), P[1] - (P[0] * s + P[1] * c) + drop, 0);
      } },
      // ---- 12. green plant ----
      { id: "plant", at: 26.0, dur: 0.6, anim: "popEach", tag: { text: "GREEN PLANT", pos: [6.45, 4.6, 0.9], hold: 1.2 }, build(g) {
        obj("plant"); H.pottedPlant(grp(g, 6.45, 0, 0.9), 0, 0, 0, { potR: 0.42, potH: 1.1, pot: "#b9684a", spread: 0.75, height: 2.8, leaves: 46, leafSize: 0.42 });
        H.contact(g, 6.45, 0.9, 1.4, 1.4, 0.45);
      } }
    ]
  };
})();
