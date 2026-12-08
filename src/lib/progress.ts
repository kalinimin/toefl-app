export const blankQuestion = {
  draft: '', order: [] as number[], attempted: false, firstCorrect: false, revealed: false,
};

export const initialLesson = {
  ...blankQuestion, round: 1, index: 0, correct: 0, finished: false, best: 0, revision: 0, updated: 0,
};

export type Lesson = typeof initialLesson;
export type Progress = Record<string, Lesson>;

export function lessonKey(id: string, version: number) {
  return `lesson:${version}:${id}`;
}

function validLesson(value: unknown): value is Lesson {
  if (!value || typeof value !== 'object') return false;
  const p = value as Lesson;
  return typeof p.draft === 'string' && Array.isArray(p.order) && p.order.every(n => Number.isSafeInteger(n) && n >= 0)
    && [p.attempted, p.firstCorrect, p.revealed, p.finished].every(v => typeof v === 'boolean')
    && [p.index, p.correct, p.round, p.revision, p.updated].every(n => Number.isSafeInteger(n) && n >= 0)
    && p.round >= 1 && p.correct <= p.index && Number.isFinite(p.best) && p.best >= 0 && p.best <= 1;
}

export function validProgress(value: unknown): value is Progress {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([key, lesson]) => /^lesson:\d+:./.test(key) && validLesson(lesson));
}

// A stale offline draft must not reopen a completed question or a previous run.
export function mergeLesson(a: Lesson | undefined, b: Lesson): Lesson {
  if (!a) return b;
  const rank = a.round - b.round || a.index - b.index || a.revision - b.revision || a.updated - b.updated;
  const winner = rank === 0
    ? (JSON.stringify({ ...a, best: 0 }) >= JSON.stringify({ ...b, best: 0 }) ? a : b)
    : rank > 0 ? a : b;
  const best = Math.max(a.best, b.best);
  return winner.best === best ? winner : { ...winner, best };
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const merged = { ...a };
  for (const [key, lesson] of Object.entries(b)) merged[key] = mergeLesson(a[key], lesson);
  return merged;
}
