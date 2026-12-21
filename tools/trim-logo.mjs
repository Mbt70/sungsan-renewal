import { PNG } from 'pngjs';
import fs from 'node:fs';
import process from 'node:process';

// 로고(星産會) PNG의 바깥 여백(투명/흰 배경)을 잘라 글자만 남긴다. 정렬·크기 정돈용(검수 4).
//   node tools/trim-logo.mjs        → 잉크 바운딩박스만 측정(미변경)
//   node tools/trim-logo.mjs apply  → 원본을 logo.original.png 로 백업 후 트림본을 logo.png 로 저장
const SRC = 'src/theme/sungsan/img/logo.png';
const apply = process.argv[2] === 'apply';
const PAD = 3; // 글자 주변 최소 여백(px)

const png = PNG.sync.read(fs.readFileSync(SRC));
const { width, height, data } = png;

let minX = width, minY = height, maxX = -1, maxY = -1;
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // 잉크 = 충분히 불투명하고 어두운 픽셀(검정 글자). 안티에일리어싱 경계까지 잡도록 임계 170.
    const ink = a > 96 && lum < 170;
    if (ink) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}

if (maxX < 0) { console.error('잉크 픽셀을 찾지 못함 — 중단'); process.exit(1); }

const cropMinX = Math.max(0, minX - PAD);
const cropMinY = Math.max(0, minY - PAD);
const cropMaxX = Math.min(width - 1, maxX + PAD);
const cropMaxY = Math.min(height - 1, maxY + PAD);
const w = cropMaxX - cropMinX + 1;
const h = cropMaxY - cropMinY + 1;

console.log(`원본: ${width}x${height}`);
console.log(`잉크 bbox: x[${minX}..${maxX}] y[${minY}..${maxY}]`);
console.log(`트림 결과: ${w}x${h} (좌${cropMinX} 상${cropMinY} 우여백${width - 1 - maxX} 하여백${height - 1 - maxY})`);

if (!apply) { console.log('\n(측정만 함 — 적용하려면 apply 인자)'); process.exit(0); }

const out = new PNG({ width: w, height: h });
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const si = ((cropMinY + y) * width + (cropMinX + x)) * 4;
    const di = (y * w + x) * 4;
    out.data[di] = data[si];
    out.data[di + 1] = data[si + 1];
    out.data[di + 2] = data[si + 2];
    out.data[di + 3] = data[si + 3];
  }
}

const backup = SRC.replace(/logo\.png$/, 'logo.original.png');
if (!fs.existsSync(backup)) {
  fs.copyFileSync(SRC, backup);
  console.log(`원본 백업 → ${backup}`);
}
fs.writeFileSync(SRC, PNG.sync.write(out));
console.log(`트림본 저장 → ${SRC} (${w}x${h})`);
