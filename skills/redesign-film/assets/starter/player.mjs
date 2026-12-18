// Serialized into the offline film. All drawing is a function of time in seconds.
export async function play(film) {
  const {
    viewport: [w, h],
    before,
    after,
    steps,
    intro,
    duration,
    interaction,
    result,
  } = film;
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const screen = [12, 12, 1896, 1004];
  const fit = Math.min((screen[2] - 104) / w, (screen[3] - 88) / h);
  const wide = [960 - (w * fit) / 2, 514 - (h * fit) / 2, fit];
  const split = Math.min(877 / w, 840 / h);
  const left = [948 - w * split, 490 - (h * split) / 2, split];
  const right = [972, 490 - (h * split) / 2, split];
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
  const mix = (a, b, p) => a + (b - a) * p;
  const between = (a, b, p) => a.map((v, i) => mix(v, b[i], p));
  const ease = (p) => p * p * p * (p * (p * 6 - 15) + 10);
  const seg = (t, a, b) => ease(clamp((t - a) / (b - a)));
  const load = async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  };
  for (const side of [before, after]) {
    side.full = await load(side.full);
    side.base = await load(side.base);
    await Promise.all(side.layers.map(async (layer) => (layer.image = await load(layer.src))));
  }
  const used = interaction && (await load(interaction));
  const byKey = (side) => new Map(side.layers.map((l) => [l.key, l]));
  const a = byKey(before),
    b = byKey(after);
  const tracks = film.tracks.map((t) => ({ ...t, from: a.get(t.key), to: b.get(t.key) }));
  const tabs = [
    { title: 'Before', start: 0 },
    ...steps,
    { title: 'After', start: result },
    ...(used ? [{ title: 'In use', start: result + 1.5 }] : []),
    { title: 'Before and after', start: duration - 2.8 },
  ];
  const font = (size, bold = false) => {
    ctx.font = `${bold ? 600 : 400} ${size}px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif`;
  };
  const path = (x, y, width, height, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
  };
  function box(rect, r, color) {
    path(...rect, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const text = (value, x, y, size, color, bold = false, align = 'left') => {
    font(size, bold);
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  function opacity(p, paint) {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= p;
    paint();
    ctx.restore();
  }
  function pose(step) {
    if (!step.focus) return wide;
    const [x, y, rw, rh] = (b.get(step.focus) || a.get(step.focus)).rect;
    const side = step.side ? step.side === 'left' : x + rw / 2 < w / 2;
    const z = fit * (step.zoom ?? 1.28);
    // Leave the margin facing the target empty for the note.
    const scale = Math.max(fit, Math.min(z, 1320 / rw, 880 / rh));
    if (step.side === 'top' || step.side === 'bottom') {
      const dx =
        w * scale > 1780
          ? clamp(960 - (x + rw / 2) * scale, 1850 - w * scale, 70)
          : 960 - (w * scale) / 2;
      return [dx, step.side === 'top' ? 228 : 800 - h * scale, scale];
    }
    const top =
      h * scale > 916 ? clamp(514 - (y + rh / 2) * scale, 972 - h * scale, 56) : 514 - (h * scale) / 2;
    return [side ? 470 : 1450 - w * scale, top, scale];
  }
  const poses = steps.map(pose);
  function note(step, cam) {
    if (!step.focus || !step.label) return;
    const [x, y, rw, rh] = b.get(step.focus).rect;
    const vertical = step.side === 'top' || step.side === 'bottom';
    const top = step.side === 'top';
    const isLeft = step.side ? step.side === 'left' : x + rw / 2 < w / 2;
    const px = cam[0] + (x + (vertical ? rw / 2 : isLeft ? 0 : rw)) * cam[2];
    const py = cam[1] + (y + (vertical ? (top ? 0 : rh) : rh / 2)) * cam[2];
    const anchor = isLeft ? 424 : 1496;
    const ty = vertical ? (top ? 103 : 926) : clamp(py, 124, 904);
    ctx.beginPath();
    if (vertical) ctx.moveTo(px, top ? 178 : 850);
    else {
      ctx.moveTo(anchor, ty);
      ctx.lineTo(isLeft ? 450 : 1470, ty);
    }
    ctx.lineTo(px, py);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#9c9d9b';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#777775';
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.stroke();
    const tx = vertical ? clamp(px, 408, 1512) : isLeft ? 396 : 1524,
      align = vertical ? 'center' : isLeft ? 'right' : 'left';
    const lines = (s, size, bold) => {
      font(size, bold);
      let line = '';
      const all = [];
      for (const word of s.split(/\s+/)) {
        if (line && ctx.measureText(line + ' ' + word).width > (vertical ? 760 : 342)) {
          all.push(line);
          line = '';
        }
        line += (line ? ' ' : '') + word;
      }
      if (line) all.push(line);
      return all;
    };
    const title = lines(step.label, 24, true);
    const detail = lines(step.note || '', 21, false);
    let lineY = ty - (title.length * 31 + detail.length * 28) / 2 + 22;
    for (const line of title) {
      text(line, tx, lineY, 24, '#292928', true, align);
      lineY += 31;
    }
    lineY += 4;
    for (const line of detail) {
      text(line, tx, lineY, 21, '#686867', false, align);
      lineY += 28;
    }
  }

  function layer(item, rect, scale) {
    const [x, y, width, height] = item.rect;
    const c = item.clip;
    const sx = scale || rect[2] / width,
      sy = scale || rect[3] / height;
    const dx = rect[0] + (rect[2] - width * sx) / 2;
    const dy = rect[1] + (rect[3] - height * sy) / 2;
    ctx.drawImage(item.image, dx + (c.x - x) * sx, dy + (c.y - y) * sy, c.width * sx, c.height * sy);
  }
  function morph(t) {
    if (t <= intro) return ctx.drawImage(before.full, 0, 0, w, h);
    const back = seg(t, intro, steps[0].start + steps[0].seconds * 0.43);
    ctx.drawImage(before.base, 0, 0, w, h);
    opacity(back, () => ctx.drawImage(after.base, 0, 0, w, h));
    for (const { from, to, start, end, scale, via } of tracks) {
      const p = seg(t, start, end);
      if (!from || !to) {
        const item = from || to,
          rect = [...item.rect];
        const weight = from ? 1 - seg(p, 0, 0.54) : seg(p, 0.32, 1);
        rect[1] += (from ? -10 : 14) * (1 - weight);
        opacity(weight, () => layer(item, rect));
        continue;
      }
      const rect = between(from.rect, to.rect, p);
      if (via) {
        const q = 2 * p * (1 - p);
        rect[0] += q * (via[0] - (from.rect[0] + to.rect[0]) / 2);
        rect[1] += q * (via[1] - (from.rect[1] + to.rect[1]) / 2);
      }
      // A short handoff keeps text readable. Children travel independently.
      const handoff = seg(p, 0.37, 0.63);
      const size = mix(from.font, to.font, p);
      opacity(1 - handoff, () => layer(from, rect, scale ? size / from.font : 0));
      opacity(handoff, () => layer(to, rect, scale ? size / to.font : 0));
    }
  }
  function frame(cam, paint, r = 16) {
    const [x, y, s] = cam;
    ctx.save();
    ctx.shadowColor = 'rgba(16,22,38,.12)';
    ctx.shadowOffsetY = 8;
    ctx.shadowBlur = 32;
    box([x, y, w * s, h * s], r, 'white');
    ctx.restore();
    ctx.save();
    path(x, y, w * s, h * s, r);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(s, s);
    paint();
    ctx.restore();
    path(x, y, w * s, h * s, r);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(24,28,38,.13)';
    ctx.stroke();
  }
  function demonstrate(t) {
    const u = t - result - 1.5;
    if (!used || u < 0 || u > 3.1) return;
    const click = seg(u, 1.05, 1.28);
    const [x, y, rw, rh] = b.get(film.target).rect;
    const p = seg(u, 0, 1.04);
    ctx.save();
    ctx.translate(mix(0.52 * w, x + rw * 0.55, p), mix(0.81 * h, y + rh * 0.55, p));
    const s = (1 - 0.18 * Math.sin(Math.PI * click)) / fit;
    ctx.scale(s, s);
    ctx.globalAlpha = seg(u, 0, 0.16) * (1 - seg(u, 1.6, 2));
    if (click > 0 && click < 1) {
      ctx.save();
      ctx.globalAlpha *= 1 - click;
      ctx.beginPath();
      ctx.arc(0, 0, click * 45, 0, 2 * Math.PI);
      ctx.strokeStyle = '#2670ff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#0004';
    const pointer = new Path2D('M0 0 L12 34 L18 20 L33 15 Z');
    ctx.fillStyle = '#2670ff';
    ctx.fill(pointer);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.stroke(pointer);
    ctx.restore();
  }
  font(18, true);
  const widths = tabs.map((s) => Math.ceil(ctx.measureText(s.title).width) + 44);
  const total = widths.reduce((a, b) => a + b + 6, -6);
  const k = Math.min(1, 1856 / total);
  let x = (1920 - total * k) / 2;
  for (const [i, tab] of tabs.entries()) {
    tab.x = x;
    tab.w = widths[i] * k;
    x += tab.w + 6 * k;
  }
  function timeline(t) {
    let idx = tabs.findLastIndex((tab) => tab.start <= t);
    for (const [i, tab] of tabs.entries()) {
      const x = tab.x,
        w = tab.w;
      if (i === idx) {
        box([x, 1028, w, 40], 10, 'white');
        const frac = (t - tab.start) / ((tabs[i + 1]?.start ?? duration) - tab.start);
        const length = 2 * (w + 40) - 80 + 20 * Math.PI;
        ctx.save();
        ctx.setLineDash([length * frac, length + 1]);
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = '#535351';
        ctx.stroke();
        ctx.restore();
      }
      text(tab.title, x + w / 2, 1054, 18 * k, i === idx ? '#191918' : '#777775', i === idx, 'center');
    }
  }
  let current = 0,
    running = false,
    last = 0;
  function seek(t) {
    if (!Number.isFinite(t)) throw Error('Use a time in seconds');
    t = current = clamp(t, 0, duration);
    ctx.setTransform(canvas.width / 1920, 0, 0, canvas.height / 1080, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    box([0, 0, 1920, 1080], 0, '#f3f3f2');
    box(screen, 4, '#fff');
    ctx.save();
    ctx.clip();
    const i = steps.findLastIndex((step) => step.start <= t);
    if (t < result) {
      const step = steps[i];
      let cam = wide;
      if (step) {
        const u = (t - step.start) / step.seconds;
        cam = between(poses[i - 1] || wide, poses[i], seg(u, 0, 0.23));
        if (i === steps.length - 1) cam = between(cam, wide, seg(u, 0.81, 1));
        frame(cam, () => morph(t));
        opacity(seg(u, 0.54, 0.65) * (1 - seg(u, 0.78, 0.9)), () => note(step, cam));
      } else frame(wide, () => morph(t));
    } else {
      const p = seg(t, duration - 2.8, duration - 1.82);
      const u = t - result - 1.5;
      opacity(p, () =>
        frame(
          between([-w * split, left[1], split], left, p),
          () => ctx.drawImage(before.full, 0, 0, w, h),
          6,
        ),
      );
      frame(
        between(wide, right, p),
        () => {
          ctx.drawImage(after.full, 0, 0, w, h);
          if (used) {
            opacity(seg(u, 1.16, 1.34) * (1 - seg(u, 2.7, 3.1)), () => ctx.drawImage(used, 0, 0, w, h));
            demonstrate(t);
          }
        },
        mix(16, 6, p),
      );
      opacity(p, () => {
        for (const [which, cam] of [
          ['Before', left],
          ['After', right],
        ])
          text(which, cam[0] + (w * split) / 2, cam[1] + h * split + 54, 24, '#535351', true, 'center');
      });
    }
    ctx.restore();
    timeline(t);
  }
  function tick(now) {
    if (running) seek((current + (now - last) / 1000) % duration);
    last = now;
    requestAnimationFrame(tick);
  }
  function pauseAt(t) {
    running = false;
    seek(t);
  }
  function toggle() {
    running = !running;
    last = performance.now();
  }
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect(),
      x = ((e.clientX - r.left) * 1920) / r.width;
    const tab = (e.clientY - r.top) / r.height > 0.94 && tabs.find((s) => x >= s.x && x <= s.x + s.w);
    if (tab) seek(tab.start);
    else toggle();
  };
  window.onkeydown = (e) => {
    if (e.key === ' ') toggle();
    else if (e.key === 'ArrowRight') pauseAt(current + 0.25);
    else if (e.key === 'ArrowLeft') pauseAt(current - 0.25);
    else if (e.key === 'Home') pauseAt(0);
    else if (e.key === 'End') pauseAt(duration);
    else return;
    e.preventDefault();
  };
  seek(0);
  window.__film = {
    seek: pauseAt,
    length: duration,
    tabs,
    get time() {
      return current;
    },
  };
  if (!new URLSearchParams(location.search).has('record')) {
    running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    last = performance.now();
    requestAnimationFrame(tick);
  }
}
