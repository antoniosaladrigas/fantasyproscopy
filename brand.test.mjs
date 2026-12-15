import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { assets } from './assets.mjs';

test('frontend source excludes old branding and assets', async () => {
  const files = (await readdir('.')).filter(name => /\.(?:js|css|html)$/.test(name) && !/\.test\./.test(name));
  for (const file of files) {
    const contents = await readFile(file, 'utf8');
    assert.doesNotMatch(contents, /fantasypros|zuume|draft wizard|my playbook|hall of fame|\bhof\b/i, file);
  }
});
test('all linked stylesheets and frontend modules are in the shared asset manifest', async () => {
  const html = await readFile('index.html','utf8');
  for (const match of html.matchAll(/(?:href|src)="(\/[^"?#]+\.(?:css|js))"/g)) assert.ok(assets.has(match[1]), match[1]);
  for (const [route,[file]] of assets) {
    if (!file.endsWith('.js')) continue;
    const source = await readFile(file,'utf8');
    for (const match of source.matchAll(/(?:from\s*|import\s*)['"]\.\/([^'"]+)['"]/g)) assert.ok(assets.has('/'+match[1]), `${route} imports ${match[1]}`);
  }
});
