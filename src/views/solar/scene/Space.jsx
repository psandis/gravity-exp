// The background: the Milky Way and the stars. It moves with the camera, so nobody can fly out of it.
// Numbers: sky and stars in config/solar/look.json.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide } from 'three'
import look from '../../../config/solar/look.json'
import { FULL_CIRCLE } from '../../../physics/formulas'
import skyVertex from './shaders/sky.vert.glsl?raw'
import skyFragment from './shaders/sky.frag.glsl?raw'
import starVertex from './shaders/star.vert.glsl?raw'
import starFragment from './shaders/star.frag.glsl?raw'

const { sky, stars } = look

/** Random numbers from 0 to 1 that are the same on every visit, so the stars stay in their places. */
function createRandom(seed) {
  // A linear congruential generator: a common way to make them, with its usual kind of constants.
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

/** Places, colours and sizes of the stars. Some are spread evenly, the rest are in the Milky Way. */
function createStars() {
  const random = createRandom(stars.seed)
  const { milkyWay, size, color, distance } = stars
  const places = [], colors = [], sizes = []
  for (let i = 0; i < stars.count; i++) {
    const angle = random() * FULL_CIRCLE
    const x = Math.cos(angle), z = Math.sin(angle)
    const isEven = i < stars.outsideMilkyWay
    const y = isEven
      ? 2 * random() - 1
      : milkyWay.tilt[0] * x + milkyWay.tilt[1] * z + (random() + random() - 1) * milkyWay.width
    const across = isEven ? Math.sqrt(1 - y * y) : 1
    places.push(x * across * distance, y * distance, z * across * distance)
    sizes.push(size.smallest + random() ** size.spreadPower * size.spread + random() ** size.brightPower * size.bright)
    const tint = random()
    colors.push(...color.from.map((value, channel) => value + color.change[channel] * tint))
  }
  return { places: new Float32Array(places), colors: new Float32Array(colors), sizes: new Float32Array(sizes) }
}

export default function Space() {
  const group = useRef()
  const { places, colors, sizes } = useMemo(createStars, [])
  useFrame(({ camera }) => group.current.position.copy(camera.position), 0)
  return <group ref={group}>
    <mesh renderOrder={-100}>
      <sphereGeometry args={[sky.radius, ...sky.segments]}/>
      <shaderMaterial side={BackSide} depthWrite={false} vertexShader={skyVertex} fragmentShader={skyFragment}/>
    </mesh>
    <points frustumCulled={false} renderOrder={-90}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[places, 3]}/>
        <bufferAttribute attach="attributes-tint" args={[colors, 3]}/>
        <bufferAttribute attach="attributes-size" args={[sizes, 1]}/>
      </bufferGeometry>
      <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} vertexShader={starVertex} fragmentShader={starFragment}/>
    </points>
  </group>
}
