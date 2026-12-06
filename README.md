# Aetheris — Gesture 3D Particles

An interactive, browser-based 3D particle experience controlled with your hands, mouse, and keyboard. Shape thousands of particles into expressive forms, sculpt their motion in real time, and capture the result as an image.

## Highlights

- **Real-time hand tracking:** Use your webcam to steer the scene, change particle spread, shift color, and trigger gestures. Camera access is optional; the experience remains interactive without it.
- **Eleven 3D templates:** Heart, Lotus, Saturn, Fireworks, Galaxy, DNA Helix, Torus Knot, Quantum, Black Hole, Nebula, and Dragon.
- **Live visual controls:** Explore color palettes and hue adjustment, particle density, adaptive render quality, cinema bloom, and depth-of-field effects.
- **Direct manipulation:** Orbit and zoom with a mouse or touch input, or interact through hand tracking.
- **Designed for experimentation:** Trigger particle bursts, toggle sound, and save a PNG snapshot of the current frame.
- **Built with a focused web stack:** TypeScript, Vite, Three.js, and MediaPipe Tasks Vision.

## Getting started

### Requirements

- Node.js and npm
- A modern browser with WebGL support
- A webcam for hand tracking (optional)

### Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Grant camera permission in the browser to enable hand tracking. Camera access generally requires `localhost` during development and HTTPS when deployed.

### Production build

```bash
npm run build
npm run preview
```

The production-ready static site is generated in `dist/`. Deploy that directory to any static hosting provider that serves files over HTTPS.

### Run tests

```bash
npm test
```

## Controls

| Input | Action |
| --- | --- |
| Mouse or touch drag | Orbit the 3D scene |
| Mouse wheel | Zoom |
| `1`–`9` | Select the first nine templates |
| `C` | Cycle color palette |
| `Space` | Trigger a particle burst |
| `B` | Toggle cinema bloom |
| `D` | Toggle depth of field |
| `Q` | Cycle render quality |
| `P` | Save a PNG snapshot |
| `M` | Toggle sound |
| `H` | Toggle the heads-up display |
| `?` | Open or close the gesture guide |
| `Arrow Left` / `Arrow Right` | Select the previous or next template |

The on-screen template selector provides access to all eleven templates.

### Hand gestures

Enable the camera from the on-screen controls. The gesture guide in the app also shows these interactions.

| Gesture | Action |
| --- | --- |
| Move your hand | Steer scene tilt, rotation, and local particle motion |
| Open or close your hand | Expand or draw in the particles |
| Move two hands apart or together | Adjust particle scale over a wider range |
| Pinch thumb and index finger | Cycle palettes; hold and move horizontally to shift hue |
| Hold a peace sign | Advance to the next template |
| Hold three fingers up | Return to the previous template |
| Quickly open a fist | Trigger an explosive particle shockwave |

## Technology

- **TypeScript** for application logic and type checking
- **Three.js** for real-time 3D rendering and particle effects
- **MediaPipe Tasks Vision** for browser-based hand landmark tracking
- **Vite** for local development and production builds
- **Vitest** for focused unit tests

## Project layout

```text
src/
  audio/       Sound effects
  engine/      Three.js particle scene and rendering
  shaders/     Particle and post-processing shaders
  ui/          Heads-up display and interaction controls
  vision/      Hand tracking and gesture classification
  templates.ts Shape definitions and template metadata
public/
  mediapipe/   Hand-landmarker model and runtime assets
```

## Privacy

Camera access is requested by the browser for optional hand tracking. You can use the mouse, touch, and keyboard controls without enabling the camera.

## License

No license has been specified yet. All rights remain with their respective owners; contact the project owner before reusing or distributing this project.
