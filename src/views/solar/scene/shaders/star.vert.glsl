// Stars: one point each. Small stars are also dimmer.
attribute float size;
attribute vec3 tint;
varying vec3 c;
void main(){c=tint*min(1.,size*.47);gl_PointSize=size;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
