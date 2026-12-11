# Poop in this Soup? 🥣💩

A fully 3D, browser-playable soup-eating game set in a lovingly detailed five-and-dime
diner. You're seated at a booth with a **huge bowl of soup** in front of you. Scoop up
the vegetables and meat chunks for points — and whatever you do, **don't eat the poop**.

Built with [three.js](https://threejs.org), post-processed bloom, Web-Audio-synthesized
sound effects, and the track *Blue Ridge Breakdown* as background music.
Inspired by the song lyrics in [`PoopInSoupLyrics.txt`](PoopInSoupLyrics.txt).

## Play it live

**<https://giantpandas.github.io/poop-in-this-soup/>** — hosted on GitHub Pages.

## Run it

The project is plain static files — any static server works:

```bash
node serve.mjs          # → http://localhost:8080
# or
python -m http.server 8080
# or
npx serve .
```

Then open <http://localhost:8080> in Chrome / Edge / Firefox.

> Double-clicking `index.html` also works in Chrome/Edge (the game loads three.js from a
> CDN and plays the `.ogg` through a plain `<audio>` element), but a local server is the
> reliable way — some browsers block local-file audio and module loading over `file://`.

## How to play

| Item | Points |
| --- | --- |
| 🥕 Veggie (pea, carrot, bean, corn, potato, mushroom, tomato) | **+10 / +15** |
| 🍖 Meat chunk | **+25** |
| 🦴 Meat on the bone | **+50** |
| 💩 Poop | **−50**, combo reset, gag screen-shake + stomach penalty |

- **Move** the mouse to aim the chrome spoon; **click** to scoop whatever it hovers over.
- Chain good scoops for a **combo multiplier** (up to ×5). Poop resets it.
- Every poop fills your **stomach meter**; fill it completely and you gag yourself out
  of the round early.
- 30 seconds on the clock. Beat your best score (saved in `localStorage`).

## What's in the scene

- **The diner:** checkerboard floor, two-tone paneled walls with chrome trim, night
  windows with a moon and city skyline, a chalkboard menu ("TONIGHT'S SOUP: ???"),
  chrome counter with vinyl stools, coffee machine, pie case, color-cycling jukebox,
  flickering `SOUP` / `EAT` neon signs, pendant lamps, spinning ceiling fan, booths.
- **The bowl:** lathe-built ceramic bowl, animated broth shader (simmering fbm swirls,
  oil glints, scoop ripples), rising steam, floating & bobbing ingredients, iceberg-style
  poop lurking just under the surface (watch for the tip and the stain it leaves in the
  broth), and a fly that insists on buzzing around whichever poop is in the bowl.
- **Feel:** ACES tone mapping + UnrealBloom, soft shadows, camera parallax & breathing,
  screen shake, vomit splatter on the visor and a sickly breathing vignette when you gag,
  score popups, synthesized SFX (slurp, gulp, chomp, double retch, combo dings, countdown).

## Project layout

```
index.html          page shell, HUD, title / game-over overlays, import map
style.css           retro-neon diner UI
serve.mjs           tiny zero-dependency static dev server
src/main.js         renderer, camera, bloom, input, loop, screen flow
src/diner.js        the restaurant environment + lighting
src/soup.js         bowl, broth shader, ingredients, spoon, steam, particles, fly
src/game.js         scoring, combos, stomach meter, spawning, round state
src/audio.js        Web Audio SFX synth + background music playback
src/textures.js     procedural canvas textures (checker, wood, night sky, neon…)
Blue Ridge Breakdown.ogg   background music
PoopInSoupLyrics.txt       the song the game is based on
```

## Notes

- three.js `0.187.0` is loaded from jsDelivr via an import map (no build step, no npm install).
- All textures and sound effects are generated in code — the only binary asset is the music.
- `window.__poopSoup` exposes the scene/game in the console for debugging
  (`__poopSoup.game.score`, `__poopSoup.soup.spawn('poop')`, …).