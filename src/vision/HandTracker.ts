import {
  FilesetResolver,
  HandLandmarker,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { GestureFrameOutput } from '../types';
import { GestureStabilizer } from './gestureClassifier';

export type TrackerState =
  | 'idle'
  | 'loading'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'error';

export interface HandTrackerCallbacks {
  onStatusChange: (state: TrackerState, message: string) => void;
  onGestureFrame: (frame: GestureFrameOutput) => void;
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

const LOCAL_WASM_PATH = '/mediapipe/wasm';
const LOCAL_MODEL_PATH = '/mediapipe/hand_landmarker.task';
const CDN_WASM_PATH =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const CDN_MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export class HandTracker {
  private video: HTMLVideoElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: HandTrackerCallbacks;
  private stabilizer = new GestureStabilizer();

  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private lastVideoTime = -1;
  private running = false;

  constructor(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    callbacks: HandTrackerCallbacks
  ) {
    this.video = video;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for hand overlay canvas');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
  }

  public isRunning(): boolean {
    return this.running;
  }

  private async ensureLandmarker(): Promise<HandLandmarker> {
    if (this.landmarker) return this.landmarker;

    const tryInit = async (wasmBase: string, modelPath: string) => {
      const vision = await FilesetResolver.forVisionTasks(wasmBase);
      try {
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelPath, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      } catch {
        // CPU delegate fallback for environments without WebGL delegate support
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      }
    };

    try {
      // Check if local model exists before attempting local load
      const head = await fetch(LOCAL_MODEL_PATH, { method: 'HEAD' });
      if (head.ok) {
        this.landmarker = await tryInit(LOCAL_WASM_PATH, LOCAL_MODEL_PATH);
        return this.landmarker;
      }
    } catch {
      // Fall through to CDN
    }

    this.landmarker = await tryInit(CDN_WASM_PATH, CDN_MODEL_PATH);
    return this.landmarker;
  }

  public async start(): Promise<boolean> {
    if (this.running) return true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.callbacks.onStatusChange(
        'unavailable',
        'Camera API unavailable in this browser context'
      );
      return false;
    }

    this.callbacks.onStatusChange('loading', 'Loading hand model & camera...');

    try {
      const [stream, landmarker] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
          },
          audio: false,
        }),
        this.ensureLandmarker(),
      ]);

      this.landmarker = landmarker;
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();

      this.running = true;
      this.lastVideoTime = -1;
      this.stabilizer.reset();
      this.callbacks.onStatusChange('active', 'Tracking Active');
      this.loop();
      return true;
    } catch (err) {
      this.stopStream();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.callbacks.onStatusChange(
          'denied',
          'Camera permission denied — allow webcam access or use mouse controls'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.callbacks.onStatusChange(
          'unavailable',
          'No webcam detected — mouse & keyboard controls active'
        );
      } else {
        this.callbacks.onStatusChange(
          'error',
          `Camera/tracker error: ${err instanceof Error ? err.message : String(err)}`
        );
      }
      return false;
    }
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stopStream();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.stabilizer.reset();
    this.callbacks.onStatusChange('idle', 'Camera Standby');
  }

  private stopStream(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.video.srcObject = null;
  }

  private loop = (): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);

    if (
      !this.landmarker ||
      this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
    ) {
      return;
    }

    if (this.video.currentTime === this.lastVideoTime) {
      return;
    }
    this.lastVideoTime = this.video.currentTime;

    const nowMs = performance.now();
    const result = this.landmarker.detectForVideo(this.video, nowMs);
    const landmarks = result.landmarks ?? [];

    const frameOutput = this.stabilizer.process(landmarks, nowMs);
    this.drawOverlay(landmarks, frameOutput);
    this.callbacks.onGestureFrame(frameOutput);
  };

  private drawOverlay(
    landmarksList: NormalizedLandmark[][],
    frame: GestureFrameOutput
  ): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.clearRect(0, 0, w, h);

    if (!landmarksList.length) return;

    for (let hIdx = 0; hIdx < landmarksList.length; hIdx++) {
      const lm = landmarksList[hIdx];
      const strokeColor =
        hIdx === 0
          ? frame.isPinching
            ? '#ffbe0b'
            : '#4cc9f0'
          : '#ff70a6';

      // Bone connections
      this.ctx.lineWidth = 2;
      this.ctx.strokeStyle = strokeColor;
      this.ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = lm[a];
        const pb = lm[b];
        this.ctx.moveTo(pa.x * w, pa.y * h);
        this.ctx.lineTo(pb.x * w, pb.y * h);
      }
      this.ctx.stroke();

      // Pinch highlight beam between thumb tip (#4) and index tip (#8)
      if (hIdx === 0) {
        const tTip = lm[4];
        const iTip = lm[8];
        this.ctx.save();
        this.ctx.strokeStyle = frame.isPinching
          ? 'rgba(255, 220, 70, 0.95)'
          : 'rgba(255, 255, 255, 0.25)';
        this.ctx.lineWidth = frame.isPinching ? 3 : 1;
        this.ctx.setLineDash(frame.isPinching ? [] : [3, 3]);
        this.ctx.beginPath();
        this.ctx.moveTo(tTip.x * w, tTip.y * h);
        this.ctx.lineTo(iTip.x * w, iTip.y * h);
        this.ctx.stroke();
        this.ctx.restore();
      }

      // Landmark nodes
      for (let i = 0; i < lm.length; i++) {
        const pt = lm[i];
        const isTip = FINGERTIP_INDICES.has(i);
        this.ctx.beginPath();
        this.ctx.arc(pt.x * w, pt.y * h, isTip ? 4.2 : 2.3, 0, Math.PI * 2);
        this.ctx.fillStyle = isTip ? '#ffffff' : strokeColor;
        this.ctx.fill();
      }
    }
  }

  public dispose(): void {
    this.stop();
    this.landmarker?.close();
    this.landmarker = null;
  }
}
