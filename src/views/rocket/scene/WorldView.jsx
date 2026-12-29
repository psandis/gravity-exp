// The world behind the rocket: ground, sea, clouds, air, stars and the Sun.
// All of it is drawn by shaders/world.frag.glsl. This file only gives the shader its values.
//
// Used by: RocketScene.jsx.
// Values: config/rocket/worlds.json (each world) and "world" in config/rocket/look.json.

import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Color, LinearFilter, Matrix3, Matrix4, SRGBColorSpace, Vector2, Vector3 } from 'three'
import look from '../../../config/rocket/look.json'
import planets from '../../../config/planets.json'
import { degreesToRadians } from '../../../physics/formulas'
import ShaderSurface from './ShaderSurface'
import vertexShader from './shaders/world.vert.glsl?raw'
import fragmentShader from './shaders/world.frag.glsl?raw'

// Numbers the shader uses for the ground kinds of worlds.json.
const groundKinds = { coast: 0, dust: 1, desert: 2, basalt: 3, clouds: 4, ice: 5 }
const fullScreenTriangle = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0])

const decimal = value => Number(value).toFixed(6)
const decimals = values => `vec${values.length}(${values.map(decimal).join(', ')})`
const { stars, clouds, mapDetail, airSamples, airGlow, airGlowFromSpace, airGlowChangeKm } = look.world
const defines = {
  CLOSE_UP_FROM: decimal(look.world.closeUp[0]),
  CLOSE_UP_TO: decimal(look.world.closeUp[1]),
  MAP_WARP: decimal(mapDetail.warpKm),
  MAP_WARP_SCALE: decimal(mapDetail.warpScale),
  SEA_FROM: decimal(mapDetail.seaFrom),
  SEA_TO: decimal(mapDetail.seaTo),
  SEA_NOISE: decimal(mapDetail.seaNoise),
  NIGHT_LIGHT: decimals(look.world.nightLight),
  SUN_GLINT: decimals(look.world.sunGlint),
  AIR_SAMPLES: airSamples,
  AIR_GLOW: decimal(airGlow),
  AIR_GLOW_SPACE: decimal(airGlowFromSpace),
  AIR_CHANGE_FROM: decimal(airGlowChangeKm[0]),
  AIR_CHANGE_TO: decimal(airGlowChangeKm[1]),
  STAR_DENSITY: decimal(stars.density),
  STAR_SHARE: decimal(stars.share),
  STAR_BRIGHTNESS: decimal(stars.brightness),
  CLOUD_SCALE: decimal(clouds.scale),
  CLOUD_DETAIL: decimal(clouds.detail),
  CLOUD_FROM: decimal(clouds.from),
  CLOUD_TO: decimal(clouds.to),
  CLOUD_COVER_FROM: decimal(clouds.coverFrom),
  CLOUD_COVER_TO: decimal(clouds.coverTo),
  CLOUD_OPACITY: decimal(clouds.opacity),
  CLOUD_SYSTEMS: decimal(clouds.systemsScale),
  CLOUD_CLEAR: decimal(clouds.clearBelow),
  CLOUD_FULL: decimal(clouds.fullAbove)
}

function createUniforms(world, texture, sceneState) {
  const { air, sky, clouds, colors, ground } = world.place
  const none = [0, 0, 0]
  const airTop = sky ? Math.min(world.airTop / 1000, air.scaleHeightKm * look.world.airTopScaleHeights) : 0
  const values = {
    // Set once for each world. Lengths are kilometres.
    radius: world.radius / 1000,
    airTop,
    scaleHeight: air?.scaleHeightKm ?? 1,
    hazeHeight: sky?.hazeHeightKm ?? 1,
    rayleigh: new Vector3(...(sky?.rayleigh ?? none)),
    haze: new Vector3(...(sky?.haze ?? none)),
    hazeColor: new Vector3(...(sky?.hazeColor ?? [1, 1, 1])),
    colorA: new Color(colors[0]),
    colorB: new Color(colors[1]),
    colorC: new Color(colors[2]),
    cloudHeight: clouds?.heightKm ?? 0,
    cloudCover: clouds?.cover ?? 0,
    cloudColor: new Color(clouds?.color),
    surface: texture,
    kind: groundKinds[ground],
    brightness: look.world.brightness,
    sun: sceneState.sun,
    // Changed on every frame.
    cameraWorld: new Matrix4(),
    projectionInverse: new Matrix4(),
    up: new Vector3(0, 1, 0),
    height: 0.1,
    ground: new Vector2(),
    toWorld: new Matrix3(),
    pixel: 0.001
  }
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }]))
}

export default function WorldView({ world, sceneState }) {
  const texture = useTexture(import.meta.env.BASE_URL + planets[world.id].texture.slice(1))
  const uniforms = useMemo(() => createUniforms(world, texture, sceneState), [world, texture, sceneState])

  useEffect(() => {
    texture.colorSpace = SRGBColorSpace
    // Without this a thin line shows where the two edges of the map meet.
    texture.generateMipmaps = false
    texture.minFilter = LinearFilter
    texture.needsUpdate = true
  }, [texture])

  useFrame(({ camera, size }) => {
    uniforms.cameraWorld.value = camera.matrixWorld
    uniforms.projectionInverse.value = camera.projectionMatrixInverse
    uniforms.up.value.copy(sceneState.cameraUp)
    uniforms.height.value = sceneState.cameraHeight / 1000
    uniforms.ground.value.copy(sceneState.cameraGround)
    uniforms.toWorld.value.copy(sceneState.toWorld)
    uniforms.pixel.value = 2 * Math.tan(degreesToRadians(camera.fov) / 2) / size.height
  }, -1)

  return <mesh frustumCulled={false} renderOrder={-1000}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[fullScreenTriangle, 3]}/>
    </bufferGeometry>
    <ShaderSurface depthTest={false} depthWrite={false}
      {...{ uniforms, defines, vertexShader, fragmentShader }}/>
  </mesh>
}
