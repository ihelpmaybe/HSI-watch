/** Headless viewport matrix via system Chrome/Edge (no IDE browser). */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, access, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const outDir = join(root, "teach", "_viewport");
const slots = [
  ["phone-narrow", 360, 800],
  ["phone-tall", 390, 844],
  ["phone-wide", 430, 932],
  ["fold-cover", 280, 653],
  ["fold-inner", 717, 512],
  ["tablet", 768, 1024],
  ["tablet-land", 1024, 768],
];

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".ico": "image/x-icon",
};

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
  console.error("No Chrome/Edge found — leftover: phone/viewport matrix");
  process.exit(2);
}

await access(join(dist, "index.html"), constants.F_OK);
await mkdir(outDir, { recursive: true });

function serveDist() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
        if (urlPath === "/") urlPath = "/index.html";
        // BASE_PATH=/HSI-watch/ builds use /HSI-watch/... — strip for local matrix
        if (urlPath.startsWith("/HSI-watch/")) urlPath = urlPath.slice("/HSI-watch".length);
        const file = join(dist, urlPath.replace(/^\/+/, ""));
        if (!file.startsWith(dist)) {
          res.writeHead(403).end();
          return;
        }
        const buf = await readFile(file);
        res.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream" });
        res.end(buf);
      } catch {
        res.writeHead(404).end("missing");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

const { server, port } = await serveDist();
const base = `http://127.0.0.1:${port}/`;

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
try {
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
    const row = { name, ask: [w, h], shot: [width, height], path };
    report.push(row);
    console.log(JSON.stringify(row));
  }
  await writeFile(join(outDir, "matrix.json"), JSON.stringify(report, null, 2));
} finally {
  server.close();
}

console.log("viewport matrix screenshots OK", slots.length);
