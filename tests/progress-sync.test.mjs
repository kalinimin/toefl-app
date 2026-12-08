import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setEnvironmentContext } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';
import progress from '../netlify/functions/progress.ts';
import { initialLesson, lessonKey } from '../src/lib/progress.ts';

test('two browser sessions resume, finish and replay a lesson while a stale offline draft is pending', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'toefl-blobs-'));
  const server = new BlobsServer({ directory: dir });
  const { port } = await server.start();
  t.after(async () => { await server.stop(); await rm(dir, { recursive: true }); });
  const endpoint = `http://localhost:${port}`;
  setEnvironmentContext({ siteID: 'test', token: 'local', edgeURL: endpoint, uncachedEdgeURL: endpoint });
  const code = randomBytes(32).toString('hex');
  process.env.TOEFL_SYNC_KEY = code;

  const post = (body, cookie = '') => progress(new Request('https://trainer.example/.netlify/functions/progress', {
    method: 'POST', headers: { 'X-Toefl-Sync': '1', Cookie: cookie }, body: JSON.stringify(body),
  }));
  async function login() {
    const res = await post({ action: 'login', code });
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    return cookie.split(';')[0];
  }
  async function sync(session, lessons) {
    const res = await post({ action: 'sync', lessons }, session);
    assert.equal(res.status, 200);
    return res.json();
  }
  assert.equal((await post({ action: 'sync', lessons: {} })).status, 401);
  assert.equal((await post({ action: 'login', code: 'invalid' })).status, 401);
  const laptop = await login();
  const phone = await login();
  const key = lessonKey('writing', 1);
  const draft = { ...initialLesson, draft: 'Dear Alex,', revision: 1 };
  await sync(laptop, { [key]: draft });
  assert.deepEqual((await sync(phone, {}))[key], draft);
  const finished = { ...initialLesson, index: 1, correct: 1, best: 1, finished: true, revision: 2 };
  await sync(phone, { [key]: finished });
  const secondKey = lessonKey('reading', 3);
  const merged = await sync(laptop, { [key]: draft, [secondKey]: draft });
  assert.deepEqual(merged, { [key]: finished, [secondKey]: draft });
  const repeat = { ...initialLesson, round: 2, best: 1, revision: 3 };
  await sync(phone, { [key]: repeat });
  assert.deepEqual((await sync(laptop, { [key]: finished }))[key], repeat);
  assert.equal((await post({ action: 'sync', lessons: { [key]: { draft: 5 } } }, phone)).status, 400);
});
