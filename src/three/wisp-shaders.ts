export const CORE_VERTEX = `
uniform float uStretch;
uniform float uSquash;
uniform float uTail;
uniform float uFlame;
uniform float uWobble;
uniform float uTime;
varying vec3 vN;
varying vec3 vV;
varying vec3 vObj;
void main() {
  vec3 p = position;
  float back = max(p.z, 0.0);
  float tail = uTail + uStretch;
  p.z += back * back * tail * 2.2;
  p.xy *= mix(1.0, 0.25, clamp(back * tail * 0.9, 0.0, 1.0));
  p.y += max(position.y, 0.0) * uFlame * (0.6 + 0.4 * sin(position.x * 9.0 + uTime * 7.0));
  p.xy *= 1.0 + uSquash;
  p.z *= 1.0 - uSquash * 0.5;
  float n = sin(p.x * 5.0 + uTime * 3.0) * sin(p.y * 4.0 - uTime * 2.0) * sin(p.z * 3.0 + uTime);
  p += normal * n * uWobble;
  vObj = position;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

export const CORE_FRAGMENT = `
uniform vec3 uCore;
uniform vec3 uRim;
uniform vec3 uEye;
uniform float uEyes;
uniform float uRimPower;
uniform float uEmissive;
uniform float uSteps;
varying vec3 vN;
varying vec3 vV;
varying vec3 vObj;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uRimPower);
  if (uSteps > 0.5) { f = floor(f * uSteps + 0.5) / uSteps; }
  vec3 col = mix(uCore, uRim, f) * uEmissive;
  vec3 d = normalize(vObj);
  float e1 = dot(d, normalize(vec3(0.34, 0.2, -0.92)));
  float e2 = dot(d, normalize(vec3(-0.34, 0.2, -0.92)));
  float eye = smoothstep(0.968, 0.978, max(e1, e2));
  col = mix(col, uEye, eye * uEyes);
  gl_FragColor = vec4(col, 1.0);
}`;

export const BILLBOARD_VERTEX = `
uniform float uSize;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uSize;
  gl_Position = projectionMatrix * mv;
}`;

export const GLOW_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uFalloff;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float a = pow(clamp(1.0 - r, 0.0, 1.0), uFalloff) * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;

export const TRAIL_VERTEX = `
attribute vec3 aTangent;
attribute float aSide;
attribute float aU;
uniform float uWidth;
uniform float uTaper;
varying vec2 vUv;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 t = normalize((modelViewMatrix * vec4(aTangent, 0.0)).xyz);
  vec3 s = normalize(cross(t, normalize(-mv.xyz)));
  float w = uWidth * pow(max(1.0 - aU, 0.0), uTaper);
  mv.xyz += s * aSide * w;
  vUv = vec2(aU, aSide);
  gl_Position = projectionMatrix * mv;
}`;

export const TRAIL_FRAGMENT = `
uniform vec3 uHead;
uniform vec3 uEnd;
uniform float uOpacity;
uniform float uStreaks;
uniform float uFade;
varying vec2 vUv;
float hash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
void main() {
  float edge = 1.0 - pow(abs(vUv.y), 2.0);
  float lane = floor((vUv.y * 0.5 + 0.5) * 9.0);
  float streak = mix(1.0, step(0.35 + 0.6 * vUv.x, hash(lane + 3.0)), uStreaks);
  float a = pow(1.0 - vUv.x, uFade) * edge * streak * uOpacity;
  vec3 col = mix(uHead, uEnd, vUv.x);
  gl_FragColor = vec4(col * a, a);
}`;

export const EMBER_VERTEX = `
attribute float aSize;
uniform float uSize;
uniform float uScale;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * aSize * uScale / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}`;

export const EMBER_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.3, r) * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;

export const FLAT_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const RING_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uWidth;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float band = smoothstep(uWidth, 0.0, abs(r - 0.85)) + 0.25 * smoothstep(0.85, 0.0, r) * step(r, 0.85);
  float a = band * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;
