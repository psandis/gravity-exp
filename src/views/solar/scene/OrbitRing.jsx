// The orbit of one body as a line. In the intro the line is drawn little by little.

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import look from '../../../config/solar/look.json'
import { FULL_CIRCLE, clamp } from '../../../physics/formulas'

const { points, color } = look.orbitLine

/** drawnInS: seconds to draw the whole line, 0 = the line is there at once. */
export default function OrbitRing({ orbit, radius, opacity, drawnInS }) {
  const geometry = useRef()
  const drawnFor = useRef(0)
  const vertices = useMemo(() => {
    const coordinates = new Float32Array((points + 1) * 3) // the last point is the first one again
    const point = new Vector3()
    for (let i = 0; i <= points; i++) {
      orbit.pointAt(FULL_CIRCLE * i / points, point).multiplyScalar(radius / orbit.axisKm).toArray(coordinates, i * 3)
    }
    return coordinates
  }, [orbit, radius])

  useFrame((_, seconds) => {
    drawnFor.current += seconds
    const share = drawnInS ? clamp(drawnFor.current / drawnInS, 0, 1) : 1
    geometry.current.setDrawRange(0, Math.ceil(share * points) + 1)
  })

  return <line frustumCulled={false}>
    <bufferGeometry ref={geometry}>
      <bufferAttribute attach="attributes-position" args={[vertices, 3]}/>
    </bufferGeometry>
    <lineBasicMaterial transparent depthWrite={false} color={color} opacity={opacity}/>
  </line>
}
