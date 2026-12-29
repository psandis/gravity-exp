// Draws the whole world behind the rocket: stars, Sun, ground, sea, clouds and air.
//
// For every pixel a line is followed from the camera, and it is calculated what it meets.
// The ground is not made of triangles, because a globe thousands of kilometres wide
// could not be smooth next to the launch pad.
//
// Lengths are kilometres. Values in CAPITALS come from config/rocket/look.json, "world".

uniform mat4 cameraWorld, projectionInverse;
uniform vec3 up, sun;                          // straight up at the camera, direction of the Sun
uniform float radius, height;                  // of the world, and of the camera above the ground
uniform float pixel;                           // width of a pixel at a distance of 1 km
uniform vec2 ground;                           // place of the camera along the ground
uniform mat3 toWorld;                          // turns a direction into the map of the world
uniform vec3 rayleigh, haze;                   // how much the air and the dust scatter light
uniform vec3 hazeColor;                        // colour the dust gives to the light
uniform float scaleHeight, hazeHeight, airTop;
uniform vec3 colorA, colorB, colorC;           // colours of the ground near the pad
uniform vec3 cloudColor;
uniform float cloudHeight, cloudCover;
uniform float brightness;
uniform sampler2D surface;                     // photo map of the world
uniform int kind;                              // 0 coast, 1 dust, 2 desert, 3 basalt, 4 clouds, 5 ice
varying vec2 screen;

// ─── Random patterns ───────────────────────────────────────────────────────

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float hash3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float bottom = mix(hash(i), hash(i + vec2(1, 0)), f.x);
  float top = mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x);
  return mix(bottom, top, f.y);
}

float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0, 1);
  float front = mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y);
  float back = mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y);
  return mix(front, back, f.z);
}

// Many sizes of noise on top of each other. "size" is the size of a pixel in the pattern:
// details smaller than a pixel are replaced by their average, so the ground does not shimmer.
float fbm(vec2 p, float size) {
  float strength = 0.5, sum = 0.0;
  for (int i = 0; i < 9; i++) {
    float visible = clamp(1.6 - size * 2.2, 0.0, 1.0);
    sum += strength * (visible > 0.0 ? mix(0.5, noise(p), visible) : 0.5);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
    size *= 2.0;
    strength *= 0.53;
  }
  return sum / 1.0603;   // sum of the nine strengths
}

float fbm3(vec3 p, float size) {
  float strength = 0.5, sum = 0.0;
  for (int i = 0; i < 7; i++) {
    float visible = clamp(1.6 - size * 2.2, 0.0, 1.0);
    sum += strength * (visible > 0.0 ? mix(0.5, noise3(p), visible) : 0.5);
    p = p * 2.07 + 11.7;
    size *= 2.07;
    strength *= 0.52;
  }
  return sum / 1.0310;   // sum of the seven strengths
}

// ─── Ground ────────────────────────────────────────────────────────────────

float craters(vec2 p) {
  vec2 cell = floor(p);
  float result = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = cell + vec2(x, y);
    if (hash(o + 3.7) < 0.45) continue;
    float size = 0.12 + 0.3 * hash(o + 9.1);
    vec2 middle = o + 0.5 + 0.35 * (vec2(hash(o), hash(o + 5.0)) - 0.5);
    float d = length(p - middle) / size;
    result += size * (d < 1.0 ? d * d * 1.1 - 0.85 : 0.25 * exp(-(d - 1.0) * 5.0));
  }
  return result;
}

// Height of small shapes on the ground. Only their slopes are used, for light and shade.
float relief(vec2 p, float size) {
  float h = fbm(p * 2.2, size * 2.2) * 0.42 + fbm(p * 31.0, size * 31.0) * 0.035;
  if (kind == 1) {
    h += craters(p * 0.9) * 0.55;
    if (size < 0.06) h += craters(p * 5.0 + 2.0) * 0.1;
    if (size < 0.008) h += craters(p * 37.0) * 0.012;
  }
  if (kind == 2) h += 0.02 * sin(p.x * 60.0 + 8.0 * noise(p * 7.0)) * smoothstep(0.02, 0.0, size);
  return h;
}

// Banded cloud tops of the giant planets.
vec3 cloudTops(vec2 p, float footprint) {
  vec2 q = p * vec2(0.012, 0.045);
  q += 1.3 * vec2(fbm(q * 2.0, footprint * 0.09), fbm(q * 2.0 + 7.0, footprint * 0.09));
  float k = fbm(q * 2.2, footprint * 0.1);
  vec3 bands = mix(colorB, mix(colorA, colorC, smoothstep(0.45, 0.75, k)), smoothstep(0.25, 0.55, k));
  return bands * (0.72 + 0.5 * fbm(p * vec2(0.12, 0.2) + q * 3.0, footprint * 0.2));
}

// Coast of the launch place on Earth. Returns the colour, and in "sea" how much of it is water.
vec3 coast(vec2 p, float footprint, vec3 land, out float sea) {
  float shore = p.x - 1.05 - 0.35 * fbm(p.yy * 0.5 + vec2(0.0, 3.0), footprint * 0.5) - 0.05 * noise(p.yy * 14.0);
  // Further from the pad the shoreline bends more, so it does not look like a ruler from high up.
  float away = abs(p.y);
  shore += (fbm(p.yy * 0.06 + 5.0, footprint * 0.06) - 0.5) * min(away * 0.6, 14.0);
  shore += (fbm(p * 0.3 + 2.0, footprint * 0.3) - 0.5) * min(away * 0.2, 3.0);
  float lagoon = smoothstep(0.6, 0.64, fbm(p * 0.33 + 9.0, footprint * 0.33)) * smoothstep(-1.2, -3.0, p.x);
  sea = max(smoothstep(-0.008, 0.008, shore), lagoon);
  vec3 color = mix(land, colorA * 1.25, smoothstep(-0.16, -0.04, shore));   // beach
  color = mix(color, colorC * (1.0 + 0.5 * exp(-max(shore, 0.0) * 4.0)), sea);
  float surf = smoothstep(0.02, 0.0, abs(shore - 0.012 - 0.01 * noise(p * 60.0)));
  return color + vec3(0.5) * surf * smoothstep(0.02, 0.0, footprint);
}

// ─── Sky ───────────────────────────────────────────────────────────────────

// How much more air there is towards the Sun than straight up.
float airTowards(float sine) {
  float s = max(sine, 0.0);
  return 1.0 / (s + 0.025 * exp(-11.0 * s));
}

vec3 stars(vec3 direction) {
  vec3 q = toWorld * direction * STAR_DENSITY, cell = floor(q);
  if (hash3(cell) < 1.0 - STAR_SHARE) return vec3(0);
  vec3 offset = fract(q) - 0.5 - 0.3 * (vec3(hash3(cell + 1.0), hash3(cell + 2.0), hash3(cell + 3.0)) - 0.5);
  vec3 tint = mix(vec3(1.0, 0.82, 0.66), vec3(0.7, 0.83, 1.0), hash3(cell + 4.0));
  return tint * exp(-dot(offset, offset) * 90.0) * pow(hash3(cell + 6.0), 5.0) * STAR_BRIGHTNESS;
}

vec3 sunDisc(float cosSun) {
  float c = max(cosSun, 0.0);
  float glow = smoothstep(0.99996, 0.99999, cosSun) * 60.0 + pow(c, 1500.0) * 0.8 + pow(c, 120.0) * 0.05;
  return vec3(1.0, 0.95, 0.86) * glow;
}

// ─── Layers of the picture ─────────────────────────────────────────────────

vec3 drawGround(vec3 direction, float distance_) {
  vec3 normal = normalize(up * (radius + height) + direction * distance_);
  float footprint = distance_ * pixel / max(-dot(direction, normal), 0.04);   // size of a pixel on the ground
  vec2 p = ground + (direction * distance_).xz;
  float closeUp = 1.0 - smoothstep(CLOSE_UP_FROM, CLOSE_UP_TO, footprint * 160.0 + distance_ * 0.12);

  // Far away: the photo map.
  vec3 onMap = toWorld * normal;
  // The photo has one pixel for 20 km. Bending it with noise gives the coasts small shapes.
  float bend = fbm3(onMap * radius * MAP_WARP_SCALE, footprint * MAP_WARP_SCALE) - 0.5;
  float bend2 = fbm3(onMap * radius * MAP_WARP_SCALE + 40.0, footprint * MAP_WARP_SCALE) - 0.5;
  if (kind != 4) onMap = normalize(onMap + vec3(bend, bend2, bend - bend2) * MAP_WARP / radius);
  vec2 uv = vec2(0.5 + atan(-onMap.z, onMap.x) / 6.2831853, 0.5 + asin(clamp(onMap.y, -1.0, 1.0)) / 3.1415927);
  vec3 far = texture2D(surface, uv).rgb;
  float blueness = far.b - far.r;

  // Close up: drawn patterns.
  float sea = 0.0;
  vec3 near = mix(colorA, colorB, smoothstep(0.35, 0.68, 0.5 * fbm(p * 1.3 + 4.0, footprint * 1.3) + 0.5 * fbm(p * 0.12 + 8.0, footprint * 0.12)));
  if (kind == 0) {
    near = coast(p, footprint, near, sea);
    float farSea = smoothstep(SEA_FROM, SEA_TO, blueness + bend * SEA_NOISE);
    far = mix(far * 1.05, far * vec3(0.35, 0.6, 0.95), farSea);
    sea = mix(farSea, sea, closeUp);
  } else if (kind == 4) {
    near = cloudTops(p, footprint);
  } else {
    near = mix(near, colorC, smoothstep(0.58, 0.78, fbm(p * vec2(0.35, 0.9) + 21.0, footprint * 0.9)) * 0.55);
    near *= 0.8 + 0.4 * fbm(p * 90.0, footprint * 90.0);
  }
  far *= 0.82 + 0.36 * fbm3(onMap * radius * 0.05, footprint * 0.05);
  vec3 material = mix(far, near, closeUp);

  // Light and shade.
  float sine = dot(normal, sun);
  float light = max(sine, 0.0);
  if (kind != 4 && closeUp > 0.01) {
    float e = max(footprint, 0.0004), h = relief(p, footprint);
    vec2 slope = vec2(relief(p + vec2(e, 0), footprint) - h, relief(p + vec2(0, e), footprint) - h) / e;
    slope *= (1.0 - sea) * closeUp * (kind == 1 ? 0.5 : 0.24);
    vec3 bumpy = normalize(vec3(-slope.x, 1.0, -slope.y));
    light = max(dot(normalize(normal + bumpy - vec3(0, 1, 0)), sun), 0.0);
  }
  float day = smoothstep(-0.12, 0.15, sine);
  float airless = airTop > 1.0 ? 0.0 : 1.0;
  vec3 sunlight = exp(-(rayleigh * scaleHeight + haze * hazeHeight * 0.5) * airTowards(sine));
  vec3 skylight = (rayleigh * scaleHeight * 1.1 + haze * hazeHeight * 0.35) * day + 0.004 + 0.012 * airless * day;
  vec3 color = material * (sunlight * light * 2.6 + skylight * 1.6 + NIGHT_LIGHT * (1.0 - day));

  // The Sun reflected from the sea.
  if (sea > 0.0) {
    vec3 wave = vec3(noise(p * 240.0) - 0.5, 0.0, noise(p * 240.0 + 9.0) - 0.5) * smoothstep(0.02, 0.0, footprint);
    float shine = max(dot(reflect(direction, normalize(normal + 0.05 * wave)), sun), 0.0);
    color += sea * sunlight * (pow(shine, 60.0) * SUN_GLINT.x + pow(shine, 9.0) * SUN_GLINT.y) * day;
  }
  return color;
}

// b: how directly the line points away from the centre. blockedAt: distance to the ground.
vec3 addClouds(vec3 color, vec3 direction, float b, float blockedAt) {
  float above = height - cloudHeight;                 // positive when the camera is above the clouds
  float c = above * (2.0 * (radius + cloudHeight) + above);
  float discriminant = b * b - c;
  if (discriminant <= 0.0) return color;
  float root = sqrt(discriminant), hit;
  if (above > 0.0) hit = b < 0.0 ? c / (-b + root) : -1.0;
  else hit = b > 0.0 ? -c / (b + root) : -b + root;
  if (hit <= 0.0 || hit >= blockedAt) return color;

  vec3 normal = normalize(up * (radius + height) + direction * hit);
  vec3 place = toWorld * normal * radius;
  float footprint = hit * pixel / max(abs(dot(direction, normal)), 0.05);
  bool overcast = cloudCover > 0.99;

  float wisps = 0.8 * fbm3(place * CLOUD_SCALE * 3.0, footprint * CLOUD_SCALE * 3.0);
  float k = fbm3(place * CLOUD_SCALE + wisps, footprint * CLOUD_SCALE) * 0.6 + fbm3(place * CLOUD_DETAIL, footprint * CLOUD_DETAIL) * 0.4;
  float amount = overcast ? 0.985
    : smoothstep(CLOUD_FROM - cloudCover * CLOUD_COVER_FROM, CLOUD_TO - cloudCover * CLOUD_COVER_TO, k) * CLOUD_OPACITY;
  // Clouds gather in large systems with clear sky between them.
  if (!overcast) amount *= smoothstep(CLOUD_CLEAR, CLOUD_FULL, fbm3(place * CLOUD_SYSTEMS, footprint * CLOUD_SYSTEMS));
  amount *= smoothstep(0.0, 1.2, abs(above));         // fade while flying through them
  if (above < 0.0) amount *= 1.0 - smoothstep(0.0, 0.5, footprint * 0.02);

  float sine = dot(normal, sun);
  float shade = above > 0.0 ? 1.5 + 0.5 * k : (overcast ? 0.55 : 1.15 - 0.35 * k);
  if (overcast && above > 0.0) shade *= 0.72 + 0.4 * k;
  vec3 sunlight = exp(-(rayleigh * scaleHeight * 0.5) * airTowards(sine));
  float day = smoothstep(-0.1, 0.3, sine);
  return mix(color, cloudColor * shade * (day * sunlight + NIGHT_LIGHT * (1.0 - day)), amount);
}

// Adds up the light scattered by the air between the camera and what is behind it.
vec3 addAir(vec3 color, vec3 background, vec3 direction, float b, float blockedAt, bool hitsGround, float cosSun) {
  float above = height - airTop;
  float c = above * (2.0 * (radius + airTop) + above);
  float discriminant = b * b - c;
  bool inside = above < 0.0;
  if (discriminant <= 0.0 || (!inside && b >= 0.0)) return color;
  float root = sqrt(discriminant);
  float from = inside ? 0.0 : c / (-b + root);
  float leaves = inside && b > 0.0 ? -c / (b + root) : -b + root;
  float to = min(blockedAt, leaves);
  if (to <= from) return color;

  vec3 depth = vec3(0), fromAir = vec3(0), fromHaze = vec3(0);
  float last = 0.0;
  for (int i = 1; i <= AIR_SAMPLES; i++) {
    float share = float(i) / float(AIR_SAMPLES);
    if (inside) share *= share;                        // shorter steps near the camera
    float stepLength = (to - from) * (share - last);
    float x = from + (to - from) * (share + last) * 0.5;
    last = share;

    // Height at x, written so that two large numbers are not subtracted from each other.
    float g = height * (2.0 * radius + height) + 2.0 * b * x + x * x;
    float h = max(g / (sqrt(radius * radius + g) + radius), 0.0);
    float airDensity = exp(-h / scaleHeight), hazeDensity = exp(-h / hazeHeight);
    float sine = dot((up * (radius + height) + direction * x) / (radius + h), sun);

    vec3 halfDepth = (rayleigh * airDensity + haze * hazeDensity) * stepLength * 0.5;
    depth += halfDepth;
    vec3 sunlight = exp(-(rayleigh * scaleHeight * airDensity + haze * hazeHeight * hazeDensity) * airTowards(sine));
    sunlight *= smoothstep(-0.16, 0.06, sine);
    vec3 seen = exp(-depth) * (sunlight + 0.12 * smoothstep(-0.2, 0.2, sine)) * stepLength;
    fromAir += seen * airDensity;
    fromHaze += seen * hazeDensity;
    depth += halfDepth;
  }
  // Air scatters light evenly, dust mostly forward.
  const float forward = 0.74;
  float airPhase = 0.75 * (1.0 + cosSun * cosSun);
  float hazePhase = 0.55 + 0.12 * (1.0 - forward * forward) / pow(1.0 + forward * forward - 2.0 * forward * cosSun, 1.5);
  vec3 glow = (fromAir * rayleigh * airPhase + fromHaze * haze * hazeColor * hazePhase) * mix(AIR_GLOW, AIR_GLOW_SPACE, smoothstep(AIR_CHANGE_FROM, AIR_CHANGE_TO, height));

  // A bright sky hides the stars.
  float skyBrightness = dot(glow, vec3(0.3, 0.5, 0.2));
  if (!hitsGround) color -= background * clamp(skyBrightness * 14.0, 0.0, 1.0);
  return color * exp(-depth) + glow;
}

void main() {
  // Taken from the near side of the view: at the far side the numbers are too small for the graphics card.
  vec4 view = projectionInverse * vec4(screen, -1.0, 1.0);
  vec3 direction = normalize(mat3(cameraWorld) * (view.xyz / view.w));

  // Where the line meets the ground.
  float sine = dot(direction, up);
  float b = sine * (radius + height);
  float c = height * (2.0 * radius + height);
  float discriminant = b * b - c;
  bool hitsGround = sine < 0.0 && discriminant > 0.0;
  float groundAt = hitsGround ? c / (-b + sqrt(discriminant)) : 1e9;

  float cosSun = dot(direction, sun);
  vec3 background = stars(direction);
  vec3 color = hitsGround ? drawGround(direction, groundAt) : background + sunDisc(cosSun);
  if (cloudHeight > 0.0) color = addClouds(color, direction, b, groundAt);
  if (airTop > 1.0) color = addAir(color, background, direction, b, groundAt, hitsGround, cosSun);

  gl_FragColor = vec4(max(color, 0.0) * brightness, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
