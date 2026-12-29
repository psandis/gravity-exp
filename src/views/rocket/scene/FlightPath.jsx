// Lines of the space view: the path already flown, the path ahead,
// a dot at the rocket and the name of the launch place.
//
// Used by: RocketScene.jsx. Values: "path" in config/rocket/look.json.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Vector2, Vector3 } from 'three'
import look from '../../../config/rocket/look.json'
import { pathAhead } from '../../../physics/flight'
import { isBehindBall } from '../../../physics/formulas'
import ShaderSurface from './ShaderSurface'
import pathVertexShader from './shaders/path.vert.glsl?raw'
import pathFragmentShader from './shaders/path.frag.glsl?raw'
import markerVertexShader from './shaders/marker.vert.glsl?raw'
import markerFragmentShader from './shaders/marker.frag.glsl?raw'

const { path: settings, pad } = look

// Points are stored in radii of the world, because metres would be too large for the graphics card.

/** Collects the flown path with addPoint(x, y). It is drawn as seen from the ground, so it starts from the pad. */
function flownPath(flight, addPoint) {
  const { rotation } = flight.world
  // A path away from the world is drawn as seen from the stars. Seen from the ground it would be a spiral.
  const turnRate = flight.status === 'escaped' ? 0 : rotation
  for (const [x, y, time] of flight.path) {
    const turn = turnRate * (flight.time - time)
    addPoint(Math.cos(turn) * x + Math.sin(turn) * y, Math.cos(turn) * y - Math.sin(turn) * x) // towards the east
  }
  addPoint(flight.x, flight.y)
}

/** Collects the path the rocket would follow without engines. */
function aheadPath(flight, addPoint, maxPoints) {
  const isOver = flight.status === 'grounded' || flight.status === 'fell'
  if (isOver || flight.height < settings.showAheadAboveM) return
  pathAhead(flight, (_, x, y) => addPoint(x, y), maxPoints)
}

/** Empty ribbon for the shader path.vert.glsl: two corners for every point. */
function createRibbon(maxPoints) {
  const geometry = new BufferGeometry()
  const corners = maxPoints * 2
  for (const name of ['position', 'before', 'after']) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(corners * 3), 3))
  }
  geometry.setAttribute('order', new BufferAttribute(Float32Array.from({ length: corners }, (_, i) => Math.floor(i / 2)), 1))
  geometry.setAttribute('side', new BufferAttribute(Float32Array.from({ length: corners }, (_, i) => i % 2 ? 1 : -1), 1))
  const triangles = []
  for (let i = 0; i < corners - 2; i += 2) triangles.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  geometry.setIndex(triangles)
  return geometry
}

function writeRibbon(geometry, points) {
  const { position, before, after } = geometry.attributes
  points.forEach(([x, y], i) => {
    const previous = points[Math.max(0, i - 1)]
    const next = points[Math.min(points.length - 1, i + 1)]
    for (const corner of [2 * i, 2 * i + 1]) {
      position.setXYZ(corner, x, y, 0)
      before.setXYZ(corner, previous[0], previous[1], 0)
      after.setXYZ(corner, next[0], next[1], 0)
    }
  })
  for (const attribute of [position, before, after]) attribute.needsUpdate = true
  geometry.setDrawRange(0, Math.max(0, points.length - 1) * 6)
}

function PathLine({ flight, color, opacity, widthPx, maxPoints, dashed = false, collectPoints }) {
  const line = useRef()
  const { geometry, uniforms } = useMemo(() => {
    const geometry = createRibbon(maxPoints)
    const uniforms = {
      center: { value: new Vector3() },
      radius: { value: 1 },
      screenSize: { value: new Vector2(1, 1) },
      width: { value: widthPx },
      color: { value: new Color(color) },
      opacity: { value: opacity },
      dashed: { value: dashed ? 1 : 0 }
    }
    return { geometry, uniforms }
  }, [maxPoints, color, opacity, widthPx, dashed])
  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame(({ size }) => {
    const { radius } = flight.world
    const upX = flight.x / flight.distance
    const upY = flight.y / flight.distance
    const centerY = -flight.distance - pad.riseM

    // Turns the path, which is seen from the stars, into the directions of the scene.
    line.current.matrix.set(
      upY * radius, -upX * radius, 0, 0,
      upX * radius, upY * radius, 0, centerY,
      0, 0, radius, 0,
      0, 0, 0, 1
    )
    line.current.matrixWorldNeedsUpdate = true
    uniforms.center.value.set(0, centerY, 0)
    uniforms.radius.value = radius
    uniforms.screenSize.value.set(size.width, size.height)

    const points = []
    collectPoints(flight, (x, y) => points.push([x / radius, y / radius]), maxPoints)
    writeRibbon(geometry, points.slice(-maxPoints))
  })

  return <mesh ref={line} geometry={geometry} matrixAutoUpdate={false} frustumCulled={false} renderOrder={8}>
    <ShaderSurface transparent depthTest={false} depthWrite={false} side={DoubleSide} uniforms={uniforms}
      vertexShader={pathVertexShader} fragmentShader={pathFragmentShader}/>
  </mesh>
}

/** The launch place with its name. It turns with the world and is hidden on the far side. */
function LaunchPlace({ flight, sceneState }) {
  const group = useRef()
  const label = useRef()
  const uniforms = useMemo(() => ({
    markerSize: { value: settings.placeMarkerPx },
    color: { value: new Color(settings.placeColor) }
  }), [])

  useFrame(({ camera }) => {
    const { x, y } = sceneState.padPosition
    const { radius } = flight.world
    const centerY = -flight.distance - pad.riseM
    group.current.position.set(x, y, 0)
    // The place is in sight when the camera is above its horizon.
    const towardsCamera = x * camera.position.x + (y - centerY) * (camera.position.y - centerY)
    const isInSight = towardsCamera > radius ** 2
    group.current.visible = isInSight
    if (label.current) label.current.style.visibility = isInSight ? 'visible' : 'hidden'
  })

  return <group ref={group}>
    <Marker uniforms={uniforms}/>
    <Html ref={label} className="placeLabel" zIndexRange={[1, 0]}>{flight.world.place.place}</Html>
  </group>
}

function Marker({ uniforms }) {
  return <points frustumCulled={false} renderOrder={9}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[new Float32Array(3), 3]}/>
    </bufferGeometry>
    <ShaderSurface transparent depthTest={false} depthWrite={false} uniforms={uniforms}
      vertexShader={markerVertexShader} fragmentShader={markerFragmentShader}/>
  </points>
}

/** The dot at the rocket. It is hidden while the rocket is behind the world. */
function RocketMarker({ flight, sceneState }) {
  const group = useRef()
  const { rocket, center } = useMemo(() => ({ rocket: new Vector3(), center: new Vector3() }), [])
  const uniforms = useMemo(() => ({
    markerSize: { value: settings.markerPx },
    color: { value: new Color(settings.flown.color) }
  }), [])
  useFrame(({ camera }) => {
    center.set(0, -flight.distance - pad.riseM, 0)
    sceneState.isRocketBehindWorld = isBehindBall(camera.position, rocket, center, flight.world.radius)
    group.current.visible = !sceneState.isRocketBehindWorld
  })
  useEffect(() => () => { sceneState.isRocketBehindWorld = false }, [sceneState])

  return <group ref={group}><Marker uniforms={uniforms}/></group>
}

export default function FlightPath({ flight, sceneState }) {
  return <>
    <PathLine flight={flight} {...settings.flown} collectPoints={flownPath}/>
    <PathLine flight={flight} {...settings.ahead} collectPoints={aheadPath} dashed/>
    <LaunchPlace flight={flight} sceneState={sceneState}/>
    <RocketMarker flight={flight} sceneState={sceneState}/>
  </>
}
