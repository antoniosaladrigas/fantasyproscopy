import { mkdir, copyFile, rm } from 'node:fs/promises';
import { assets } from '../assets.mjs';

// Publish only the browser assets served by the local server.
const files = new Set(['index.html', ...[...assets.values()].map(([file]) => file)]);
await rm('public', { recursive: true, force: true });
await mkdir('public', { recursive: true });
await Promise.all([...files].map(file => copyFile(file, `public/${file}`)));
console.log(`Prepared ${files.size} browser assets`);
