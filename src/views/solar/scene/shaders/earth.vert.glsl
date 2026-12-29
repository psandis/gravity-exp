// Earth: directions to the Sun and to the camera for every point. The Sun is at the origin of the scene.
varying vec2 coord;
varying vec3 normalView,light,eye;
void main(){
  coord=uv;
  vec4 p=modelViewMatrix*vec4(position,1.);
  normalView=normalMatrix*normal;
  light=(viewMatrix*vec4(0.,0.,0.,1.)).xyz-p.xyz;
  eye=-p.xyz;
  gl_Position=projectionMatrix*p;
}
