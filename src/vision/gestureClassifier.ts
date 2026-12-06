import {
  GestureFrameOutput,
  GestureKind,
  HandAnalysis,
  HandLandmark,
} from '../types';

function dist2D(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function dist3D(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.6);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function isFingerExtended(
  lm: HandLandmark[],
  mcpIdx: number,
  pipIdx: number,
  tipIdx: number
): boolean {
  const wrist = lm[0];
  const mcp = lm[mcpIdx];
  const pip = lm[pipIdx];
  const tip = lm[tipIdx];

  const tipToWrist = dist3D(tip, wrist);
  const pipToWrist = dist3D(pip, wrist);

  // Vector alignment MCP->PIP and PIP->TIP
  const v1x = pip.x - mcp.x;
  const v1y = pip.y - mcp.y;
  const v2x = tip.x - pip.x;
  const v2y = tip.y - pip.y;
  const len1 = Math.hypot(v1x, v1y) || 1e-5;
  const len2 = Math.hypot(v2x, v2y) || 1e-5;
  const cosAngle = (v1x * v2x + v1y * v2y) / (len1 * len2);

  return tipToWrist > pipToWrist * 1.12 && cosAngle > 0.3;
}

function isThumbExtended(lm: HandLandmark[], palmScale: number): boolean {
  const thumbTip = lm[4];
  const thumbIp = lm[3];
  const indexMcp = lm[5];
  const pinkyMcp = lm[17];

  const tipToPinky = dist2D(thumbTip, pinkyMcp);
  const ipToPinky = dist2D(thumbIp, pinkyMcp);
  const tipToIndexMcp = dist2D(thumbTip, indexMcp);

  return tipToPinky > ipToPinky * 1.08 && tipToIndexMcp > palmScale * 0.5;
}

export function analyzeHand(lm: HandLandmark[]): HandAnalysis {
  const wrist = lm[0];
  const middleMcp = lm[9];
  const palmScale = Math.max(0.025, dist2D(wrist, middleMcp));

  const palmIndices = [0, 5, 9, 13, 17];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const idx of palmIndices) {
    cx += lm[idx].x;
    cy += lm[idx].y;
    cz += lm[idx].z;
  }
  const palmCenter = {
    x: cx / palmIndices.length,
    y: cy / palmIndices.length,
    z: cz / palmIndices.length,
  };

  const extendedFingers = {
    thumb: isThumbExtended(lm, palmScale),
    index: isFingerExtended(lm, 5, 6, 8),
    middle: isFingerExtended(lm, 9, 10, 12),
    ring: isFingerExtended(lm, 13, 14, 16),
    pinky: isFingerExtended(lm, 17, 18, 20),
  };

  // Continuous openness from average fingertip distance to palm center
  const tipIndices = [8, 12, 16, 20];
  let avgTipRatio = 0;
  for (const idx of tipIndices) {
    avgTipRatio += dist2D(lm[idx], palmCenter) / palmScale;
  }
  avgTipRatio /= tipIndices.length;
  const openness = clamp((avgTipRatio - 0.68) / (1.58 - 0.68), 0, 1);

  // Pinch distance normalized by palm scale, requiring index finger not tucked inside fist
  const pinchDistance = dist2D(lm[4], lm[8]) / palmScale;
  const indexNotTucked = dist2D(lm[8], lm[5]) / palmScale > 0.42;

  let gesture: GestureKind = 'none';
  const extCount =
    (extendedFingers.index ? 1 : 0) +
    (extendedFingers.middle ? 1 : 0) +
    (extendedFingers.ring ? 1 : 0) +
    (extendedFingers.pinky ? 1 : 0);

  const isClosedFist = extCount === 0 && openness < 0.28;
  const isPinching = pinchDistance < 0.38 && indexNotTucked && !isClosedFist;

  if (isPinching) {
    gesture = 'pinch';
  } else if (
    extendedFingers.index &&
    extendedFingers.middle &&
    !extendedFingers.ring &&
    !extendedFingers.pinky
  ) {
    gesture = 'peace';
  } else if (
    extendedFingers.index &&
    extendedFingers.middle &&
    extendedFingers.ring &&
    !extendedFingers.pinky
  ) {
    gesture = 'three_fingers';
  } else if (
    extendedFingers.index &&
    !extendedFingers.middle &&
    !extendedFingers.ring &&
    !extendedFingers.pinky
  ) {
    gesture = 'pointing';
  } else if (isClosedFist) {
    gesture = 'fist';
  } else if (extCount >= 4 && openness > 0.52) {
    gesture = 'open_palm';
  }

  return {
    gesture,
    openness,
    pinchDistance,
    isPinching,
    palmCenter,
    palmScale,
    extendedFingers,
  };
}

/**
 * Stateful stabilizer with hysteresis, hold-to-confirm timers, cooldowns,
 * and continuous analog mapping for expansion, rotation, and hue scrubbing.
 */
export class GestureStabilizer {
  private static readonly HOLD_DURATION_MS = 420;
  private static readonly TEMPLATE_COOLDOWN_MS = 950;
  private static readonly SHOCKWAVE_COOLDOWN_MS = 850;
  private static readonly PINCH_TAP_MAX_MS = 380;

  private pinchActive = false;
  private pinchStartMs = 0;
  private lastPinchScreenX = 0;
  private pinchDragged = false;

  private holdGesture: 'peace' | 'three_fingers' | null = null;
  private holdStartMs = 0;
  private lastTemplateSwitchMs = -10000;

  private wasFist = false;
  private lastFistMs = -10000;
  private lastShockwaveMs = -10000;

  private smoothedExpansion = 1.0;

  public reset(): void {
    this.pinchActive = false;
    this.holdGesture = null;
    this.wasFist = false;
  }

  public process(
    landmarksList: HandLandmark[][],
    nowMs: number
  ): GestureFrameOutput {
    if (!landmarksList || landmarksList.length === 0) {
      this.pinchActive = false;
      this.holdGesture = null;
      return {
        handCount: 0,
        primaryGesture: 'none',
        expansionTarget: this.smoothedExpansion,
        rotationTargetX: 0,
        rotationTargetY: 0,
        handCursorNDC: { x: 0, y: 0, active: false },
        isPinching: false,
        hueDeltaDegrees: 0,
        holdProgress: 0,
        holdGesture: null,
        triggeredAction: null,
        hands: [],
      };
    }

    const hands = landmarksList.slice(0, 2).map(analyzeHand);
    const primary = hands[0];

    // Screen-aligned mirrored NDC (-1..1, +X is user's right, +Y is up)
    const screenX = 1.0 - primary.palmCenter.x;
    const ndcX = clamp((screenX - 0.5) * 2.0, -1, 1);
    const ndcY = clamp((0.5 - primary.palmCenter.y) * 2.0, -1, 1);

    // 1. Pinch hysteresis + Hue scrub / Tap palette cycle
    const indexNotTucked = primary.pinchDistance < 0.52;
    const rawPinchEnter = primary.isPinching;
    const rawPinchStay = this.pinchActive && indexNotTucked && primary.gesture !== 'fist';

    let triggeredAction: GestureFrameOutput['triggeredAction'] = null;
    let hueDeltaDegrees = 0;

    if (!this.pinchActive && rawPinchEnter) {
      this.pinchActive = true;
      this.pinchStartMs = nowMs;
      this.lastPinchScreenX = screenX;
      this.pinchDragged = false;
    } else if (this.pinchActive && rawPinchStay) {
      const dx = screenX - this.lastPinchScreenX;
      if (Math.abs(dx) > 0.008) {
        hueDeltaDegrees = dx * 420; // Full screen sweep = ~420 deg hue shift
        this.lastPinchScreenX = screenX;
        if (Math.abs(dx) > 0.02 || nowMs - this.pinchStartMs > 220) {
          this.pinchDragged = true;
        }
      }
    } else if (this.pinchActive && !rawPinchStay) {
      const duration = nowMs - this.pinchStartMs;
      if (!this.pinchDragged && duration < GestureStabilizer.PINCH_TAP_MAX_MS) {
        triggeredAction = 'cycle_palette';
      }
      this.pinchActive = false;
    }

    // 2. Hold-to-confirm template switching (Peace -> Next, Three fingers -> Prev)
    let holdProgress = 0;
    const candidateHold =
      !this.pinchActive &&
      (primary.gesture === 'peace' || primary.gesture === 'three_fingers')
        ? primary.gesture
        : null;

    if (candidateHold && nowMs - this.lastTemplateSwitchMs > GestureStabilizer.TEMPLATE_COOLDOWN_MS) {
      if (this.holdGesture !== candidateHold) {
        this.holdGesture = candidateHold;
        this.holdStartMs = nowMs;
      }
      const elapsed = nowMs - this.holdStartMs;
      holdProgress = clamp(elapsed / GestureStabilizer.HOLD_DURATION_MS, 0, 1);
      if (holdProgress >= 1) {
        triggeredAction = candidateHold === 'peace' ? 'next_template' : 'prev_template';
        this.lastTemplateSwitchMs = nowMs;
        this.holdGesture = null;
        holdProgress = 0;
      }
    } else {
      this.holdGesture = null;
      holdProgress = 0;
    }

    // 3. Fist-to-Open Palm explosive shockwave
    if (primary.gesture === 'fist') {
      this.wasFist = true;
      this.lastFistMs = nowMs;
    } else if (
      this.wasFist &&
      primary.gesture === 'open_palm' &&
      nowMs - this.lastFistMs < 650 &&
      nowMs - this.lastShockwaveMs > GestureStabilizer.SHOCKWAVE_COOLDOWN_MS
    ) {
      this.wasFist = false;
      this.lastShockwaveMs = nowMs;
      if (!triggeredAction) {
        triggeredAction = 'shockwave';
      }
    } else if (nowMs - this.lastFistMs > 900) {
      this.wasFist = false;
    }

    // 4. Expansion computation: 1-hand openness, or 2-hand span + average openness
    let targetExp: number;
    if (hands.length >= 2) {
      const twoHandSpan = dist2D(hands[0].palmCenter, hands[1].palmCenter);
      const spanNorm = clamp((twoHandSpan - 0.14) / (0.68 - 0.14), 0, 1);
      const avgOpen = (hands[0].openness + hands[1].openness) * 0.5;
      const combined = spanNorm * 0.72 + avgOpen * 0.28;
      targetExp = 0.35 + combined * 2.05; // 0.35 .. 2.40
    } else if (this.pinchActive) {
      // Keep steady expansion while adjusting colors with pinch
      targetExp = this.smoothedExpansion;
    } else {
      // Single-hand: Fist (~0.0 openness) -> 0.36x implode, Open palm (~1.0) -> 2.05x expand
      targetExp = 0.36 + primary.openness * 1.69;
    }
    this.smoothedExpansion += (targetExp - this.smoothedExpansion) * 0.35;

    // 5. Rotation steering from hand position
    const rotationTargetY = ndcX * 1.25;
    const rotationTargetX = -ndcY * 0.75;

    const effectiveGesture: GestureKind = this.pinchActive
      ? 'pinch'
      : primary.gesture;

    return {
      handCount: hands.length,
      primaryGesture: effectiveGesture,
      expansionTarget: this.smoothedExpansion,
      rotationTargetX,
      rotationTargetY,
      handCursorNDC: { x: ndcX, y: ndcY, active: true },
      isPinching: this.pinchActive,
      hueDeltaDegrees,
      holdProgress,
      holdGesture: this.holdGesture,
      triggeredAction,
      hands,
    };
  }
}
