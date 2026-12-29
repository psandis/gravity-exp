// Flies the camera through the shots of the intro. It only moves the camera: the bodies are
// where the simulation has them today.
//
// A shot stays near one body and circles it a little. Between two shots the camera flies a smooth
// curve that starts and ends with the speed of the shots, so it never stops or jerks.
//
// closeUp.current: 0 on the way, and grows to 1 on the way to the last body. The scene then makes the other
// planets small, because distances are compressed and they would look like they touch it.
//
// Used by: ../scene/Scene.jsx. Shots and times: config/solar/intro.json.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { Matrix4, Quaternion, Vector3 } from 'three'
import planets from '../../../config/planets.json'
import intro from '../../../config/solar/intro.json'
import { clamp, degreesToRadians, smoothCurve, smoothStep } from '../../../physics/formulas'

const { shots } = intro
const lastShot = shots.at(-1)
const up = new Vector3(0, 1, 0)
const SPEED_SAMPLE_S = 0.01 // how long a piece of a shot is used to measure its speed

export default function IntroCamera({ system, isStill, showShot, closeUp }) {
  const { camera, size } = useThree()
  const { active: isLoading } = useProgress()
  const clock = useRef({ time: isStill ? lastShot.startS : 0, waited: 0, shown: -1 })
  const scratch = useMemo(() => ({
    towardsSun: new Vector3(), side: new Vector3(),
    start: new Vector3(), end: new Vector3(), startSpeed: new Vector3(), endSpeed: new Vector3(),
    startTurn: new Quaternion(), endTurn: new Quaternion(), matrix: new Matrix4(), away: new Vector3()
  }), [])

  // The picture is lifted a little, to make room for the texts below the planet.
  useEffect(() => {
    const { width, height } = size
    camera.setViewOffset(width, height, 0, height * intro.pictureLift, width, height)
  }, [camera, size])

  /** Place of the camera in a shot. turnDeg is measured from the direction of the Sun, so the day side is seen. */
  function placeInShot(shot, time, target) {
    const share = (time - shot.startS) / (shot.endS - shot.startS)
    const value = name => shot.from[name] + (shot.to[name] - shot.from[name]) * share
    const { towardsSun, side } = scratch
    const body = system[shot.body].display
    if (shot.body === 'sun') towardsSun.set(0, 0, 1)
    else towardsSun.set(-body.x, 0, -body.z).normalize()
    side.crossVectors(up, towardsSun)
    const turn = degreesToRadians(value('turnDeg'))
    const rise = degreesToRadians(value('riseDeg'))
    const distance = value('distance') * Math.max(1, size.height / size.width * intro.portraitFactor)
    return target.copy(towardsSun).multiplyScalar(Math.cos(turn) * Math.cos(rise))
      .addScaledVector(side, Math.sin(turn) * Math.cos(rise))
      .addScaledVector(up, Math.sin(rise))
      .multiplyScalar(distance).add(body)
  }

  /** Speed of the camera in a shot, scene units in a second. */
  function speedInShot(shot, time, target) {
    placeInShot(shot, time, scratch.away)
    return placeInShot(shot, time + SPEED_SAMPLE_S, target).sub(scratch.away).divideScalar(SPEED_SAMPLE_S)
  }

  const lookAt = (from, shot, target) =>
    target.setFromRotationMatrix(scratch.matrix.lookAt(from, system[shot.body].display, up))

  /** The planets are in different places every day, so a straight way could go through one of them. */
  function keepAwayFromBodies() {
    for (const [id, { display }] of Object.entries(system)) {
      const nearest = planets[id].sceneRadius * intro.keepAwayRadii
      scratch.away.subVectors(camera.position, display)
      if (scratch.away.length() < nearest) camera.position.copy(display).add(scratch.away.setLength(nearest))
    }
  }

  function flyBetween(shot, next, time) {
    const { start, end, startSpeed, endSpeed, startTurn, endTurn } = scratch
    const seconds = next.startS - shot.endS
    const share = (time - shot.endS) / seconds
    speedInShot(shot, shot.endS, startSpeed)
    speedInShot(next, next.startS, endSpeed)
    placeInShot(shot, shot.endS, start)
    placeInShot(next, next.startS, end)
    for (const axis of ['x', 'y', 'z']) {
      camera.position[axis] = smoothCurve(start[axis], startSpeed[axis] * seconds, end[axis], endSpeed[axis] * seconds, share)
    }
    lookAt(start, shot, startTurn)
    lookAt(end, next, endTurn)
    camera.quaternion.slerpQuaternions(startTurn, endTurn, smoothStep(share))
  }

  useFrame((_, frameSeconds) => {
    const state = clock.current
    const seconds = Math.min(frameSeconds, 0.1)
    // The flight starts when the pictures of the planets are there, but does not wait for ever.
    state.waited += seconds
    const isReady = !isLoading || state.waited > intro.longestWaitS
    if (isReady && !isStill) state.time += seconds

    const { time } = state
    const index = clamp(shots.findLastIndex(shot => time >= shot.startS), 0, shots.length - 1)
    const shot = shots[index]
    const isTravelling = time > shot.endS && index < shots.length - 1
    if (isTravelling) flyBetween(shot, shots[index + 1], time)
    else {
      placeInShot(shot, time, camera.position)
      lookAt(camera.position, shot, camera.quaternion)
    }
    keepAwayFromBodies()
    const lastWayFrom = shots.at(-2).endS
    closeUp.current = clamp((time - lastWayFrom) / (lastShot.startS - lastWayFrom), 0, 1)
    camera.updateMatrixWorld()

    // Texts are told to React only when they change. No text is shown on the way.
    const shown = isTravelling ? null : index
    if (state.shown !== shown) {
      state.shown = shown
      showShot(shown)
    }
  })

  return null
}
