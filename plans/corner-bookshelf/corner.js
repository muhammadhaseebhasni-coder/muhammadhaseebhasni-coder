// Corner makeover: floor-to-ceiling L-shaped bookshelf reading corner, 6' x 6', sage green wall + oak.
// Units are feet. Back wall is the plane z = 0 (x runs along it), left wall is x = 0 (z runs along it), floor y = 0.
// Timings follow the ElevenLabs voiceover in voice.mp3 (see sound.json). Check with:
//   node plans/engine/render.js plans/corner-bookshelf --check
(function () {
  const OAK = () => H.wood("#C9A27A", { tile: 3, clearcoat: 0.3 });
  const OAK_Z = () => H.wood("#C9A27A", { tile: 3, clearcoat: 0.3, rot: Math.PI / 2 });
  const OAK_V = () => H.wood("#C39A70", { tile: 3, clearcoat: 0.3, rot: Math.PI / 2 });
  const DOOR = () => H.wood("#B98E63", { tile: 2, clearcoat: 0.35, rot: Math.PI / 2, dark: "#5e3a1c" });
  const BRASS = () => H.mat("#C9A44C", { metalness: 1, roughness: 0.28 });
  const BLACK = () => H.phys("#1b1c1f", { roughness: 0.35, clearcoat: 0.2 });
  const CERAMIC = c => H.phys(c, { roughness: 0.3, clearcoat: 0.5 });
  const PAL = ["#8c2f2b", "#1f3b4d", "#2f6b62", "#e8dcc8", "#6b3e26", "#c9a24a", "#3d405b", "#a3a380", "#d08c60", "#5b7065", "#f1ece2", "#24302b"];
  const WARM = "#ffb867";
  const RUG_T = 0.04;
  const obj = name => { H.curObj = name; };
  function rod(g, a, b, r, m, o) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const mesh = H.cyl(g, 0, 0, 0, r, len, m, Object.assign({ seg: 16 }, o || {}));
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    return mesh;
  }
  // sub-group placed at a base point; things inside are built in local coordinates (used by popEach)
  function grp(g, x, y, z) { const s = new THREE.Group(); s.position.set(x, y, z); g.add(s); return s; }

  // ---- bookshelf geometry ----
  const FRONT = 1.0, TOP = 9.0;
  const BV = [[0.02, 0.1], [2.0, 2.08], [4.0, 4.08], [5.92, 6.0]];      // back wing verticals (x)
  const LV = [[1.0, 1.08], [2.62, 2.7], [4.26, 4.34], [5.92, 6.0]];     // left wing verticals (z)
  const BOARDS = [0.4, 1.9, 3.3, 4.7, 6.1, 7.5];                         // board tops (0.1 thick)
  const BASE = [1.9, 3.3, 4.7, 6.1, 7.5];                                // open tiers (books stand here)
  const BAYB = [[1.06, 2.0], [2.08, 4.0], [4.08, 5.92]];                 // usable x of back bays (corner part hidden)
  const BAYL = [[1.08, 2.62], [2.7, 4.26], [4.34, 5.92]];                // usable z of left bays

  // books helpers: rows slide in from the front of their wing
  function rowB(g, name, x0, x1, tier, maxH) {
    obj(name); const n0 = g.children.length;
    H.books(g, "x", x0, x1, BASE[tier], 0.08, 0.76, maxH || 1.08, PAL);
    g.children.slice(n0).forEach(m => m.userData.from = [0, 0, 1.6]);
  }
  function rowL(g, name, z0, z1, tier, maxH) {
    obj(name); const n0 = g.children.length;
    H.books(g, "z", z0, z1, BASE[tier], 0.08, 0.76, maxH || 1.08, PAL);
    g.children.slice(n0).forEach(m => m.userData.from = [1.6, 0, 0]);
  }
  // horizontal stack of books (axis "x" = back wing, "z" = left wing), returns its top height
  function stack(g, axis, c, y, n, len) {
    const cols = ["#e8dcc8", "#1f3b4d", "#8c2f2b", "#c9a24a", "#3d405b"];
    for (let k = 0; k < n; k++) {
      const m = H.bookMats(cols[(k + Math.round(c * 3)) % cols.length]).cover, w = len / 2 - k * 0.02, y0 = y + k * 0.09;
      if (axis === "x") H.rbox(g, c - w, c + w, y0, y0 + 0.09, 0.2, 0.78 - k * 0.02, m, 0.01);
      else H.rbox(g, 0.2, 0.78 - k * 0.02, y0, y0 + 0.09, c - w, c + w, m, 0.01);
    }
    return y + n * 0.09;
  }
  function vase(g, h, r, col) { H.cyl(g, 0, 0, 0, r * 0.75, h * 0.7, CERAMIC(col), { rTop: r }); H.cyl(g, 0, h * 0.7, 0, r, h * 0.3, CERAMIC(col), { rTop: r * 0.45 }); }
  function basket(g, x1, x2, y1, y2, z1, z2) {
    const weave = H.fabric("#b89b72");
    H.rbox(g, x1, x2, y1, y2, z1, z2, weave, 0.05);
  }
  function frame(g, axis, w, h, art) {
    const fm = H.wood("#2b211a", { tile: 1, roughness: 0.4 });
    const pic = H.canvasTex(256, 320, art);
    if (axis === "x") { H.rbox(g, -w / 2, w / 2, 0, h, 0, 0.07, fm, 0.015); H.plane(g, w - 0.14, h - 0.14, H.mat("#ffffff", { map: pic, roughness: 0.8 }), [0, h / 2, 0.0715], [0, 0, 0], { noCheck: true }); }
    else { H.rbox(g, 0, 0.07, 0, h, -w / 2, w / 2, fm, 0.015); H.plane(g, w - 0.14, h - 0.14, H.mat("#ffffff", { map: pic, roughness: 0.8 }), [0.0715, h / 2, 0], [0, Math.PI / 2, 0], { noCheck: true }); }
  }
  const artA = (c, w, h) => { c.fillStyle = "#f3eee6"; c.fillRect(0, 0, w, h); c.fillStyle = "#d08c60"; c.beginPath(); c.arc(w * 0.45, h * 0.42, 70, 0, Math.PI * 2); c.fill(); c.fillStyle = "#2f6b62"; c.fillRect(w * 0.3, h * 0.55, 120, 90); c.strokeStyle = "#1f3b4d"; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 280); c.bezierCurveTo(90, 220, 160, 300, 236, 240); c.stroke(); };
  const artB = (c, w, h) => { c.fillStyle = "#efe6d6"; c.fillRect(0, 0, w, h); c.strokeStyle = "#3a3a3a"; c.lineWidth = 4; c.beginPath(); c.moveTo(40, 240); c.bezierCurveTo(70, 80, 190, 60, 210, 230); c.stroke(); c.fillStyle = "#c9a24a"; c.beginPath(); c.arc(170, 110, 34, 0, Math.PI * 2); c.fill(); c.fillStyle = "#8c2f2b"; c.fillRect(60, 250, 140, 18); };
  // trailing pothos: pot on a shelf, vines run to the shelf front and hang down in front of the tier below
  function trailing(g, axis, px, y, pz, spreadAlong) {
    H.cyl(g, px, y, pz, 0.17, 0.34, CERAMIC("#f2efe9"), { rTop: 0.21 });
    H.cyl(g, px, y + 0.3, pz, 0.2, 0.03, H.mat("#3b2a1d", { roughness: 1 }), { cast: false });
    const lm = H.leafMat("#5a9a32", "#2f5e1a", "leaf");
    const leaf = (x, yy, z) => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.16), lm);
      l.position.set(x, yy, z); l.rotation.set(-0.4 - H.rand() * 0.8, H.rand() * Math.PI * 2, (H.rand() - 0.5) * 0.8, "YXZ"); H.mark(l); g.add(l);
    };
    for (let i = 0; i < 16; i++) { const a = H.rand() * Math.PI * 2, r = H.rand() * 0.16; leaf(px + Math.cos(a) * r, y + 0.42 + H.rand() * 0.22, pz + Math.sin(a) * r); }
    [-0.32, 0, 0.3].forEach((off, s) => {
      const drop = 0.9 + s * 0.35 + H.rand() * 0.2;
      for (let k = 0; k < 5; k++) {                     // over the shelf top, towards the front edge
        const u = k / 5;
        if (axis === "x") leaf(px + off * u, y + 0.15, pz + 0.18 + u * (0.78 - pz));
        else leaf(px + 0.18 + u * (0.78 - px), y + 0.15, pz + off * u);
      }
      const vine = H.mat("#3f6b25", { roughness: 0.8 });
      if (axis === "x") rod(g, [px + off, y + 0.06, 1.13], [px + off, y + 0.05 - drop, 1.13], 0.008, vine, { noCheck: true });
      else rod(g, [1.13, y + 0.06, pz + off], [1.13, y + 0.05 - drop, pz + off], 0.008, vine, { noCheck: true });
      for (let k = 0; k < 13; k++) {                    // hanging part, in front of the shelf face
        const yy = y + 0.05 - (k / 12) * drop, wob = Math.sin(k * 1.3 + s) * 0.05;
        if (axis === "x") leaf(px + off + wob, yy, 1.13);
        else leaf(1.13, yy, pz + off + wob);
      }
    });
  }

  window.CORNER = {
    title: "CORNER MAKEOVER",
    subtitle: "BOOK SHELF READING CORNER  |  6' × 6'",
    footer: "Concept 3D design · Check your room size before buying",
    endLine1: "BOOK SHELF READING CORNER",
    endLine2: "Which corner should I design next?",
    button: "FOLLOW FOR MORE",
    duration: 38.7,
    night: [25.5, 0.9],
    slider: [30.65, 33.35],
    end: 33.4,
    beforeAt: 0.5,
    pills: [[0, 4.45, "BEFORE"], [4.45, 25.5, "MAKEOVER"], [25.5, 30.65, "AFTER"], [33.35, 99, "AFTER"]],
    stills: [{ name: "before.png", t: 2.0 }, { name: "shelf.png", t: 12.6 }, { name: "after-day.png", t: 24.6 }, { name: "after-night.png", t: 29.2 }, { name: "slider.png", t: 32.0 }],
    // [t, azimuth°, elevation°, radius, target x, target y, target z, rest?]  (azimuth 45 = looking straight into the corner)
    camera: [
      [0, 38, 14, 24, 3.2, 5.5, 3.0, true], [4.45, 41, 15, 23.5, 3.2, 5.5, 3.0], [8.0, 44, 14, 23, 3.2, 5.6, 3.0],
      [12.9, 47, 13, 22.5, 3.2, 5.7, 3.0], [15.2, 49, 10, 18, 3.0, 6.3, 2.8], [17.6, 44, 11, 18.5, 3.0, 6.1, 2.8],
      [20.2, 47, 15, 21.5, 3.4, 4.9, 3.2], [24.4, 43, 14, 22.5, 3.3, 5.3, 3.1, true], [25.5, 44, 14, 23, 3.3, 5.4, 3.1, true],
      [27.0, 46, 12, 22, 3.2, 5.6, 3.0], [30.4, 50, 9, 17.5, 3.0, 6.4, 2.6, true], [30.65, 45, 13, 23, 3.3, 5.5, 3.0, true],
      [33.35, 45, 13, 23, 3.3, 5.5, 3.0, true], [38.7, 42, 13, 24, 3.3, 5.5, 3.0, true]
    ],
    items: [
      // ---- BEFORE: empty, dull corner with a few moving boxes (shrink away) ----
      { id: "clutter", beforeOnly: true, at: 4.05, dur: 0.45, build(g) {
        const card = H.mat("#b08657", { roughness: 0.95 }), tape = H.mat("#d8c39c", { roughness: 0.6 });
        H.rbox(g, 1.4, 3.0, 0, 1.3, 1.2, 2.4, card, 0.02); H.box(g, 1.4, 3.0, 1.3, 1.305, 1.68, 1.92, tape);
        H.rbox(g, 1.6, 2.8, 1.3, 2.2, 1.4, 2.3, card, 0.02);
        H.rbox(g, 3.6, 5.0, 0, 1.1, 2.6, 3.8, card, 0.02); H.box(g, 3.6, 5.0, 1.1, 1.105, 3.1, 3.3, tape);
        H.cyl(g, 5.6, 0, 1.6, 0.42, 0.8, H.phys("#e9e9e6", { roughness: 0.4 }), { rTop: 0.45 });
        H.contact(g, 2.2, 1.8, 2.2, 1.8, 0.5); H.contact(g, 4.3, 3.2, 1.9, 1.7, 0.4); H.contact(g, 5.6, 1.6, 1.2, 1.2, 0.4);
      } },

      // ---- 1. sage green accent paint (rolls up both walls from the corner outwards) ----
      { id: "paint", at: 4.6, dur: 2.6, anim: "sweep", tag: { text: "SAGE GREEN WALL", pos: [4.6, 9.9, 0.1], hold: 1.6 }, build(g) {
        const m = H.mat("#5A6B54", { roughness: 0.88 });
        for (let i = 0; i < 14; i++) {
          H.box(g, i * 0.5, (i + 1) * 0.5, 0, 11, 0, 0.015, m, { cast: false });
          H.box(g, 0, 0.015, 0, 11, 0.015 + i * 0.5, 0.015 + (i + 1) * 0.5, m, { cast: false });
        }
      } },

      // ---- 2. bookshelf frame: verticals drop in ----
      { id: "frame", at: 8.05, dur: 1.5, anim: "cascade", drop: 3, build(g) {
        obj("shelf"); const v = OAK_V();
        BV.forEach(([a, b]) => H.rbox(g, a, b, 0, TOP, 0.02, FRONT, v, 0.012));
        LV.forEach(([a, b]) => H.rbox(g, 0.02, FRONT, 0, TOP, a, b, v, 0.012));
      } },
      // ---- 3. boards slide in, floor to ceiling, with closed cabinets at the bottom ----
      { id: "boards", at: 9.95, dur: 1.9, anim: "cascade", build(g) {
        obj("shelf");
        const fb = [0, 0, 1.8], fl = [1.8, 0, 0];
        const add = (mesh, f) => { mesh.userData.from = f; return mesh; };
        add(H.rbox(g, 0.02, 6.0, 0, 0.3, 0.02, 0.95, OAK(), 0.01), fb);
        add(H.rbox(g, 0.02, 0.95, 0, 0.3, 1.0, 6.0, OAK_Z(), 0.01), fl);
        // cabinet doors (with brass knobs) on the bottom tier
        const doors = [];
        BAYB.concat([[0.1, 1.0]]).slice(0, 3).forEach(([a, b], k) => { const a2 = k === 0 ? 0.1 : a; const mid = (a2 + b) / 2; doors.push(["x", a2 + 0.01, mid - 0.006], ["x", mid + 0.006, b - 0.01]); });
        BAYL.forEach(([a, b]) => { const mid = (a + b) / 2; doors.push(["z", a + 0.01, mid - 0.006], ["z", mid + 0.006, b - 0.01]); });
        doors.forEach(([ax, a, b], k) => {
          const d = new THREE.Group(); g.add(d); d.userData.from = ax === "x" ? fb : fl;
          const knobAt = k % 2 === 0 ? b - 0.12 : a + 0.12;
          if (ax === "x") { H.rbox(d, a, b, 0.42, 1.78, 0.93, 0.99, DOOR(), 0.012); H.sph(d, knobAt, 1.52, 1.02, 0.035, BRASS()); }
          else { H.rbox(d, 0.93, 0.99, 0.42, 1.78, a, b, DOOR(), 0.012); H.sph(d, 1.02, 1.52, knobAt, 0.035, BRASS()); }
        });
        BOARDS.forEach(y => {
          add(H.rbox(g, 0.02, 6.0, y - 0.1, y, 0.02, FRONT, OAK(), 0.015), fb);
          add(H.rbox(g, 0.02, FRONT, y - 0.1, y, 1.0, 6.0, OAK_Z(), 0.015), fl);
        });
        add(H.rbox(g, 0.02, 6.06, TOP, TOP + 0.16, 0.02, 1.06, OAK(), 0.02), [0, 2.5, 0]);
        add(H.rbox(g, 0.02, 1.06, TOP, TOP + 0.16, 1.06, 6.06, OAK_Z(), 0.02), [0, 2.5, 0]);
        add(H.contact(g, 3.0, 1.15, 6.4, 0.9, 0.45), [0, 0, 0]);
        add(H.contact(g, 1.15, 3.5, 0.9, 5.4, 0.45), [0, 0, 0]);
      } },
      { id: "shelftag", at: 11.4, dur: 0.6, anim: "none", tag: { text: "L-SHAPE BOOKSHELF", size: "floor to ceiling", pos: [3.6, 9.75, 0.8], hold: 2.0 }, build() {} },
      // LED strips under every open tier (barely visible by day, glow at night)
      { id: "leds", at: 11.9, dur: 0.1, anim: "none", build(g) {
        const led = H.led("#ffcf8a", 0.12, 2.4);
        [3.2, 4.6, 6.0, 7.4, TOP].forEach(b => {
          BAYB.forEach(([a, c]) => {
            H.box(g, a + 0.05, c - 0.05, b - 0.018, b - 0.002, 0.86, 0.92, led, { cast: false, noCheck: true });
            H.glowLine(g, [a + 0.2, b - 0.12, 0.92], [c - 0.2, b - 0.12, 0.92], 3, 0.9, WARM, 0.3);
            H.glow(g, (a + c) / 2, b - 0.55, 0.12, 1.9, WARM, 0.22);
          });
          BAYL.forEach(([a, c]) => {
            H.box(g, 0.86, 0.92, b - 0.018, b - 0.002, a + 0.05, c - 0.05, led, { cast: false, noCheck: true });
            H.glowLine(g, [0.92, b - 0.12, a + 0.2], [0.92, b - 0.12, c - 0.2], 3, 0.9, WARM, 0.3);
            H.glow(g, 0.12, b - 0.55, (a + c) / 2, 1.9, WARM, 0.22);
          });
        });
        H.light(3.0, 3.0, 1.5, WARM, 0.85, 7); H.light(3.0, 7.0, 1.5, WARM, 0.85, 7);
        H.light(1.5, 3.0, 3.4, WARM, 0.85, 7); H.light(1.5, 7.0, 3.4, WARM, 0.85, 7);
      } },

      // ---- 4. books slide into every shelf ----
      { id: "booksB", at: 13.25, dur: 1.4, anim: "cascade", tag: { text: "BOOKS", size: "in every shelf", pos: [3.0, 6.95, 1.3], hold: 1.6 }, build(g) {
        const [b0, b1, b2] = BAYB;
        rowB(g, "bk-b00", b0[0], b0[1], 0); rowB(g, "bk-b01", b1[0] + 0.04, 3.3, 0); rowB(g, "bk-b02", b2[0] + 0.04, 5.0, 0);
        rowB(g, "bk-b10", b0[0], b0[1], 1, 0.92); rowB(g, "bk-b11", b1[0] + 0.03, b1[1] - 0.03, 1); rowB(g, "bk-b12", b2[0] + 0.04, 4.9, 1);
        rowB(g, "bk-b21", b1[0] + 0.04, 3.0, 2); rowB(g, "bk-b22", b2[0] + 0.03, b2[1] - 0.03, 2);
        rowB(g, "bk-b30", b0[0], b0[1], 3); rowB(g, "bk-b31", 2.9, b1[1] - 0.03, 3); rowB(g, "bk-b32", b2[0] + 0.04, 5.0, 3);
        rowB(g, "bk-b41", 3.45, b1[1] - 0.04, 4, 1.2);
      } },
      { id: "booksL", at: 13.7, dur: 1.3, anim: "cascade", build(g) {
        const [l0, l1, l2] = BAYL;
        rowL(g, "bk-l00", l0[0] + 0.03, l0[1] - 0.03, 0); rowL(g, "bk-l01", 3.7, l1[1] - 0.04, 0); rowL(g, "bk-l02", l2[0] + 0.03, l2[1] - 0.03, 0);
        rowL(g, "bk-l10", l0[0] + 0.04, 2.0, 1); rowL(g, "bk-l11", l1[0] + 0.03, l1[1] - 0.03, 1); rowL(g, "bk-l12", 5.38, l2[1] - 0.04, 1);
        rowL(g, "bk-l21", l1[0] + 0.03, l1[1] - 0.03, 2);
        rowL(g, "bk-l30", l0[0] + 0.03, l0[1] - 0.03, 3); rowL(g, "bk-l31", 3.36, l1[1] - 0.04, 3); rowL(g, "bk-l32", l2[0] + 0.03, l2[1] - 0.03, 3);
        rowL(g, "bk-l42", l2[0] + 0.04, 5.1, 4, 1.2);
      } },

      // ---- 5. green plants ----
      { id: "plants", at: 14.85, dur: 0.5, anim: "popEach", stagger: 0.12, tag: { text: "GREEN PLANTS", pos: [2.9, 8.75, 1.4], hold: 1.3 }, build(g) {
        obj("pl-b01"); H.pottedPlant(grp(g, 3.65, 1.9, 0.5), 0, 0, 0, { potR: 0.2, potH: 0.32, spread: 0.3, height: 0.62, leaves: 20, leafSize: 0.17 });
        obj("pl-b31"); H.pottedPlant(grp(g, 2.45, 6.1, 0.5), 0, 0, 0, { potR: 0.19, potH: 0.3, pot: "#2e3136", spread: 0.3, height: 0.6, leaves: 18, leafSize: 0.16 });
        obj("pl-l20"); H.pottedPlant(grp(g, 0.5, 4.7, 1.85), 0, 0, 0, { potR: 0.2, potH: 0.32, spread: 0.32, height: 0.62, leaves: 20, leafSize: 0.17 });
        obj("pl-b41"); trailing(grp(g, 0, 0, 0), "x", 2.75, 7.5, 0.45);
        obj("pl-l41"); trailing(grp(g, 0, 0, 0), "z", 0.45, 7.5, 3.45);
        obj("pl-floor"); H.pottedPlant(grp(g, 6.95, 0, 0.95), 0, 0, 0, { potR: 0.38, potH: 1.0, pot: "#2e3136", spread: 0.74, height: 2.7, leaves: 44, leafSize: 0.4 });
        H.contact(g, 6.95, 0.95, 1.3, 1.3, 0.45);
      } },

      // ---- 6. decor pieces ----
      { id: "decor", at: 15.7, dur: 0.45, anim: "popEach", stagger: 0.09, tag: { text: "DECOR PIECES", pos: [5.0, 5.75, 1.3], hold: 1.6 }, build(g) {
        obj("dc-stack-b02"); { const s = grp(g, 0, 0, 0); const top = stack(s, "x", 5.5, 1.9, 3, 0.7); H.sph(s, 5.5, top + 0.16, 0.5, 0.16, CERAMIC("#e6dccd"), [1, 1, 1]); }
        obj("dc-frame-b12"); frame(grp(g, 5.42, 3.3, 0.1), "x", 0.78, 0.95, artA);
        obj("dc-vase-b20"); { const s = grp(g, 1.5, 4.7, 0.5); vase(s, 0.75, 0.17, "#efe9df");
          [[-0.05, 0.03], [0.05, -0.02], [0.0, 0.05], [0.06, 0.04], [-0.04, -0.05]].forEach(([dx, dz], k) => rod(s, [0, 0.7, 0], [dx * 5, 1.12 + k * 0.03, dz * 5], 0.011, H.mat("#c8b28a", { roughness: 0.9 }))); }
        obj("dc-stack-b21"); { const s = grp(g, 0, 0, 0); const top = stack(s, "x", 3.5, 4.7, 3, 0.74); H.cyl(s, 3.5, top, 0.5, 0.2, 0.1, CERAMIC("#2f6b62"), { rTop: 0.25 }); }
        obj("dc-vase-b32"); { const s = grp(g, 5.3, 6.1, 0.42); vase(s, 0.72, 0.11, "#d08c60"); }
        obj("dc-ball-b32"); { const s = grp(g, 5.65, 6.1, 0.58); H.sph(s, 0, 0.2, 0, 0.2, CERAMIC("#f2efe9"), [1, 1, 1]); }
        obj("dc-basket-b40"); basket(grp(g, 0, 0, 0), 1.12, 1.94, 7.5, 8.1, 0.15, 0.85);
        obj("dc-basket-b42a"); basket(grp(g, 0, 0, 0), 5.2, 5.86, 7.5, 8.05, 0.15, 0.85);
        obj("dc-basket-l01"); basket(grp(g, 0, 0, 0), 0.15, 0.85, 1.9, 2.55, 2.76, 3.6);
        obj("dc-sculpt-l10"); { const s = grp(g, 0.5, 3.3, 2.3); H.cyl(s, 0, 0, 0, 0.12, 0.1, CERAMIC("#1f2a33")); H.sph(s, 0, 0.32, 0, 0.2, CERAMIC("#c9a24a"), [1, 1.1, 1]); }
        obj("dc-frame-l12"); frame(grp(g, 0.1, 3.3, 4.85), "z", 0.8, 0.95, artB);
        obj("dc-stack-l22"); { const s = grp(g, 0, 0, 0); const top = stack(s, "z", 4.85, 4.7, 3, 0.7); H.sph(s, 0.5, top + 0.13, 4.85, 0.13, CERAMIC("#8c2f2b"), [1, 1, 1]); }
        obj("dc-vase-l22"); { const s = grp(g, 0.5, 4.7, 5.55); vase(s, 0.8, 0.15, "#3d405b"); }
        obj("dc-vase-l31"); { const s = grp(g, 0.5, 6.1, 3.0); vase(s, 0.6, 0.18, "#e8dcc8"); }
        obj("dc-stack-l40"); { const s = grp(g, 0, 0, 0); const top = stack(s, "z", 1.85, 7.5, 4, 0.72); H.cyl(s, 0.5, top, 1.85, 0.16, 0.08, CERAMIC("#c9a24a"), { rTop: 0.2 }); }
        obj("dc-basket-l42"); basket(grp(g, 0, 0, 0), 0.15, 0.85, 7.5, 8.05, 5.22, 5.86);
      } },

      // ---- 7. reading chair (rolls in) ----
      { id: "chair", at: 18.05, dur: 0.9, anim: "slide", from: [3.5, 0, 4.5], tag: { text: "READING CHAIR", pos: [3.6, 3.75, 3.6], hold: 2.0 }, build(g) {
        obj("chair");
        const ch = new THREE.Group(); ch.position.set(3.4, RUG_T, 3.4); ch.rotation.y = Math.PI / 4; g.add(ch);
        const vel = H.fabric("#C48A2C"), cream = H.fabric("#EDE4D3"), leg = OAK_V();
        [[-0.92, 0.78], [0.92, 0.78], [-0.92, -0.78], [0.92, -0.78]].forEach(([x, z]) => H.cyl(ch, x, 0, z, 0.05, 0.52, leg, { rTop: 0.07 }));
        H.rbox(ch, -1.15, 1.15, 0.5, 0.95, -1.0, 1.0, vel, 0.1);
        H.rbox(ch, -0.86, 0.86, 0.95, 1.32, -0.62, 0.98, vel, 0.14);
        const back = H.rbox(ch, -1.15, 1.15, 0.95, 3.1, -1.05, -0.62, vel, 0.16); back.rotation.x = -0.12;
        [-1, 1].forEach(s => H.rbox(ch, s > 0 ? 0.86 : -1.15, s > 0 ? 1.15 : -0.86, 0.95, 1.95, -0.95, 0.98, vel, 0.13));
        const pil = H.rbox(ch, -0.52, 0.52, 1.32, 2.3, -0.6, -0.36, cream, 0.1); pil.rotation.x = -0.16;
        H.contact(g, 3.4, 3.4, 2.9, 2.9, 0.42, RUG_T + 0.004);
      } },
      // ---- 8. small side table with mug, books and a candle ----
      { id: "sidetable", at: 20.4, dur: 0.7, anim: "drop", tag: { text: "SIDE TABLE", pos: [5.6, 2.75, 1.9], hold: 1.8 }, build(g) {
        obj("sidetable");
        const x = 5.55, z = 1.75, m = BLACK();
        H.cyl(g, x, RUG_T, z, 0.4, 0.05, m, { rTop: 0.38 });
        H.cyl(g, x, RUG_T + 0.05, z, 0.05, 1.77, m);
        H.cyl(g, x, 1.86, z, 0.62, 0.08, OAK(), { seg: 48 });
        obj("st-mug"); H.cyl(g, 5.25, 1.94, 1.5, 0.11, 0.28, CERAMIC("#c46a46"));
        H.torus(g, 5.25, 2.08, 1.36, 0.065, 0.017, CERAMIC("#c46a46"), [0, 0, 0]);
        H.cyl(g, 5.25, 2.2, 1.5, 0.1, 0.01, H.mat("#3b2416", { roughness: 0.2 }), { cast: false, noCheck: true });
        obj("st-books"); H.rbox(g, 5.48, 5.98, 1.94, 2.03, 1.6, 2.2, H.bookMats("#1f3b4d").cover, 0.01); H.rbox(g, 5.52, 5.95, 2.03, 2.12, 1.64, 2.14, H.bookMats("#e8dcc8").cover, 0.01);
        obj("st-candle"); H.cyl(g, 5.72, 2.12, 1.9, 0.09, 0.2, H.phys("#e9dcc7", { roughness: 0.4, transparent: true, opacity: 0.92 }));
        H.sph(g, 5.72, 2.36, 1.9, 0.03, H.led("#ffcf7a", 0.6, 3.5), [0.7, 1.4, 0.7], { noCheck: true });
        H.glow(g, 5.72, 2.38, 1.9, 0.8, "#ffb35c", 0.8);
        H.light(5.72, 2.6, 1.9, "#ffb35c", 0.5, 4);
        H.contact(g, x, z, 1.1, 1.1, 0.45, RUG_T + 0.004);
      } },
      // ---- 9. tripod floor lamp ----
      { id: "lamp", at: 22.55, dur: 0.6, anim: "pop", pivot: [1.75, 0, 5.55], tag: { text: "FLOOR LAMP", pos: [1.8, 6.0, 5.6], hold: 1.5 }, build(g) {
        obj("lamp");
        const cx = 1.75, cz = 5.55, apex = [cx, 4.3, cz], wood = OAK_V();
        [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6].forEach(a => rod(g, [cx + Math.cos(a) * 0.55, RUG_T + 0.01, cz + Math.sin(a) * 0.55], apex, 0.03, wood));
        H.cyl(g, cx, 4.28, cz, 0.04, 0.3, BRASS());
        const shadeM = H.led("#efe4cf", 0.0, 0.75); shadeM.side = THREE.DoubleSide; shadeM.roughness = 0.9;
        H.cyl(g, cx, 4.4, cz, 0.55, 0.9, shadeM, { open: true, seg: 48 });
        H.sph(g, cx, 4.78, cz, 0.12, H.led("#fff1c1", 0.2, 3.0), [1, 1, 1], { noCheck: true });
        H.glow(g, cx, 4.85, cz, 3.2, "#ffcf8a", 0.55);
        H.light(cx, 4.7, cz, "#ffcf8a", 1.6, 9);
        H.contact(g, cx, cz, 1.4, 1.4, 0.35, RUG_T + 0.004);
      } },
      // ---- 10. soft round rug (unrolls under everything) ----
      { id: "rug", at: 23.35, dur: 0.8, anim: "grow", pivot: [3.4, 0, 3.4], tag: { text: "SOFT RUG", pos: [4.4, 0.6, 5.3], hold: 1.3 }, build(g) {
        obj("rug");
        const top = H.canvasTex(1024, 1024, (c, w) => {
          c.fillStyle = "#EEE6D8"; c.fillRect(0, 0, w, w);
          for (let i = 0; i < 26000; i++) { const v = 200 + Math.floor(H.rand() * 50); c.fillStyle = `rgba(${v},${v - 8},${v - 20},.5)`; c.fillRect(H.rand() * w, H.rand() * w, 2, 2 + H.rand() * 3); }
          c.lineWidth = 26; c.strokeStyle = "rgba(181,100,60,.85)"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.43, 0, Math.PI * 2); c.stroke();
          c.lineWidth = 8; c.strokeStyle = "rgba(90,107,84,.8)"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.385, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = "rgba(181,100,60,.35)"; c.lineWidth = 5;
          for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.1, w / 2 + Math.sin(a) * w * 0.1); c.lineTo(w / 2 + Math.cos(a) * w * 0.33, w / 2 + Math.sin(a) * w * 0.33); c.stroke(); }
        });
        const bump = H.canvasTex(512, 512, (c, w) => { c.fillStyle = "#808080"; c.fillRect(0, 0, w, w); for (let i = 0; i < 30000; i++) { const v = Math.floor(H.rand() * 255); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(H.rand() * w, H.rand() * w, 2, 2); } }, [3, 3], false);
        const topM = H.phys("#ffffff", { map: top, bumpMap: bump, bumpScale: 0.02, roughness: 1, sheen: 0.4, sheenRoughness: 0.9, sheenColor: new THREE.Color("#888888") });
        const side = H.fabric("#E3D9C8");
        H.cyl(g, 3.4, 0, 3.4, 2.3, RUG_T, [side, topM, side], { seg: 96, cast: false });
      } },
      // tag only: LED strips (narration at ~27-30s)
      { id: "ledtag", at: 27.6, dur: 0.5, anim: "none", tag: { text: "WARM LED STRIPS", pos: [3.0, 7.05, 1.3], hold: 2.4 }, build() {} }
    ]
  };
})();
