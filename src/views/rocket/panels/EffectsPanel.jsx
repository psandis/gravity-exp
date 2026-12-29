// What gravity and air do to the rocket right now, and a small map of the path.

import planets from '../../../config/planets.json'
import look from '../../../config/rocket/look.json'
import rules from '../../../config/rocket/flight.json'
import allTexts from '../../../config/rocket/texts.json'
import { airAt, pathAhead, standardGravity } from '../../../physics/flight'
import { fillText, formatNumber, formatPressure } from '../../../format/numbers'
import { Rows } from './parts'

const texts = allTexts.effects
const { charts } = look
const { personKg, highG } = rules.display

/** Turns points into the drawing commands of an SVG line. */
function svgLine(points) {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(4)} ${y.toFixed(4)}`).join('')
}

/** Gravity against height. The dot shows where the rocket is. */
function GravityCurve({ flight }) {
  const { width, height, radii, points } = charts.curve
  const place = radiiUp => [radiiUp / radii * width, height - 4 - (height - 10) / (1 + radiiUp) ** 2]
  const line = svgLine(Array.from({ length: points }, (_, index) => place(index / (points - 1) * radii)))
  const [x, y] = place(Math.min(radii, Math.max(0, flight.height / flight.world.radius)))
  return <svg className="curve" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={texts.curve}>
    <path d={`${line}L${width} ${height}L0 ${height}Z`} fill={charts.curveFill}/>
    <path d={line} fill="none" stroke={charts.aheadColor} strokeWidth="1.5"/>
    <circle cx={x} cy={y} r="4.5" fill={charts.flownColor}/>
  </svg>
}

/** The world from above its pole, with the path flown and the path ahead. One unit is the radius of the world. */
function PathMap({ flight }) {
  const settings = charts.map
  const { radius } = flight.world
  const toMap = (x, y) => [x / radius, -y / radius]

  const ahead = []
  if (flight.height > look.path.showAheadAboveM && flight.status !== 'fell') {
    pathAhead(flight, (_, x, y) => ahead.push(toMap(x, y)), settings.points)
  }
  const skip = Math.ceil(flight.path.length / settings.flownPoints)
  const flown = flight.path.filter((_, index) => index % skip === 0).map(([x, y]) => toMap(x, y))
  const rocket = toMap(flight.x, flight.y)

  const furthest = Math.max(...[...ahead, rocket].flat().map(Math.abs)) * settings.margin
  const reach = Math.min(settings.maxRadii, Math.max(settings.minRadii, furthest))
  return <svg className="map" viewBox={`${-reach} ${-reach} ${2 * reach} ${2 * reach}`} role="img" aria-label={texts.map}>
    <circle r="1" fill={planets[flight.world.id].color} opacity=".55"/>
    <path d={svgLine(ahead)} fill="none" stroke={charts.aheadColor} strokeWidth={reach * 0.012} strokeDasharray={`${reach * 0.05} ${reach * 0.03}`}/>
    <path d={svgLine(flown)} fill="none" stroke={charts.flownColor} strokeWidth={reach * 0.018}/>
    <circle cx={rocket[0]} cy={rocket[1]} r={reach * 0.035} fill={charts.flownColor}/>
  </svg>
}

export default function EffectsPanel({ flight, isFlying }) {
  const { world, gravity } = flight
  const air = airAt(world, flight.height)
  const felt = isFlying ? flight.felt : world.gravity
  const kilograms = acceleration => fillText(texts.kilograms, { value: formatNumber(personKg * acceleration / standardGravity) })
  const canHear = air.density > rules.atmosphere.topDensity

  return <section className="rocketPanel effects" aria-label={texts.label}>
    <h3>{texts.gravity}</h3>
    <div className="headline">
      <strong>{fillText(texts.gravityValue, { value: formatNumber(gravity, 2) })}</strong>
      <span>{fillText(texts.ofGround, { value: formatNumber(gravity / world.gravity * 100, 1) })}</span>
    </div>
    <GravityCurve flight={flight}/>
    <Rows rows={[
      [fillText(texts.person, { kg: personKg }), kilograms(gravity)],
      [texts.onBoard, kilograms(felt), felt / standardGravity > highG ? 'warn' : undefined]
    ]}/>
    <h3>{texts.air}</h3>
    {world.density > 0 ? <Rows rows={[
      [texts.pressure, formatPressure(air.pressure)],
      [texts.drag, fillText(allTexts.telemetry.meganewtons, { value: formatNumber(flight.drag / 1e6, 2) })],
      [texts.dynamic, fillText(texts.kilopascals, { value: formatNumber(flight.dynamic / 1000, 1) })],
      [texts.sound, canHear ? fillText(texts.mach, { value: formatNumber(flight.mach, 1) }) : texts.silent]
    ]}/> : <p>{texts.noAir}</p>}
    {isFlying && <><h3>{texts.path}</h3><PathMap flight={flight}/></>}
  </section>
}
