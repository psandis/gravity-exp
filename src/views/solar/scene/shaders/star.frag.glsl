varying vec3 c;
void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(c,1.-smoothstep(.05,.5,r));}
