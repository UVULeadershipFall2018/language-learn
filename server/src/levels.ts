/** Activities that progress through levels, with their level count and correct answers needed per level. */
export const LEVELED: Record<string, { max: number; toAdvance: number }> = {
  sentences: { max: 5, toAdvance: 5 },
  gender: { max: 5, toAdvance: 15 },
  syllables: { max: 5, toAdvance: 15 },
};

export interface LevelState {
  level: number;
  progress: number;
  toAdvance: number;
  max: number;
}

/**
 * Progress a child's level state after an attempt.
 * Only correct attempts made at the child's current level count.
 */
export function applyResult(
  state: { level: number; progress: number },
  cfg: { max: number; toAdvance: number },
  attemptLevel: number,
  correct: boolean | null,
): { level: number; progress: number; leveledUp: boolean } {
  const level = state.level;
  const progress = Math.min(state.progress, cfg.toAdvance);
  if (attemptLevel !== level || correct !== true) return { level, progress, leveledUp: false };

  const next = progress + 1;
  if (next >= cfg.toAdvance && level < cfg.max) return { level: level + 1, progress: 0, leveledUp: true };
  return { level, progress: Math.min(next, cfg.toAdvance), leveledUp: false };
}
