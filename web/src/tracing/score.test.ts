import { describe, expect, it } from 'vitest';
import { dilate, scoreTracing, starsFor } from './score';

const W = 16;
const H = 16;
function rect(x0: number, y0: number, x1: number, y1: number) {
  const m = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y * W + x] = 1;
  return m;
}

describe('scoreTracing', () => {
  const guide = rect(6, 2, 8, 13); // a vertical bar

  it('empty stroke scores 0', () => {
    expect(scoreTracing(guide, new Uint8Array(W * H), W, H)).toMatchObject({ score: 0, stars: 0 });
  });

  it('perfect overlay gets 3 stars', () => {
    expect(scoreTracing(guide, guide, W, H)).toMatchObject({ coverage: 1, precision: 1, stars: 3 });
  });

  it('stroke far from guide scores low', () => {
    const r = scoreTracing(guide, rect(13, 0, 15, 15), W, H);
    expect(r.coverage).toBe(0);
    expect(r.precision).toBe(0);
    expect(r.stars).toBe(0);
  });

  it('slightly offset stroke still counts as precise', () => {
    const r = scoreTracing(guide, rect(5, 2, 7, 13), W, H);
    expect(r.precision).toBe(1);
    expect(r.stars).toBeGreaterThanOrEqual(2);
  });
});

describe('dilate', () => {
  it('grows a point into a square and clips at edges', () => {
    const m = new Uint8Array(W * H);
    m[0] = 1;
    const d = dilate(m, W, H, 1);
    expect(d.reduce((a, b) => a + b, 0)).toBe(4);
    m[0] = 0;
    m[5 * W + 5] = 1;
    expect(dilate(m, W, H, 2).reduce((a, b) => a + b, 0)).toBe(25);
  });
});

describe('starsFor', () => {
  it('thresholds', () => {
    expect([0.2, 0.3, 0.55, 0.75].map(starsFor)).toEqual([0, 1, 2, 3]);
  });
});
