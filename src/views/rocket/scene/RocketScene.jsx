// The 3D scene of a launch. It moves the flight forward on every frame and places
// the rocket, the pad and the light. The camera is in FlightCamera.jsx.
//
// The rocket always stays at the middle of the scene, and the world moves instead.
// Otherwise the numbers would become too large for the graphics card far from the pad.
// Directions: X = east, Y = straight up from the ground, Z = south. Lengths are metres.
//
// Used by: RocketLab.jsx. Values: config/rocket/look.json.

import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Matrix3, Vector2, Vector3 } from 'three'
import look from '../../../config/rocket/look.json'
import rules from '../../../config/rocket/flight.json'
import { airAt } from '../../../physics/flight'
import { clamp, degreesToRadians } from '../../../physics/formulas'
import WorldView from './WorldView'
import FlightCamera from './FlightCamera'
import FlightPath from './FlightPath'
import LaunchPad from './LaunchPad'
import Flame from './Flame'
import Smoke from './Smoke'
import SteelReflections from './SteelReflections'
import { Booster, BOOSTER_LENGTH, Ship, SHIP_LENGTH, useStarshipParts } from './Starship'

const PAD_HEIGHT = look.pad.riseM

/** Direction of the Sun at the launch pad when the flight starts. */
const sunAtPad = (() => {
  const elevation = degreesToRadians(look.sun.elevationDeg)
  const turn = degreesToRadians(look.sun.turnDeg)
  return new Vector3(
    -Math.cos(elevation) * Math.sin(turn) * look.sun.eastShare,
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(turn)
  ).normalize()
})()

/** Values the parts of the scene share. They change on every frame, so they are not React state. */
export function createSceneState() {
  return {
    secondsMoved: 0,                     // flight time that passed on this frame
    sun: sunAtPad.clone(),               // direction of the Sun at the rocket
    rocketPlace: { x: 0, y: PAD_HEIGHT },// metres from the pad along the ground, and above the ground
    rocketAngle: Math.PI / 2,
    rocketMiddle: 0,                     // middle of the visible rocket, metres from the bottom of the stack
    onlyShip: false,
    isRocketInPicture: true,
    isRocketBehindWorld: false,          // only in the space view
    padPosition: new Vector2(),
    flame: { power: 0, air: 1, booster: true },
    cameraUp: new Vector3(0, 1, 0),
    cameraHeight: 100,
    cameraGround: new Vector2(),
    toWorld: new Matrix3(),
    resetView: () => {}
  }
}

export default function RocketScene({ flight, launchClock, sceneState, view, launchNumber }) {
  const { world, settings } = flight
  const { scene } = useThree()
  const parts = useStarshipParts()
  const hasBooster = settings.vehicle === 'stack'
  const rocket = useRef()
  const attachedBooster = useRef()
  const looseBooster = useRef()
  const flameHolder = useRef()
  const pad = useRef()
  const sunLight = useRef()
  const skyLight = useRef()

  function updateFlame(separated) {
    const { flame } = sceneState
    const { lowestPower } = look.flame
    if (launchClock.phase === 'countdown') {
      flame.power = clamp(1 - launchClock.countdown / rules.time.ignitionBeforeLiftoffS, 0, 1)
    } else {
      flame.power = launchClock.enginesLit ? lowestPower + (1 - lowestPower) * Math.min(1, flight.throttle) : 0
    }
    flame.air = Math.min(1, airAt(world, flight.height).pressure / rules.constants.seaLevelPressurePa)
    flame.booster = hasBooster && !separated
  }

  /** The Sun stays still among the stars, so it moves in the sky when the rocket flies around the world. */
  function updateSun(upX, upY) {
    sceneState.sun.set(
      upY * sunAtPad.x - upX * sunAtPad.y,
      upX * sunAtPad.x + upY * sunAtPad.y,
      sunAtPad.z
    )
  }

  function updatePad() {
    const { radius } = world
    const back = -radius * Math.sin(flight.ground)
    const down = -flight.height - PAD_HEIGHT - 2 * radius * Math.sin(flight.ground / 2) ** 2
    const { visibleM } = look.pad
    pad.current.visible = view === 'pad' || Math.abs(back) < visibleM && flight.height < visibleM && Math.abs(flight.ground) < 1
    pad.current.position.set(back, down, 0)
    pad.current.rotation.z = flight.ground
    sceneState.padPosition.set(back, down)
    sceneState.rocketPlace.x = radius * flight.ground
    sceneState.rocketPlace.y = flight.height + PAD_HEIGHT
  }

  function updateRocket(separated) {
    // After staging the ship keeps its place in the model, and the booster disappears from below it.
    const bottom = separated ? BOOSTER_LENGTH : 0
    const length = separated || !hasBooster ? SHIP_LENGTH : BOOSTER_LENGTH + SHIP_LENGTH
    rocket.current.visible = flight.status !== 'fell'
    rocket.current.rotation.z = flight.angle - Math.PI / 2
    attachedBooster.current.visible = hasBooster && !separated
    flameHolder.current.position.y = bottom
    sceneState.rocketAngle = flight.angle
    sceneState.rocketMiddle = bottom + length / 2
    sceneState.onlyShip = separated || !hasBooster
  }

  /** The booster that has separated falls behind and turns around for the way back. */
  function updateLooseBooster(upX, upY) {
    const { booster } = flight
    const model = looseBooster.current
    model.visible = Boolean(booster) && !booster.down
    if (!booster) return
    const dx = booster.x - flight.x
    const dy = booster.y - flight.y
    const { turnDelayS, turnRate, maxTurn, visibleM } = look.booster
    const turned = clamp((flight.time - booster.time - turnDelayS) * turnRate, 0, maxTurn)
    model.position.set(upY * dx - upX * dy, upX * dx + upY * dy, 0)
    model.rotation.z = booster.angle - Math.PI / 2 + turned
    if (model.position.length() > visibleM) model.visible = false
  }

  function updateLight() {
    const { radius, place, scaleHeight } = world
    const height = Math.max(0, flight.height)
    // From high up the Sun is still seen after it has set on the ground.
    const horizon = -Math.sqrt(Math.max(0, 1 - (radius / (radius + height)) ** 2))
    const daylight = clamp((sceneState.sun.y - horizon) / look.sun.duskWidth, 0, 1)
    const isUnderClouds = place.clouds?.cover === 1 && height < place.clouds.heightKm * 1000
    // The shadows are drawn around the rocket, and in the launch pad view around the pad.
    const { target } = sunLight.current
    if (view === 'pad') target.position.set(sceneState.padPosition.x, sceneState.padPosition.y, 0)
    else target.position.set(0, 0, 0)
    target.updateMatrixWorld()
    sunLight.current.position.copy(sceneState.sun).multiplyScalar(look.sun.distanceM).add(target.position)
    sunLight.current.intensity = look.sun.intensity * daylight * (isUnderClouds ? look.sun.underClouds : 1)

    const { inSpace, withoutAir, atNight, reflectionMin, intensity } = look.skyLight
    const sky = place.sky ? inSpace + (1 - inSpace) * Math.exp(-height / scaleHeight) : withoutAir
    const dayOrNight = Math.max(daylight, atNight)
    skyLight.current.intensity = intensity * sky * dayOrNight
    scene.environmentIntensity = dayOrNight * (reflectionMin + (1 - reflectionMin) * sky)
  }

  // Runs first on every frame: -3 here, then the camera (-2), the world (-1) and the rest (0).
  useFrame((_, frameSeconds) => {
    sceneState.secondsMoved = launchClock.tick(Math.min(frameSeconds, look.render.slowestFrameS))
    const separated = flight.shipOn && hasBooster
    const upX = flight.x / flight.distance
    const upY = flight.y / flight.distance
    updateFlame(separated)
    updateSun(upX, upY)
    updatePad()
    updateRocket(separated)
    updateLooseBooster(upX, upY)
    updateLight()
  }, -3)

  const { halfWidthM, heightM, belowM, farM, size, bias, normalBias } = look.shadow
  return <>
    <FlightCamera {...{ flight, sceneState, view, rocket, launchNumber }}/>
    <WorldView key={world.id} world={world} sceneState={sceneState}/>
    <SteelReflections world={world} sun={sunAtPad}/>
    <directionalLight ref={sunLight} castShadow color={look.sun.color}
      shadow-mapSize={[size, size]} shadow-bias={bias} shadow-normalBias={normalBias}>
      <orthographicCamera attach="shadow-camera" args={[-halfWidthM, halfWidthM, heightM, -halfWidthM, belowM, farM]}/>
    </directionalLight>
    <hemisphereLight ref={skyLight} args={[look.skyLight.color, world.place.colors[0], look.skyLight.intensity]}/>

    <group ref={pad}>
      <LaunchPad hasTower={world.id === 'earth'} isFloating={world.place.ground === 'clouds'}/>
    </group>
    <group ref={rocket}>
      <group ref={attachedBooster}><Booster parts={parts}/></group>
      <group position-y={hasBooster ? BOOSTER_LENGTH : 0}><Ship parts={parts}/></group>
      <group ref={flameHolder}><Flame sceneState={sceneState}/></group>
    </group>
    <group ref={looseBooster} visible={false}><Booster parts={parts}/></group>
    <Smoke key={world.id + launchNumber} world={world} sceneState={sceneState}/>
    {view === 'space' && <FlightPath flight={flight} sceneState={sceneState}/>}
  </>
}
