/** Build public/og.png 1200×630 (dark + HEX mark + wordmark). */
import { readFileSync } from "fs";
import { createRequire } from "module";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const gardenSharp = join(root, "..", "pulsechain-garden", "node_modules", "sharp");
const require = createRequire(join(gardenSharp, "package.json"));
const sharp = require(gardenSharp);

const mark = readFileSync(join(root, "public", "brand", "HEXagon.svg"));
const out = join(root, "public", "og.png");

const bg = await sharp({
  create: { width: 1200, height: 630, channels: 3, background: { r: 0, g: 0, b: 0 } },
}).png().toBuffer();

const logo = await sharp(mark)
  .resize(260, 260, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();

const label = Buffer.from(
  `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">` +
    `<text x="600" y="480" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" ` +
    `font-size="56" font-weight="900" fill="#FF2D85">HSI WATCH</text>` +
    `<text x="600" y="540" text-anchor="middle" font-family="Arial, sans-serif" ` +
    `font-size="26" fill="#E8E8E8">Ethereum &amp; PulseChain · watch-only · not financial advice</text>` +
    `</svg>`,
);

await sharp(bg)
  .composite([
    { input: logo, top: 120, left: 470 },
    { input: await sharp(label).png().toBuffer(), top: 0, left: 0 },
  ])
  .png()
  .toFile(out);

const m = await sharp(out).metadata();
console.log("wrote", out, m.width, m.height);
