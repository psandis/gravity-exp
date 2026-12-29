// Earth: day and night, bluer oceans, the glint of the Sun on water, and the blue edge of the air.
uniform sampler2D surface;
uniform float ambient;
varying vec2 coord;
varying vec3 normalView,light,eye;
void main(){
  vec3 n=normalize(normalView),l=normalize(light),v=normalize(eye);
  float mu=dot(n,l);
  float sun=smoothstep(-.14,.28,mu);
  float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 ground=texture2D(surface,coord).rgb;
  float ocean=smoothstep(.018,.075,ground.b-ground.r);
  ground=mix(ground*1.25,ground*vec3(.17,.43,.84),ocean);
  vec3 albedo=ground;
  vec3 color=albedo*(ambient*.12+sun*(.16+1.13*max(mu,0.)));
  color+=vec3(.49,.69,.98)*ocean*sun*pow(max(0.,dot(n,normalize(l+v))),70.)*.32;
  color+=vec3(.026,.18,.52)*edge*(sun+.045);
  color+=vec3(.27,.58,1.)*pow(edge,4.)*sun;
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}
