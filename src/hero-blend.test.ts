import { blendBones, blendChannels, type BlendPoses, poseWeights } from './hero-blend';

const CALM = { boost: 0, drift: 0, height: 0, sinceHit: Number.POSITIVE_INFINITY };

const POSES: BlendPoses = {
  run: { channels: { glow: 0.5, lag: 0 }, bones: { spine: [0, 0, 0] } },
  boost: { channels: { glow: 1 }, bones: { spine: [10, 0, 0] } },
  drift: { channels: { lag: 0.8 }, bones: { head: [0, 20, 0] } },
  hit: { channels: { glow: 2, burst: 1 } },
};

describe('poseWeights', () => {
  it('with a calm run and no hit yet, weights every key pose 0', () => {
    const frame = CALM;

    const w = poseWeights(frame);

    expect(w).toEqual({ jump: 0, drift: 0, boost: 0, hit: 0, side: 1 });
  });

  it('with a fresh hit, a left drift past 1 and half the jump height, weights them', () => {
    const frame = { boost: 2, drift: -1.4, height: 0.75, sinceHit: 0.15 };

    const w = poseWeights(frame, { hitSeconds: 0.6, jumpHeight: 1.5 });

    expect(w).toEqual({ jump: 0.5, drift: 1, boost: 1, hit: 0.75, side: -1 });
  });

  it('with a negative time since hit, shows no hit', () => {
    const frame = { ...CALM, sinceHit: -1 };

    const w = poseWeights(frame);

    expect(w.hit).toBe(0);
  });
});

describe('blendChannels', () => {
  it('with no weights, returns the run channels plus 0 for channels only other poses set', () => {
    const w = poseWeights(CALM);

    const ch = blendChannels(POSES, w);

    expect(ch).toEqual({ glow: 0.5, lag: 0, burst: 0 });
  });

  it('with a full left drift, flips a signed channel and keeps an unsigned one', () => {
    const w = { jump: 0, drift: 1, boost: 0, hit: 0, side: -1 };

    const ch = blendChannels(POSES, w, ['lag']);

    expect(ch.lag).toBeCloseTo(-0.8);
  });

  it('with a half boost then a full hit, lets the hit win', () => {
    const w = { jump: 0, drift: 0, boost: 0.5, hit: 1, side: 1 };

    const ch = blendChannels(POSES, w);

    expect(ch).toEqual({ glow: 2, lag: 0, burst: 1 });
  });

  it('with a jump pose given and a full jump, uses it', () => {
    const poses = { ...POSES, jump: { channels: { glow: 0 } } };

    const ch = blendChannels(poses, { jump: 1, drift: 0, boost: 0, hit: 0, side: 1 });

    expect(ch.glow).toBe(0);
  });

  it('with a run pose without channels, starts every channel at 0', () => {
    const poses = { ...POSES, run: {} };

    const ch = blendChannels(poses, { jump: 0, drift: 0, boost: 1, hit: 0, side: 1 });

    expect(ch.glow).toBe(1);
  });
});

describe('blendBones', () => {
  it('with a half boost after a full drift, lerps every bone toward the boost pose, run turn where boost leaves it out', () => {
    const w = { jump: 0, drift: 1, boost: 0.5, hit: 0, side: 1 };

    const bones = blendBones(POSES, w);

    expect(bones).toEqual({ spine: [5, 0, 0], head: [0, 10, 0] });
  });

  it('with a run pose without bones, starts every bone at rest', () => {
    const poses = { ...POSES, run: {} };

    const bones = blendBones(poses, { jump: 0, drift: 0, boost: 1, hit: 0, side: 1 });

    expect(bones.spine).toEqual([10, 0, 0]);
  });
});
