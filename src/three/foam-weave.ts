/** `paint` of `createVeil` for water: `hot` is the light inside it, `edge` the foam at both sides. */
export const FOAM_WEAVE = `
  #ifdef CLOSED
    vec2 round = vec2(cos(vUv.x * 6.2832), sin(vUv.x * 6.2832)); float y = v + 0.5; float ragged = soft(round * 4.0 + 3.0) * 0.6 + soft(round * 11.0 + 7.0) * 0.4; float out1 = clamp(y / (0.5 + 0.95 * ragged), 0.0, 1.0);
    vec3 light = mix(uHot, uHead, smoothstep(0.12, 0.5, out1)); light = mix(light, uEdge, smoothstep(0.62, 0.8, out1 + 0.25 * (soft(round * 23.0) - 0.5)));
    float paint = (y < 0.0 ? smoothstep(-0.28, -0.05, y) : 1.0 - smoothstep(0.9, 1.0, out1)) * uBody;
    gl_FragColor = vec4(light * uOpacity, 1.0) * paint;
  #else
    float run = u * 16.0 - uTime * 2.6; float fold = cloud(vec2(run * 0.5, v * 2.2 + 5.0)); float fine = cloud(vec2(run * 1.7, v * 5.0 + 2.0)); float x = abs(v);
    vec3 light = c * (0.55 + 0.9 * fold); light = mix(light, uHead * 1.5 + 0.1, 0.55 * smoothstep(0.62, 0.72, 0.5 + 0.5 * sin(v * 9.0 + 3.0 * fold + u * 5.0)) * (1.0 - u));
    light = mix(light, uHot, smoothstep(0.42, 0.0, x + 0.2 * (fine - 0.4)) * smoothstep(0.4, 0.02, u)); float froth = smoothstep(0.58, 0.8, x + 0.4 * (fine - 0.45) + 0.15 * u) * smoothstep(0.0, 0.12, u); light = mix(light, uEdge, froth);
    float paint = smoothstep(1.0, 0.82, x + 0.35 * fine * u) * smoothstep(1.0, 0.55, u + 0.35 * (fine - 0.4)) * uBody;
    gl_FragColor = vec4(light * uOpacity, 1.0) * paint;
  #endif`;
