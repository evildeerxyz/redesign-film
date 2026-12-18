import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const local = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const png = (buffer) => 'data:image/png;base64,' + buffer.toString('base64');

// Browser-side. Keep the original layout intact, including ancestor selectors,
// font metrics, nested flex layouts, pseudo-elements and scoped component CSS.
function measure({ selectors, tags }) {
  const nodes = new Map();
  const add = (el, key) => {
    if (!key || key === '*' || nodes.has(el) || [...nodes.values()].includes(key))
      throw Error('Empty, reserved or duplicate layer: ' + key);
    nodes.set(el, key);
  };
  for (const el of tags ? document.querySelectorAll('[data-morph],[data-surface]') : [])
    add(el, el.dataset.morph ?? el.dataset.surface);
  for (const [key, selector] of Object.entries(selectors)) {
    const hits = document.querySelectorAll(selector);
    if (hits.length !== 1) throw Error(`${key}: expected one match for ${selector}, got ${hits.length}`);
    add(hits[0], key);
  }
  for (const el of tags ? document.querySelectorAll('[data-part]') : []) {
    let p = el.parentElement;
    while (p && !nodes.has(p)) p = p.parentElement;
    if (!p || !el.dataset.part) throw Error('Each data-part needs a name and a tagged parent');
    add(el, nodes.get(p) + '/' + el.dataset.part);
  }
  const layers = [...nodes].sort(([a], [b]) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  const info = layers.map(([el, key]) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (
      r.width < 1 ||
      r.height < 1 ||
      r.x < -0.5 ||
      r.y < -0.5 ||
      r.right > innerWidth + 0.5 ||
      r.bottom > innerHeight + 0.5 ||
      style.visibility !== 'visible' ||
      style.opacity === '0'
    )
      throw Error(
        `${key} is hidden or clipped at ${innerWidth}×${innerHeight}. Adjust the viewport or tags.`,
      );
    const x = Math.max(0, Math.floor(r.left) - 24);
    const y = Math.max(0, Math.floor(r.top) - 24);
    const width = Math.min(innerWidth, Math.ceil(r.right) + 24) - x;
    const height = Math.min(innerHeight, Math.ceil(r.bottom) + 24) - y;
    return {
      key,
      rect: [r.x, r.y, r.width, r.height],
      clip: { x, y, width, height },
      font: parseFloat(style.fontSize) || 16,
    };
  });
  // A hidden ancestor can have a visible child. A nested part always owns
  // its pixels, so it can move separately without a ghost in its parent.
  window.__isolateFilmLayer = (index) => {
    const root = document.documentElement;
    if (index >= 0) {
      root.style.setProperty('visibility', 'hidden', 'important');
      for (const el of [root, document.body])
        el.style.setProperty('background', 'transparent', 'important');
    }
    layers.forEach(([el], i) =>
      el.style.setProperty('visibility', i === index ? 'visible' : 'hidden', 'important'),
    );
  };
  return info;
}

// A screenshot has no DOM. Cut nonoverlapping rectangles out of a flat background.
// Never infer which pieces belong together from pixel similarity.
function slice({ source, regions, width, height }) {
  return (async () => {
    const image = new Image();
    image.src = source;
    await image.decode();
    if (Math.abs(image.naturalWidth / image.naturalHeight / (width / height) - 1) > 0.002)
      throw Error('Image aspect ratio must match the viewport. Pad or crop the input first.');
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const full = canvas.toDataURL();
    const sx = canvas.width / width,
      sy = canvas.height / height;
    const layers = [];
    for (const [key, rect] of Object.entries(regions)) {
      if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite))
        throw Error('Expected [x, y, width, height] for ' + key);
      const [x, y, w, h] = rect;
      if (w < 1 || h < 1 || x < 0 || y < 0 || x + w > width || y + h > height)
        throw Error('Out of bounds: ' + key);
      for (const other of layers) {
        const [a, b, c, d] = other.rect;
        if (x < a + c && x + w > a && y < b + d && y + h > b)
          throw Error(`Overlapping screenshot regions: ${key} and ${other.key}`);
      }
      const part = document.createElement('canvas');
      part.width = Math.round(w * sx);
      part.height = Math.round(h * sy);
      part
        .getContext('2d')
        .drawImage(image, x * sx, y * sy, w * sx, h * sy, 0, 0, part.width, part.height);
      const sample = ctx.getImageData(Math.floor(x * sx), Math.floor(y * sy), 1, 1).data;
      ctx.fillStyle = `rgb(${sample[0]},${sample[1]},${sample[2]})`;
      ctx.fillRect(x * sx, y * sy, w * sx, h * sy);
      layers.push({ key, rect, clip: { x, y, width: w, height: h }, font: h, src: part.toDataURL() });
    }
    return { full, base: canvas.toDataURL(), layers };
  })();
}

export async function capture(browser, spec, dir, side, dpr, allowNetwork) {
  const [width, height] = spec.viewport;
  const input = spec[side];
  const picks = Object.fromEntries(
    Object.entries(spec.selectors ?? {})
      .map(([id, pair]) => [id, pair[side]])
      .filter(([, value]) => value != null),
  );
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    colorScheme: 'light',
  });
  try {
    const url = /^https?:\/\//i.test(input) ? new URL(input) : pathToFileURL(resolve(dir, input));
    if (url.protocol === 'file:' && /\.(png|jpe?g|webp)$/i.test(input)) {
      const data = await readFile(resolve(dir, input));
      const type = input.split('.').pop().toLowerCase().replace(/^jpg$/, 'jpeg');
      return await page.evaluate(slice, {
        source: 'data:image/' + type + ';base64,' + data.toString('base64'),
        regions: picks,
        width,
        height,
      });
    }
    if (!allowNetwork) {
      if (url.protocol !== 'file:' && !local(url.hostname))
        throw Error('Use a local page or pass --allow-network for trusted remote content.');
      const blocked = new Set();
      await page.route(/^https?:/, (route) => {
        const host = new URL(route.request().url()).hostname;
        if (local(host)) return route.continue();
        if (!blocked.has(host)) console.warn('Blocked external asset host:', host);
        blocked.add(host);
        return route.abort();
      });
      await page.routeWebSocket(/.*/, (ws) => ws.close());
    }
    const response = await page.goto(url.href, { waitUntil: 'load', timeout: 30000 });
    if (response && !response.ok()) throw Error('Page returned HTTP ' + response.status());
    if (spec.ready?.[side]) await page.locator(spec.ready[side]).waitFor({ timeout: 15000 });
    await page.addStyleTag({
      content: `
      *,*::before,*::after { transition:none!important; caret-color:transparent!important;
        animation-play-state:paused!important; scroll-behavior:auto!important; }
    `,
    });
    await page.evaluate(async () => {
      for (const a of document.getAnimations()) {
        if (a.playbackRate !== 0 && Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
        else a.pause();
      }
      document.querySelectorAll('video').forEach((v) => v.pause());
      await document.fonts.ready;
      await Promise.all(
        [...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode().catch(() => {})),
      );
    });

    const shot = async (clip) =>
      png(await page.screenshot({ clip, type: 'png', omitBackground: true, timeout: 15000 }));
    const full = await shot();
    if (side === 'interaction') return { full };
    const layers = await page.evaluate(measure, { selectors: picks, tags: spec.tags !== false });
    await page.evaluate(() => window.__isolateFilmLayer(-1));
    const base = await shot();
    for (const [i, layer] of layers.entries()) {
      await page.evaluate((n) => window.__isolateFilmLayer(n), i);
      layer.src = await shot(layer.clip);
    }
    return { full, base, layers };
  } catch (e) {
    throw Error(side + ': ' + e.message);
  } finally {
    await page.close();
  }
}
