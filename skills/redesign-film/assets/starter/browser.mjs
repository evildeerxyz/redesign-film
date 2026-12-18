// Leave browsers used by other workspaces alone.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('./node_modules/playwright-core/cli.js', import.meta.url));
const run = spawnSync(process.execPath, [cli, 'install', 'chromium', '--only-shell'], {
  env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_GC: '1' },
  stdio: 'inherit',
});
process.exitCode = run.status ?? 1;
