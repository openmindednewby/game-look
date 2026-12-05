export const SPIRIT_NOISE = `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise21(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

export const SPHERE_VERTEX = `
varying vec3 vNormal; varying vec3 vObj; varying vec3 vView;
void main() {
  vObj = normalize(position);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const SPHERE_FRAGMENT = `
uniform vec3 uTint; uniform vec3 uRim; uniform vec3 uSun; uniform vec3 uEye;
uniform float uCoreGlow; uniform float uEyeOpen; uniform float uEyeSlide; uniform float uRimPower;
varying vec3 vNormal; varying vec3 vObj; varying vec3 vView;
float eye(vec2 p, float x) {
  vec2 d = (p - vec2(x + uEyeSlide * 0.22, 0.14)) / vec2(0.085, 0.17 * max(uEyeOpen, 0.08));
  return 1.0 - smoothstep(0.8, 1.0, length(d));
}
void main() {
  float facing = clamp(dot(normalize(vNormal), vView), 0.0, 1.0);
  float rim = pow(1.0 - facing, uRimPower);
  float sun = smoothstep(0.35, 1.0, dot(vObj, normalize(vec3(0.0, -0.45, -1.0)))) * uCoreGlow;
  vec3 c = uTint * (0.25 + 0.2 * facing) + uSun * sun * 0.9 + uRim * rim * 1.6;
  float front = step(vObj.z, -0.2);
  float eyes = max(eye(vObj.xy, -0.3), eye(vObj.xy, 0.3)) * front;
  gl_FragColor = vec4(mix(c, uEye * (1.0 + uCoreGlow), eyes), 1.0);
}`;

export const HALO_VERTEX = `
uniform float uSize; varying vec2 vUv;
void main() {
  vUv = uv - 0.5;
  vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  gl_Position = projectionMatrix * (centre + vec4(position.xy * uSize, 0.0, 0.0));
}`;

export const HALO_FRAGMENT = `
uniform vec3 uColor; uniform float uOpacity; uniform float uTime; uniform float uInner;
uniform float uStretch; uniform float uLag; uniform float uSkirt; uniform float uBurst;
uniform float uGrain; uniform float uPuffs; uniform float uGlint; uniform float uRise; uniform float uFlicker;
varying vec2 vUv;
${'${NOISE}'}
void main() {
  vec2 p = vUv * 2.0;
  p.x -= uLag * 0.35 * (1.0 - p.y);
  p.y += uSkirt * 0.3;
  p.y /= 1.0 + uStretch * max(-p.y, 0.0);
  float r = length(p) / (1.0 + uBurst * 0.6);
  float a = atan(p.y, p.x);
  float puff = 0.65 + 0.35 * sin(a * uPuffs + uTime * 2.0 + noise21(vec2(a * 2.0, uTime)) * 3.0);
  float grain = noise21(p * uGrain + vec2(0.0, -uTime * uRise * 3.0));
  float ring = smoothstep(uInner * 0.92, uInner, r) * (1.0 - smoothstep(uInner, 1.0, r) * (0.55 + 0.45 * puff));
  float glint = step(1.0 - uGlint * 0.08, noise21(p * uGrain * 3.0 + uTime));
  float flick = 1.0 - uFlicker * 0.5 * noise21(vec2(uTime * 9.0, 0.0));
  float burstRing = uBurst * (1.0 - smoothstep(0.0, 0.06, abs(r - 0.95)));
  float alpha = clamp(ring * (0.6 + 0.4 * grain) * flick + glint * ring + burstRing, 0.0, 1.0) * uOpacity;
  gl_FragColor = vec4(uColor * alpha, alpha);
}`.replace('${NOISE}', SPIRIT_NOISE);

export const TRAIL_VERTEX = `
uniform float uLength; uniform float uArc; uniform float uWidth; varying float vU; varying float vSide;
void main() {
  vU = uv.y; vSide = uv.x * 2.0 - 1.0;
  float z = uv.y * uLength;
  float w = uWidth * (1.0 - 0.85 * uv.y);
  vec3 p = vec3(vSide * w * 0.5 + uArc * uv.y * uv.y * uLength * 0.25, 0.0, z);
  vec4 centre = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * centre;
}`;

export const TRAIL_FRAGMENT = `
uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying float vU; varying float vSide;
${'${NOISE}'}
void main() {
  float edge = 1.0 - smoothstep(0.55, 1.0, abs(vSide));
  float wisp = 0.6 + 0.4 * noise21(vec2(vSide * 3.0, vU * 8.0 - uTime * 4.0));
  float alpha = edge * wisp * (1.0 - vU) * uOpacity;
  gl_FragColor = vec4(uColor * alpha, alpha);
}`.replace('${NOISE}', SPIRIT_NOISE);
