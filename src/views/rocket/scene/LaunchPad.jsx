// The launch pad: mount and deck everywhere, the catch tower and tanks only on Earth,
// and a floating platform on the giant planets, which have no ground.
//
// The origin is at the ground. The rocket stands on the mount, "riseM" above it.
// Used by: RocketScene.jsx. Values: "pad" in config/rocket/look.json.

import { useMemo } from 'react'
import { BoxGeometry, CylinderGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import look from '../../../config/rocket/look.json'

const settings = look.pad
const RISE = settings.riseM
const FULL_CIRCLE = 2 * Math.PI

/** Joins many shapes into one, which is much faster to draw. */
function merge(shapes) {
  return mergeGeometries(shapes.map(shape => shape.index ? shape.toNonIndexed() : shape))
}
function box([width, height, depth], [x, y, z]) {
  return new BoxGeometry(width, height, depth).translate(x, y, z)
}
/** A round beam between two points. */
function beam(from, to, radius) {
  const start = new Vector3(...from)
  const end = new Vector3(...to)
  const direction = end.clone().sub(start)
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize())
  const middle = start.add(end).multiplyScalar(0.5)
  return new CylinderGeometry(radius, radius, direction.length(), 6)
    .applyMatrix4(new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)))
}

function buildTower() {
  const { heightM, x, halfWidthM, bayM, armHeightM } = settings.tower
  const shapes = []
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [x + i * halfWidthM, k * halfWidthM])

  // Lattice: on each side of each bay a post, a cross beam and two diagonals.
  for (let y = 0; y < heightM; y += bayM) {
    corners.forEach(([x1, z1], index) => {
      const [x2, z2] = corners[(index + 1) % corners.length]
      const topMiddle = [(x1 + x2) / 2, y + bayM, (z1 + z2) / 2]
      shapes.push(
        beam([x1, y, z1], [x1, y + bayM, z1], 0.7),
        beam([x1, y + bayM, z1], [x2, y + bayM, z2], 0.35),
        beam([x1, y, z1], topMiddle, 0.25),
        beam(topMiddle, [x2, y, z2], 0.25)
      )
    })
  }
  // Roof and lightning rod
  shapes.push(box([13, 3, 13], [x, heightM + 1, 0]), beam([x, heightM, 0], [x, heightM + 14, 0], 0.35))

  // The two arms that catch the rocket, open for launch
  const armY = RISE + armHeightM
  for (const side of [-1, 1]) {
    shapes.push(
      box([30, 3.4, 1.6], [x + 17, armY, side * 13]),
      box([3, 5, 13], [x + 5, armY, side * 8]),
      box([30, 0.7, 1], [x + 17, armY + 3.6, side * 13])
    )
  }
  // Fuel arm of the ship
  shapes.push(box([9, 1.5, 3], [x + 9, armY + 8, 3]))
  return shapes
}

function buildTanks() {
  const { count, radiusM, heightM, x, z, gapM, rowGapM } = settings.tanks
  return Array.from({ length: count }, (_, index) => {
    const column = index % 3
    const row = Math.floor(index / 3)
    return new CylinderGeometry(radiusM, radiusM, heightM, 28)
      .translate(x - column * gapM, heightM / 2, z - row * rowGapM)
  })
}

function buildMount() {
  const { ringRadiusM, ringThicknessM, legs, legSpreadM } = settings.mount
  const ring = new TorusGeometry(ringRadiusM, ringThicknessM, 10, 48)
    .rotateX(Math.PI / 2).scale(1, 1.3, 1).translate(0, RISE - 2.4, 0)
  const shapes = [ring]
  for (let index = 0; index < legs; index++) {
    const angle = (index + 0.5) / legs * FULL_CIRCLE
    const foot = [Math.cos(angle) * legSpreadM, 0, Math.sin(angle) * legSpreadM]
    const top = [Math.cos(angle) * ringRadiusM, RISE - 3, Math.sin(angle) * ringRadiusM]
    shapes.push(beam(foot, top, 1.15))
  }
  return shapes
}

function buildDeck() {
  const { radiusM } = settings.deck
  return [new CylinderGeometry(radiusM, radiusM + 2, 1, 72).translate(0, 0.1, 0)]
}

function buildFloatingPlatform() {
  const { radiusM, thicknessM, floats } = settings.platform
  const shapes = [new CylinderGeometry(radiusM, radiusM - 12, thicknessM, 72).translate(0, -thicknessM / 2, 0)]
  for (let index = 0; index < floats; index++) {
    const angle = index / floats * FULL_CIRCLE
    shapes.push(new CylinderGeometry(9, 9, 24, 20).translate(Math.cos(angle) * (radiusM - 10), -10, Math.sin(angle) * (radiusM - 10)))
  }
  return shapes
}

export default function LaunchPad({ hasTower, isFloating }) {
  const shapes = useMemo(() => ({
    tower: hasTower ? merge([...buildTower(), ...buildTanks()]) : null,
    mount: merge(buildMount()),
    base: merge(isFloating ? buildFloatingPlatform() : buildDeck())
  }), [hasTower, isFloating])
  const { sizeM, opacity } = settings.groundShadow

  return <>
    {shapes.tower && <mesh geometry={shapes.tower} castShadow receiveShadow>
      <meshStandardMaterial color={settings.tower.color} metalness={0.55} roughness={0.55}/>
    </mesh>}
    <mesh geometry={shapes.mount} castShadow receiveShadow>
      <meshStandardMaterial color={settings.mount.color} metalness={0.6} roughness={0.6}/>
    </mesh>
    <mesh geometry={shapes.base} receiveShadow>
      <meshStandardMaterial color={isFloating ? settings.platform.color : settings.deck.color}
        metalness={isFloating ? 0.5 : 0} roughness={0.85}/>
    </mesh>
    {!isFloating && <mesh rotation-x={-Math.PI / 2} position-y={0.05} receiveShadow>
      <planeGeometry args={[sizeM, sizeM]}/>
      <shadowMaterial transparent opacity={opacity} depthWrite={false}/>
    </mesh>}
  </>
}
