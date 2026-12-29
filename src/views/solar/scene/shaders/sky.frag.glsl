// The Milky Way: a band of dust with dark lanes. It depends only on the direction, never on the camera's place.
varying vec3 dir;
float hash(vec3 p) {
  p = fract(p*.1031); p += dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p) {
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),
    mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z);
}
float cloud(vec3 p) {
  float a=.5, s=0.;
  for(int i=0;i<6;i++) { s+=a*noise(p); p=p*2.13+7.; a*=.52; }
  return s;
}
void main() {
  vec3 d=normalize(dir);
  float dust=cloud(d*6.);
  float y=dot(d,normalize(vec3(.48,1.,-.24)))+.19*(dust-.5);
  float band=exp(-abs(y)*8.);
  float lane=1.-.84*exp(-abs(y+.12*(cloud(d*16.)-.5))*45.);
  vec3 light=mix(vec3(.14,.25,.44),vec3(.46,.34,.29),smoothstep(.42,.85,dust));
  gl_FragColor=vec4(vec3(.006,.011,.022)+light*band*lane*pow(dust,2.)*.86,1.);
}
