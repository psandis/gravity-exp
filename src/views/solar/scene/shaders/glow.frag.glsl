// Strongest next to the body, and fades outwards. Air glows only where the Sun shines on it.
uniform vec3 color;
uniform float strength,width,fade,onlyDaySide;
varying vec3 n; varying vec3 v; varying vec3 light;
void main(){
  float limb=abs(dot(normalize(n),normalize(v)));
  float lit=smoothstep(-.45,.32,dot(normalize(n),light));
  gl_FragColor=vec4(color,strength*mix(1.,lit,onlyDaySide)*pow(limb/width,fade));
}
