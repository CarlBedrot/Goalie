// Generates the PWA icons (PNG) from the baby sprite, with no dependencies.
// Run: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// Pet colours from src/art.ts (P.pet) and the grass as background.
const PALETTE = [[0xff, 0xe7, 0xa3], [0xf7, 0xa4, 0x9a], [0xec, 0x8c, 0x3c], [0x4e, 0x34, 0x24]];
const BG = [0x8c, 0xd4, 0xa0];
// Keep in sync with `baby` in src/art.ts.
const BABY = [
  '......3333......',
  '....33000033....',
  '...3000000003...',
  '..300300003003..',
  '..300300003003..',
  '..310000000013..',
  '..300003300003..',
  '..300000000003..',
  '...3000000003...',
  '....33000033....',
  '......3333......',
];

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, fill) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) raw.set(fill(x, y), y * (size * 3 + 1) + 1 + x * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function icon(size, coverage) {
  const w = BABY[0].length;
  const h = BABY.length;
  const scale = Math.floor((size * coverage) / w);
  const ox = Math.floor((size - w * scale) / 2);
  const oy = Math.floor((size - h * scale) / 2);
  return png(size, (x, y) => {
    const sx = Math.floor((x - ox) / scale);
    const sy = Math.floor((y - oy) / scale);
    const ch = BABY[sy]?.[sx];
    return ch >= '0' && ch <= '3' ? PALETTE[Number(ch)] : BG;
  });
}

writeFileSync('public/icons/icon-192.png', icon(192, 0.7));
writeFileSync('public/icons/icon-512.png', icon(512, 0.7));
writeFileSync('public/icons/icon-maskable-512.png', icon(512, 0.5));
writeFileSync('public/icons/apple-touch-icon.png', icon(180, 0.7));
console.log('icons written');
