// Surface of Earth. It has its own shader for oceans, night and air.
import { useMemo } from 'react'
import vertexShader from './shaders/earth.vert.glsl?raw'
import fragmentShader from './shaders/earth.frag.glsl?raw'

export default function Earth({ texture, brightness }) {
  const uniforms = useMemo(() => ({ surface: { value: texture }, ambient: { value: brightness } }), [texture, brightness])
  return <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}/>
}
