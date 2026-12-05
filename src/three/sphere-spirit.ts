import type { HeroParam, RunFrame } from '@dloizides/game-skins';
import {
  AdditiveBlending, Color, DoubleSide, Group, Mesh, PlaneGeometry, PointLight, ShaderMaterial, SphereGeometry,
} from 'three';
import { gasLook } from '../gas-kind';
import type { HeroBody } from './hero-body';
import {
  HALO_FRAGMENT, HALO_VERTEX, SPHERE_FRAGMENT, SPHERE_VERTEX, TRAIL_FRAGMENT, TRAIL_VERTEX,
} from './sphere-spirit-shaders';

export const SPHERE_SPIRIT = 'sphere-spirit';

/** The channels a sphere spirit pose sets; `haloLag` and `eyeSlide` flip with the drift side. */
export const SPHERE_SPIRIT_CHANNELS = ['coreGlow', 'haloStretch', 'haloLag', 'haloSkirt', 'burst', 'eyeOpen', 'eyeSlide'] as const;
export const SPHERE_SPIRIT_SIGNED = ['haloLag', 'eyeSlide'] as const;

const HALO_REACH = 1.6;
const LIGHT_RANGE = 14;

type Params = Readonly<Record<string, HeroParam>>;

const num = (p: Params, key: string, fallback: number): number => {
  const v = p[key];
  return typeof v === 'number' ? v : fallback;
};

const hex = (p: Params, key: string, fallback: string): Color => {
  const v = p[key];
  return new Color(typeof v === 'string' ? v : fallback);
};

const glowBlend = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: AdditiveBlending, side: DoubleSide };

const set = (m: ShaderMaterial, key: string, value: number): void => {
  const u = m.uniforms[key];
  if (u) {u.value = value;}
};

const sphereMaterial = (p: Params): ShaderMaterial => new ShaderMaterial({
  vertexShader: SPHERE_VERTEX, fragmentShader: SPHERE_FRAGMENT,
  uniforms: {
    uTint: { value: hex(p, 'sphere', '#1d2a26') }, uRim: { value: hex(p, 'rim', '#bff5e0') }, uSun: { value: hex(p, 'sun', '#ffb347') },
    uEye: { value: hex(p, 'eye', '#ffd27a') }, uCoreGlow: { value: 0.5 }, uEyeOpen: { value: 1 }, uEyeSlide: { value: 0 },
    uRimPower: { value: num(p, 'rimPower', 3) },
  },
});

const haloMaterial = (p: Params): ShaderMaterial => {
  const gas = gasLook(p.gas);
  return new ShaderMaterial({
    vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, ...glowBlend,
    uniforms: {
      uColor: { value: hex(p, 'halo', '#bff5e0') }, uOpacity: { value: num(p, 'haloOpacity', 0.9) }, uTime: { value: 0 },
      uSize: { value: 1 }, uInner: { value: 1 / HALO_REACH }, uStretch: { value: 0 }, uLag: { value: 0 }, uSkirt: { value: 0 },
      uBurst: { value: 0 }, uGrain: { value: gas.grain }, uPuffs: { value: gas.puffs }, uGlint: { value: gas.glint },
      uRise: { value: gas.rise }, uFlicker: { value: gas.flicker },
    },
  });
};

const trailMaterial = (p: Params, width: number): ShaderMaterial => new ShaderMaterial({
  vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL_FRAGMENT, ...glowBlend,
  uniforms: {
    uColor: { value: hex(p, 'halo', '#bff5e0') }, uOpacity: { value: num(p, 'trailOpacity', 0.7) }, uTime: { value: 0 },
    uLength: { value: 1 }, uArc: { value: 0 }, uWidth: { value: width },
  },
});

/** Builds the sphere spirit: a round dark core that never stretches, sun glow, rim, two eyes, a closed gas halo and a trail from it. */
export function createSphereSpirit(params: Params): HeroBody {
  const radius = num(params, 'radius', 0.5);
  const trailLength = num(params, 'trailLength', 6);
  const group = new Group();
  const sphereMat = sphereMaterial(params);
  const sphere = new Mesh(new SphereGeometry(radius, 48, 32), sphereMat);
  const haloMat = haloMaterial(params);
  const halo = new Mesh(new PlaneGeometry(1, 1), haloMat);
  set(haloMat, 'uSize', 2 * radius * HALO_REACH);
  const trailMat = trailMaterial(params, 2 * radius * HALO_REACH);
  const trail = new Mesh(new PlaneGeometry(1, 1, 1, 32).translate(0.5, 0.5, 0), trailMat);
  const light = new PointLight(hex(params, 'sun', '#ffb347'), num(params, 'light', 2), LIGHT_RANGE, 2);
  halo.renderOrder = 1;
  for (const m of [halo, trail]) {m.frustumCulled = false;}
  group.add(trail, sphere, halo, light);
  const meshes = [sphere, halo, trail];
  const baseLight = light.intensity;
  return {
    object: group,
    channels: SPHERE_SPIRIT_CHANNELS,
    signed: SPHERE_SPIRIT_SIGNED,
    apply(ch: Readonly<Record<string, number>>, frame: RunFrame): void {
      const glow = ch.coreGlow ?? 0.5;
      set(sphereMat, 'uCoreGlow', glow);
      set(sphereMat, 'uEyeOpen', ch.eyeOpen ?? 1);
      set(sphereMat, 'uEyeSlide', ch.eyeSlide ?? 0);
      for (const [key, name] of [['uStretch', 'haloStretch'], ['uLag', 'haloLag'], ['uSkirt', 'haloSkirt'], ['uBurst', 'burst']] as const) {
        set(haloMat, key, ch[name] ?? 0);
      }
      set(haloMat, 'uTime', frame.time);
      set(trailMat, 'uTime', frame.time);
      set(trailMat, 'uLength', trailLength * (1 + (ch.haloStretch ?? 0)));
      set(trailMat, 'uArc', ch.haloLag ?? 0);
      light.intensity = baseLight * (0.5 + glow);
    },
    dispose(): void {
      for (const m of meshes) {
        m.geometry.dispose();
        m.material.dispose();
      }
      light.dispose();
    },
  };
}
