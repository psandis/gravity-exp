// What the steel of the rocket reflects: the sky, the ground and the Sun of this world.
// Without this the steel would look black.
//
// Used by: RocketScene.jsx. Values: "reflections" in config/rocket/look.json.

import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry } from 'three'
import look from '../../../config/rocket/look.json'
import vertexShader from './shaders/reflections.vert.glsl?raw'
import fragmentShader from './shaders/reflections.frag.glsl?raw'

const settings = look.reflections

/** Colour of the daytime sky, from how strongly the air and the dust scatter each colour. */
function getSkyColor({ place, density }) {
  const { sky, air } = place
  if (!sky || density < settings.thickAirDensity) return new Color(...settings.spaceColor)
  const scattered = [0, 1, 2].map(i => sky.rayleigh[i] * air.scaleHeightKm + sky.haze[i] * sky.hazeHeightKm)
  const strongest = Math.max(...scattered)
  return new Color(...scattered.map(value => settings.skyMin + settings.skyRange * value / strongest))
}

export default function SteelReflections({ world, sun }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const material = new ShaderMaterial({
      side: BackSide,
      uniforms: {
        sky: { value: getSkyColor(world) },
        ground: { value: new Color(world.place.colors[0]).multiplyScalar(settings.groundDim) },
        sun: { value: sun }
      },
      vertexShader,
      fragmentShader
    })
    const sphere = new Mesh(new SphereGeometry(10, 48, 32), material)
    const surroundings = new Scene().add(sphere)
    const generator = new PMREMGenerator(gl)
    const reflections = generator.fromScene(surroundings, settings.blur)
    scene.environment = reflections.texture
    return () => {
      scene.environment = null
      reflections.dispose()
      generator.dispose()
      material.dispose()
      sphere.geometry.dispose()
    }
  }, [gl, scene, world, sun])
  return null
}
