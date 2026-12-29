// A surface drawn by our own shader files (folder shaders).
//
// The material is created here and not with <shaderMaterial>, because React Three Fiber
// copies the uniforms of <shaderMaterial>. Values changed on every frame would then
// never reach the graphics card.
//
// A new launch brings new uniforms. The material must then be made again, because the old one
// would go on showing the values of the previous launch and the picture would stand still.

import { useEffect, useMemo } from 'react'
import { ShaderMaterial } from 'three'

export default function ShaderSurface({ uniforms, vertexShader, fragmentShader, ...settings }) {
  const material = useMemo(
    () => new ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...settings }),
    [uniforms, vertexShader, fragmentShader] // the other settings never change
  )
  useEffect(() => () => material.dispose(), [material])
  return <primitive key={material.uuid} object={material} attach="material"/>
}
