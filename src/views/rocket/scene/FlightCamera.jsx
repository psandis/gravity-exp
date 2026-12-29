// The four cameras of the rocket view: follow, launch pad, on board and space.
// Dragging turns the camera, and the wheel or two fingers zoom.
//
// Used by: RocketScene.jsx. Values: "cameras" and "cameraControl" in config/rocket/look.json.

import { useEffect, useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import look from '../../../config/rocket/look.json'
import { clamp, degreesToRadians } from '../../../physics/formulas'
import { BOOSTER_LENGTH } from './Starship'

const { cameras, cameraControl, layout, render } = look
const PAD_HEIGHT = look.pad.riseM

/** Turn and zoom of every camera, before the user has moved them. */
function startAngles() {
  const angles = {}
  for (const [name, { yaw, pitch, zoom }] of Object.entries(cameras)) angles[name] = { yaw, pitch, zoom }
  return angles
}

/** Listens to the mouse and touch, and returns the current turn and zoom of the cameras. */
function useCameraDrag(view, sceneState) {
  const { gl } = useThree()
  const angles = useRef(null)
  angles.current ??= startAngles()

  useLayoutEffect(() => {
    sceneState.resetView = () => { angles.current[view] = startAngles()[view] }
  }, [sceneState, view])

  useEffect(() => {
    const canvas = gl.domElement
    const pointers = new Map()
    let fingerDistance = 0

    function zoomBy(factor) {
      const angle = angles.current[view]
      angle.zoom = clamp(angle.zoom * factor, cameraControl.minZoom, cameraControl.maxZoom)
    }
    function turnBy(dx, dy) {
      const angle = angles.current[view]
      const speed = view === 'onboard' ? cameraControl.onboardDragSpeed : cameraControl.dragSpeed
      angle.yaw -= dx * speed
      angle.pitch = clamp(angle.pitch + dy * speed, -cameraControl.maxPitch, cameraControl.maxPitch)
    }
    function pinch() {
      const [first, second] = [...pointers.values()]
      const distance = Math.hypot(first.x - second.x, first.y - second.y)
      if (fingerDistance) zoomBy(fingerDistance / distance)
      fingerDistance = distance
    }
    function onDown(event) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      canvas.setPointerCapture(event.pointerId)
      fingerDistance = 0
    }
    function onMove(event) {
      const last = pointers.get(event.pointerId)
      if (!last) return
      if (pointers.size === 1) turnBy(event.clientX - last.x, event.clientY - last.y)
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointers.size === 2) pinch()
    }
    function onUp(event) {
      pointers.delete(event.pointerId)
      fingerDistance = 0
    }
    function onWheel(event) {
      event.preventDefault()
      const { wheelMaxStep, wheelSpeed } = cameraControl
      zoomBy(Math.exp(clamp(event.deltaY, -wheelMaxStep, wheelMaxStep) * wheelSpeed))
    }

    const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp, wheel: onWheel }
    for (const [name, listener] of Object.entries(listeners)) canvas.addEventListener(name, listener, { passive: false })
    return () => {
      for (const [name, listener] of Object.entries(listeners)) canvas.removeEventListener(name, listener)
    }
  }, [gl, view])

  return angles
}

const aim = new Vector3()
const worldCenter = new Vector3()
const helper = new Vector3()
const rocketAt = new Vector3()

// Each camera sets its position and the point it looks at, and returns its lens:
// fov = width of the view in degrees, near = closest distance that is drawn,
// lowest = how close to the ground it may come, in metres (cameraControl.minHeightM when left out).

function placeChaseCamera({ camera, size, angle, flight, sceneState }) {
  const settings = cameras.chase
  // Higher up the camera looks more downwards. Otherwise only empty sky would be seen behind the rocket.
  const high = MathUtils.smoothstep(flight.height, settings.highPitchFromM, settings.highPitchToM)
  const pitch = clamp(angle.pitch + high * settings.highPitch, -cameraControl.maxPitch, cameraControl.maxPitch)
  const distance = (sceneState.onlyShip ? settings.distanceShipM : settings.distanceStackM)
    * angle.zoom * Math.max(1, size.height / size.width * settings.portraitFactor)
  camera.position.set(
    Math.sin(angle.yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(angle.yaw) * Math.cos(pitch)
  ).multiplyScalar(distance).add(aim)
  return { fov: settings.fov, near: Math.max(settings.nearMinM, distance * settings.nearShare) }
}

/**
 * Stands on the ground near the pad and never moves by itself: it does not turn or zoom after
 * the rocket, and the rocket flies out of the picture. Only the user can turn and zoom it.
 */
function placePadCamera({ camera, angle, flight, sceneState }) {
  const settings = cameras.pad
  // Directions at the pad. They differ from those at the rocket when it is far away.
  const cos = Math.cos(flight.ground)
  const sin = Math.sin(flight.ground)
  const fromPad = (target, east, up, south) => target.set(
    sceneState.padPosition.x + east * cos - up * sin,
    sceneState.padPosition.y + east * sin + up * cos,
    south
  )
  fromPad(camera.position, Math.sin(angle.yaw) * settings.distanceM, settings.heightM, Math.cos(angle.yaw) * settings.distanceM)
  fromPad(aim, 0, settings.aimHeightM + Math.tan(angle.pitch) * settings.distanceM, 0)
  camera.up.set(-sin, cos, 0)
  return { fov: Math.min(settings.fov * angle.zoom, settings.maxFov), near: settings.nearM }
}

/** Fixed to the back of the ship, looking down along it. The back is up when the rocket flies sideways. */
function placeOnboardCamera({ camera, angle, flight, rocket }) {
  const settings = cameras.onboard
  const shipBottom = flight.settings.vehicle === 'stack' ? BOOSTER_LENGTH : 0
  const height = shipBottom + settings.heightM
  const outward = settings.outwardRad + angle.pitch * settings.pitchShare
  rocket.current.updateMatrixWorld()
  camera.position.copy(rocket.current.localToWorld(helper.set(-settings.sideM, height, 0)))
  aim.copy(rocket.current.localToWorld(helper.set(
    -settings.sideM - Math.sin(outward) * settings.lookM,
    height - Math.cos(outward) * settings.lookM,
    Math.sin(angle.yaw) * Math.cos(outward) * settings.lookM
  )))
  camera.up.set(-1, 0, 0).applyQuaternion(rocket.current.quaternion)
  return { fov: settings.fov * clamp(angle.zoom, settings.minZoom, settings.maxZoom), near: settings.nearM }
}

/**
 * Stands in one place in space and shows the whole world, with north up. It never moves by itself:
 * the world turns and the rocket flies, and only the user can turn and zoom the camera.
 * The place is in config/rocket/worlds.json, "spaceCamera" of each world.
 */
function placeSpaceCamera({ camera, size, angle, flight }) {
  const settings = cameras.space
  const { radius, place } = flight.world
  const { distanceRadii, turnDeg, riseDeg } = place.spaceCamera
  const distance = distanceRadii * radius * angle.zoom * Math.max(1, size.height / size.width)
  const yaw = degreesToRadians(turnDeg) + angle.yaw
  const rise = clamp(degreesToRadians(riseDeg) + angle.pitch, degreesToRadians(settings.minRiseDeg), degreesToRadians(settings.maxRiseDeg))

  // The scene turns with the rocket. Turning it back keeps the camera still among the stars.
  const turn = Math.atan2(flight.x, flight.y)
  const fromCenter = (target, x, y, z) =>
    target.set(Math.cos(turn) * x - Math.sin(turn) * y, Math.sin(turn) * x + Math.cos(turn) * y, z).add(worldCenter)

  // It looks at the centre of the world. When the user zooms in, it looks at the place of the launch.
  const aimHeight = radius * (1 - Math.min(1, angle.zoom))
  fromCenter(aim, 0, aimHeight, 0)
  fromCenter(
    camera.position,
    Math.sin(yaw) * Math.cos(rise) * distance,
    Math.sin(rise) * distance + aimHeight,
    Math.cos(yaw) * Math.cos(rise) * distance
  )
  camera.up.set(0, 0, -1) // north
  return { fov: settings.fov, near: distance * settings.nearShare, lowest: settings.lowestRadii * radius }
}

const placeCamera = {
  chase: placeChaseCamera,
  pad: placePadCamera,
  onboard: placeOnboardCamera,
  space: placeSpaceCamera
}

export default function FlightCamera({ flight, sceneState, view, rocket, launchNumber }) {
  const angles = useCameraDrag(view, sceneState)
  const { id: worldId, radius, place } = flight.world

  // A new launch or another world always starts with the Space camera in its own place.
  useLayoutEffect(() => { angles.current.space = startAngles().space }, [angles, worldId, launchNumber])

  function keepAboveGround(camera, lowestHeight = cameraControl.minHeightM) {
    helper.copy(camera.position).sub(worldCenter)
    const lowest = radius + lowestHeight
    if (helper.length() < lowest) camera.position.copy(worldCenter).add(helper.setLength(lowest))
  }

  function shake(camera, time) {
    const { power, air } = sceneState.flame
    const strength = cameras[view].shakeM * power * (0.15 + 0.85 * air)
    camera.position.x += Math.sin(time * 61) * Math.sin(time * 13) * strength
    camera.position.y += Math.sin(time * 53 + 1) * Math.sin(time * 17) * strength
  }

  /** Moves the picture a little, so that the panels do not cover the rocket. */
  function makeRoomForPanels(camera, { width, height }) {
    const isNarrow = width < layout.narrowPx
    const shiftX = isNarrow ? 0 : -Math.min(width * layout.panelShift, layout.panelShiftMaxPx) * cameras[view].panelShare
    camera.setViewOffset(width, height, shiftX, isNarrow ? height * layout.narrowLift : 0, width, height)
  }

  /** Tells the world shader where the camera is. */
  function shareWithWorld(camera) {
    helper.copy(camera.position).sub(worldCenter)
    sceneState.cameraHeight = helper.length() - radius
    sceneState.cameraUp.copy(helper).normalize()
    const alongGround = radius * (flight.ground + Math.atan2(helper.x, helper.y))
    sceneState.cameraGround.set(alongGround / 1000, camera.position.z / 1000)

    // The directions up, east and south at the rocket, on the map of the world.
    const latitude = degreesToRadians(place.latitude)
    const longitude = degreesToRadians(place.longitude)
    const upAtPad = [Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), -Math.cos(latitude) * Math.sin(longitude)]
    const eastAtPad = [-Math.sin(longitude), 0, -Math.cos(longitude)]
    const cos = Math.cos(flight.ground)
    const sin = Math.sin(flight.ground)
    const up = upAtPad.map((value, i) => cos * value + sin * eastAtPad[i])
    const east = eastAtPad.map((value, i) => cos * value - sin * upAtPad[i])
    const south = [
      east[1] * up[2] - east[2] * up[1],
      east[2] * up[0] - east[0] * up[2],
      east[0] * up[1] - east[1] * up[0]
    ]
    sceneState.toWorld.set(
      east[0], up[0], south[0],
      east[1], up[1], south[1],
      east[2], up[2], south[2]
    )
  }

  useFrame(({ camera, size, clock }) => {
    worldCenter.set(0, -flight.distance - PAD_HEIGHT, 0)
    aim.set(Math.cos(flight.angle), Math.sin(flight.angle), 0).multiplyScalar(sceneState.rocketMiddle)
    rocketAt.copy(aim)
    camera.up.set(0, 1, 0)

    const lens = placeCamera[view]({ camera, size, angle: angles.current[view], flight, sceneState, rocket })
    keepAboveGround(camera, lens.lowest)
    shake(camera, clock.elapsedTime)
    camera.lookAt(aim)
    camera.fov = lens.fov
    camera.near = lens.near
    camera.far = Math.max(render.farMinM, radius * render.farRadii)
    makeRoomForPanels(camera, size) // also takes the new lens into use
    camera.updateMatrixWorld()
    helper.copy(rocketAt).project(camera)
    sceneState.isRocketInPicture = Math.abs(helper.x) < 1 && Math.abs(helper.y) < 1 && helper.z < 1
    shareWithWorld(camera)
  }, -2)

  return null
}
