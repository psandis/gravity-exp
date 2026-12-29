// Colours the flame: soft edges, flicker, and bright shock diamonds near the engines.
uniform float time, power, thinning, diamonds;
uniform vec3 hot, cool;
uniform float groundY;
varying float worldY;
varying float along;
varying vec3 surfaceNormal, toEye;

void main() {
  if (worldY < groundY) discard;
  float facing = abs(dot(normalize(surfaceNormal), normalize(toEye)));
  float softEdge = pow(facing, 1.7);
  float flicker = 0.92 + 0.08 * sin(time * 71.0 + along * 40.0) * sin(time * 47.0);
  float fade = pow(1.0 - along, 1.5) * smoothstep(0.0, 0.015, along);
  float shock = 1.0 + diamonds * 0.55 * pow(0.5 + 0.5 * cos(along * 95.0), 6.0) * exp(-along * 5.0);
  vec3 color = mix(hot, cool, smoothstep(0.0, 0.55, along + (1.0 - facing) * 0.35));
  gl_FragColor = vec4(color * softEdge * fade * flicker * shock * power * thinning, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
