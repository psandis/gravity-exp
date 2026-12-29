uniform vec3 color;
uniform float opacity, dashed;
varying float hidden, along;

void main() {
  bool gap = dashed > 0.5 && fract(along * 0.25) > 0.55;
  if (hidden > 0.5 || gap) discard;
  gl_FragColor = vec4(color, opacity);
  #include <colorspace_fragment>
}
