import type { Storage } from './storage';
import { mergeLesson, validProgress, type Progress } from './progress';

const prefix = 'toefl:practice:';

export async function loadLessons(_db: Storage): Promise<Progress> {
  const data: Progress = {};
  for (const key of Object.keys(localStorage).filter(k => k.startsWith(prefix))) {
    data[key.slice(prefix.length)] = JSON.parse(localStorage.getItem(key)!);
  }
  if (!validProgress(data)) throw new Error('Не удалось прочитать сохранённые занятия.');
  return data;
}

export async function persistLessons(_db: Storage, _lessons: Progress, changes: Progress) {
  for (const [key, lesson] of Object.entries(changes)) {
    const saved = localStorage.getItem(prefix + key);
    const value = JSON.stringify(mergeLesson(saved ? JSON.parse(saved) : undefined, lesson));
    if (value !== saved) localStorage.setItem(prefix + key, value);
  }
}
