uniform vec3 color;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float dot_ = smoothstep(0.34, 0.2, r);
  float ring = 0.8 * smoothstep(0.1, 0.0, abs(r - 0.8));
  float alpha = dot_ + ring;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
