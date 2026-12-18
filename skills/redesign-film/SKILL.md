---
name: redesign-film
description: Make a before-and-after UI redesign film from two screens, local app routes, HTML files or screenshots. Use when a user wants to animate a redesign, morph matching interface elements, explain design changes with camera moves, or export a redesign reel as an offline preview or MP4.
---

# Redesign Film

Make the same task easy to follow across two designs. A menu item should travel into its new tab. A date should land in its new badge. Keep the data recognizable.

## Start a working copy

Resolve this skill's directory from this file. Run the bundled initializer with Node.js 20+ from the user's project, replacing the example path with the resolved path. Use a fresh output folder. When editing a film that already exists, work in its existing folder.

```sh
node "/path/to/redesign-film/scripts/init.mjs" my-film
cd my-film
npm ci
npm run browser
```

The folder contains a complete example with a fictional running app. The browser command installs a Chromium headless shell. Skip it when the matching browser is available or set `CHROMIUM_PATH` to a compatible executable. Keep dependencies and captures in the working copy.

## Plan the edit

1. Identify the source screens and their order. Check the workspace for existing routes, images or files. If a version is missing, ask for it unless the user asked you to design it. For a demo request, use the included example.
2. Inspect both versions at one viewport. Match a few recognizable objects by meaning, including stable row IDs when sorting changes. Choose a meaningful order, usually navigation, hierarchy, then details. Choose a specific visible change per chapter. Omit annotations on request.
3. Replace the example `film.json` for custom work. Use [the mapping guide](references/mapping.md) for the schema, a minimal example and capture limitations. Prefer CSS selectors in the config for existing pages. Use `data-morph` and nested `data-part` in isolated fixtures when you need finer motion. For screenshots, inspect the pixels and map non-overlapping regions yourself. Prefer the DOM when the background is complex. Match multiple pieces rather than treating a whole screen as one layer.
4. Use trusted inputs and staged data. Remove private information from the inputs before capture, since the offline file contains the full screens and individual layers. Use a prepared third state for an optional simulated click. The renderer doesn't need to submit forms or change live data.

## Render and review

```sh
npm run preview
npm run film -- --fps 60 --width 1920
```

Preview first. Open `dist/before.png`, the `step-*-move.png` and `step-*-note.png` frames, `after.png` and `comparison.png`. Check for doubled text, cropped targets, missing fonts, old UI left behind, and leaders passing over labels. Adjust keys, paths, focus or timing and render again. Check that an item actually moves between its old and new positions. The offline `dist/film.html` plays by itself and supports seeking.

For a video request, render `dist/film.mp4` with FFmpeg (libx264) and check the file plays at the expected duration. Use `FFMPEG` for an existing binary outside PATH. If the encoder is unavailable, deliver the preview and stills and state what is missing. Keep the preview and video in sync by using the same config and viewport.

Return the requested files and a brief summary of what changes in the film. Identify any simulated interactions or approximate screenshot cutouts. Keep publication separate unless the user asks for it.
