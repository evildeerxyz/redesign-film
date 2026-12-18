# Redesign Film

Turn two versions of a UI into a short film with **Claude Code** or **Codex**.

Watch the sidebar become a tab bar. Follow the distance from its old card to the new map. See the two designs side by side at the end.

[![Animated preview of Pace, a fictional training log. Navigation moves up, weekly mileage moves onto a route map and each run gets a route outline.](media/preview.gif)](https://github.com/evildeerxyz/redesign-film/releases/latest/download/pace.mp4)

[Watch the full film · 1080p60](https://github.com/evildeerxyz/redesign-film/releases/latest/download/pace.mp4) · [Download the offline player](https://github.com/evildeerxyz/redesign-film/releases/latest/download/pace.html) · [Get the skill ZIP](https://github.com/evildeerxyz/redesign-film/releases/latest/download/redesign-film.zip)

## Install

From the project where you want to make a film, run this once. Keep just the agent names you use.

```sh
npx skills add evildeerxyz/redesign-film --skill redesign-film --agent claude-code codex
```

Or extract the [ZIP](https://github.com/evildeerxyz/redesign-film/releases/latest/download/redesign-film.zip) and put the `redesign-film` folder in [`.claude/skills/`](https://code.claude.com/docs/en/skills) or [`.agents/skills/`](https://developers.openai.com/codex/skills/). Start a new session in that project.

## Try it

**Claude Code**

```text
/redesign-film Make a film from before.png and after.png. Follow the main button
and the pricing cards. Keep the labels short. Export an MP4 and an offline preview.
```

**Codex**

```text
Use $redesign-film with the old and new dashboard routes in this repo.
Start with the sidebar, then show where the filters went. Use selectors
so the app stays unchanged. Show me the preview before encoding.
```

No screens yet? Ask either agent to render the included **Pace** demo. The agent creates a working folder, maps matching elements in `film.json`, and checks the transition frames. You can edit that same file to direct a different cut.

## What works best

- **HTML and app routes** give you the most control. Match elements with CSS selectors or `data-morph`. Use `data-part` for pieces like the title, date and status inside a row. Chromium captures each as a separate layer.
- **Two screenshots** work well with clean backgrounds. The agent maps rectangular regions in your images. Match the aspect ratios and give each piece a little room. Gradients and overlapping elements are easier to animate from HTML.
- **An optional third state** shows the redesign in use. A simulated cursor taps a target and reveals the prepared state. The renderer doesn't click through your production app.

The player moves captured layers on a seekable clock. Each chapter can zoom in, draw a leader line and explain one decision. The last shot always shows the original and redesign together.

## Run the demo without an agent

Use **Node.js 20+** and npm. The browser setup downloads Chromium. **FFmpeg** with libx264 is only needed for video. With those installed the demo works offline.

```sh
git clone https://github.com/evildeerxyz/redesign-film.git
cd redesign-film
node skills/redesign-film/scripts/init.mjs my-film
cd my-film
npm ci
npm run browser
npm run preview
```

Open `dist/film.html` in a browser. Click a chapter to jump, press Space to pause, or use the arrow keys to step through a move. Share the HTML as one file. The stills in `dist/` show the key frames.

```sh
npm run film
# For a 4K cut at 30 fps
npm run film -- --width 3840 --fps 30 --out final
```

The default export is a silent `dist/film.mp4` at 1920 × 1080 and 60 fps. Set `FFMPEG` or `CHROMIUM_PATH` to use a specific executable.

**Before sharing** check all screens for private data. The preview contains the full captured screens and layers. Use trusted pages with demo data. External HTTP requests are blocked during capture by default. The renderer is designed for local use and the capture filter is not a security sandbox.

[Mapping guide](skills/redesign-film/references/mapping.md) · [Example configuration](skills/redesign-film/assets/starter/film.json) · [Skill instructions](skills/redesign-film/SKILL.md)

<details>
<summary>Run the tests</summary>

From the repository root, install the starter dependencies and run the browser tests.

```sh
npm ci --prefix skills/redesign-film/assets/starter
npm run browser --prefix skills/redesign-film/assets/starter
node --test test/smoke.mjs
```

</details>

Made by [Emmanuel A. Priestley](https://x.com/hey_emmah) at [Seaworthy Studio](https://seaworthystudio.design). [MIT license](LICENSE).
