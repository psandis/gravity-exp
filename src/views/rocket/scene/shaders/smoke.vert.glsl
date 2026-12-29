// Each point is one puff of steam or dust. look: size in metres, opacity, random number.
attribute vec3 look;
uniform float pixelsPerMetre, glow;
varying float opacity, seed, heat;

void main() {
  seed = look.z;
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  heat = glow * exp(-length(position * vec3(1.0, 0.6, 1.0)) * HEAT_FADE);
  opacity = look.y * smoothstep(4.0, 45.0, -viewPosition.z);
  gl_PointSize = min(look.x * 2.0 * pixelsPerMetre / max(-viewPosition.z, 1.0), 900.0);
  bool alive = look.x > 0.0;
  gl_Position = alive ? projectionMatrix * viewPosition : vec4(2.0);
}
