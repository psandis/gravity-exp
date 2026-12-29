// One large triangle covers the screen. world.frag.glsl draws the picture on it.
varying vec2 screen;

void main() {
  screen = position.xy;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
