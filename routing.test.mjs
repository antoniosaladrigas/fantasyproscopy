import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';

process.env.VERCEL = '1';
const { handleRequest } = await import('./server.mjs');
const { default: vercelHandler } = await import('./api/index.mjs');

test('app routes and rewritten APIs reach their intended handlers', async t => {
  const app = http.createServer(handleRequest).listen(0, '127.0.0.1');
  const api = http.createServer(vercelHandler).listen(0, '127.0.0.1');
  t.after(() => { app.close(); api.close(); });
  await Promise.all([once(app, 'listening'), once(api, 'listening')]);
  const appBase = `http://127.0.0.1:${app.address().port}`;
  const apiBase = `http://127.0.0.1:${api.address().port}`;
  for (const path of ['/nfl/myplaybook/waiver-central.php', '/nfl/start/', '/tokens.css', '/theme.css', '/url-utils.js']) {
    const response = await fetch(appBase + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), path.endsWith('.css') ? /text\/css/ : path.endsWith('.js') ? /javascript/ : /text\/html/);
  }
  const response = await fetch(apiBase + '/api/index?__route=leagues%2Fsleeper%2Fsnapshot&league_id=invalid');
  assert.equal(response.status, 400);
  assert.match(response.headers.get('content-type'), /application\/json/);
});
