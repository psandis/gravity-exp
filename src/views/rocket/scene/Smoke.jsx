// Steam around the pad and the trail behind the rocket. On worlds without air the engines
// throw up dust instead: it flies far and falls straight back down.
//
// Every puff has its own place, speed and age. Places are metres from the pad,
// so the cloud stays behind when the rocket leaves.
//
// Used by: RocketScene.jsx. Values: "smoke" in config/rocket/look.json.

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color } from 'three'
import look from '../../../config/rocket/look.json'
import { airShare, clamp, degreesToRadians } from '../../../physics/formulas'
import ShaderSurface from './ShaderSurface'
import vertexShader from './shaders/smoke.vert.glsl?raw'
import fragmentShader from './shaders/smoke.frag.glsl?raw'

const { smoke: settings, render } = look
const { steam, dust, trail, maxPuffs } = settings
const LOWEST_PLACE = 2
const defines = { HEAT_FADE: settings.heatFade.toFixed(4), HEAT_STRENGTH: settings.heatStrength.toFixed(4) }

const randomBetween = ([low, high]) => low + Math.random() * (high - low)
const randomAround = width => (Math.random() - 0.5) * width

function createPuffs() {
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(maxPuffs * 3), 3)
  const appearance = new BufferAttribute(new Float32Array(maxPuffs * 3), 3)
  geometry.setAttribute('position', position)
  geometry.setAttribute('look', appearance)
  const list = Array.from({ length: maxPuffs }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    age: Infinity, life: 1, startSize: 0, endSize: 0,
    seed: Math.random()
  }))
  return { geometry, position, appearance, list, next: 0, waiting: 0 }
}

/** A puff that spreads along the ground from the pad. */
function startAtGround(puff, place, kind) {
  const direction = Math.random() * 2 * Math.PI
  const speed = kind.speed * (0.35 + Math.random())
  puff.x = place.x + Math.cos(direction) * settings.startRadiusM
  puff.y = 3 + Math.random() * 4
  puff.z = Math.sin(direction) * settings.startRadiusM
  puff.vx = Math.cos(direction) * speed
  // Most puffs stay low and a few rise high, so the cloud has no flat top.
  puff.vy = kind.rise * Math.random() ** 3
  puff.vz = Math.sin(direction) * speed
}

/** A puff in the trail, somewhere behind the engines. */
function startInTrail(puff, { rocketPlace, rocketAngle, flame }) {
  const behind = (flame.booster ? trail.behindBoosterM : trail.behindShipM) + Math.random() * trail.lengthM
  puff.x = rocketPlace.x - Math.cos(rocketAngle) * behind + randomAround(trail.widthM)
  puff.y = rocketPlace.y - Math.sin(rocketAngle) * behind
  puff.z = randomAround(trail.widthM)
  puff.vx = randomAround(trail.drift)
  puff.vy = randomAround(trail.drift)
  puff.vz = randomAround(trail.drift)
}

export default function Smoke({ world, sceneState }) {
  const points = useRef()
  const isAirless = world.density < settings.minAirDensity
  const kind = isAirless ? dust : steam
  const puffs = useMemo(createPuffs, [])
  const uniforms = useMemo(() => ({
    pixelsPerMetre: { value: 1 },
    glow: { value: 0 },
    tint: { value: new Color(isAirless ? world.place.colors[0] : steam.color) }
  }), [world, isAirless])

  function addPuffs(seconds) {
    const { flame, rocketPlace } = sceneState
    if (flame.power <= 0 || seconds <= 0) return
    const nearGround = Math.max(0, 1 - rocketPlace.y / kind.reachM)
    const airLeft = isAirless ? 0 : Math.min(1, world.density * airShare(rocketPlace.y, world.scaleHeight))
    puffs.waiting += settings.puffsPerSecond * nearGround * seconds
    puffs.waiting += Math.min(trail.perSecond * seconds, trail.maxPerFrame) * airLeft

    const count = Math.min(settings.maxPuffsPerFrame, Math.floor(puffs.waiting))
    puffs.waiting %= 1
    for (let i = 0; i < count; i++) {
      const puff = puffs.list[puffs.next]
      puffs.next = (puffs.next + 1) % maxPuffs
      const atGround = isAirless || Math.random() < nearGround
      const type = atGround ? kind : trail
      if (atGround) startAtGround(puff, rocketPlace, kind)
      else startInTrail(puff, sceneState)
      puff.age = 0
      puff.life = randomBetween(type.lifeS)
      puff.startSize = type.startSizeM
      puff.endSize = randomBetween(type.endSizeM)
    }
  }

  function movePuff(puff, seconds) {
    puff.age += seconds
    puff.x += puff.vx * seconds
    puff.y = Math.max(LOWEST_PLACE, puff.y + puff.vy * seconds)
    puff.z += puff.vz * seconds
    if (isAirless) {
      puff.vy -= world.gravity * seconds
      return
    }
    // Air stops the steam, and its heat lifts it slowly.
    const slowing = Math.exp(-seconds * steam.slowing)
    puff.vx *= slowing
    puff.vy = puff.vy * slowing + steam.lift * seconds
    puff.vz *= slowing
  }

  function drawPuff(puff, index) {
    if (puff.age > puff.life) return puffs.appearance.setXYZ(index, 0, 0, 0)
    const { rocketPlace } = sceneState
    const share = puff.age / puff.life
    const size = puff.startSize + (puff.endSize - puff.startSize) * Math.sqrt(share)
    const opacity = kind.opacity * (1 - share) ** 1.4 * Math.min(1, puff.age * 4)
    puffs.position.setXYZ(index, puff.x - rocketPlace.x, puff.y - rocketPlace.y, puff.z)
    puffs.appearance.setXYZ(index, size, opacity, puff.seed)
  }

  useFrame(({ camera, size }) => {
    const { rocketPlace, flame, secondsMoved } = sceneState
    const seconds = Math.min(secondsMoved, settings.longestStepS)
    addPuffs(seconds)
    puffs.list.forEach((puff, index) => {
      if (puff.age <= puff.life) movePuff(puff, seconds)
      drawPuff(puff, index)
    })
    puffs.position.needsUpdate = true
    puffs.appearance.needsUpdate = true

    points.current.visible = rocketPlace.y < settings.visibleHeightM && Math.abs(rocketPlace.x) < settings.visibleDistanceM
    const pixelRatio = clamp(window.devicePixelRatio, 1, render.maxPixelRatio)
    uniforms.pixelsPerMetre.value = size.height / Math.tan(degreesToRadians(camera.fov) / 2) / 2 * pixelRatio
    uniforms.glow.value = flame.power * Math.max(0, 1 - rocketPlace.y / settings.glowHeightM)
  })

  return <points ref={points} geometry={puffs.geometry} frustumCulled={false} renderOrder={4}>
    <ShaderSurface transparent depthWrite={false} defines={defines} {...{ uniforms, vertexShader, fragmentShader }}/>
  </points>
}
