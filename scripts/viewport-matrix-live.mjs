/** Headless viewport matrix against the live Pages face (no IDE browser). */
import { spawn } from "node:child_process";
import { mkdir, access, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "teach", "_viewport");
const base = process.env.HSI_LIVE_URL || "https://ihelpmaybe.github.io/HSI-watch/";
const slots = [
  ["live-phone-narrow", 360, 800],
  ["live-phone-tall", 390, 844],
  ["live-phone-wide", 430, 932],
  ["live-fold-cover", 280, 653],
  ["live-fold-inner", 717, 512],
  ["live-tablet", 768, 1024],
  ["live-tablet-land", 1024, 768],
];

const chromeCandidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

let chrome;
for (const c of chromeCandidates) {
  try {
    await access(c, constants.F_OK);
    chrome = c;
    break;
  } catch {
    /* next */
  }
}
if (!chrome) {
  console.error("No Chrome/Edge found");
  process.exit(2);
}

await mkdir(outDir, { recursive: true });

function runChrome(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(chrome, args, { windowsHide: true, stdio: "ignore" });
    p.on("error", reject);
    p.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("chrome exit " + code))));
  });
}

function pngSize(buf) {
  if (buf[0] !== 0x89 || buf.toString("ascii", 1, 4) !== "PNG") throw new Error("not png");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const report = [];
for (const [name, w, h] of slots) {
  const path = join(outDir, `${name}.png`);
  await runChrome([
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    `--window-size=${w},${h}`,
    `--screenshot=${path}`,
    base,
  ]);
  const { width, height } = pngSize(await readFile(path));
  const row = { name, ask: [w, h], shot: [width, height], path, url: base };
  report.push(row);
  console.log(JSON.stringify(row));
}
await writeFile(join(outDir, "matrix-live.json"), JSON.stringify(report, null, 2));
console.log("live viewport matrix OK", slots.length);
