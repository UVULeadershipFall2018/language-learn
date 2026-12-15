export const GRID = 64;

/** Downsample an RGBA alpha channel into a GRID x GRID binary mask. */
export function maskFromImageData(data: Uint8ClampedArray, width: number, height: number, grid = GRID): Uint8Array {
  const mask = new Uint8Array(grid * grid);
  for (let y = 0; y < height; y++) {
    const gy = Math.min(grid - 1, Math.floor((y * grid) / height));
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 40) {
        mask[gy * grid + Math.min(grid - 1, Math.floor((x * grid) / width))] = 1;
      }
    }
  }
  return mask;
}

/** Square dilation of a binary mask by radius r. */
export function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      for (let dy = -r; dy <= r; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < w) out[yy * w + xx] = 1;
        }
      }
    }
  }
  return out;
}

export interface TracingScore {
  coverage: number;
  precision: number;
  score: number;
  stars: number;
}

export function starsFor(score: number): number {
  if (score >= 0.75) return 3;
  if (score >= 0.55) return 2;
  if (score >= 0.3) return 1;
  return 0;
}

/** Compare a child's stroke mask against the guide letter mask (same dimensions). */
export function scoreTracing(guide: Uint8Array, stroke: Uint8Array, width: number, height: number): TracingScore {
  let guideCells = 0;
  let covered = 0;
  let strokeCells = 0;
  let onGuide = 0;
  const near = dilate(guide, width, height, 2);
  for (let i = 0; i < width * height; i++) {
    if (guide[i]) {
      guideCells++;
      if (stroke[i]) covered++;
    }
    if (stroke[i]) {
      strokeCells++;
      if (near[i]) onGuide++;
    }
  }
  if (strokeCells === 0 || guideCells === 0) return { coverage: 0, precision: 0, score: 0, stars: 0 };
  const coverage = covered / guideCells;
  const precision = onGuide / strokeCells;
  const score = coverage * 0.6 + precision * 0.4;
  return { coverage, precision, score, stars: starsFor(score) };
}
