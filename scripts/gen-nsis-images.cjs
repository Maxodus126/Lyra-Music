// Generates branded BMP assets for the NSIS installer (header + sidebar).
// 24-bit bottom-up bitmaps, written by hand (no deps).
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "src-tauri", "bundle", "nsis");
fs.mkdirSync(OUT, { recursive: true });

// ---- palette (matches Lyra Liquid Glass brand) ----
const BG = [11, 11, 18]; // #0B0B12
const PURPLE = [139, 92, 246]; // #8b5cf6
const CYAN = [34, 211, 238]; // #22d3ee
const WHITE = [245, 245, 250];

const lerp = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

// ---- BMP writer ----
function writeBmp(file, width, height, pixelAt) {
  const rowPitch = Math.ceil((width * 3) / 4) * 4;
  const imageSize = rowPitch * height;
  const fileSize = 54 + imageSize;
  const buf = Buffer.alloc(fileSize);
  // BITMAPFILEHEADER
  buf.write("BM", 0, 2);
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);
  // BITMAPINFOHEADER
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26); // planes
  buf.writeUInt16LE(24, 28); // bpp
  buf.writeUInt32LE(0, 30); // compression
  buf.writeUInt32LE(imageSize, 34);
  // pixels, bottom-up
  let p = 54;
  for (let y = height - 1; y >= 0; y--) {
    let rowStart = p;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelAt(x, y);
      buf.writeUInt8(clamp(b), p++);
      buf.writeUInt8(clamp(g), p++);
      buf.writeUInt8(clamp(r), p++);
    }
    while (p - rowStart < rowPitch) buf.writeUInt8(0, p++);
  }
  fs.writeFileSync(file, buf);
}

// Radial glow: add color c at center (cx,cy) radius r, strength s.
function glow(px, py, cx, cy, r, c, s) {
  const d = Math.hypot(px - cx, py - cy);
  if (d > r) return;
  const t = 1 - d / r;
  return c.map((v) => v * t * t * s);
}

// ---- header 150x57 ----
writeBmp(path.join(OUT, "header.bmp"), 150, 57, (x, y) => {
  // base vertical gradient
  const t = y / 56;
  let col = lerp([16, 16, 26], BG, t);
  // subtle right-side warm glow
  const g = glow(x, y, 118, 20, 46, PURPLE, 0.5);
  if (g) col = col.map((v, i) => v + g[i]);
  // top brand accent bar
  if (y < 3) col = lerp(col, lerp(PURPLE, CYAN, x / 149), 1);
  // play glyph (triangle) near right
  const gx = 118, gy = 29;
  const tri = (px, py) => {
    const relX = px - gx, relY = py - gy;
    if (relY < -9 || relY > 9) return false;
    const half = 9 - Math.abs(relY) / 9 * 9; // width at this row
    return Math.abs(relX) <= half;
  };
  if (tri(x, y)) col = lerp(col, WHITE, 0.9);
  return col;
});

// ---- sidebar 164x314 ----
writeBmp(path.join(OUT, "sidebar.bmp"), 164, 314, (x, y) => {
  // base vertical gradient (darker at bottom)
  const t = y / 313;
  let col = lerp([18, 18, 30], [8, 8, 14], t);
  // big brand glow bottom-center
  const g = glow(x, y, 82, 236, 120, PURPLE, 0.55);
  if (g) col = col.map((v, i) => v + g[i]);
  const c2 = glow(x, y, 120, 190, 60, CYAN, 0.28);
  if (c2) col = col.map((v, i) => v + c2[i]);
  // thin side accent line
  if (x < 3) col = lerp(col, lerp(PURPLE, CYAN, y / 313), 1);
  // large play triangle center (brand)
  const cx = 82, cy = 120;
  const tri = (px, py) => {
    const relX = px - cx, relY = py - cy;
    if (relY < -34 || relY > 34) return false;
    const half = 34 - (Math.abs(relY) / 34) * 34;
    return Math.abs(relX) <= half;
  };
  if (tri(x, y)) col = lerp(col, lerp(PURPLE, CYAN, (x - (cx - 34)) / 68), 0.85);
  return col;
});

console.log("Wrote header.bmp + sidebar.bmp ->", OUT);
