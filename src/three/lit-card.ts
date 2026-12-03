import { AdditiveBlending, Color, DoubleSide, NormalBlending, ShaderMaterial, type Texture, Vector2, Vector3 } from 'three';

const VERTEX = `
uniform vec3 uLight; uniform float uBend; uniform float uBendRadius;
varying vec2 vUv; varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  vec4 w = modelMatrix * p;
  float d = w.x - uLight.x;
  w.x += uBend * uv.y * uv.y * exp(-d * d / (uBendRadius * uBendRadius));
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAGMENT = `
uniform sampler2D uMap; uniform vec3 uFog; uniform float uFogAmount; uniform vec3 uTint; uniform float uOpacity;
uniform vec3 uLight; uniform vec3 uLightColor; uniform float uGain; uniform float uRadius; uniform vec2 uStretch; uniform float uSmear;
varying vec2 vUv; varying vec3 vWorld;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (uSmear > 0.0) {
    vec4 sum = vec4(0.0);
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    for (float i = -6.0; i < 7.0; i += 1.0) {
      vec4 s = texture2D(uMap, vUv + vec2(uSmear * (i + jitter) / 6.0, 0.0));
      sum += vec4(s.rgb * s.a, s.a);
    }
    t = vec4(sum.rgb / max(sum.a, 0.001), sum.a / 13.0);
  }
  float a = t.a * uOpacity;
  if (a < 0.004) discard;
  vec3 c = mix(t.rgb * uTint, uFog, uFogAmount);
  vec2 d = (vWorld.xy - uLight.xy) / uStretch;
  float k = 1.0 / (1.0 + dot(d, d) / (uRadius * uRadius));
  k = k * k;
  c += (t.rgb + 0.012) * uLightColor * uGain * k;
  gl_FragColor = vec4(c, a);
}`;

export interface LitCardLook {
  readonly map: Texture;
  /** Colour the card fades to with depth, and how far it has faded (0..1). */
  readonly fog?: string;
  readonly fogAmount?: number;
  readonly tint?: string;
  readonly brightness?: number;
  readonly opacity?: number;
  readonly additive?: boolean;
  /** How strongly the moving light brings out the painted detail, and its reach in world units. */
  readonly gain?: number;
  readonly radius?: number;
  /** World units the card's top is pushed sideways where the light passes (grass parting). */
  readonly bend?: number;
  readonly bendRadius?: number;
  /** Sideways motion blur as a share of the card's width (speed without speed lines). */
  readonly smear?: number;
}

/** One moving light shared by every card: position, colour and the shape of its pool. */
export interface CardLight {
  readonly position: { value: Vector3 };
  readonly color: { value: Color };
  readonly stretch: { value: Vector2 };
}

export function createCardLight(color: string): CardLight {
  return { position: { value: new Vector3() }, color: { value: new Color(color) }, stretch: { value: new Vector2(1, 1) } };
}

/** Painted card lit by one moving light that reveals its own painted detail; works on planes and instanced planes. */
export function createLitCardMaterial(look: LitCardLook, light: CardLight): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide,
    blending: look.additive ? AdditiveBlending : NormalBlending,
    uniforms: {
      uMap: { value: look.map }, uFog: { value: new Color(look.fog ?? '#000000') }, uFogAmount: { value: look.fogAmount ?? 0 },
      uTint: { value: new Color(look.tint ?? '#ffffff').multiplyScalar(look.brightness ?? 1) }, uOpacity: { value: look.opacity ?? 1 },
      uLight: light.position, uLightColor: light.color, uStretch: light.stretch, uGain: { value: look.gain ?? 0 }, uRadius: { value: look.radius ?? 1 },
      uBend: { value: look.bend ?? 0 }, uBendRadius: { value: look.bendRadius ?? 1 }, uSmear: { value: look.smear ?? 0 },
    },
  });
}
