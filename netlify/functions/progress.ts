/// <reference types="node" />
import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { mergeProgress, validProgress, type Progress } from '../../src/lib/progress.ts';

const hash = (s: string) => createHash('sha256').update(s).digest();
const cookie = '__Host-toefl-sync';
function reply(status: number, data: unknown, setCookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (setCookie) headers.set('Set-Cookie', `${cookie}=${setCookie}; Secure; HttpOnly; SameSite=Strict; Path=/`);
  return Response.json(data, { status, headers });
}

export default async function progress(request: Request) {
  if (request.method !== 'POST' || request.headers.get('X-Toefl-Sync') !== '1') return reply(403, null);
  const secret = process.env.TOEFL_SYNC_KEY;
  if (!secret || secret.length < 24) return reply(503, null);
  const body = await request.text();
  if (Buffer.byteLength(body) > 4_000_000) return reply(413, null);
  let input;
  try { input = JSON.parse(body); } catch { return reply(400, null); }
  if (!input || typeof input !== 'object') return reply(400, null);
  const session = hash('toefl-session-v1:' + secret).toString('hex');
  if (input.action === 'login') {
    if (typeof input.code !== 'string' || !timingSafeEqual(hash(input.code), hash(secret))) return reply(401, null);
    return reply(200, {}, `${session}; Max-Age=7776000`);
  }
  if (input.action === 'logout') return reply(200, {}, 'expired; Max-Age=0');
  const token = request.headers.get('Cookie')?.split(/;\s*/).find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1);
  if (!token || !timingSafeEqual(hash(token), hash(session))) return reply(401, null);
  if (input.action !== 'sync' || !validProgress(input.lessons)) return reply(400, null);
  const store = getStore({ name: 'private-progress', consistency: 'strong' });
  for (let attempt = 0; attempt < 5; attempt++) {
    const saved = await store.getWithMetadata('lessons', { type: 'json' });
    const previous: Progress = saved?.data ?? {};
    const lessons = mergeProgress(previous, input.lessons);
    if (JSON.stringify(lessons) === JSON.stringify(previous)) return reply(200, lessons);
    const result = await store.setJSON('lessons', lessons, saved ? { onlyIfMatch: saved.etag } : { onlyIfNew: true });
    if (result.modified) return reply(200, lessons);
  }
  return reply(409, null);
}
