// Shapes a plain cylinder into the flame of the engines.
uniform float spread, flameLength, width;
varying float worldY;         // height in the scene, to stop the flame at the ground
varying float along;          // 0 at the engines, 1 at the end of the flame
varying vec3 surfaceNormal, toEye;

void main() {
  along = 0.5 - position.y;
  float narrowing = 1.0 - 0.35 * smoothstep(0.75, 1.0, along);
  float radius = width * (1.0 + spread * pow(along, 0.7)) * narrowing;
  vec4 local = vec4(position.x * radius, -along * flameLength, position.z * radius, 1.0);
  worldY = (modelMatrix * local).y;
  vec4 viewPosition = modelViewMatrix * local;
  surfaceNormal = normalMatrix * vec3(normal.x, 0.0, normal.z);
  toEye = -viewPosition.xyz;
  gl_Position = projectionMatrix * viewPosition;
}
