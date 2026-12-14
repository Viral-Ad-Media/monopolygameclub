// Generates the favicon, app icons and social share images from one source mark.
//
//   node scripts/generate-brand-assets.mjs
//
// Needs Playwright with Chromium (not a project dependency: `npx -y playwright@1 install chromium`
// on a fresh machine). Writes into src/app (Next.js file-based metadata) and public/.

import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.env.REPO_ROOT ?? path.resolve(import.meta.dirname, "..");
const out = (p) => path.join(root, p);

const BRAND = "#d4001a";
const BRAND_DARK = "#a30014";
const INK = "#1c1917";
const CREAM = "#fbf7ee";
const GOLD = "#f5c518";
const EDGE = ["#8b4513", "#7fd1f0", "#d63384", "#f28c28", "#d4001a", "#f5c518", "#1f9d55", "#1d4ed8"];

/**
 * The club mark: a red game tile (with the same raised bottom edge as the header logo)
 * holding a white five-pip die face. `simple` drops the die outline and enlarges the pips
 * so it still reads at 16px. `inset` shrinks the artwork for maskable icons.
 */
function mark({ simple = false, inset = 0, tile = true, rounded = true } = {}) {
  const k = (512 - inset * 2) / 512;
  const t = (v) => (inset + v * k).toFixed(2);
  const sz = (v) => (v * k).toFixed(2);
  const r = rounded ? 112 : 0;
  const pips = simple
    ? [[146, 138], [366, 138], [256, 244], [146, 350], [366, 350]]
    : [[180, 166], [332, 166], [256, 242], [180, 318], [332, 318]];
  const pipR = simple ? 54 : 34;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
${tile ? `<rect x="${t(0)}" y="${t(0)}" width="${sz(512)}" height="${sz(512)}" rx="${sz(r)}" fill="${BRAND_DARK}"/>
<rect x="${t(0)}" y="${t(0)}" width="${sz(512)}" height="${sz(480)}" rx="${sz(r)}" fill="${BRAND}"/>` : ""}
${simple ? "" : `<rect x="${t(98)}" y="${t(84)}" width="${sz(316)}" height="${sz(316)}" rx="${sz(60)}" fill="none" stroke="#fff" stroke-width="${sz(30)}"/>`}
${pips.map(([x, y]) => `<circle cx="${t(x)}" cy="${t(y)}" r="${sz(pipR)}" fill="#fff"/>`).join("\n")}
</svg>`;
}

const fonts = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@500;700&display=block" rel="stylesheet">`;

function shareCard({ width, height }) {
  const edge = `linear-gradient(90deg, ${EDGE.map((c, i) => `${c} ${i * 12.5}% ${(i + 1) * 12.5}%`).join(", ")})`;
  return `<!doctype html><html><head>${fonts}<style>
  * { margin: 0; box-sizing: border-box; }
  body { width: ${width}px; height: ${height}px; overflow: hidden; font-family: Inter, sans-serif;
    background: ${INK}; color: white; position: relative; }
  .grid { position: absolute; inset: 0;
    background-image: linear-gradient(rgb(255 255 255 / .06) 1px, transparent 1px),
      linear-gradient(90deg, rgb(255 255 255 / .06) 1px, transparent 1px);
    background-size: 56px 56px; }
  .glow { position: absolute; right: -180px; top: -160px; width: 720px; height: 720px; border-radius: 50%;
    background: radial-gradient(circle, rgb(212 0 26 / .45), transparent 65%); }
  .edge { position: absolute; left: 0; right: 0; height: 22px; background: ${edge}; }
  .edge.top { top: 0 } .edge.bottom { bottom: 0 }
  .wrap { position: absolute; inset: 22px 0; display: flex; align-items: center; padding: 0 72px 0 84px; gap: 40px; }
  .copy { flex: 1; }
  .brand { display: flex; align-items: center; gap: 22px; margin-bottom: 44px; }
  .brand svg { width: 96px; height: 96px; filter: drop-shadow(0 10px 24px rgb(0 0 0 / .45)); }
  .word1 { font-family: "Archivo Black"; font-size: 46px; line-height: 1; letter-spacing: -0.01em; }
  .word2 { font-weight: 700; font-size: 17px; letter-spacing: .32em; color: ${GOLD}; margin-top: 8px; }
  h1 { font-family: "Archivo Black"; font-weight: 400; font-size: 68px; line-height: 1.04; letter-spacing: -0.015em; }
  h1 em { font-style: normal; color: ${GOLD}; }
  p { margin-top: 26px; font-size: 27px; line-height: 1.4; color: rgb(255 255 255 / .74); font-weight: 500; max-width: 720px; }
  .url { position: absolute; left: 84px; bottom: 58px; font-weight: 700; font-size: 22px; letter-spacing: .04em;
    color: rgb(255 255 255 / .6); }
  .tiles { width: 300px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; transform: rotate(-6deg); }
  .card { height: 170px; border-radius: 16px; background: ${CREAM}; overflow: hidden; box-shadow: 0 16px 36px rgb(0 0 0 / .45);
    display: flex; flex-direction: column; }
  .card i { display: block; height: 44px; }
  .card b { flex: 1; display: grid; place-items: center; font-family: "Archivo Black"; font-weight: 400; color: ${INK}; font-size: 64px; line-height: 1; }
  .card:nth-child(2), .card:nth-child(4) { transform: translateY(34px); }
</style></head><body>
<div class="grid"></div><div class="glow"></div>
<div class="edge top"></div><div class="edge bottom"></div>
<div class="wrap">
  <div class="copy">
    <div class="brand">${mark()}<div><div class="word1">MONOPOLY</div><div class="word2">GAME CLUB</div></div></div>
    <h1>Board game rules,<br><em>strategy</em> &amp; tips</h1>
    <p>Monopoly, chess, Catan, Scrabble, Risk and more.</p>
  </div>
  <div class="tiles">
    <div class="card"><i style="background:${EDGE[5]}"></i><b>♞</b></div>
    <div class="card"><i style="background:${EDGE[6]}"></i><b>⚄</b></div>
    <div class="card"><i style="background:${EDGE[7]}"></i><b>$</b></div>
    <div class="card"><i style="background:${EDGE[4]}"></i><b>⌂</b></div>
  </div>
</div>
<div class="url">monopolygameclub.com</div>
</body></html>`;
}

/** Packs PNG buffers into a .ico (PNG-compressed entries, supported by every current browser). */
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, buf }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(buf.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += buf.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.buf)]);
}

const browser = await chromium.launch();
const page = await browser.newPage();

async function renderSvg(svg, size, background = "transparent") {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>*{margin:0}body{width:${size}px;height:${size}px;background:${background}}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  return page.screenshot({ omitBackground: background === "transparent", type: "png" });
}

async function renderHtml(html, width, height) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  return page.screenshot({ type: "png" });
}

await mkdir(out("public/icons"), { recursive: true });

// Favicon: simplified mark for 16/32, full mark for 48.
await writeFile(
  out("src/app/favicon.ico"),
  ico([
    { size: 16, buf: await renderSvg(mark({ simple: true }), 16) },
    { size: 32, buf: await renderSvg(mark({ simple: true }), 32) },
    { size: 48, buf: await renderSvg(mark(), 48) },
  ]),
);
// Modern browsers prefer the SVG.
await writeFile(out("src/app/icon.svg"), mark());
// iOS home screen: full-bleed square (iOS rounds the corners itself).
await writeFile(out("src/app/apple-icon.png"), await renderSvg(mark({ rounded: false }), 180));
// Web app manifest icons.
await writeFile(out("public/icons/icon-192.png"), await renderSvg(mark(), 192));
await writeFile(out("public/icons/icon-512.png"), await renderSvg(mark(), 512));
await writeFile(
  out("public/icons/icon-maskable-512.png"),
  await renderSvg(mark({ inset: 80, tile: false }), 512, BRAND),
);
// Social share image (Open Graph and Twitter use the same 1200x630 card).
const card = await renderHtml(shareCard({ width: 1200, height: 630 }), 1200, 630);
await writeFile(out("src/app/opengraph-image.png"), card);
await writeFile(out("src/app/twitter-image.png"), card);

await browser.close();
console.log("Brand assets written.");
