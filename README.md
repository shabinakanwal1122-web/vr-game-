# Knockout Clash - VR and AR (Netlify-ready)

Static site: `index.html`, `style.css`, `game.js`. No build step.

## Deploy to Netlify
1. Go to app.netlify.com/drop.
2. Drag the `knockout-clash-vr` folder (or unzip the archive and drag the folder) onto the page.
3. Open the HTTPS link Netlify gives you. WebXR (VR and AR) only works over HTTPS, which Netlify provides.

## Playing
- **Meta Quest (VR):** open the link in the Quest Browser, press **Enter VR**. Swing the controllers to punch. Bring both controllers up to your face to block.
- **Quest 3 / Android (AR):** press **Enter AR**, point at the floor or a table, and pull the trigger (or tap the screen on a phone) to place the ring. The ring is scaled to `AR_SCALE` in `game.js`.
- **Desktop:** press **Play on screen**. `J` = left jab, `K` = right cross, `Space` alternates, hold `S` to block, drag to orbit.

## Levels
1. Summer Beach Arena (palms, sun, warm light)
2. Desert Dune Arena (dunes, cacti, dust storm, warm haze)
3. Mountain Summit Ring (snowcapped peaks, pines, misty fog)
4. Winter Frost Arena (snowfall, pines, drifts, cold light)

Win a fight by knocking out the opponent to advance. Losing a fight restarts that level.

## Adding your own character model
Fighters are built in `buildFighter(spec)` from primitives. To use a licensed 3D model (e.g. a GLB exported from Blender or Mixamo), load it with `GLTFLoader` from `three/addons/loaders/GLTFLoader.js` and return it from a function with the same `root` / `gloves` / `attack` interface.

## Tuning
Constants are at the top of `game.js`: `AR_SCALE`, `AR_DISTANCE`, `VR_RING_Z`, `HIT_RANGE`, and the `LEVELS` / `ENV` tables.
