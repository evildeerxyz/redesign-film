import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const dir = resolve(process.argv[2] || 'my-film');
try {
  // An exclusive directory create keeps reruns from touching the user's work.
  mkdirSync(dir);
  const src = fileURLToPath(new URL('../assets/starter/', import.meta.url));
  cpSync(src, dir, {
    recursive: true,
    force: false,
    errorOnExist: true,
    filter: (path) => !/(^|[\\/])(node_modules|dist|\.DS_Store)$/.test(path),
  });
  console.log('Created', dir);
  console.log('Inside that folder, run npm ci, npm run browser, then npm run preview.');
} catch (err) {
  console.error(err.code === 'EEXIST' ? 'Choose a new folder. Already exists: ' + dir : err.message);
  process.exitCode = 1;
}
