import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useStorage, type Storage } from './storage';
import { loadLessons, persistLessons } from './progress-local';
import { initialLesson, mergeProgress, validProgress, type Lesson, type Progress } from './progress';

const connectedKey = 'toefl:sync-enabled';
const localStatus = 'Прогресс сохраняется на этом устройстве.';

async function request(body: object) {
  const res = await fetch('/.netlify/functions/progress', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Toefl-Sync': '1' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
  });
  if (res.status === 401) throw new Error('Введите личный код синхронизации.');
  if (res.status === 503 || !res.headers.get('content-type')?.includes('application/json'))
    throw new Error('Синхронизация недоступна. Проверьте публикацию функции и настройку кода в Netlify.');
  if (!res.ok) throw new Error('Не удалось синхронизировать. Повторим при подключении.');
  return res.json();
}

class ProgressStore {
  constructor(private db: Storage) {}
  state = { ready: false, lessons: {} as Progress, connected: false, status: localStatus, localError: '' };
  listeners = new Set<() => void>();
  timer?: ReturnType<typeof setTimeout>;
  private syncing = false;
  private again = false;
  private active = false;
  private writes = Promise.resolve();
  private known: Progress = {};

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  snapshot = () => this.state;
  private set(change: Partial<typeof this.state>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach(fn => fn());
  }
  private save(changes: Progress) {
    const lessons = mergeProgress(this.state.lessons, changes);
    const changed = Object.fromEntries(Object.keys(changes)
      .filter(k => lessons[k] !== this.state.lessons[k] && JSON.stringify(lessons[k]) !== JSON.stringify(this.state.lessons[k]))
      .map(k => [k, lessons[k]]));
    if (!Object.keys(changed).length) return;
    this.set({ lessons });
    const persist = () => persistLessons(this.db, lessons, changed);
    // Browser persistence runs before the event handler returns, even when the tab closes immediately.
    const pending = Platform.OS === 'web' ? persist() : this.writes.then(persist);
    this.writes = pending.catch(() => this.set({ localError: 'Не удалось записать прогресс на устройство. Проверьте свободное место и доступ к хранилищу.' }));
  }
  edit(key: string, expected: Lesson, patch: Partial<Lesson>) {
    const current = this.state.lessons[key] ?? initialLesson;
    if (!this.state.ready || current.round !== expected.round || current.index !== expected.index) return;
    this.save({ [key]: { ...current, ...patch, revision: current.revision + 1, updated: Date.now() } });
    if (this.state.connected) {
      clearTimeout(this.timer);
      this.set({ status: 'Ожидает синхронизации…' });
      this.timer = setTimeout(this.sync, 500);
    }
  }
  start = async () => {
    this.active = true;
    try {
      const lessons = await loadLessons(this.db);
      if (!this.active) return;
      this.set({ ready: true, lessons: mergeProgress(this.state.lessons, lessons),
        connected: Platform.OS === 'web' && localStorage.getItem(connectedKey) === '1' });
      void this.sync();
    } catch {
      this.set({ localError: 'Не удалось открыть сохранённые занятия на этом устройстве.' });
    }
  };
  stop = () => { this.active = false; clearTimeout(this.timer); };
  refreshTabs = async (event: StorageEvent) => {
    if (event.key === connectedKey || event.key === null) { void this.start(); return; }
    if (event.key.startsWith('toefl:practice:')) {
      try { this.set({ lessons: mergeProgress(this.state.lessons, await loadLessons(this.db)) }); }
      catch { this.set({ localError: 'Не удалось прочитать прогресс из другой вкладки.' }); }
    }
  };
  connect = async (code: string) => {
    await request({ action: 'login', code: code.trim() });
    localStorage.setItem(connectedKey, '1');
    this.known = {};
    this.set({ connected: true });
    await this.sync();
  };
  disconnect = async () => {
    await request({ action: 'logout' });
    localStorage.removeItem(connectedKey);
    this.known = {};
    this.set({ connected: false, status: localStatus });
  };
  sync = async () => {
    if (!this.active || !this.state.ready || !this.state.connected) return;
    if (this.syncing) { this.again = true; return; }
    this.syncing = true;
    this.set({ status: 'Синхронизация…' });
    try {
      const changes = Object.fromEntries(Object.entries(this.state.lessons)
        .filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(this.known[k])));
      const response: unknown = await request({ action: 'sync', lessons: changes });
      if (!validProgress(response)) throw new Error('Не удалось прочитать ответ сервера.');
      if (!this.state.connected || !this.active) return;
      this.known = response;
      this.save(response);
      const pending = Object.entries(this.state.lessons).some(([k, v]) => JSON.stringify(v) !== JSON.stringify(response[k]));
      this.set({ status: pending ? 'Ожидает синхронизации…' : 'Синхронизировано' });
      this.again ||= pending;
    } catch (error) {
      if (this.state.connected) this.set({ status: error instanceof Error && !(error instanceof TypeError)
        ? error.message : 'Нет связи с сервером. Повторим синхронизацию автоматически.' });
    } finally {
      this.syncing = false;
      if (this.again) { this.again = false; void this.sync(); }
    }
  };
}

const Context = createContext<ProgressStore | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const db = useStorage();
  const store = useMemo(() => new ProgressStore(db), [db]);
  useEffect(() => {
    void store.start();
    if (Platform.OS !== 'web') return store.stop;
    const tick = () => { if (!document.hidden) void store.sync(); };
    const visibility = () => { void store.sync(); };
    const interval = setInterval(tick, 60000);
    window.addEventListener('online', tick);
    window.addEventListener('focus', tick);
    window.addEventListener('storage', store.refreshTabs);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', tick);
      window.removeEventListener('focus', tick);
      window.removeEventListener('storage', store.refreshTabs);
      document.removeEventListener('visibilitychange', visibility);
      store.stop();
    };
  }, [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useProgress() {
  const store = useContext(Context)!;
  const state = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  return { store, ...state };
}
