// Renders the page/channel branding to PNG:  node plans/brand/render-brand.js
const { chromium } = require("playwright");
const path = require("path");
const jobs = [
  ["logo.html", 1080, 1080, "logo-kona-makeover.png"],
  ["logo.html?n1=KONA&n2=GHAR&n3=" + encodeURIComponent("کونا گھر"), 1080, 1080, "logo-kona-ghar.png"],
  ["cover.html", 1640, 856, "facebook-cover.png"],
  ["banner.html", 2560, 1440, "youtube-banner.png"],
];
(async () => {
  const browser = await chromium.launch();
  for (const [page, w, h, out] of jobs) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.goto("file://" + path.join(__dirname, page));
    await p.evaluate(async () => { await document.fonts.ready; });
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(__dirname, out) });
    console.log("wrote", out); await p.close();
  }
  await browser.close();
})();
