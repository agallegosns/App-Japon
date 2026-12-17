// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import worker from '../../cloudflare/worker.js';
import type { NihonDB } from '../storage/db';
import { FakeKV } from '../test/fakeKv';
import { freshDb } from '../test/helpers';
import { SyncApi } from './api';
import { getAiClient, resetSyncForTests, startSharing } from './service';

const ORIGIN = 'https://agallegosns.github.io';
const dbs: NihonDB[] = [];
afterEach(async () => {
  resetSyncForTests();
  await Promise.all(dbs.splice(0).map((d) => d.delete()));
});

function serverWith(env: Record<string, unknown>) {
  return new SyncApi('https://sync.test', async (input, init) =>
    worker.fetch(new Request(input, { ...init, headers: { ...(init?.headers as Record<string, string>), Origin: ORIGIN } }), env),
  );
}
async function share(api: SyncApi) {
  resetSyncForTests(api);
  const db = freshDb();
  dbs.push(db);
  await startSharing(db);
  return db;
}
const fakeAi = { run: async (model: string) => (model.includes('whisper') ? { text: 'こんにちは' } : { translated_text: 'Hola' }) };

describe('cliente de la IA desde el móvil', () => {
  it('sin código de pareja no hay cliente', async () => {
    resetSyncForTests(serverWith({ DATA: new FakeKV(), AI: fakeAi }));
    expect(await getAiClient()).toBeNull();
  });

  it('con servidor nuevo transcribe y traduce, registrando la sala sin que lo pidas', async () => {
    await share(serverWith({ DATA: new FakeKV(), AI: fakeAi }));
    const client = await getAiClient();
    expect(client).not.toBeNull();
    expect(await client!.transcribe(new Uint8Array(new ArrayBuffer(3000)), 'ja')).toBe('こんにちは');
    expect(await client!.translate('こんにちは', 'ja', 'es')).toBe('Hola');
  });

  it('avisa con claridad si falta activar la IA en Cloudflare', async () => {
    await share(serverWith({ DATA: new FakeKV() }));
    await expect(getAiClient()).rejects.toThrow(/Bindings.*Workers AI/);
  });

  it('avisa con claridad si el Worker tiene el código antiguo (versión 1)', async () => {
    const old = new SyncApi('https://sync.test', async (input, init) => {
      if (String(input).endsWith('/v1/ping')) return new Response(JSON.stringify({ ok: true, version: 1, kv: true }), { headers: { 'Content-Type': 'application/json' } });
      return worker.fetch(new Request(input, { ...init, headers: { ...(init?.headers as Record<string, string>), Origin: ORIGIN } }), { DATA: new FakeKV() });
    });
    await share(old);
    await expect(getAiClient()).rejects.toThrow(/código antiguo/);
  });
});
