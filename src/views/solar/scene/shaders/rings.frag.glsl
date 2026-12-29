// Rings of Saturn: fine stripes, a thin inner ring, the dark Cassini gap at about 2 radii, and the outer ring.
uniform vec3 color;
varying float r;
void main(){
  float a=.64+.08*sin(r*115.)+.09*cos(r*430.);
  if(r<1.53) a*=.36;
  if(r>1.95 && r<2.025) a*=.08;
  if(r>2.025) a*=.74;
  gl_FragColor=vec4(color,a);
}
