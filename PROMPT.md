# Master prompt: an immersive 3D landing page for any topic or industry

This prompt is based on what was built in [KAMM 3D](https://stav888.github.io/kamm-3d/), including the problems we ran into and how they were solved.

**How to use it**

1. Fill in the form in Part A.
2. Paste this whole document, from Part A to the end, into your coding agent.
3. Leave a field empty and the agent decides it and tells you what it chose.

---

# Part A: My brief

| Field | My value |
| --- | --- |
| Topic / industry | |
| Brand name (say so if it is fictional) | |
| What the brand sells or does | |
| Target audience | |
| Goal of the page (order / lead / showcase) | |
| Site language (English / Hebrew RTL / other) | |
| Mood (clean and bright / dark and premium / energetic) | |
| Accent color | |
| 3 to 4 products or services | |
| The switch: 3 modes that change the world | |
| The central 3D object | |
| The personal calculator (what the visitor tailors) | |
| Image generation model | |
| GitHub repository name | |
| Inspiration (links) | |
| Things you must not do | |

## Examples by industry

| Industry | The switch (3 modes) | 3D object | "What's inside" chapter | Calculator |
| --- | --- | --- | --- | --- |
| Skis (KAMM) | Powder / Groomed / Ice | Pair of skis | 7 layers | Length from height |
| Bikes | Road / Trail / City | Bicycle | Frame, wheels, drivetrain | Frame size |
| Coffee | Morning / Noon / Night | Bag or cup | Roasting stages | Coffee-to-water ratio |
| Watches | Day / Evening / Dive | Watch | Movement teardown | Size from wrist |
| Furniture | Living room / Office / Balcony | Chair | Materials and joints | Seat height |
| Cameras | Portrait / Landscape / Night | Camera | Lens and sensor | Recommended lens |
| Perfume | Summer / Winter / Evening | Bottle | Scent notes | Match by preference |

---

# Part B: Instructions for the agent

Build an original one-page landing site from scratch, following the brief in Part A.

## Principles that apply to every step

- **Original work:** do not copy any existing site's design, brand, text or images. From inspiration links, take libraries and techniques, not the look.
- **Images are the design:** an AI-generated image is used as the world inside the scene, not as a small preview picture.
- **LOCAL first:** publish nothing without my explicit approval. Approval for one publish does not cover the next one.
- **Back up:** before every major change, make a backup I can return to.
- **Look at it:** after every visual change, take a screenshot and actually look at it. "It builds without errors" does not mean it looks good.
- **Honest reporting:** say clearly what was not tested or did not work.
- **Do not invent:** no reviews, sales figures or testimonials that look real. If the specs are made up, say so on the site.

---

## Step 0: Preparation

1. Read the brief and the project instructions file (`AGENTS.md` or `CLAUDE.md`), if there is one.
2. If something is missing that fundamentally changes the result, ask in one combined message. Otherwise decide yourself.
3. If I did not choose an image model, ask. Check that the model is really available.
4. Check the tools: `node -v` (22 or newer), `git --version`, `gh auth status`.
5. Show a short plan: the chapters, the switch, the object and the images to be generated.

**Deliverable:** a plan of up to 10 lines.

## Step 1: Content and data

Before writing any UI code, define all content in one file, `lib/data.js`:

```js
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const MODES = [ { id, label, line } ];            // the 3 switch modes
export const ITEMS = {                                   // 3-4 products
  id: { id, no, name, category, specs, colors,
        fit: { mode1: 1, mode2: 3, mode3: 2 },           // suitability per mode, 1-3
        photo: BASE + '/assets/item-id.webp', blurb }
};
export const ORDER = [];                                 // display order
export const BEST = { mode1: 'id', mode2: 'id', mode3: 'id' };
export const LAYERS = [ { id, name, text, for: [] } ];   // parts of the product
export function sizeFor(input) {}                        // calculator logic
```

- Short copy: a hero headline of at most 8 words, one or two sentences per product.
- Every switch mode changes at least three things: the scenery, the recommended product and a line of text.

## Step 2: Visual language

Define CSS variables before designing:

```css
:root {
  --ink: #F3F6F8;  --ink-soft: #B4C3D0;  --ink-dim: #7F92A3;
  --accent: #FF5A1F;                       /* one accent color only */
  --glass: rgba(9, 15, 22, 0.68);          /* card background */
  --glass-line: rgba(255, 255, 255, 0.12);
  --g: clamp(18px, 4.5vw, 72px);           /* page gutter */
  --bar: 68px;                             /* top bar height */
  --ease: cubic-bezier(0.23, 1, 0.32, 1);
  --r: 18px;
}
```

- At most three fonts: headings (wide and heavy), body text, and numbers (mono). KAMM uses Archivo, Geist and Geist Mono.
- For Hebrew, pick fonts with full support (Heebo, Assistant, Rubik), set `dir="rtl"`, and use `margin-inline-start` instead of `margin-left`.
- Dark glass cards over the image keep text readable on any scenery.

## Step 3: Project setup

```sh
npm init -y
npm pkg delete type
npm install next react react-dom three gsap lenis motion
```

Add these scripts to `package.json`: `"dev": "next dev -p 4502"`, `"build": "next build"`.

File structure:

```
app/layout.js             title, fonts, preload of the main image
app/page.js               renders Experience
app/globals.css           all styling
components/Experience.js  chapters, controls and scroll
lib/data.js               content
lib/world.js              the scene: camera, lights, backdrop, particles
lib/item.js               the 3D product
public/assets/            images
```

`next.config.mjs`:

```js
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
export default {
  output: 'export',
  basePath: base,
  assetPrefix: base || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false
};
```

`.gitignore`: `node_modules/`, `.next/`, `out/`.

## Step 4: Page structure and scroll

**Layers, from back to front:**

1. One fixed full-screen `<canvas>` with the scene.
2. A subtle darkening layer (`.veil`) for readability, with a different strength per chapter.
3. Top bar: logo, navigation and the mode switch.
4. HTML chapters. Each chapter has a `position: sticky` area of height `100svh`.

**The chapters** (use these as element ids):

| Id | Height | What happens |
| --- | --- | --- |
| `hero` | 190vh | Headline, large switch, product in the middle of the world |
| `collection` | 460vh | Each quarter of the scroll shows another product. Tabs to jump |
| `inside` | 380vh | The product comes apart during the first 40%, then each part is highlighted in turn |
| `sizing` | 210vh | A calculator that changes the product in real time |
| `pair` | 100vh, not sticky | Request form and footer |

**Connecting scroll to the scene:**

- On every frame (`gsap.ticker`), find the chapter crossing the middle of the screen and compute its progress `p` from 0 to 1.
- Pass the chapter, `p` and extra data (highlighted part, chosen size) to the world.
- Update React state only when a value changes, not every frame.
- Use Lenis only with a fine pointer and without reduced motion. Phones keep native scrolling.
- Entrances (GSAP): headline words rise once, and each card settles in when its chapter arrives.
- Hide the top-bar switch in the hero, because the large switch is already there.

## Step 5: The 3D scene

**Base setup:**

- `WebGLRenderer` with `antialias`, `NeutralToneMapping` and sRGB output.
- Environment lighting from `RoomEnvironment` through `PMREMGenerator`, so metal and paint have reflections.
- A sun light, a fill light and a rim light.

**The 3D product:**

- Prefer building it in code: geometry plus textures drawn on a canvas (name, logo, colors).
- A class with `build(spec)`, `setExplode(0..1)` and `apply()`.
- Build it from separate layers or parts from the start, so it can come apart.
- If the product is too complex to build in code, use a properly licensed GLB file or flat cut-out layers. Tell me before choosing.

**Keyframes per chapter:**

A `target()` function returns, for each chapter, separately for desktop and phone:

```js
{ cam, look, pos, rot, turn, s, pair, explode, dim, bg: [zoom, offX, offY] }
```

On every frame, ease the current values toward the target with exponential damping. This makes chapter transitions smooth.

**Details that make it look good:**

- Changing product: a full spin, with the model swapped halfway through.
- A soft contact shadow under the product when it stands (`depthTest: false`).
- Particles that suit the topic (snow, steam, light dust). Fewer on phones.
- Very gentle camera drift and floating.
- In the "what's inside" chapter the background darkens into a studio, and the part being explained glows.

## Step 6: Generating the images

**What to generate:**

- One backdrop per switch mode (3 images), landscape (16:9 or 3:2).
- One product photo per item, portrait (3:4).

**Order of work:**

1. Generate one main image first and check it.
2. Generate the rest with the main image as a reference, to keep the same camera angle and style.
3. Check the size and aspect ratio of every image, and look at it.
4. Convert to WebP, and keep the original PNG in a separate folder outside the project.
5. Record in `AGENTS.md` which model made each file. If a model was unavailable, write that it was unavailable.

**Backdrop template:**

```
Photorealistic wide landscape of [environment], [light or weather for this mode].
Camera at eye level, horizon about one third from the bottom.
Flat, calm foreground where a product can stand, on the right third.
Quiet, uncluttered area on the left third for headline text.
No people, no objects, no text, no logos, no watermark. Aspect ratio 3:2.
```

**Product photo template:**

```
Studio product photograph of [product], [colors and materials],
standing upright, centered, full product visible, dark neutral background,
soft rim light. No text, no logos, no watermark. Aspect ratio 3:4.
```

**GPT through Copilot CLI** (run inside the output folder):

```sh
copilot -p "Use your image_generation tool exactly once (model GPT Image 2.5 Flare) to generate this image, then save the generated PNG into the current working directory as <name>.png and print its full path. Do nothing else. Image: <prompt>" --allow-all --model gpt-6-luna
```

To use a reference image, add `--attachment <file>`.

## Step 7: Embedding the images inside the scene

- A full-screen quad (`PlaneGeometry(2,2)`) with its own shader, drawn first (`depthWrite: false`, `depthTest: false`, negative `renderOrder`).
- Compute `cover` fitting in the shader, like `background-size: cover`, from the screen and image aspect ratios.
- On a mode change, crossfade (`mix`) between the two images over about 1.4 seconds, together with the product spin.
- A small zoom and offset that differ per chapter, plus very slow movement.
- In the "what's inside" chapter, fade to a dark studio gradient.
- On phones, shift the image center so the interesting part stays in frame.
- Wait for the textures before revealing the scene, with a 6-second limit.
- The initial mode's image: `preload` it in `layout.js`, and also use it as the background when WebGL is missing.
- Prefix every path with `BASE`.

## Step 8: Phones

- Breakpoint: `max-width: 760px`. In the scene, use phone mode when the screen aspect is below 0.85.
- Separate phone keyframes: product in the top half, card at the bottom.
- **Test at these sizes:** 360×560, 360×640, 375×553, 375×667, 390×664, 390×844, 412×915, 430×932. The short heights simulate a phone with the browser toolbar.
- **No scrolling inside cards.** Fix in this order: tighten spacing, reduce font size slightly, shrink the card image, hide decoration. Add a tighter tier under `max-height: 600px`.
- On short screens, shrink and raise the product based on the screen aspect, so the card does not cover it.
- Buttons at least 40px tall.
- Text over bright backgrounds: darken the bottom of the screen and add a soft text shadow.
- No horizontal scrolling.
- Long form: the last chapter must not be sticky, or the footer covers it.

## Step 9: Accessibility and performance

- `prefers-reduced-motion`: no floating, no Lenis, no entrances, instant transitions. All content stays visible.
- The switch is a `radiogroup`, the tabs are a `tablist`, and a headline split into words gets an `aria-label`.
- A clear focus outline for keyboard navigation.
- Without WebGL: a background image and all content available.
- Pause rendering when the tab is hidden, and release resources (`dispose`).
- Load three.js with a dynamic `import()`.

## Step 10: Testing

```sh
npm run build
python -m http.server 4502 --directory out
```

Screenshot and check script (`npm install -D playwright-core`, save as `qa.mjs`):

```js
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

const url = process.argv[2] || 'http://localhost:4502/';
const sizes = [[1440, 900], [360, 640], [375, 553], [390, 844], [430, 932]];
const chapters = ['hero', 'collection', 'inside', 'sizing', 'pair'];
await mkdir('qa', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });

for (const [width, height] of sizes) {
  const phone = width < 760;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForTimeout(3000);

  for (const id of chapters) {
    await page.evaluate((id) => {
      const el = document.getElementById(id);
      const top = el.getBoundingClientRect().top + scrollY;
      scrollTo(0, top + Math.max(0, el.offsetHeight - innerHeight) * 0.5 + 2);
    }, id);
    await page.waitForTimeout(2000); // let the animations settle
    const report = await page.evaluate((id) => {
      const panel = document.querySelector('#' + id + ' .panel');
      return {
        cardScroll: panel ? panel.scrollHeight - panel.clientHeight : 0,
        sideScroll: document.documentElement.scrollWidth - innerWidth
      };
    }, id);
    console.log(width + 'x' + height, id, JSON.stringify(report));
    await page.screenshot({ path: `qa/${width}x${height}-${id}.png` });
  }
  console.log(width + 'x' + height, 'errors:', errors.length ? errors : 'none');
  await page.close();
}
await browser.close();
```

Give every chapter card the class `panel`, so the script can measure it.

**Checklist:**

- [ ] Every screenshot reviewed by eye: nothing cut off, overlapping or unreadable.
- [ ] `cardScroll` and `sideScroll` are 0 at every size (up to 2px is animation residue).
- [ ] All 3 switch modes, with a screenshot after each change.
- [ ] Every product in the card (the longest text decides).
- [ ] Reduced motion mode.
- [ ] No console errors and no files returning 404.
- [ ] Text on the 3D product is not mirrored.
- [ ] Reasonable frame rate (above 50 on an ordinary computer).

## Step 11: Back up and show me

Before a major change:

```sh
git bundle create ../backups/<date>/project.gitbundle --all
tar -czf ../backups/<date>/working-tree.tgz --exclude=node_modules --exclude=.next --exclude=out .
```

Then show me:

1. A local link (`http://localhost:4502`).
2. What was built or changed.
3. What was tested and what was not.
4. Where the backup is.
5. One question: publish?

**Stop here and wait for approval.**

## Step 12: Publish to GitHub Pages (only after approval)

`.github/workflows/pages.yml`:

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
        env:
          NEXT_PUBLIC_BASE_PATH: /<repo>
      - run: touch out/.nojekyll
      - uses: actions/upload-pages-artifact@v3
        with:
          path: out
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

First time:

1. Make sure the code contains no secrets, keys or personal details.
2. Confirm with me that the repository will be public, then: `gh repo create <repo> --public --source . --remote origin`
3. Enable Pages: `gh api -X POST repos/<user>/<repo>/pages -f build_type=workflow`
4. `git push -u origin main`
5. Follow the deployment: `gh run watch`
6. Check the live site: `node qa.mjs https://<user>.github.io/<repo>/`

Vercel is not needed.

## Step 13: Documentation

`README.md` with:

- One sentence about the project and the live link.
- The programming languages and libraries, and what each is used for.
- File structure and how to run it.
- A note that the brand is fictional, and which model made the images.

## Step 14: Final report

Short, in plain language, in the language I write to you in: link, what was done, what was tested, what is still open.

---

# Part C: Known problems and fixes

| Problem | Fix |
| --- | --- |
| Images or files do not load on GitHub Pages | Add `BASE` to every path and set `basePath` |
| Git Bash turns the path `/repo` into a Windows path | Put `MSYS_NO_PATHCONV=1` before the command |
| `EBUSY` during a build on Windows | Stop the server running inside `out/`, and start it with `--directory out` |
| Headline words stick together | Space the words with `margin`, not with a trailing space |
| Grey boxes around headline words | Use `filter: drop-shadow` instead of `text-shadow` |
| Text on the product is mirrored | Set `texture.flipY = false` on that texture |
| A spinning pair looks doubled | Spin each item around its own axis |
| Product cut off at the bottom of the screen | Lower the camera look-at point (`look`) |
| Shadow not visible | `depthTest: false` on the shadow |
| Screenshot shows the product edge-on | It was taken mid-spin. Wait 2 seconds |
| The live site still shows the old version | Cache. Wait a few minutes and refresh |

---

# Part D: Ready-made follow-up requests

Paste these after the site is ready:

- **Polish:** "Go through all chapters with screenshots, find the 5 weakest things and fix them on LOCAL."
- **Phone:** "Test the mobile view and see if anything can be improved. LOCAL first, wait for my approval before publishing."
- **Images:** "Improve it with GPT images, and embed them in place of the design drawn in code. Make a backup."
- **Roll back:** "Restore the version from the last backup."
- **Publish:** "Publish."
