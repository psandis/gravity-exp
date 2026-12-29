// Draws one puff with an uneven edge, lit from above and by the flame.
uniform vec3 tint;
varying float opacity, seed, heat;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 q = gl_PointCoord - 0.5;
  float cloudy = noise(q * 5.0 + seed * 40.0) * 0.6 + noise(q * 11.0 + seed * 70.0) * 0.4;
  float alpha = opacity * smoothstep(1.0, 0.15, length(q) * 2.0 + (cloudy - 0.5) * 0.75);
  if (alpha < 0.004) discard;
  vec3 color = tint * (0.5 + 0.42 * (0.5 - q.y) + 0.25 * (cloudy - 0.5)) + vec3(1.6, 0.8, 0.3) * heat * HEAT_STRENGTH;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
