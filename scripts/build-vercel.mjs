import { readFile, mkdir, copyFile, rm } from 'node:fs/promises';

// Publish only the browser assets served by the local server.
const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
const files = new Set(['index.html']);
for (const match of server.matchAll(/(?:\[|\.set\()'\/[^']+',\s*\[['"]([^'"]+\.(?:js|css))['"]/g)) files.add(match[1]);
await rm('public', { recursive: true, force: true });
await mkdir('public', { recursive: true });
await Promise.all([...files].map(file => copyFile(file, `public/${file}`)));
console.log(`Prepared ${files.size} browser assets`);
