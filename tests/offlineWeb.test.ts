import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

test('web export prepares installable offline assets for both root and GitHub Pages scopes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'tools-please-offline-'));
  try {
    for (const [name, base, scope] of [['root', '', '/'], ['pages', '/ToolsPlease', '/ToolsPlease/']]) {
      const output = join(directory, name);
      await mkdir(join(output, 'assets'), { recursive: true });
      await writeFile(join(output, 'index.html'), '<html><head></head><body></body></html>');
      await writeFile(join(output, 'assets', 'main.js'), 'console.log("app")');
      await writeFile(join(output, 'assets', 'boundaries.js'), 'console.log("lazy")');
      await writeFile(join(output, 'assets', 'font.ttf'), 'font fixture');
      const result = spawnSync(process.execPath, [resolve('scripts', 'prepare-offline.mjs'), output], {
        env: { ...process.env, WEB_BASE_PATH: base }, encoding: 'utf8',
      });
      assert.equal(result.status, 0, result.stderr);
      const manifest = JSON.parse(await readFile(join(output, 'manifest.webmanifest'), 'utf8'));
      assert.equal(manifest.start_url, scope);
      assert.equal(manifest.scope, scope);
      const html = await readFile(join(output, 'index.html'), 'utf8');
      assert.ok(html.includes(`name="tools-please-offline" content="${scope}"`));
      assert.ok(html.includes(`href="${scope}manifest.webmanifest"`));
      const script = await readFile(join(output, 'sw.js'), 'utf8');
      for (const file of ['index.html', 'assets/main.js', 'assets/boundaries.js', 'assets/font.ttf',
        'manifest.webmanifest', 'offline-icon-192.png', 'offline-icon-512.png']) assert.ok(script.includes(`"${file}"`), file);
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

async function worker() {
  const listeners = new Map<string, (event: Record<string, unknown>) => void>();
  const stores = new Map<string, Map<string, Response>>([
    ['tools-please-offline:/ToolsPlease/:old', new Map()],
    ['tools-please-offline:/:old', new Map()],
    ['another-app', new Map()],
  ]);
  let online = true;
  let failedFile = '';
  const network = async (input: Request | string) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!online || (failedFile && url.endsWith(failedFile))) throw new Error('Network unavailable');
    return new Response(`network:${url}`, { status: url.includes('http-error') ? 503 : 200 });
  };
  const cacheStorage = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const values = stores.get(name)!;
      return {
        addAll: async (requests: Request[]) => {
          for (const request of requests) values.set(request.url, await network(request));
        },
        match: async (url: string) => values.get(url)?.clone(),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const source = await readFile(resolve('scripts', 'offline-worker.js'), 'utf8');
  runInNewContext(`const BUILD_ID = 'new'; const APP_FILES = ['index.html','app.js','font.ttf'];\n${source}`, {
    URL, Request, caches: cacheStorage, fetch: network,
    self: {
      registration: { scope: 'https://example.test/ToolsPlease/' },
      clients: { claim: async () => {} },
      addEventListener: (name: string, handler: (event: Record<string, unknown>) => void) => listeners.set(name, handler),
    },
  });
  return {
    stores,
    offline: () => { online = false; },
    fail: (file: string) => { failedFile = file; },
    lifecycle: (name: string) => {
      let pending: Promise<unknown> = Promise.resolve();
      listeners.get(name)!({ waitUntil: (promise: Promise<unknown>) => { pending = promise; } });
      return pending;
    },
    fetch: (url: string, mode = 'cors', method = 'GET'): Promise<Response> | undefined => {
      let response: Promise<Response> | undefined;
      listeners.get('fetch')!({ request: { url, mode, method },
        respondWith: (promise: Promise<Response>) => { response = promise; } });
      return response;
    },
  };
}

test('offline worker serves only its app shell/assets and cleans only its own obsolete caches', async () => {
  const app = await worker();
  await app.lifecycle('install');
  await app.lifecycle('activate');
  assert.deepEqual([...app.stores.keys()].sort(), ['another-app', 'tools-please-offline:/:old', 'tools-please-offline:/ToolsPlease/:new']);
  const httpError = await app.fetch('https://example.test/ToolsPlease/?http-error', 'navigate');
  assert.equal(httpError?.status, 503);
  app.offline();
  const page = await app.fetch('https://example.test/ToolsPlease/?from=shortcut', 'navigate');
  assert.equal(await page?.text(), 'network:https://example.test/ToolsPlease/index.html');
  const bundle = await app.fetch('https://example.test/ToolsPlease/app.js');
  assert.equal(await bundle?.text(), 'network:https://example.test/ToolsPlease/app.js');
  for (const url of ['https://api.frankfurter.dev/latest', 'https://example.test/OtherApp/',
    'https://example.test/ToolsPlease/backup.json', 'https://example.test/ToolsPlease/downloads/']) {
    assert.equal(app.fetch(url, 'navigate'), undefined, url);
  }
  assert.equal(app.fetch('https://example.test/ToolsPlease/app.js', 'cors', 'POST'), undefined);
});

test('failed offline installation removes its partial cache without deleting the working old version', async () => {
  const app = await worker();
  app.fail('font.ttf');
  await assert.rejects(app.lifecycle('install'), /Network unavailable/);
  assert.ok(app.stores.has('tools-please-offline:/ToolsPlease/:old'));
  assert.equal(app.stores.has('tools-please-offline:/ToolsPlease/:new'), false);
});
