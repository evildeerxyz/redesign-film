import { chromium } from 'playwright-core';
import { parseArgs } from 'node:util';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { capture } from './capture.mjs';
import { play } from './player.mjs';

const { values: opts } = parseArgs({
  options: {
    config: { type: 'string', default: 'film.json' },
    out: { type: 'string', default: 'dist' },
    width: { type: 'string', default: '1920' },
    fps: { type: 'string', default: '60' },
    mp4: { type: 'boolean' },
    'allow-network': { type: 'boolean' },
    help: { type: 'boolean' },
  },
});
const width = Number(opts.width),
  fps = Number(opts.fps);
const encoder = process.env.FFMPEG || 'ffmpeg';
const out = resolve(opts.out);
function check(test, message) {
  if (!test) throw Error(message);
}

function schedule(spec, before, after, interaction) {
  const { viewport, steps, target } = spec;
  const old = new Set(before.layers.map((l) => l.key));
  const fresh = new Set(after.layers.map((l) => l.key));
  const keys = [...new Set([...fresh, ...old])];
  check(
    keys.some((k) => old.has(k) && fresh.has(k)),
    'No shared layers. Tag matching elements with data-morph or map them in selectors.',
  );
  const intro = spec.intro ?? 1.4;
  check(Number.isFinite(intro) && intro > 0 && intro <= 30, 'intro must be in (0,30] seconds');
  const tracks = [];
  const assigned = new Set();
  const scenes = [];
  let start = intro;
  for (const step of steps) {
    const { title, keys: group, label, note, side, focus, seconds = 3.6, zoom } = step;
    check(
      typeof title === 'string' && title.trim().length > 0 && title.length <= 24,
      'Use chapter titles of 1–24 characters',
    );
    check(Number.isFinite(seconds) && seconds >= 1 && seconds <= 30, 'Each chapter needs 1–30 seconds');
    check(zoom == null || (Number.isFinite(zoom) && zoom >= 1 && zoom <= 3), 'Set zoom between 1 and 3');
    check(
      !side || ['left', 'right', 'top', 'bottom'].includes(side),
      'Use left, right, top or bottom for side',
    );
    check(!focus || fresh.has(focus), `${title}: focus must exist in after: ${focus}`);
    check(!label || focus, `${title}: a label needs a focus key`);
    check(!note || label, `${title}: a note needs a label`);
    check(
      [label, note].every(
        (s, i) => s == null || (typeof s === 'string' && s.length <= [46, 94][i] && !/\S{23}/.test(s)),
      ),
      `${title}: shorten the callout`,
    );
    check(Array.isArray(group) && group.length, `${title}: give this step keys to move`);
    for (const [index, root] of group.entries()) {
      check(keys.includes(root), `${title}: no layer called ${root}`);
      const delay = group.length === 1 ? 0 : (0.11 * index) / (group.length - 1);
      for (const key of keys.filter((k) => k === root || k.startsWith(root + '/'))) {
        check(!assigned.has(key), `Layer scheduled twice: ${key}`);
        const via = spec.via?.[key];
        check(
          via == null || (Array.isArray(via) && via.length === 2 && via.every(Number.isFinite)),
          `${key}: via needs [x,y]`,
        );
        tracks.push({
          key,
          start: start + seconds * (0.18 + delay),
          end: start + seconds * (0.54 + delay),
          scale: spec.scale?.includes(key),
          via,
        });
        assigned.add(key);
      }
    }
    check(!focus || assigned.has(focus), `${title}: ${focus} has not moved yet`);
    scenes.push({ title, label, note, side, focus, seconds, zoom, start });
    start += seconds;
  }
  const missing = keys.filter((key) => !assigned.has(key));
  check(!missing.length, 'Add these keys to steps: ' + missing.join(', '));
  check(!interaction || fresh.has(target), 'Set target to an after layer for the interaction');
  for (const key of [...(spec.scale || []), ...Object.keys(spec.via || {})])
    check(keys.includes(key), 'Unknown motion key: ' + key);
  // Preserve DOM paint order for siblings, then lift the parts above their shells.
  const order = (key) => key.split('/').length * keys.length + keys.indexOf(key);
  tracks.sort((a, b) => order(a.key) - order(b.key));
  console.log(
    `${tracks.length} layers · ${keys.filter((k) => old.has(k) && fresh.has(k)).length} matched`,
  );
  return {
    viewport,
    before,
    after,
    tracks,
    steps: scenes,
    intro,
    interaction,
    target,
    result: start,
    duration: start + 1.5 + (interaction ? 3.15 : 0) + 2.8,
  };
}

function html(film) {
  // Export pixels and text only. Never embed source scripts or paths.
  const data = JSON.stringify(film).replaceAll('<', '\\u003c');
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Redesign Film</title>
<style>body{margin:0;display:grid;place-items:center;background:#161616;height:100dvh}
canvas{width:min(100vw,177.777778dvh);aspect-ratio:16/9;cursor:pointer}</style>
<canvas width="${width}" height="${(width * 9) / 16}" tabindex="0"
aria-label="Redesign film. Space to pause or play. Arrow keys to seek. Home and End for first and last frame."></canvas>
<script>(${play.toString()})(${data}).catch(e=>{document.body.textContent=e.message;console.error(e)})</script></html>`;
}

async function frame(page, t, format = 'png') {
  const value = await page.evaluate(
    ([t, format]) => {
      window.__film.seek(t);
      return document
        .querySelector('canvas')
        .toDataURL('image/' + format, 0.97)
        .split(',')[1];
    },
    [t, format],
  );
  return Buffer.from(value, 'base64');
}

async function encode(page, duration) {
  const tmp = join(out, 'film.partial.mp4');
  const ff = spawn(
    encoder,
    [
      '-v',
      'error',
      '-nostdin',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-c:v',
      'mjpeg',
      '-i',
      'pipe:0',
      '-vf',
      'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '16',
      '-movflags',
      '+faststart',
      '-an',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_range',
      'tv',
      tmp,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  let failure;
  const done = new Promise((resolve) => {
    ff.once('error', (err) => {
      failure = err;
      resolve(-1);
    });
    ff.once('close', resolve);
  });
  ff.stdin.on('error', (e) => {
    failure = e;
  });
  try {
    const frames = Math.round(duration * fps);
    for (let i = 0; i < frames; i++) {
      const buf = await frame(page, i / fps, 'jpeg');
      if (failure) throw failure;
      if (!ff.stdin.write(buf)) {
        await once(ff.stdin, 'drain');
      }
      if (i % (fps * 3) === 0) console.log('Frame', i, '/', frames);
    }
    ff.stdin.end();
    const code = await done;
    if (failure) throw failure;
    check(code === 0, 'FFmpeg failed. Check libx264 support and output space.');
    await rename(tmp, join(out, 'film.mp4'));
    console.log(`Encoded ${frames} frames at ${fps} fps`);
  } finally {
    if (ff.exitCode === null) ff.kill();
  }
}

async function main() {
  if (opts.help) {
    console.log(
      'node render.mjs [--config film.json] [--out dist] [--width 1280|1920|3840] [--mp4] [--fps 24|30|60] [--allow-network]',
    );
    return;
  }
  check([1280, 1920, 3840].includes(width), 'Use width 1280, 1920 or 3840');
  check([24, 30, 60].includes(fps), 'Use 24, 30 or 60 fps');
  if (opts.mp4)
    check(
      spawnSync(encoder, ['-version'], { stdio: 'ignore' }).status === 0,
      'MP4 needs FFmpeg with libx264 on PATH or set FFMPEG to its executable. npm run preview needs no encoder.',
    );
  const dir = dirname(resolve(opts.config));
  const spec = JSON.parse(await readFile(opts.config, 'utf8'));
  check(
    Array.isArray(spec.viewport) &&
      spec.viewport.length === 2 &&
      spec.viewport.every((v) => Number.isInteger(v) && v >= 200 && v <= 4096),
    'Set viewport to [width,height] in CSS pixels (200–4096 each)',
  );
  check(Array.isArray(spec.steps) && spec.steps.length > 0 && spec.steps.length <= 8, 'Use 1–8 steps');
  check(spec.before && spec.after, 'Set before and after');
  for (const input of [spec.before, spec.after, spec.interaction].filter(Boolean)) {
    check(
      typeof input === 'string' &&
        ![
          join(out, 'film.html'),
          join(out, 'before.png'),
          join(out, 'after.png'),
          join(out, 'comparison.png'),
          join(out, 'interaction.png'),
          ...spec.steps.flatMap((_, i) =>
            ['move', 'note'].map((label) => join(out, 'step-' + (i + 1) + '-' + label + '.png')),
          ),
        ].includes(resolve(dir, input)),
      'Keep source files outside the output paths. Choose a separate --out folder.',
    );
  }
  check(!spec.scale || Array.isArray(spec.scale), 'scale must be an array of keys');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const read = (side) =>
      capture(browser, spec, dir, side, width === 3840 ? 3 : 2, opts['allow-network']);
    const before = await read('before'),
      after = await read('after');
    const used = spec.interaction ? (await read('interaction')).full : null;
    const film = schedule(spec, before, after, used);
    const path = join(out, 'film.html');
    await mkdir(out, { recursive: true });
    await writeFile(path, html(film));
    const page = await browser.newPage();
    page.on('pageerror', (err) => console.error(err.message));
    await page.goto(pathToFileURL(path).href + '?record');
    await page.waitForFunction(() => window.__film?.length, undefined, { timeout: 30000 });
    const samples = [
      ['before', 0],
      ['after', film.result],
      ['comparison', film.duration],
    ];
    film.steps.forEach(({ start, seconds }, idx) => {
      samples.push(
        [`step-${idx + 1}-move`, start + 0.39 * seconds],
        [`step-${idx + 1}-note`, start + 0.71 * seconds],
      );
    });
    if (used) samples.push(['interaction', film.result + 3.05]);
    for (const [name, time] of samples)
      await writeFile(join(out, name + '.png'), await frame(page, time));
    console.log(`${path} · ${film.duration.toFixed(2)}s · ${width}×${(width * 9) / 16}`);
    if (opts.mp4) await encode(page, film.duration);
  } finally {
    await browser.close();
  }
}
main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
