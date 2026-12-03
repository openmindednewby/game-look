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
  float front = max(-position.z, 0.0);
  p.y += max(position.y, 0.0) * uFlame * (0.6 + 0.4 * sin(position.x * 9.0 + uTime * 7.0)) * (1.0 - front);
  p.z -= front * uFlame * 0.35 * smoothstep(0.1, 0.45, position.y);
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
uniform vec3 uMid;
uniform vec3 uRim;
uniform vec3 uEye;
uniform float uEyes;
uniform float uEyeSize;
uniform float uRimPower;
uniform float uEmissive;
uniform float uSteps;
uniform float uSpec;
uniform float uNotch;
uniform float uCoreBand;
uniform float uHot;
uniform float uNoise;
uniform float uTime;
varying vec3 vN;
varying vec3 vV;
varying vec3 vObj;
void main() {
  if (uNotch > 0.0 && vObj.z > 0.05 && abs(vObj.x) < (vObj.z - 0.05) * uNotch) { discard; }
  vec3 n = normalize(vN);
  float f = pow(1.0 - abs(dot(n, normalize(vV))), uRimPower);
  if (uSteps > 0.5) { f = floor(f * uSteps + 0.5) / uSteps; }
  vec3 col = uHot > 0.0 ? mix(uMid, uCore, exp(-f * f / (uHot * uHot))) : mix(uCore, uMid, smoothstep(0.0, uCoreBand * 2.0, f));
  col = mix(col, uRim, smoothstep(0.5, 0.95, f));
  float nz = sin(vObj.x * 13.0 + uTime * 2.0) * sin(vObj.y * 11.0 - uTime * 1.7) * sin(vObj.z * 9.0 + uTime * 1.3);
  col *= (1.0 - uNoise * (0.5 + 0.5 * nz)) * uEmissive;
  vec3 r = reflect(-normalize(vV), n);
  col += uSpec * pow(max(dot(r, normalize(vec3(0.4, 0.8, 0.45))), 0.0), 24.0) * vec3(1.0);
  vec3 d = normalize(vObj);
  float e1 = dot(d, normalize(vec3(0.62, 0.22, -0.75)));
  float e2 = dot(d, normalize(vec3(-0.62, 0.22, -0.75)));
  float slit = 1.0 - smoothstep(0.0, 0.12, abs(d.y - 0.22));
  float eye = smoothstep(uEyeSize, uEyeSize + 0.012, max(e1, e2)) * (0.35 + 0.65 * slit);
  col = mix(col, uEye, clamp(eye * uEyes * 1.6, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export const BILLBOARD_VERTEX = `
uniform float uSize;
uniform float uReach;
uniform float uFloor;
varying vec2 vUv;
varying float vAbove;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uSize * uReach;
  vAbove = (inverse(viewMatrix) * mv).y - modelMatrix[3].y + uFloor;
  gl_Position = projectionMatrix * mv;
}`;

export const GLOW_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uFalloff;
uniform float uSize;
uniform vec3 uEdge;
uniform float uEdgeAlpha;
uniform float uEdgeIn;
uniform float uEdgeWidth;
uniform float uEdgeFalloff;
uniform float uAdditive;
uniform float uReach;
varying vec2 vUv;
varying float vAbove;
void main() {
  float r = length(vUv - 0.5) * 2.0 * uReach;
  float lift = smoothstep(0.0, 0.6, vAbove);
  float a = pow(clamp(1.0 - r, 0.0, 1.0), uFalloff) * uOpacity * lift;
  if (uEdgeAlpha <= 0.0) { gl_FragColor = vec4(uColor * a, a); return; }
  float rw = r * uSize * 0.5;
  float band = uEdgeAlpha * pow(clamp(1.0 - (rw - uEdgeIn) / uEdgeWidth, 0.0, 1.0), uEdgeFalloff) * lift;
  float glow = a * (1.0 - band);
  gl_FragColor = vec4(uColor * glow + uEdge * band, band + glow * (1.0 - uAdditive));
}`;

export const TRAIL_VERTEX = `
attribute vec3 aTangent;
attribute float aSide;
attribute float aU;
attribute float aMiter;
uniform float uWidth;
uniform float uHeadWidth;
uniform float uTaper;
varying vec2 vUv;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 t = normalize((modelViewMatrix * vec4(aTangent, 0.0)).xyz);
  vec3 s = normalize(cross(t, normalize(-mv.xyz)));
  float w = mix(uHeadWidth, uWidth, smoothstep(0.0, 0.15, aU)) * pow(max(1.0 - aU, 0.0), uTaper) * aMiter;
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
uniform float uTime;
uniform float uMode;
varying vec2 vUv;
float hash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
void main() {
  float u = vUv.x;
  float v = vUv.y;
  float soft = exp(-v * v * 3.5);
  float a = soft;
  vec3 col = mix(uHead, uEnd, smoothstep(0.0, 0.75, u));
  if (uMode > 0.5 && uMode < 1.5) {
    float lane = exp(-pow((abs(v) - 0.32) / 0.24, 2.0));
    a = max(lane, 0.7 * soft);
    col = mix(uHead, uEnd, step(0.0, v) * 0.8 + 0.2 * u);
  } else if (uMode > 1.5 && uMode < 2.5) {
    a = soft;
    col += 0.35 * vec3(sin(v * 5.0), sin(v * 5.0 + 2.1), sin(v * 5.0 + 4.2));
  } else if (uMode > 2.5) {
    float n = 0.5 + 0.5 * sin(u * 38.0 - uTime * 5.0 + sin(v * 6.0 + u * 13.0) * 2.0);
    a = exp(-v * v * (2.0 + 10.0 * u * u)) * (0.8 + 0.2 * n);
  }
  float lanes = floor((v * 0.5 + 0.5) * 9.0);
  float streak = mix(1.0, smoothstep(-0.14, 0.14, hash(lanes + 3.0 + floor(uTime * 6.0)) - 0.25 - 0.7 * u), uStreaks);
  a *= pow(max(1.0 - u, 0.0), uFade) * streak * uOpacity;
  col *= 1.0 + 0.5 * exp(-v * v * 18.0) * (1.0 - u);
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
uniform float uDiamond;
void main() {
  vec2 q = abs(gl_PointCoord - 0.5) * 2.0;
  float r = mix(length(q), q.x * 0.55 + q.y, uDiamond);
  float a = mix(smoothstep(1.0, 0.3, r), step(r, 0.9), uDiamond) * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;

export const FLAT_VERTEX = `
varying vec2 vUv;
varying float vAbove;
void main() {
  vUv = uv;
  vAbove = 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const RING_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uWidth;
uniform float uBands;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float band = smoothstep(uWidth, 0.0, abs(r - 0.85));
  if (uBands > 1.5) { band += 0.7 * smoothstep(uWidth, 0.0, abs(r - 0.62)); }
  if (uBands > 2.5) { band += 0.45 * smoothstep(uWidth, 0.0, abs(r - 0.4)); }
  band += 0.2 * smoothstep(0.85, 0.0, r) * step(r, 0.85);
  float a = band * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;
