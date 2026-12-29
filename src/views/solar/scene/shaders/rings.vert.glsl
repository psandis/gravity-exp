// r: distance from the centre of the planet, in radii of the planet.
uniform float radius;
varying float r;
void main(){r=length(position.xy)/radius;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
