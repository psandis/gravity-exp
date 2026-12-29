// The dot that shows where the rocket is in the space view.
uniform float markerSize;

void main() {
  gl_PointSize = markerSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
