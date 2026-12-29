// The flame of the engines and the light it throws on the pad and the smoke.
// In thin air the flame opens into a wide and faint fan.
//
// Used by: RocketScene.jsx. Values: "flame" and "engineLight" in config/rocket/look.json.

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, DoubleSide } from 'three'
import look from '../../../config/rocket/look.json'
import ShaderSurface from './ShaderSurface'
import vertexShader from './shaders/flame.vert.glsl?raw'
import fragmentShader from './shaders/flame.frag.glsl?raw'

const { flame: settings, engineLight } = look

function FlameLayer({ layer, sceneState }) {
  const mesh = useRef()
  const uniforms = useMemo(() => ({
    time: { value: 0 },
    groundY: { value: 0 },
    power: { value: 0 },
    thinning: { value: 1 },
    spread: { value: 0 },
    flameLength: { value: layer.length },
    width: { value: 1 },
    diamonds: { value: layer.diamonds },
    hot: { value: new Color(...layer.hot) },
    cool: { value: new Color(...layer.cool) }
  }), [layer])

  useFrame(({ clock }) => {
    const { power, air, booster } = sceneState.flame
    const vacuum = 1 - air
    const engineRadius = booster ? settings.boosterRadiusM : settings.shipRadiusM
    const lengthShare = booster ? 1 : settings.shipLengthShare
    mesh.current.visible = power > 0
    uniforms.groundY.value = sceneState.padPosition.y
    uniforms.time.value = clock.elapsedTime
    uniforms.power.value = power * layer.power
    uniforms.spread.value = layer.spread + vacuum ** 2 * layer.open
    uniforms.thinning.value = 1 - vacuum * layer.dim
    uniforms.flameLength.value = layer.length * lengthShare * (1 + vacuum * settings.vacuumLengthening) * (0.55 + 0.45 * power)
    uniforms.width.value = engineRadius * layer.width
  })

  return <mesh ref={mesh} frustumCulled={false} renderOrder={5}>
    <cylinderGeometry args={[1, 1, 1, 48, 48, true]}/>
    <ShaderSurface transparent depthWrite={false} side={DoubleSide} blending={AdditiveBlending}
      {...{ uniforms, vertexShader, fragmentShader }}/>
  </mesh>
}

export default function Flame({ sceneState }) {
  const light = useRef()
  useFrame(() => {
    const { power, air } = sceneState.flame
    const brightness = engineLight.inVacuum + (1 - engineLight.inVacuum) * air
    light.current.intensity = engineLight.intensity * power * brightness
  })
  return <>
    {settings.layers.map((layer, index) => <FlameLayer key={index} layer={layer} sceneState={sceneState}/>)}
    <pointLight ref={light} position-y={-engineLight.belowM} color={engineLight.color} distance={engineLight.reachM} decay={2}/>
  </>
}
