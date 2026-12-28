// Usage: node plans/engine/render.js <plan-folder> [--3d] [--stills-only]
// Reads <plan-folder>/plan.js and writes PNG stills + a 1080x1920 MP4 (Shorts/Reels) into that folder.
// --3d renders the 3D walkthrough (3d.html) to video-3d.mp4 and uses voiceover-3d.json for narration.
// A folder containing corner.js (instead of plan.js) is rendered as a corner makeover (corner.html).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { once } = require("events");

const dir = path.resolve(process.argv[2] || ".");
const stillsOnly = process.argv.includes("--stills-only");
const is3d = process.argv.includes("--3d");
const sfx = is3d ? "-3d" : "";
const FPS = 30;

(async () => {
  const isCorner = fs.existsSync(path.join(dir, "corner.js"));
  const tpl = fs.readFileSync(path.join(__dirname, isCorner ? "corner.html" : is3d ? "3d.html" : "plan.html"), "utf8");
  const html = tpl.replace("/*THREE*/", () => fs.readFileSync(path.join(__dirname, "vendor", "three.min.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "vendor", "GLTFLoader.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "post.js"), "utf8"))
    .replace(isCorner ? "/*DESIGN*/" : "/*PLAN*/", () => fs.readFileSync(path.join(dir, isCorner ? "corner.js" : "plan.js"), "utf8"));
  // web fonts in engine/vendor/fonts are embedded so canvases and overlays can use them (family = file name without extension)
  const fontDir = path.join(__dirname, "vendor", "fonts");
  const faces = fs.existsSync(fontDir) ? fs.readdirSync(fontDir).filter(f => /\.(ttf|otf|woff2?)$/.test(f)) : [];
  const fontCss = faces.map(f => `@font-face{font-family:"${path.parse(f).name}";src:url(data:font/${path.extname(f).slice(1)};base64,${fs.readFileSync(path.join(fontDir, f)).toString("base64")});}`).join("\n");
  const families = faces.map(f => path.parse(f).name);
  const page_html = html.replace("</head>", () => `<style>${fontCss}</style></head>`);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on("pageerror", e => console.error("page error:", e.message));
  page.on("console", m => { if ((m.type() === "warning" || m.type() === "error") && !m.text().includes("GL Driver")) console.log("page:", m.text()); });
  // real textures / models (engine/vendor/assets, filled by assets.py) are served to the page from a fake host
  const assetDir = path.join(__dirname, "vendor", "assets");
  await page.route("https://assets.local/**", async route => {
    const f = path.join(assetDir, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!f.startsWith(assetDir) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    const ext = path.extname(f), type = { ".jpg": "image/jpeg", ".png": "image/png", ".gltf": "model/gltf+json", ".bin": "application/octet-stream" }[ext] || "application/octet-stream";
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "Content-Type": type, "Access-Control-Allow-Origin": "*" } });
  });
  await page.setContent(page_html, { waitUntil: "load" });
  if (await page.evaluate(() => typeof window.START === "function")) {
    const list = await page.evaluate(() => H.assetList(window.CORNER));
    const missing = list.filter(a => { const [k, n] = a.split(":"); return !fs.existsSync(path.join(assetDir, k === "tex" ? "textures" : "models", n)); });
    if (missing.length) spawnSync("python3", [path.join(__dirname, "assets.py"), ...missing], { stdio: "inherit" });
    await page.evaluate(() => window.START());
  }
  await page.evaluate(async fams => { for (const f of fams) await document.fonts.load(`40px "${f}"`, "abc ابج"); await document.fonts.ready;
    if (window.REFRESH_TEXT) window.REFRESH_TEXT(); }, families);
  if (process.argv.includes("--check")) {
    const res = await page.evaluate(() => window.CHECK ? window.CHECK() : ["no checker for this mode"]);
    console.log(res.length ? "OVERLAPS:\n" + res.join("\n") : "No overlaps found.");
    await browser.close(); return;
  }
  const duration = await page.evaluate(() => window.DURATION);
  // --preview=<outdir>:t1,t2,...  writes f<t>.png for each time (quick look before a full render)
  const pv = process.argv.find(a => a.startsWith("--preview="));
  if (pv) {
    const [out, ts] = pv.slice(10).split(":"); fs.mkdirSync(out, { recursive: true });
    // --clean hides titles, captions and tags (for thumbnails / page covers)
    if (process.argv.includes("--clean")) await page.addStyleTag({ content: "#ov, #ov * { display: none !important; }" });
    for (const t of ts.split(",").map(Number)) { await page.evaluate(t => window.render(t), t); await page.screenshot({ path: path.join(out, `f${t}.png`) }); }
    await browser.close(); console.log("preview:", out); return;
  }
  const stills = await page.evaluate(() => window.STILLS);

  // --frames A-B renders only that frame range into <dir>/_part-A.mp4 (for parallel renders; join with ffmpeg concat)
  const fr = process.argv.find(a => a.startsWith("--frames="));
  if (fr) {
    const [A, B] = fr.slice(9).split("-").map(Number);
    const part = path.join(dir, `_part-${String(A).padStart(5, "0")}.mp4`);
    const fp = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", part], { stdio: ["pipe", "inherit", "inherit"] });
    for (let f = A; f < Math.min(B, Math.round(duration * FPS)); f++) {
      await page.evaluate(t => window.render(t), f / FPS);
      const buf = await page.screenshot({ type: "png" });
      if (!fp.stdin.write(buf)) await once(fp.stdin, "drain");
      if ((f - A) % 100 === 0) console.log(`part ${A}: frame ${f}/${B}`, new Date().toISOString().slice(11, 19));
    }
    fp.stdin.end(); await once(fp, "close"); await browser.close();
    console.log("part done:", part); return;
  }
  for (const s of stills) {
    await page.evaluate(t => window.render(t), s.t);
    await page.screenshot({ path: path.join(dir, s.name) });
    console.log("still:", s.name);
  }
  if (stillsOnly) { await browser.close(); return; }

  const out = path.join(dir, `video${sfx}.mp4`);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", out],
    { stdio: ["pipe", "inherit", "inherit"] });
  const frames = Math.round(duration * FPS);
  for (let f = 0; f < frames; f++) {
    await page.evaluate(t => window.render(t), f / FPS);
    const buf = await page.screenshot({ type: "png" });
    if (!ff.stdin.write(buf)) await once(ff.stdin, "drain");
    if (f % 150 === 0) console.log(`frame ${f}/${frames}`, new Date().toISOString().slice(11, 19));
  }
  ff.stdin.end();
  await once(ff, "close");
  await browser.close();
  console.log("video (silent):", out);

  // Mix voiceover clips (vo/seg<N>.mp3 from voiceover.py) at their start times.
  const voCfg = path.join(dir, `voiceover${sfx}.json`);
  if (fs.existsSync(voCfg)) {
    const vcfg = JSON.parse(fs.readFileSync(voCfg, "utf8"));
    const clips = vcfg.segments.map((s, i) => ({ at: s.at, file: path.join(dir, vcfg.dir || "vo", `seg${i}.mp3`) })).filter(c => fs.existsSync(c.file));
    if (clips.length) {
      const args = ["-y", "-loglevel", "error", "-i", out];
      clips.forEach(c => args.push("-i", c.file));
      const delays = clips.map((c, i) => `[${i + 1}:a]adelay=${Math.round(c.at * 1000)}:all=1[a${i}]`).join(";");
      const mix = clips.map((_, i) => `[a${i}]`).join("") + `amix=inputs=${clips.length}:normalize=0,apad[aout]`;
      const voiced = path.join(dir, `video${sfx}-voiceover.mp4`);
      args.push("-filter_complex", `${delays};${mix}`, "-map", "0:v", "-map", "[aout]", "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", voiced);
      const mx = spawn("ffmpeg", args, { stdio: "inherit" });
      const [code] = await once(mx, "close");
      if (code !== 0) throw new Error("audio mix failed");
      console.log("video (voiceover):", voiced);
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
