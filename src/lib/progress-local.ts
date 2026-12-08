import type { Storage } from './storage';
import { validProgress, type Progress } from './progress';

export async function loadLessons(db: Storage): Promise<Progress> {
  const raw = await db.getKv('practice-v1');
  const data: unknown = raw ? JSON.parse(raw) : {};
  if (!validProgress(data)) throw new Error('Не удалось прочитать сохранённые занятия.');
  return data;
}

export function persistLessons(db: Storage, lessons: Progress, _changes: Progress) {
  return db.setKv('practice-v1', JSON.stringify(lessons));
}
