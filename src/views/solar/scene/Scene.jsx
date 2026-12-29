// The 3D scene of the solar system. It moves the bodies on every frame and the camera when a body is chosen.
//
// focus.id: the chosen body, or null for the whole solar system.
// navigation.current(factor): zooms, for the buttons in HUD.jsx.
// labels.current[id]: the name of a body on the page. The scene keeps it on top of the body.
// Used by: ../SolarView.jsx. Numbers: config/solar/look.json.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MathUtils, Vector3 } from 'three'
import planets from '../../../config/planets.json'
import intro from '../../../config/solar/intro.json'
import look from '../../../config/solar/look.json'
import settings from '../../../config/solar/settings.json'
import { bodyIds } from '../../../physics/solar'
import { degreesToRadians, spinAngle } from '../../../physics/formulas'
import IntroCamera from '../intro/IntroCamera'
import CelestialBody from './CelestialBody'
import OrbitRing from './OrbitRing'
import Space from './Space'

const { camera: view, farBodies, light, orbitLine } = look
const LONGEST_STEP_S = 0.25 // after a pause of the browser the scene continues from where it was
const origin = new Vector3()
const up = new Vector3(0, 1, 0)
const lastIntroBody = intro.shots.at(-1).body
// Some people get dizzy from a flying camera and have turned movement off in their device.
const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches

const isParentOf = (parent, id) => planets[id].parent === parent

/** Where the camera stands, measured from the chosen body. The answer is written to `offset`. */
function placeCamera(offset, { id, system, size, halfFov, isNarrow }) {
  if (!id) {
    const { direction, radius } = view.overview
    return offset.set(...direction).setLength(radius / Math.sin(halfFov) * Math.max(1, size.height / size.width))
  }
  const { sceneRadius, viewDistance = 1, type } = planets[id]
  const target = system[id].display
  // The body fills this share of the picture.
  const share = Math.min(isNarrow ? view.bodyShare.narrow : view.bodyShare.wide, size.width / size.height * view.bodyShare.ofWidth)
  const distance = sceneRadius / Math.sin(Math.atan(Math.tan(halfFov) * share)) * viewDistance

  if (type === 'station') {
    // From outside, a little from the side, so that Earth is behind the station.
    const outwards = offset.subVectors(target, system[planets[id].parent].display).normalize()
    const sideways = up.clone().addScaledVector(outwards, -up.dot(outwards)).normalize()
    return outwards.addScaledVector(sideways, view.station.sideways).setLength(Math.max(view.station.nearest, distance))
  }
  // On the day side, a little to the side of the line to the Sun and a little above.
  if (id === 'sun') offset.set(...view.directionToSun)
  else offset.copy(target).negate()
  offset.applyAxisAngle(up, degreesToRadians(view.turnFromSunDeg)).normalize()
  offset.y += view.rise
  return offset.setLength(distance)
}

export default function Scene({ simulation, focus, speed, select, options, navigation, tooltip, labels, hasIntro, showIntroShot }) {
  const { camera, size } = useThree()
  const controls = useRef()
  const refs = useRef({})
  const isGliding = useRef(false)
  const closeUp = useRef(0) // see IntroCamera.jsx
  const id = hasIntro ? null : focus.id // the intro shows every body
  const { system } = simulation
  const scratch = useMemo(() => ({
    offset: new Vector3(), lastTarget: new Vector3(), moved: new Vector3(), projected: new Vector3(),
    goal: new Vector3(), isStarted: false
  }), [])

  useLayoutEffect(() => {
    if (hasIntro) {
      scratch.isStarted = true // after the intro the camera glides to the body
      return
    }
    const { width, height } = size
    const isNarrow = width < settings.narrowBelowPx
    // The picture is moved aside from the panel: to the right, or up on a phone.
    const right = id && !isNarrow ? Math.min(width * view.panelShift.share, view.panelShift.mostPx) : 0
    const lift = id && isNarrow ? height * view.narrowLift : 0
    camera.setViewOffset(width, height, -right, lift, width, height)

    const target = id ? system[id].display : origin
    placeCamera(scratch.offset, { id, system, size, halfFov: degreesToRadians(camera.fov / 2), isNarrow })
    const orbit = controls.current
    orbit.minDistance = id ? planets[id].sceneRadius * view.nearest.radii : view.nearest.overview
    orbit.maxDistance = Math.max(view.farthest.distance, scratch.offset.length() * view.farthest.times)
    scratch.lastTarget.copy(target)

    // The station moves too fast to glide to. The first picture is there at once, too.
    isGliding.current = scratch.isStarted && planets[id]?.type !== 'station'
    if (!isGliding.current) {
      orbit.target.copy(target)
      camera.position.copy(target).add(scratch.offset)
      orbit.update()
    }
    scratch.isStarted = true
    navigation.current = factor => {
      isGliding.current = false
      camera.position.sub(orbit.target).multiplyScalar(factor).add(orbit.target)
      orbit.update()
    }
    return () => { navigation.current = null }
  }, [camera, focus, id, navigation, scratch, size, system, hasIntro])

  /** Distances are compressed, so in a close-up far planets would look huge. They are made smaller. */
  function sizeOfBody(bodyId, target) {
    if (hasIntro) {
      const belongsToLastShot = bodyId === lastIntroBody || isParentOf(lastIntroBody, bodyId)
      return belongsToLastShot ? 1 : 1 - closeUp.current
    }
    const isNear = !id || bodyId === id || isParentOf(bodyId, id) || isParentOf(id, bodyId)
    return isNear ? 1 : MathUtils.smoothstep(camera.position.distanceTo(target), farBodies.smallAt, farBodies.fullSizeAt)
  }

  function moveBodies(target) {
    for (const bodyId of bodyIds) {
      const node = refs.current[bodyId]
      if (!node) continue
      node.position.copy(system[bodyId].display)
      node.scale.setScalar(Math.max(sizeOfBody(bodyId, target), farBodies.smallest))
      refs.current[bodyId + 'Spin'].rotation.y = spinAngle(planets[bodyId], simulation.days)
      const { parent } = planets[bodyId]
      if (parent) refs.current[bodyId + 'Ring']?.position.copy(system[parent].display)
    }
  }

  /** Follows the moving body, and glides to it after it has been chosen. */
  function moveCamera(target, seconds) {
    const orbit = controls.current
    scratch.moved.subVectors(target, scratch.lastTarget)
    camera.position.add(scratch.moved)
    orbit.target.add(scratch.moved)
    scratch.lastTarget.copy(target)
    if (isGliding.current) {
      const share = 1 - Math.exp(-view.glideSpeed * seconds)
      const goal = scratch.goal.copy(target).add(scratch.offset)
      camera.position.lerp(goal, share)
      orbit.target.lerp(target, share)
      const isThere = camera.position.distanceTo(goal) < view.arrivedWithin && orbit.target.distanceTo(target) < view.arrivedWithin
      if (isThere) {
        orbit.target.copy(target)
        camera.position.copy(goal)
        isGliding.current = false
      }
    }
    orbit.update()
    camera.updateMatrixWorld()
  }

  function moveLabels() {
    for (const bodyId of bodyIds) {
      const label = labels.current[bodyId]
      if (!label) continue
      const point = scratch.projected.copy(system[bodyId].display).project(camera) // -1…1 in the picture
      const x = Math.round((1 + point.x) * size.width / 2)
      const y = Math.round((1 - point.y) * size.height / 2)
      label.style.visibility = point.z > 1 || point.z < 0 ? 'hidden' : 'visible'
      label.style.transform = `translate(${x}px,${y}px)`
    }
  }

  useFrame((_, frameSeconds) => {
    if (!controls.current && !hasIntro) return
    const seconds = Math.min(frameSeconds, LONGEST_STEP_S)
    if (speed) simulation.advance(seconds * speed)
    const target = id ? system[id].display : origin
    moveBodies(target)
    if (hasIntro) return // IntroCamera moves the camera
    moveCamera(target, seconds)
    if (!id && options.labels) moveLabels()
    simulation.publish(seconds)
  })

  const hasOrbitLine = bodyId => options.orbits && bodyId !== 'sun' &&
    (!id || id === 'sun' || bodyId === id || isParentOf(id, bodyId))

  return <>
    {hasIntro
      ? <IntroCamera system={system} isStill={isStill} showShot={showIntroShot} closeUp={closeUp}/>
      : <OrbitControls ref={controls} enablePan={false} enableDamping dampingFactor={view.damping}
        onStart={() => { isGliding.current = false }}/>}
    <Space/>
    <ambientLight intensity={options.brightness}/>
    <hemisphereLight args={[light.sky.above, light.sky.below, light.sky.intensity]}/>
    <pointLight intensity={light.sun.intensity} decay={0} color={light.sun.color}/>
    {bodyIds.map(bodyId => <group key={bodyId}>
      {hasOrbitLine(bodyId) && <group ref={node => { refs.current[bodyId + 'Ring'] = node }}>
        <OrbitRing orbit={system[bodyId].orbit} radius={planets[bodyId].sceneOrbitRadius}
          drawnInS={hasIntro && !isStill ? intro.orbitsDrawnS : 0}
          opacity={options.opacity * (id ? orbitLine.closeUpOpacity : 1)}/>
      </group>}
      <CelestialBody id={bodyId} body={planets[bodyId]} brightness={options.brightness} {...{ refs, select, tooltip }}/>
    </group>)}
  </>
}
