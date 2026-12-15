import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
for (const dir of ['.', 'providers', 'api', 'scripts']) {
  for (const file of readdirSync(dir).filter(f => /\.(?:js|mjs)$/.test(f))) {
    const result = spawnSync(process.execPath, ['--check', `${dir}/${file}`], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status || 1);
  }
}
