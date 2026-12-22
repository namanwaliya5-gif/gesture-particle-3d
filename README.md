<p align="center">
  <img src="docs/aetheris.webp" width="100%" alt="Aetheris · Hand-controlled 3D particles. Thousands of violet points trace Saturn and its rings.">
</p>

<p align="center">
  <a href="#getting-started"><strong>Run locally</strong></a> &nbsp; · &nbsp;
  <a href="#gallery">Gallery</a> &nbsp; · &nbsp;
  <a href="#how-it-works">How it works</a> &nbsp; · &nbsp;
  <a href="#controls">Controls</a> &nbsp; · &nbsp;
  <a href="#development">Development</a>
</p>

**Aetheris** turns hand movements into changes in a 3D particle scene. Open your palm to spread a galaxy, pinch to change its colors, or release a fist to send a shockwave through Saturn’s rings. You can also use a mouse, a touchscreen, or a keyboard.

## Gallery

[<img src="docs/gallery.webp" width="100%" alt="The eleven particle templates in order. Heart, Lotus, Saturn, Fireworks, Galaxy, DNA Helix, Torus Knot, Quantum, Black Hole, Nebula and Dragon.">](docs/gallery.webp)

These previews use **18,000 points per shape** from the [template generators](src/templates.ts). The browser adds motion, lighting and post-processing. Use <kbd>1</kbd>–<kbd>9</kbd> for the first nine shapes, or the arrow keys to browse all eleven.

## Getting started

Use Node.js 22 with npm and a browser that supports WebGL 2. A webcam is optional.

```bash
git clone https://github.com/namanwaliya5-gif/gesture-particle-3d.git
cd gesture-particle-3d
npm ci
npm run dev
```

Open the local address Vite prints, usually [localhost:5173](http://localhost:5173). The app may ask for camera access at startup. You can decline and still try the whole sequence below.

### Try Saturn without a camera

1. Press <kbd>3</kbd> and drag until the rings are almost edge-on.
2. Tap <kbd>C</kbd> to switch palettes. Press <kbd>Space</kbd> to scatter the particles.
3. Press <kbd>P</kbd> to save the frame as a PNG.

## How it works

Start on **Heart** and hold up your index and middle fingers in a V. When the progress ring fills, the heart changes into a lotus.

<img src="docs/gesture-flow.webp" width="100%" alt="MediaPipe tracks 21 landmarks on a hand making a V. After a 420 millisecond hold, the gesture classifier signals the next template and Three.js morphs Heart into Lotus.">

1. **Track.** [HandTracker](src/vision/HandTracker.ts) reads each new camera frame. MediaPipe locates the joints and fingertips of up to two hands.
2. **Recognize.** [GestureStabilizer](src/vision/gestureClassifier.ts) checks which fingers are extended. A V held for **420 ms** triggers `next_template`. A short cooldown prevents an immediate second switch.
3. **Render.** [HudController](src/ui/HudController.ts) selects the next shape. [ParticleEngine](src/engine/ParticleEngine.ts) passes the current and target positions to a [vertex shader](src/shaders/particleShaders.ts), which moves the particles between them.

<details>
<summary><strong>Follow both input paths through the code</strong></summary>

```mermaid
flowchart TD
    A["Camera frame"] --> B["MediaPipe hand landmarks"]
    B --> C["GestureStabilizer"]
    C --> D["HudController"]
    E["Keyboard and on-screen controls"] --> D
    D --> F["ParticleEngine"]
    G["Template positions"] --> F
    H["Mouse or touch drag"] --> I["OrbitControls"]
    I --> J["Three.js camera"]
    J --> K["Rendered frame"]
    F --> L["Particle shaders"]
    L --> K
```

[App entry point](src/main.ts) · [Palette definitions](src/palettes.ts) · [Post-processing](src/shaders/cinemaShaders.ts) · [Burst audio](src/audio/SoundEngine.ts)

</details>

## Controls

### Hand gestures

Allow camera access on localhost or an HTTPS site. If tracking is off, select **Enable Camera**. Press <kbd>?</kbd> to open the in-app guide.

| Gesture | Effect |
| --- | --- |
| Move one hand | Steer the scene and disturb nearby particles |
| Open or close your palm | Spread the particles or draw them in |
| Move two hands apart or together | Scale the shape over a wider range |
| Pinch briefly and release | Switch to the next palette |
| Pinch and drag sideways | Shift the hue continuously |
| Hold a V sign for 420 ms | Select the next shape |
| Hold up your index, middle and ring fingers for 420 ms | Select the previous shape |
| Quickly open a closed fist | Trigger a shockwave |

### Keyboard, mouse and touch

| Input | Effect |
| --- | --- |
| Drag with a mouse or swipe | Orbit the scene |
| Scroll the mouse wheel | Zoom in or out |
| <kbd>←</kbd> / <kbd>→</kbd> | Previous or next shape, including Nebula and Dragon |
| <kbd>1</kbd>–<kbd>9</kbd> | Jump to a numbered shape |
| <kbd>C</kbd> / <kbd>Space</kbd> | Cycle palettes or trigger a burst |
| <kbd>B</kbd> / <kbd>D</kbd> | Toggle bloom or depth of field |
| <kbd>Q</kbd> | Cycle Auto, Max and Performance quality |
| <kbd>P</kbd> / <kbd>M</kbd> | Save a PNG or toggle burst sounds |
| <kbd>H</kbd> / <kbd>?</kbd> | Toggle the controls or the gesture guide |

**For smoother motion**, use the density control to switch from 18,000 to 8,000 particles and press <kbd>Q</kbd> until Performance is selected. For a denser still image, try 32,000 particles.

## Development

Aetheris uses TypeScript, Three.js, GLSL and MediaPipe Tasks Vision. Vite runs the development server and builds the static site.

| Command | What it does |
| --- | --- |
| `npm test` | Run the [gesture](src/vision/gestureClassifier.test.ts) and [geometry](src/templates.test.ts) tests with Vitest |
| `npm run build` | Type-check the source and build the site in `dist/` |
| `npm run preview` | Serve the production build locally after building |

<details>
<summary><strong>Camera access and hosting</strong></summary>

The browser runs hand tracking. [HandTracker](src/vision/HandTracker.ts) tries the bundled [model and WebAssembly files](public/mediapipe/) first. If these fail to load, it can fetch the runtime and model from external hosts.

Serve `dist/` over HTTPS. The current configuration uses root-relative paths such as `/mediapipe/hand_landmarker.task`. For a subdirectory deployment, check both the [Vite base path](vite.config.ts) and the asset paths in the tracker.

</details>

## License

No license has been specified yet. All rights remain with their respective owners. Contact the project owner before reusing or distributing this project.
