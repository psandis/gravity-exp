// The 3D model of the rocket. It is built here from simple shapes, there is no model file.
// Lengths and engine counts come from config/rocket/vehicle.json, and the shapes and
// colours from "model" in config/rocket/look.json.
//
// Each stage stands with its bottom at y = 0. The heat shield is on the +X side of the ship.
// Used by: RocketScene.jsx.

import { useMemo } from 'react'
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  LatheGeometry, Matrix4, RepeatWrapping, Shape, SRGBColorSpace, TorusGeometry, Vector2
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import look from '../../../config/rocket/look.json'
import vehicle from '../../../config/rocket/vehicle.json'

const { model } = look
const { materials } = model
const RADIUS = vehicle.diameterM / 2
const FULL_CIRCLE = 2 * Math.PI
export const BOOSTER_LENGTH = vehicle.stages.booster.lengthM
export const SHIP_LENGTH = vehicle.stages.ship.lengthM

// ─── Helpers ───────────────────────────────────────────────────────────────

/** Random numbers that are the same every time, so the rocket always looks the same. */
function createRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function merge(shapes) {
  return mergeGeometries(shapes.map(shape => shape.index ? shape.toNonIndexed() : shape))
}

/** Turns a shape (first around Z, then X, then Y) and moves it to its place. */
function place(shape, [x, y, z], { turnY = 0, turnX = 0, turnZ = 0 } = {}) {
  return shape
    .applyMatrix4(new Matrix4().makeRotationZ(turnZ))
    .applyMatrix4(new Matrix4().makeRotationX(turnX))
    .applyMatrix4(new Matrix4().makeRotationY(turnY))
    .applyMatrix4(new Matrix4().makeTranslation(x, y, z))
}

/** A point on a circle around the rocket. */
function onCircle(angle, radius, y) {
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
}

// ─── Surfaces painted in code ──────────────────────────────────────────────

const TEXTURE_WIDTH = 1024
const TEXTURE_HEIGHT = 2048

function paintTexture(paint, isColor) {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  paint(canvas.getContext('2d'))
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  if (isColor) texture.colorSpace = SRGBColorSpace
  return texture
}

/** Steel rings with their welds, and frost where the cold tanks are. shade(0…1) gives a colour. */
function paintSteel(context, { rings, seed, frost }, shade) {
  const random = createRandom(seed)
  const ringHeight = TEXTURE_HEIGHT / rings
  for (let ring = 0; ring < rings; ring++) {
    const top = ring * ringHeight
    context.fillStyle = shade(0.36 + random() * 0.28)
    context.fillRect(0, top, TEXTURE_WIDTH, ringHeight)
    // Uneven streaks of rolled steel
    context.globalAlpha = 0.12
    for (let streak = 0; streak < 90; streak++) {
      context.fillStyle = shade(random())
      context.fillRect(random() * TEXTURE_WIDTH, top, 2 + random() * 22, ringHeight)
    }
    context.globalAlpha = 1
    // Weld between two rings, and the seam of the sheet
    context.fillStyle = shade(0.02)
    context.fillRect(0, top, TEXTURE_WIDTH, 2)
    context.fillStyle = shade(0.95)
    context.fillRect(0, top + 2, TEXTURE_WIDTH, 1.5)
    context.fillStyle = shade(0.12)
    context.fillRect(((ring * 0.37) % 1) * TEXTURE_WIDTH, top, 2, ringHeight)
  }
  for (const [from, to] of frost) {
    const top = TEXTURE_HEIGHT * (1 - to)
    const bottom = TEXTURE_HEIGHT * (1 - from)
    const gradient = context.createLinearGradient(0, top, 0, bottom)
    gradient.addColorStop(0, shade(1, 0))
    gradient.addColorStop(0.06, shade(1, 0.34))
    gradient.addColorStop(0.9, shade(1, 0.26))
    gradient.addColorStop(1, shade(1, 0))
    context.fillStyle = gradient
    context.fillRect(0, top, TEXTURE_WIDTH, bottom - top)
  }
}

function createSteel(settings) {
  const { color: [red, green, blue], contrast } = model.steel
  const colorShade = (x, alpha = 1) => `rgba(${red + contrast * x},${green + contrast * x},${blue + contrast * x},${alpha})`
  // Green is roughness and blue is metalness.
  const roughShade = (x, alpha = 1) => `rgba(0,${70 + 75 * x},235,${alpha})`
  const surface = paintTexture(context => paintSteel(context, settings, roughShade), false)
  return {
    map: paintTexture(context => paintSteel(context, settings, colorShade), true),
    roughnessMap: surface,
    metalnessMap: surface
  }
}

/** The black six-sided tiles of the heat shield. */
function createTiles() {
  const { size, shade, variation, seed } = model.tiles
  const random = createRandom(seed)
  const columnWidth = size * Math.sqrt(3)
  const rowHeight = size * 1.5
  return paintTexture(context => {
    context.fillStyle = '#050506'
    context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)
    for (let row = 0; row * rowHeight < TEXTURE_HEIGHT + size; row++) {
      for (let x = (row % 2) * columnWidth / 2; x < TEXTURE_WIDTH + size; x += columnWidth) {
        const newTile = random() > 0.985 ? 32 : 0
        const tone = shade + random() * variation + newTile
        context.fillStyle = `rgb(${tone},${tone},${tone + 2})`
        context.beginPath()
        for (let corner = 0; corner < 6; corner++) {
          const angle = corner * FULL_CIRCLE / 6
          context.lineTo(x + Math.sin(angle) * (size - 0.9), row * rowHeight + Math.cos(angle) * (size - 0.9))
        }
        context.fill()
      }
    }
  }, true)
}

// ─── Shapes ────────────────────────────────────────────────────────────────

/** Side view of the ship: a straight body and a pointed nose. "extra" makes it thicker, for the tiles. */
function shipOutline(extra) {
  const noseLength = SHIP_LENGTH - model.shipBodyM
  const curveRadius = (RADIUS ** 2 + noseLength ** 2) / (2 * RADIUS)
  const points = [new Vector2(RADIUS + extra, 0), new Vector2(RADIUS + extra, model.shipBodyM)]
  const noseWidth = y => Math.sqrt(curveRadius ** 2 - y ** 2) - (curveRadius - RADIUS)
  // The very tip is round, not sharp.
  const tipStart = 0.93
  const tipWidth = noseWidth(noseLength * tipStart)
  const steps = 60
  for (let step = 1; step <= steps; step++) {
    const share = step / steps
    const y = noseLength * share
    const width = share < tipStart ? noseWidth(y) : tipWidth * Math.sqrt(1 - ((share - tipStart) / (1 - tipStart)) ** 2)
    points.push(new Vector2(Math.max(0.02, width + extra * (1 - share / 2)), model.shipBodyM + y))
  }
  return points
}

function buildNozzle({ throatM, exitM, lengthM }) {
  const steps = 14
  const outline = Array.from({ length: steps + 1 }, (_, step) => {
    const share = step / steps
    return new Vector2(throatM + (exitM - throatM) * share ** 0.62, -lengthM * share)
  })
  return new LatheGeometry(outline, 20)
}

function buildFlap({ outlineM, thicknessM }) {
  const outline = new Shape(outlineM.map(([x, y]) => new Vector2(x, y)))
  return new ExtrudeGeometry(outline, {
    depth: thicknessM, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2
  }).translate(0, 0, -thicknessM / 2)
}

function buildGridFin() {
  const { widthM, lengthM, heightM, cells } = model.gridFin
  const bars = []
  for (let index = 0; index <= cells; index++) {
    const share = index / cells - 0.5
    const isEdge = index === 0 || index === cells
    const thickness = isEdge ? 0.3 : 0.09
    bars.push(new BoxGeometry(thickness, heightM, lengthM).translate(share * widthM, 0, 0))
    bars.push(new BoxGeometry(widthM, heightM, thickness).translate(0, 0, share * lengthM))
  }
  const grid = merge(bars).translate(0, 0, lengthM / 2 + RADIUS + 0.7)
  const axle = new CylinderGeometry(0.55, 0.55, 1.6, 12).rotateX(Math.PI / 2).translate(0, 0, RADIUS + 0.4)
  return merge([grid, axle])
}

function buildGridFins() {
  const { anglesDeg, fromTopM } = model.gridFin
  return merge(anglesDeg.map(angle =>
    buildGridFin().rotateY(angle * Math.PI / 180).translate(0, BOOSTER_LENGTH - fromTopM, 0)))
}

/** The open ring between the stages. The ship lights its engines through it. */
function buildHotStageRing() {
  const { heightM, struts } = model.hotStageRing
  const shapes = []
  for (let index = 0; index < struts; index++) {
    const angle = index / struts * FULL_CIRCLE
    const lean = index % 2 ? 0.3 : -0.3
    shapes.push(place(new CylinderGeometry(0.16, 0.16, heightM + 0.4, 6),
      onCircle(angle, RADIUS - 0.2, BOOSTER_LENGTH - heightM / 2),
      { turnX: Math.sin(angle) * lean, turnZ: Math.cos(angle) * lean }))
  }
  for (const y of [BOOSTER_LENGTH - heightM, BOOSTER_LENGTH - 0.15]) {
    shapes.push(new TorusGeometry(RADIUS - 0.15, 0.22, 8, 64).rotateX(Math.PI / 2).translate(0, y, 0))
  }
  return merge(shapes)
}

/** The round end of the tank, seen through the ring. */
function buildDome() {
  const steps = 11
  const bottom = BOOSTER_LENGTH - model.hotStageRing.heightM - 0.2
  const outline = Array.from({ length: steps + 1 }, (_, step) => {
    const angle = step / steps * Math.PI / 2
    return new Vector2((RADIUS - 0.4) * Math.cos(angle) + 0.01, bottom + 1.9 * Math.sin(angle))
  })
  return new LatheGeometry(outline, 48)
}

function buildBoosterNozzles() {
  const nozzles = []
  for (const { count, radiusM, turn } of model.boosterEngineRings) {
    for (let index = 0; index < count; index++) {
      const angle = (index / count + turn) * FULL_CIRCLE
      nozzles.push(buildNozzle(model.nozzle).translate(...onCircle(angle, radiusM, 0.65)))
    }
  }
  return merge(nozzles)
}

function buildShipNozzles() {
  const nozzles = []
  for (let index = 0; index < 3; index++) {
    const angle = index / 3 * FULL_CIRCLE
    nozzles.push(buildNozzle(model.nozzle).translate(...onCircle(angle, model.shipNozzleRadiusM, 1.4)))
    nozzles.push(buildNozzle(model.vacuumNozzle).translate(...onCircle(angle + FULL_CIRCLE / 6, model.shipVacuumNozzleRadiusM, 1.5)))
  }
  return merge(nozzles)
}

/** Long covers on the side of the booster, for tanks and pipes. */
function buildChines() {
  const { anglesRad, sizeM, heightM } = model.chines
  const shapes = anglesRad.map(angle =>
    place(new BoxGeometry(...sizeM), onCircle(angle, RADIUS + 0.25, heightM), { turnY: -angle }))
  const pipeAngle = 4.7
  shapes.push(place(new BoxGeometry(0.5, BOOSTER_LENGTH - 8, 1),
    onCircle(pipeAngle, RADIUS + 0.15, BOOSTER_LENGTH / 2), { turnY: -pipeAngle }))
  return merge(shapes)
}

/** Two flaps at the bottom and two at the nose. The upper ones are turned away from the heat shield. */
function buildFlaps() {
  const { aftFlap, foreFlap, shipBodyM } = model
  const foreX = -RADIUS * 0.31
  const foreY = shipBodyM + foreFlap.aboveBodyM
  const foreZ = RADIUS * 0.86
  const shapes = [
    place(buildFlap(aftFlap), [0, aftFlap.heightM, RADIUS - 0.2], { turnY: -Math.PI / 2 }),
    place(buildFlap(aftFlap), [0, aftFlap.heightM, -RADIUS + 0.2], { turnY: Math.PI / 2 }),
    place(buildFlap(foreFlap), [foreX, foreY, foreZ], { turnY: -Math.PI / 2 - foreFlap.turnRad, turnZ: foreFlap.leanRad }),
    place(buildFlap(foreFlap), [foreX, foreY, -foreZ], { turnY: Math.PI / 2 + foreFlap.turnRad, turnZ: foreFlap.leanRad })
  ]
  return merge(shapes)
}

/** Builds every part once. The attached and the separated booster use the same parts. */
export function useStarshipParts() {
  return useMemo(() => {
    const hull = new LatheGeometry(shipOutline(0), 96)
    // The tiles cover the half of the ship that faces the air on the way back.
    const shield = new LatheGeometry(shipOutline(0.07), 72, -Math.PI * 0.02, Math.PI * 1.04)
    for (const shape of [hull, shield]) {
      const { uv, position } = shape.attributes
      for (let index = 0; index < uv.count; index++) uv.setY(index, position.getY(index) / SHIP_LENGTH)
    }
    const bodyLength = BOOSTER_LENGTH - model.hotStageRing.heightM
    return {
      boosterSteel: createSteel(model.boosterSteel),
      shipSteel: createSteel(model.shipSteel),
      tiles: createTiles(),
      boosterBody: new CylinderGeometry(RADIUS, RADIUS, bodyLength, 96, 1, true).translate(0, bodyLength / 2, 0),
      dome: buildDome(),
      hotStageRing: buildHotStageRing(),
      gridFins: buildGridFins(),
      chines: buildChines(),
      boosterNozzles: buildBoosterNozzles(),
      hull,
      shield,
      flaps: buildFlaps(),
      shipNozzles: buildShipNozzles()
    }
  }, [])
}

// ─── The two stages ────────────────────────────────────────────────────────

function Steel({ textures }) {
  const { metalness, roughness, reflection } = model.steel
  return <meshStandardMaterial {...textures} metalness={metalness} roughness={roughness} envMapIntensity={reflection}/>
}

function EngineBay({ height }) {
  return <mesh position-y={height} rotation-x={Math.PI / 2}>
    <circleGeometry args={[RADIUS - 0.02, 64]}/>
    <meshStandardMaterial {...materials.bottom} side={DoubleSide}/>
  </mesh>
}

export function Booster({ parts }) {
  return <>
    <mesh geometry={parts.boosterBody} castShadow><Steel textures={parts.boosterSteel}/></mesh>
    <mesh geometry={parts.chines} castShadow><meshStandardMaterial {...materials.chines}/></mesh>
    <mesh geometry={parts.dome}><meshStandardMaterial {...materials.dome}/></mesh>
    <mesh geometry={parts.hotStageRing} castShadow><meshStandardMaterial {...materials.truss}/></mesh>
    <mesh geometry={parts.gridFins} castShadow><meshStandardMaterial {...materials.fins}/></mesh>
    <mesh geometry={parts.boosterNozzles}><meshStandardMaterial {...materials.nozzles} side={DoubleSide}/></mesh>
    <EngineBay height={0.6}/>
  </>
}

export function Ship({ parts }) {
  return <>
    <mesh geometry={parts.hull} castShadow><Steel textures={parts.shipSteel}/></mesh>
    <mesh geometry={parts.shield}><meshStandardMaterial map={parts.tiles} {...materials.tiles} side={DoubleSide}/></mesh>
    <mesh geometry={parts.flaps} castShadow><meshStandardMaterial {...materials.flaps}/></mesh>
    <mesh position={[-RADIUS + 0.02, model.shipBodyM - 2.6, 0]} rotation-y={Math.PI / 2}>
      <boxGeometry args={[7, 1.5, 0.16]}/>
      <meshStandardMaterial {...materials.payloadDoor}/>
    </mesh>
    <mesh geometry={parts.shipNozzles}><meshStandardMaterial {...materials.nozzles} side={DoubleSide}/></mesh>
    <EngineBay height={1.6}/>
  </>
}
