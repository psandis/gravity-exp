// Line of the flight path. Graphics cards draw lines only one pixel wide, so the line is a thin
// ribbon: every point is there twice, and the two are moved apart across the line.
// The part behind the world is marked as hidden.
uniform vec3 center;
uniform float radius, width;
uniform vec2 screenSize;
attribute vec3 before, after;                 // the neighbouring points of the path
attribute float order, side;
varying float hidden, along;

vec2 onScreen(vec4 p) {
  return p.xy / max(p.w, 1e-6) * screenSize;
}

void main() {
  along = order;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vec3 toPoint = (worldPosition.xyz - cameraPosition) / radius;
  vec3 fromCenter = (cameraPosition - center) / radius;
  float pointDistance = length(toPoint);
  toPoint /= pointDistance;
  float b = dot(fromCenter, toPoint);
  float q = b * b - dot(fromCenter, fromCenter) + 0.9995;
  hidden = q > 0.0 && b < 0.0 && -b - sqrt(q) < pointDistance * 0.999 ? 1.0 : 0.0;

  mat4 toScreen = projectionMatrix * viewMatrix * modelMatrix;
  gl_Position = toScreen * vec4(position, 1.0);
  vec2 direction = onScreen(toScreen * vec4(after, 1.0)) - onScreen(toScreen * vec4(before, 1.0));
  direction = length(direction) > 1e-4 ? normalize(direction) : vec2(1.0, 0.0);
  gl_Position.xy += vec2(-direction.y, direction.x) * side * width / screenSize * gl_Position.w;
}
