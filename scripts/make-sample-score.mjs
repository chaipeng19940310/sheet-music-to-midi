// Generates public/sample-score.png: a simple one-staff score image the
// bundled recogniser can read (5 staff lines + 8 solid noteheads).
// Dependency-free PNG writer (zlib deflate + CRC32).
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const W = 1200, H = 300;
const px = new Uint8Array(W * H * 4).fill(255);
const put = (x, y, r = 20, g = 20, b = 20) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
};
// staff lines (2px thick), x 100..1099
const LINES = [90, 110, 130, 150, 170];
for (const y of LINES) for (let x = 100; x < 1100; x++) { put(x, y); put(x, y + 1); }
// noteheads: 20x10 solid blocks, centred on staff rows (spaces between lines)
// rows y 100..109 etc. avoid the line rows so the blob is not merged with a line
const CY = [105, 125, 145, 165];
const CX = [200, 300, 400, 500, 600, 700, 800, 900];
CX.forEach((cx, i) => {
  const cy = CY[i % 4];
  for (let y = cy - 5; y < cy + 5; y++)
    for (let x = cx - 10; x < cx + 10; x++) put(x, y);
});
// PNG encode
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter none
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(new URL("../public/sample-score.png", import.meta.url), png);
console.log("wrote public/sample-score.png", png.length, "bytes");
