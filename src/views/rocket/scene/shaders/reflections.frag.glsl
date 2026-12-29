// A simple picture of sky, ground and Sun. It is only seen as reflections in the steel.
uniform vec3 sky, ground, sun;
varying vec3 direction;

void main() {
  vec3 n = normalize(direction);
  vec3 horizon = sky * 1.7 + 0.12 * step(0.05, sky.b);
  vec3 color = n.y > 0.0 ? mix(horizon, sky * 0.8, smoothstep(0.0, 0.6, n.y)) : ground * mix(1.15, 0.6, -n.y);
  float towardsSun = max(dot(n, sun), 0.0);
  color += vec3(1.0, 0.93, 0.8) * (pow(towardsSun, 24.0) * 2.5 + pow(towardsSun, 500.0) * 40.0);
  gl_FragColor = vec4(color, 1.0);
}
