# Mapping two interfaces

All paths in `film.json` are relative to the config. The output path is relative to the command's working directory. A fresh project ships with an editable three-chapter example.

## Local pages

For running apps, provide two local URLs and map the components without changing application code. Local HTML paths work too. Match exactly one visible element per selector. Use stable IDs or attributes instead of positions that change as the user sorts.

```json
{
  "viewport": [1440, 900],
  "before": "http://localhost:3000/old",
  "after": "http://localhost:3000/new",
  "tags": false,
  "selectors": {
    "inbox": { "before": ".sidebar .inbox", "after": "#inbox-tab" },
    "count": { "before": ".unread-total", "after": ".count-badge" },
    "filter": { "after": "#unread-only" }
  },
  "scale": ["inbox", "count"],
  "steps": [
    { "title": "Navigation", "keys": ["inbox"], "focus": "inbox", "side": "top",
      "label": "Inbox moves to the top", "note": "The full width is available for reading." },
    { "title": "Unread", "keys": ["count", "filter"], "focus": "filter",
      "label": "Show only unread mail", "seconds": 4 }
  ]
}
```

Set `ready` to e.g. `{"before":"#old-ready","after":"#new-ready"}` to wait for specific content after load. The capture uses fresh browser contexts, waits for fonts and requests reduced motion. Stop live updates, dismiss overlays and freeze timers in a fixture if the app still changes during capture. Keep every target within the visible viewport. Pages that require app routing or ES modules usually need the project's existing dev server.

The renderer blocks external HTTP(S) requests by default and closes WebSockets in local mode. Localhost, 127.0.0.1 and [::1] are supported. For trusted external pages or asset hosts, pass `--allow-network` to each render if appropriate. This relaxes the restriction for the whole page. Use trusted content even in local mode. Review blocked asset warnings.

## Markup you control

Turn on tag discovery by omitting `tags`. Put the same keys on both versions. They can have different class names or markup.

```html
<article data-morph="ticket-44">
  <h3 data-part="title">Review new icons</h3>
  <time data-part="due">Friday</time>
</article>
```

Schedule `ticket-44` once. Its two children move with the same timing on independent paths, with full keys `ticket-44/title` and `ticket-44/due`. Use these full keys as focus targets or in `scale`. A `data-surface` key works like a morph key for a background or shell. Wrap just the pieces that move. A parent is captured with its marked children hidden. Avoid selecting the same node twice. Set `tags: false` when a framework already uses these attributes for other purposes.

Each layer is a transparent image of its rendered DOM, with 24px of room for effects. Complex z-index arrangements, explicit child visibility, backdrop filters, shadows over 24px, iframes and canvases may need simpler local fixtures. Use a tight wrapper around an icon or text line. Let the enclosing panel resize while the text scales uniformly.

## Screenshots

Use local PNG, JPEG or WebP files. Both images should have the same aspect ratio as `viewport`. Supply rectangles as `[left, top, width, height]` in viewport units. For a 2× capture with a 1200×750 viewport, divide image coordinates by two. Omit a side for an object that appears or disappears.

```json
{
  "viewport": [1200, 750],
  "before": "old.png",
  "after": "new.png",
  "selectors": {
    "title": { "before": [64, 48, 280, 56], "after": [140, 80, 320, 64] },
    "action": { "before": [820, 48, 180, 56], "after": [140, 280, 180, 56] }
  },
  "steps": [
    { "title": "Page title", "keys": ["title"] },
    { "title": "Action", "keys": ["action"], "focus": "action", "label": "Start here" }
  ]
}
```

Use disjoint rectangles with a little flat background at the top left. That pixel fills the hole beneath the moving crop. A gradient, photograph or overlapping region is a poor fit for this technique. Rebuild the relevant pieces in a local fixture when needed. Place separate text and controls in separate boxes. Untagged content forms the backdrop, which changes during the first chapter.

## Direction

- Use 1–8 `steps`, each with a short `title` (up to 24 characters) and a `keys` array. Put each root key in exactly one step. At least one key must appear on both sides. Keys within a step start in order with a small stagger.
- Each `focus` is a key in the after screen. Use a small target. Match `side` to the nearest edge (left, right, top or bottom). The automatic choice is left or right. Omit focus to stay wide. `zoom` is 1–3 relative to the wide shot and defaults to 1.28. Check that the target remains visible.
- `label` names a change in up to 46 characters. `note` explains its effect in up to 94 characters. Keep both short. Example label “Due today comes first” with note “The count stays visible while you sort.” No invented metrics.
- `intro` is the opening hold in seconds (default 1.4). Each step takes `seconds` (1–30, default 3.6). The ending includes a full view of the result followed by a side-by-side comparison.
- `scale` lists text-heavy keys to scale by font size, or by height for image regions. `via` maps a key to a quadratic Bézier control point such as `{"inbox":[200,40]}` in viewport coordinates. The curve bends toward that point. Use it to avoid a crossing.
- Optional `interaction` is a third screen path or URL. `target` names the after layer to point at. A cursor taps that layer and the staged result briefly appears. Omit both to skip this chapter.

## Playback and export

Space or click toggles playback. Click a chapter to jump to it. Left and right step 0.25s, Home and End jump to the ends. Reduced-motion viewers start paused. For frame inspection use `window.__film.seek(seconds)` and `window.__film.length` in the preview. Appending `?record` to its URL starts paused.

```sh
node render.mjs --config film.json --out dist --width 1280
node render.mjs --config film.json --out final --width 3840 --fps 30 --mp4
```

Output is silent 16:9, 1280×720, 1920×1080 or 3840×2160 at 24, 30 or 60 fps. The default video is 1080p60. Frames stream to the encoder. Reruns replace outputs of the same name. Keep source files separate and use a fresh `--out` for other cuts. Inspect the PNG frames before encoding a long or 4K film.
