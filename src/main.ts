import './styles.css';
import { ParticleEngine } from './engine/ParticleEngine';
import { HandTracker } from './vision/HandTracker';
import { HudController } from './ui/HudController';

function bootstrap(): void {
  const container = document.getElementById('canvas-container');
  const video = document.getElementById('webcam-video') as HTMLVideoElement | null;
  const overlay = document.getElementById('hand-overlay') as HTMLCanvasElement | null;

  if (!container || !video || !overlay) {
    throw new Error('Required DOM containers missing');
  }

  let hud: HudController | null = null;

  const engine = new ParticleEngine(container, 18000, (expansion, hueDeg) => {
    hud?.updateTelemetry(expansion, hueDeg);
  });

  const tracker = new HandTracker(video, overlay, {
    onStatusChange: (state, msg) => hud?.handleTrackerStatus(state, msg),
    onGestureFrame: (frame) => hud?.handleGestureFrame(frame),
  });

  hud = new HudController(engine, tracker);

  // Attempt automatic camera initialization if permission is already granted or allowed;
  // if blocked/denied/missing webcam, HudController shows a non-blocking 1-click button
  // while keeping full mouse/keyboard 3D interactivity active.
  void tracker.start();

  window.addEventListener('beforeunload', () => {
    tracker.dispose();
    engine.dispose();
  });
}

bootstrap();
