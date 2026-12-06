import { describe, expect, it } from 'vitest';
import { HandLandmark } from '../types';
import { GestureStabilizer, analyzeHand } from './gestureClassifier';

function makeHandBase(centerX = 0.5, centerY = 0.55): HandLandmark[] {
  // 21 landmarks centered at (centerX, centerY) with palm scale ~0.18
  const lm: HandLandmark[] = Array.from({ length: 21 }, () => ({
    x: centerX,
    y: centerY,
    z: 0,
  }));

  lm[0] = { x: centerX, y: centerY + 0.14, z: 0 }; // Wrist
  lm[1] = { x: centerX - 0.05, y: centerY + 0.1, z: 0 };
  lm[2] = { x: centerX - 0.09, y: centerY + 0.05, z: 0 };
  lm[3] = { x: centerX - 0.12, y: centerY + 0.01, z: 0 };
  lm[4] = { x: centerX - 0.15, y: centerY - 0.03, z: 0 };

  lm[5] = { x: centerX - 0.06, y: centerY - 0.02, z: 0 }; // Index MCP
  lm[9] = { x: centerX - 0.01, y: centerY - 0.04, z: 0 }; // Middle MCP
  lm[13] = { x: centerX + 0.04, y: centerY - 0.03, z: 0 }; // Ring MCP
  lm[17] = { x: centerX + 0.08, y: centerY, z: 0 }; // Pinky MCP

  return lm;
}

function setFinger(
  lm: HandLandmark[],
  mcp: number,
  pip: number,
  dip: number,
  tip: number,
  extended: boolean
) {
  const base = lm[mcp];
  if (extended) {
    lm[pip] = { x: base.x, y: base.y - 0.08, z: 0 };
    lm[dip] = { x: base.x, y: base.y - 0.14, z: 0 };
    lm[tip] = { x: base.x, y: base.y - 0.2, z: 0 };
  } else {
    // Curled down toward wrist
    lm[pip] = { x: base.x, y: base.y - 0.02, z: -0.02 };
    lm[dip] = { x: base.x, y: base.y + 0.04, z: -0.03 };
    lm[tip] = { x: base.x, y: base.y + 0.08, z: -0.02 };
  }
}

function makeOpenPalm(cx = 0.5, cy = 0.55): HandLandmark[] {
  const lm = makeHandBase(cx, cy);
  setFinger(lm, 5, 6, 7, 8, true);
  setFinger(lm, 9, 10, 11, 12, true);
  setFinger(lm, 13, 14, 15, 16, true);
  setFinger(lm, 17, 18, 19, 20, true);
  return lm;
}

function makeFist(cx = 0.5, cy = 0.55): HandLandmark[] {
  const lm = makeHandBase(cx, cy);
  lm[3] = { x: cx - 0.04, y: cy + 0.03, z: -0.02 };
  lm[4] = { x: cx + 0.01, y: cy + 0.04, z: -0.02 };
  setFinger(lm, 5, 6, 7, 8, false);
  setFinger(lm, 9, 10, 11, 12, false);
  setFinger(lm, 13, 14, 15, 16, false);
  setFinger(lm, 17, 18, 19, 20, false);
  return lm;
}

function makePeace(cx = 0.5, cy = 0.55): HandLandmark[] {
  const lm = makeHandBase(cx, cy);
  lm[4] = { x: cx + 0.01, y: cy + 0.03, z: -0.02 };
  setFinger(lm, 5, 6, 7, 8, true);
  setFinger(lm, 9, 10, 11, 12, true);
  setFinger(lm, 13, 14, 15, 16, false);
  setFinger(lm, 17, 18, 19, 20, false);
  return lm;
}

function makeThreeFingers(cx = 0.5, cy = 0.55): HandLandmark[] {
  const lm = makeHandBase(cx, cy);
  lm[4] = { x: cx + 0.01, y: cy + 0.03, z: -0.02 };
  setFinger(lm, 5, 6, 7, 8, true);
  setFinger(lm, 9, 10, 11, 12, true);
  setFinger(lm, 13, 14, 15, 16, true);
  setFinger(lm, 17, 18, 19, 20, false);
  return lm;
}

function makePinch(cx = 0.5, cy = 0.55): HandLandmark[] {
  const lm = makeHandBase(cx, cy);
  setFinger(lm, 9, 10, 11, 12, true);
  setFinger(lm, 13, 14, 15, 16, true);
  setFinger(lm, 17, 18, 19, 20, true);
  // Touch thumb tip and index tip out in front of index MCP
  lm[6] = { x: cx - 0.07, y: cy - 0.08, z: 0 };
  lm[7] = { x: cx - 0.08, y: cy - 0.12, z: 0 };
  lm[8] = { x: cx - 0.09, y: cy - 0.14, z: 0 };
  lm[4] = { x: cx - 0.095, y: cy - 0.138, z: 0 };
  return lm;
}

describe('Gesture Classifier & Stabilizer', () => {
  it('classifies open palm, fist, peace, three-fingers, and pinch accurately', () => {
    const open = analyzeHand(makeOpenPalm());
    expect(open.gesture).toBe('open_palm');
    expect(open.openness).toBeGreaterThan(0.7);

    const fist = analyzeHand(makeFist());
    expect(fist.gesture).toBe('fist');
    expect(fist.openness).toBeLessThan(0.25);

    const peace = analyzeHand(makePeace());
    expect(peace.gesture).toBe('peace');

    const three = analyzeHand(makeThreeFingers());
    expect(three.gesture).toBe('three_fingers');

    const pinch = analyzeHand(makePinch());
    expect(pinch.isPinching).toBe(true);
    expect(pinch.gesture).toBe('pinch');
  });

  it('triggers template switch after holding peace sign for 420ms', () => {
    const stabilizer = new GestureStabilizer();
    const peace = [makePeace()];

    const frame1 = stabilizer.process(peace, 1000);
    expect(frame1.triggeredAction).toBeNull();
    expect(frame1.holdGesture).toBe('peace');

    const frame2 = stabilizer.process(peace, 1250);
    expect(frame2.holdProgress).toBeGreaterThan(0.5);
    expect(frame2.triggeredAction).toBeNull();

    const frame3 = stabilizer.process(peace, 1450);
    expect(frame3.triggeredAction).toBe('next_template');

    // Cooldown prevents immediate re-trigger
    const frame4 = stabilizer.process(peace, 1900);
    expect(frame4.triggeredAction).toBeNull();
  });

  it('cycles palette on quick pinch tap and scrubs hue on pinch drag', () => {
    const stabilizer = new GestureStabilizer();

    // Quick pinch tap
    stabilizer.process([makePinch(0.5)], 100);
    const release = stabilizer.process([makeOpenPalm(0.5)], 260);
    expect(release.triggeredAction).toBe('cycle_palette');

    // Pinch and drag horizontally -> hue delta
    stabilizer.process([makePinch(0.6)], 1000);
    const drag = stabilizer.process([makePinch(0.35)], 1300);
    expect(drag.isPinching).toBe(true);
    expect(drag.hueDeltaDegrees).toBeGreaterThan(50);
  });

  it('triggers shockwave on rapid fist-to-open transition', () => {
    const stabilizer = new GestureStabilizer();
    stabilizer.process([makeFist()], 100);
    const out = stabilizer.process([makeOpenPalm()], 300);
    expect(out.triggeredAction).toBe('shockwave');
  });

  it('scales expansion wider when two hands are spread apart', () => {
    const stabClose = new GestureStabilizer();
    const closeOut = stabClose.process(
      [makeOpenPalm(0.42), makeOpenPalm(0.58)],
      100
    );

    const stabWide = new GestureStabilizer();
    const wideOut = stabWide.process(
      [makeOpenPalm(0.15), makeOpenPalm(0.85)],
      100
    );

    expect(wideOut.expansionTarget).toBeGreaterThan(closeOut.expansionTarget + 0.3);
  });
});
