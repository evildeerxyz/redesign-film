import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const skill = fileURLToPath(new URL('../skills/redesign-film/', import.meta.url));
const { chromium } = createRequire(join(skill, 'assets/starter/package.json'))('playwright-core');
const work = mkdtempSync(join(tmpdir(), 'redesign film '));
const run = (args, ok = true) => {
  const r = spawnSync(process.execPath, args, { cwd: work, encoding: 'utf8', timeout: 90000 });
  if (ok) assert.equal(r.status, 0, r.stderr || String(r.error));
  else assert.notEqual(r.status, 0);
  return r.stdout + r.stderr;
};
function render(spec, ok = true) {
  writeFileSync(join(work, 'scene.json'), JSON.stringify(spec));
  return run(
    [join(skill, 'assets/starter/render.mjs'), '--width', '1280', '--config', 'scene.json'],
    ok,
  );
}

test('starter protects existing work and copies no build outputs', () => {
  const args = [join(skill, 'scripts/init.mjs'), 'my film'];
  run(args);
  const project = join(work, 'my film');
  for (const name of ['film.json', 'package-lock.json', 'render.mjs', 'pace.js', 'player.mjs'])
    assert.ok(existsSync(join(project, name)));
  for (const name of ['dist', 'node_modules']) assert.ok(!existsSync(join(project, name)));
  writeFileSync(join(project, 'film.json'), 'preserved');
  assert.match(run(args, false), /Already exists/);
  assert.equal(readFileSync(join(project, 'film.json'), 'utf8'), 'preserved');
});

const base = {
  viewport: [800, 450],
  before: 'old.html',
  after: 'new.html',
  selectors: { card: { before: '.tile', after: '#item' } },
  steps: [{ title: 'Move', keys: ['card'], seconds: 2 }],
};
for (const [file, x, attrs] of [
  ['old', 60, 'class="tile"'],
  ['new', 570, 'id="item"'],
]) {
  writeFileSync(
    join(work, file + '.html'),
    `<!doctype html><style>
    body{margin:0;background:white}div{position:absolute;top:160px;left:${x}px;width:130px;height:130px;background:#ed1820}
    span{position:absolute;left:16px;top:16px;width:22px;height:22px;background:black}
    </style><div ${attrs}><span data-part="dot"></span></div>`,
  );
}

test('non-destructive selector pairing, nested parts, seeking, local screenshot regions', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 800, height: 450 } });
  for (const side of ['old', 'new']) {
    await p.goto(pathToFileURL(join(work, side + '.html')).href);
    await p.screenshot({ path: join(work, side + '.png') });
  }
  await p.context().setOffline(true);
  for (const [scene, count] of [
    [base, 2],
    [
      {
        ...base,
        before: 'old.png',
        after: 'new.png',
        selectors: { card: { before: [52, 152, 146, 146], after: [562, 152, 146, 146] } },
      },
      1,
    ],
  ]) {
    assert.match(render(scene), new RegExp(count + ' matched'));
    const file = join(work, 'dist/film.html');
    assert.ok(!readFileSync(file, 'utf8').includes(work));
    await p.goto(pathToFileURL(file).href + '?record');
    await p.waitForFunction(() => window.__film);
    const { centers, repeat, compare } = await p.evaluate(() => {
      const c = document.querySelector('canvas'),
        ctx = c.getContext('2d');
      function center(t) {
        window.__film.seek(t);
        const pixels = ctx.getImageData(0, 335, c.width, 1).data;
        const xs = [];
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i] > 165 && pixels[i + 1] < 110 && pixels[i + 2] < 110) xs.push(i / 4);
        return xs.length ? xs.reduce((a, b) => a + b) / xs.length : -1;
      }
      const centers = [center(0), center(1.4 + 2 * 0.36), center(3.5)];
      const snapshot = c.toDataURL();
      window.__film.seek(window.__film.length);
      const compare = snapshot !== c.toDataURL();
      window.__film.seek(0);
      window.__film.seek(3.5);
      return { centers, repeat: snapshot === c.toDataURL(), compare };
    });
    const [x0, mid, x1] = centers;
    assert.ok(x0 > 0 && mid > x0 + 150 && mid < x1 - 150 && x1 > 900, JSON.stringify(centers));
    assert.ok(repeat && compare);
  }
});

test('actionable errors for bad mappings', () => {
  assert.match(
    render({ ...base, selectors: { card: { before: '.missing', after: '#item' } } }, false),
    /expected one match/,
  );
  assert.match(
    render({ ...base, steps: [{ title: 'Oops', keys: ['missing'] }] }, false),
    /no layer called/,
  );
  assert.match(render({ ...base, before: 'https://example.org' }, false), /allow-network/);
  assert.match(render({ ...base, selectors: {} }, false), /data-part needs/);
});
