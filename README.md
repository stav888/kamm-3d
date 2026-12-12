# KAMM 3D

A concept landing page for KAMM, a fictional ski maker. One three.js scene sits behind sticky HTML chapters: a photographic mountain world, falling snow, and a seven-layer ski that stands in the snow, swaps models, comes apart into its layers and grows with your length.

Live: https://stav888.github.io/kamm-3d/

## Tech stack

**Languages**

- **JavaScript** (not TypeScript): all the logic, with the page written in JSX
- **CSS**: styling and the phone layout
- **GLSL**: short shaders that run on the graphics card, mainly for the scenery backdrop and the falling snow

**Libraries**

| Library | Used for |
| --- | --- |
| Next.js + React | The site itself, built as a static export |
| three.js | The 3D skis and scene |
| GSAP + ScrollTrigger | Scroll and entrance animations |
| Motion | Interface transitions |
| Lenis | Smooth scrolling with a mouse or trackpad |

The build produces plain HTML, CSS and JavaScript files, so the site runs on GitHub Pages without a server. Every push to `main` deploys it.

## Project layout

| Path | Contents |
| --- | --- |
| `app/` | Page layout and styles |
| `components/Experience.js` | The chapters and their controls |
| `lib/world.js` | The three.js scene: camera, lights, backdrop, snow |
| `lib/ski.js` | The seven-layer ski, built in code |
| `lib/data.js` | Ski models and specs |
| `public/assets/` | Images |

## Run locally

```sh
npm install
npm run dev     # http://localhost:4502
```

## Build your own

[PROMPT.md](PROMPT.md) is a step-by-step prompt for building a site like this on any topic with a coding agent.

## About the content

KAMM is not a real brand, and its skis and specs are made up. The mountain scenery and the ski product photos were generated with GPT Image 2.5 Flare. The 3D skis are made in code.
