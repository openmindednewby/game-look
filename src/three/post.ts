import {
  type Camera,
  Color,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  RGBFormat,
  type Scene,
  ShaderMaterial,
  type Texture,
  UnsignedInt101111Type,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { floorScale, POST_QUALITY, type PostQuality, scaledSize } from '../quality';
import { must } from '../must';
import type { PostLook } from '../types';
import { createPainterlyMaterial, sizePainterly } from './painterly';

const BLOOM_LEVELS = 3;
const DEFAULT_BLUR_PASSES = 2;

const QUAD_VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT_FRAGMENT = `
uniform sampler2D tInput;
uniform float threshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tInput, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold * 0.8, threshold * 1.2, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR_FRAGMENT = `
uniform sampler2D tInput;
uniform vec2 direction;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 sum = texture2D(tInput, vUv).rgb * 0.227027;
  sum += texture2D(tInput, vUv + direction * texel * 1.3846).rgb * 0.316216;
  sum += texture2D(tInput, vUv - direction * texel * 1.3846).rgb * 0.316216;
  sum += texture2D(tInput, vUv + direction * texel * 3.2308).rgb * 0.070270;
  sum += texture2D(tInput, vUv - direction * texel * 3.2308).rgb * 0.070270;
  gl_FragColor = vec4(sum, 1.0);
}`;

const COMPOSITE_FRAGMENT = `
uniform sampler2D tScene;
uniform sampler2D tSharp;
uniform float rimKeep;
uniform sampler2D tBloom0;
uniform sampler2D tBloom1;
uniform sampler2D tBloom2;
uniform float bloomStrength;
uniform float exposure;
uniform float vignette;
uniform float grain;
uniform float saturation;
uniform float contrast;
uniform float time;
uniform vec3 lift;
uniform vec3 gain;
uniform vec2 resolution;
uniform float rush;
uniform vec2 rushAt;
uniform vec2 rushKeep;
varying vec2 vUv;
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
#ifdef SMOOTH
float tone(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return l / (1.0 + l); }
vec3 smoothEdge(vec2 uv) {
  vec2 px = 1.0 / resolution; vec3 m = texture2D(tScene, uv).rgb;
  float lm = tone(m); float a = tone(texture2D(tScene, uv + vec2(-0.5, -0.5) * px).rgb); float b = tone(texture2D(tScene, uv + vec2(0.5, -0.5) * px).rgb);
  float c = tone(texture2D(tScene, uv + vec2(-0.5, 0.5) * px).rgb); float d = tone(texture2D(tScene, uv + vec2(0.5, 0.5) * px).rgb);
  float low = min(lm, min(min(a, b), min(c, d))); float high = max(lm, max(max(a, b), max(c, d)));
  if (high - low < max(0.03, high * 0.16)) return m;
  vec2 along = vec2(c + d - a - b, a + c - b - d); along = along / (min(abs(along.x), abs(along.y)) + 0.02);
  along = clamp(along, -2.5, 2.5) * px;
  vec3 near = 0.5 * (texture2D(tScene, uv + along * 0.17).rgb + texture2D(tScene, uv - along * 0.17).rgb);
  vec3 wide = 0.5 * near + 0.25 * (texture2D(tScene, uv + along * 0.5).rgb + texture2D(tScene, uv - along * 0.5).rgb);
  float l = tone(wide);
  return l < low || l > high ? near : wide;
}
#endif
void main() {
#ifdef SMOOTH
  vec3 hdr = smoothEdge(vUv);
#else
  vec3 hdr = texture2D(tScene, vUv).rgb;
#endif
  if (rush > 0.0) {
    vec2 away = vUv - rushAt;
    float pull = rush * smoothstep(rushKeep.x, rushKeep.y, length(away));
    if (pull * length(away * resolution) > 0.75) {
      float jitter = hash(gl_FragCoord.xy);
      for (float i = 0.0; i < RUSH_TAPS; i += 1.0) { hdr += texture2D(tScene, vUv - away * pull * (i + jitter) / RUSH_TAPS).rgb; }
      hdr /= RUSH_TAPS + 1.0;
    }
  }
  if (rimKeep > 0.0) {
    vec3 lost = max(texture2D(tSharp, vUv).rgb - hdr, vec3(0.0));
    hdr += lost * rimKeep * smoothstep(0.01, 0.06, dot(lost, vec3(0.2126, 0.7152, 0.0722)));
  }
  vec3 bloom = texture2D(tBloom0, vUv).rgb * 0.5 + texture2D(tBloom1, vUv).rgb * 0.3 + texture2D(tBloom2, vUv).rgb * 0.2;
  vec3 c = aces((hdr + bloom * bloomStrength) * exposure);
  c = pow(c, vec3(1.0 / 2.2));
  c = lift + c * (gain - lift);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, saturation);
  c = (c - 0.5) * contrast + 0.5;
  vec2 q = vUv - 0.5;
  q.x *= resolution.x / resolution.y;
  c *= 1.0 - vignette * smoothstep(0.3, 1.0, length(q) * 1.2);
  c += (hash(vUv * resolution + time) - 0.5) * grain;
  c += (hash(vUv * resolution * 1.7 + 3.1) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export interface PostStack {
  render(time: number): void;
  /** Changes the speed blur while playing (0 is off). */
  setRush(amount: number): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

interface TargetKind { readonly samples?: number; readonly depthBuffer?: boolean; readonly packed: boolean }

function target(width: number, height: number, { samples = 0, depthBuffer = false, packed }: TargetKind): WebGLRenderTarget {
  return new WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
    type: packed ? UnsignedInt101111Type : HalfFloatType,
    format: packed ? RGBFormat : RGBAFormat,
    depthBuffer,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    samples,
  });
}

function quadMaterial(fragmentShader: string, uniforms: Record<string, { value: unknown }>): ShaderMaterial {
  return new ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
}

/** Creates the HDR post stack: scene target, optional painterly pass, 3-level bloom, ACES tone map, grade, vignette, grain, dither; quality sets MSAA, paint scale and bloom start. */
export function createPostStack(renderer: WebGLRenderer, scene: Scene, camera: Camera, look: PostLook, quality: PostQuality = POST_QUALITY.high): PostStack {
  const size = new Vector2(1, 1);
  const packed = quality.packed === true && renderer.extensions.has('EXT_color_buffer_float');
  let sceneTarget = target(1, 1, { samples: quality.msaa, depthBuffer: true, packed });
  let levels: WebGLRenderTarget[] = [];
  let scratch: WebGLRenderTarget[] = [];
  let paintTarget = target(1, 1, { packed });
  const painterly = look.painterly && quality.paintScale > 0 ? createPainterlyMaterial(look.painterly) : null;
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const bright = quadMaterial(BRIGHT_FRAGMENT, { tInput: { value: null }, threshold: { value: look.bloomThreshold } });
  const blur = quadMaterial(BLUR_FRAGMENT, { tInput: { value: null }, direction: { value: new Vector2() }, texel: { value: new Vector2() } });
  const composite = quadMaterial(COMPOSITE_FRAGMENT, {
    tScene: { value: null }, tSharp: { value: null }, rimKeep: { value: painterly ? quality.rimKeep : 0 }, tBloom0: { value: null }, tBloom1: { value: null }, tBloom2: { value: null },
    bloomStrength: { value: look.bloomStrength }, exposure: { value: look.exposure }, vignette: { value: look.vignette },
    grain: { value: look.grain }, saturation: { value: look.saturation }, contrast: { value: look.contrast },
    rush: { value: look.rush ?? 0 }, rushAt: { value: new Vector2(...(look.rushAt ?? [0.5, 0.5])) }, rushKeep: { value: new Vector2(...(look.rushKeep ?? [0.24, 0.7])) },
    time: { value: 0 }, lift: { value: new Color(look.lift).convertLinearToSRGB() },
    gain: { value: new Color(look.gain).convertLinearToSRGB() }, resolution: { value: size },
  });
  composite.defines = { RUSH_TAPS: (quality.rushTaps ?? 9).toFixed(1), ...(quality.smooth ? { SMOOTH: '' } : {}) };

  const draw = (material: ShaderMaterial, out: WebGLRenderTarget | null): void => {
    quad.material = material;
    renderer.setRenderTarget(out);
    renderer.render(quad, quadCamera);
  };

  const blurPasses = quality.bloomPasses ?? DEFAULT_BLUR_PASSES;
  const blurInto = (source: Texture, level: WebGLRenderTarget, tmp: WebGLRenderTarget): void => {
    must(blur.uniforms['texel']).value.set(1 / level.width, 1 / level.height);
    let input = source;
    for (let i = 0; i < blurPasses; i++) {
      must(blur.uniforms['tInput']).value = input;
      must(blur.uniforms['direction']).value.set(1, 0);
      draw(blur, tmp);
      must(blur.uniforms['tInput']).value = tmp.texture;
      must(blur.uniforms['direction']).value.set(0, 1);
      draw(blur, level);
      input = level.texture;
    }
  };

  return {
    setRush(amount: number): void {must(composite.uniforms['rush']).value = amount;},
    setSize(width: number, height: number): void {
      const ratio = renderer.getPixelRatio();
      size.set(Math.round(width * ratio), Math.round(height * ratio));
      [sceneTarget, paintTarget, ...levels, ...scratch].forEach((t) => t.dispose());
      const [sw, sh] = scaledSize(size.x, size.y, floorScale(size.y, quality.sceneScale, quality.minScaledHeight));
      sceneTarget = target(sw, sh, { samples: quality.msaa, depthBuffer: true, packed });
      const [pw, ph] = scaledSize(size.x, size.y, quality.paintScale);
      paintTarget = target(pw, ph, { packed });
      if (painterly && look.painterly) {sizePainterly(painterly, look.painterly, pw, ph);}
      levels = [];
      scratch = [];
      for (let i = 0; i < BLOOM_LEVELS; i++) {
        const [bw, bh] = scaledSize(size.x, size.y, 1 / 2 ** (i + quality.bloomStart));
        levels.push(target(bw, bh, { packed }));
        scratch.push(target(bw, bh, { packed }));
      }
    },
    render(time: number): void {
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      let sceneTexture = sceneTarget.texture;
      if (painterly) {
        must(painterly.uniforms['tInput']).value = sceneTarget.texture;
        draw(painterly, paintTarget);
        sceneTexture = paintTarget.texture;
      }
      must(bright.uniforms['tInput']).value = sceneTexture;
      draw(bright, must(levels[0]));
      levels.forEach((level, i) => {
        const input = i === 0 ? level.texture : must(levels[i - 1]).texture;
        blurInto(input, level, must(scratch[i]));
      });
      must(composite.uniforms['tScene']).value = sceneTexture;
      must(composite.uniforms['tSharp']).value = sceneTarget.texture;
      must(composite.uniforms['tBloom0']).value = must(levels[0]).texture;
      must(composite.uniforms['tBloom1']).value = must(levels[1]).texture;
      must(composite.uniforms['tBloom2']).value = must(levels[2]).texture;
      must(composite.uniforms['time']).value = time;
      draw(composite, null);
    },
    dispose(): void {
      [sceneTarget, paintTarget, ...levels, ...scratch].forEach((t) => t.dispose());
      [bright, blur, composite].forEach((m) => m.dispose());
      painterly?.dispose();
      quad.geometry.dispose();
    },
  };
}
