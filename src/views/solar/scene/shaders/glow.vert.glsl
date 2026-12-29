// Glow around the Sun and the air of planets, drawn on the inside of a slightly larger ball.
varying vec3 n; varying vec3 v; varying vec3 light;
void main(){
  n=normalize(normalMatrix*normal);
  vec4 p=modelViewMatrix*vec4(position,1.);
  v=-p.xyz;
  light=normalize((viewMatrix*vec4(0.,0.,0.,1.)).xyz-p.xyz);
  gl_Position=projectionMatrix*p;
}
