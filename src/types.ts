export type TemplateId =
  | 'heart'
  | 'flower'
  | 'saturn'
  | 'fireworks'
  | 'galaxy'
  | 'dna'
  | 'torusKnot'
  | 'quantum'
  | 'blackhole'
  | 'nebula'
  | 'dragon';

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  icon: string;
  description: string;
  keyHint: string;
  baseRadius: number;
  tiltX: number;
  tiltZ: number;
  isFireworks?: boolean;
}

export interface ColorPalette {
  id: string;
  name: string;
  colorA: string; // Primary / core
  colorB: string; // Mid / body
  colorC: string; // Outer / highlights
}

export type GestureKind =
  | 'none'
  | 'open_palm'
  | 'fist'
  | 'pinch'
  | 'peace'
  | 'three_fingers'
  | 'pointing';

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface HandAnalysis {
  gesture: GestureKind;
  openness: number; // 0 (closed fist) .. 1 (wide open palm)
  pinchDistance: number; // normalized thumb-index tip distance
  isPinching: boolean;
  palmCenter: { x: number; y: number; z: number }; // 0..1 normalized image coords
  palmScale: number;
  extendedFingers: {
    thumb: boolean;
    index: boolean;
    middle: boolean;
    ring: boolean;
    pinky: boolean;
  };
}

export interface GestureFrameOutput {
  handCount: number;
  primaryGesture: GestureKind;
  expansionTarget: number; // ~0.35 .. 2.35
  rotationTargetX: number; // radians
  rotationTargetY: number; // radians
  handCursorNDC: { x: number; y: number; active: boolean };
  isPinching: boolean;
  hueDeltaDegrees: number;
  holdProgress: number; // 0..1 for template-switch gestures
  holdGesture: 'peace' | 'three_fingers' | null;
  triggeredAction:
    | 'next_template'
    | 'prev_template'
    | 'cycle_palette'
    | 'shockwave'
    | null;
  hands: HandAnalysis[];
}

export type DensityPreset = 8000 | 18000 | 32000;
