// Movement of the Sun, planets, Moon and space station.
//
// Start positions come from the orbit tables in config/orbits.json. After that every body
// pulls every other body with its gravity, and the positions are calculated step by step.
// Used by: App.jsx (creates the simulation) and views/solar/scene.

import { Vector3 } from 'three'
import bodies from '../config/planets.json' with { type: 'json' }
import orbits from '../config/orbits.json' with { type: 'json' }
import {
  FULL_CIRCLE, SECONDS_PER_DAY, daysSinceEpoch, daysToMilliseconds, degreesToRadians,
  orbitElementsOnDay, solveKepler, speedFromPeriod
} from './formulas.js'

const gravityParameters = orbits.gravityKm3S2
export const ASTRONOMICAL_UNIT_KM = orbits.astronomicalUnitKm

// Bodies heavy enough to pull others. The space station is left out: it only follows Earth.
const heavyBodyIds = Object.keys(gravityParameters)
export const bodyIds = [...heavyBodyIds, 'iss']

/** Speed of the space station around Earth, in km/s. */
export const stationSpeed = speedFromPeriod(
  orbits.simplified.iss.semiMajorAxisKm,
  bodies.iss.orbitalPeriodDays * SECONDS_PER_DAY
)

/** Size, shape and direction of an orbit on a given day. */
function getOrbitElements(id, days) {
  const planet = orbits.planets[id]
  if (planet) {
    const [axisAu, eccentricity, inclination, longitude, perihelion, node] =
      orbitElementsOnDay(planet.atEpoch, planet.perCentury, days)
    return { axisKm: axisAu * ASTRONOMICAL_UNIT_KM, eccentricity, inclination, longitude, perihelion, node }
  }
  // Moon, Pluto and the station have simpler orbits. The station is an example, not live tracking.
  const orbit = orbits.simplified[id]
  const degreesPerDay = orbit.degreesPerDay ?? 360 / bodies[id].orbitalPeriodDays
  return {
    axisKm: orbit.semiMajorAxisKm,
    eccentricity: orbit.eccentricity,
    inclination: orbit.inclinationDeg,
    longitude: orbit.meanLongitudeDeg + degreesPerDay * days,
    perihelion: orbit.perihelionLongitudeDeg,
    node: orbit.ascendingNodeDeg
  }
}

/** Builds the orbit of one body: its ellipse in space, and where the body is on it. */
function createOrbit(id, days) {
  const { axisKm, eccentricity, inclination, longitude, perihelion, node } = getOrbitElements(id, days)
  const nodeAngle = degreesToRadians(node)
  const tilt = degreesToRadians(inclination)
  const perihelionAngle = degreesToRadians(perihelion - node)
  const cosNode = Math.cos(nodeAngle), sinNode = Math.sin(nodeAngle)
  const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt)
  const cosPeri = Math.cos(perihelionAngle), sinPeri = Math.sin(perihelionAngle)

  // The two axes of the ellipse, turned so that Y points up in the 3D scene.
  const longAxis = new Vector3(
    cosNode * cosPeri - sinNode * sinPeri * cosTilt,
    sinPeri * sinTilt,
    -sinNode * cosPeri - cosNode * sinPeri * cosTilt
  )
  const shortAxis = new Vector3(
    -cosNode * sinPeri - sinNode * cosPeri * cosTilt,
    cosPeri * sinTilt,
    sinNode * sinPeri - cosNode * cosPeri * cosTilt
  )
  const flattening = Math.sqrt(1 - eccentricity ** 2)

  /** Writes the point at an angle of the ellipse into `target` and returns it. */
  function pointAt(angle, target) {
    return target.copy(longAxis).multiplyScalar(axisKm * (Math.cos(angle) - eccentricity))
      .addScaledVector(shortAxis, axisKm * flattening * Math.sin(angle))
  }

  const meanAnomaly = degreesToRadians(longitude - perihelion) % FULL_CIRCLE
  const angle = solveKepler(meanAnomaly, eccentricity, orbits.keplerRounds)

  // Both bodies pull each other. The Earth entry of the table means Earth and Moon together.
  const parentId = bodies[id].parent || 'sun'
  const ownGravity = id === 'earth' ? gravityParameters.earth + gravityParameters.moon : gravityParameters[id] || 0
  const pull = gravityParameters[parentId] + ownGravity
  const velocity = longAxis.clone().multiplyScalar(-Math.sin(angle))
    .addScaledVector(shortAxis, flattening * Math.cos(angle))
    .multiplyScalar(Math.sqrt(pull / axisKm) / (1 - eccentricity * Math.cos(angle)))

  return { axisKm, pointAt, angle, velocity }
}

/** The table gives the common centre of Earth and Moon. This finds both bodies from it. */
function separateEarthAndMoon(earth, moon) {
  const moonShare = gravityParameters.moon / (gravityParameters.earth + gravityParameters.moon)
  for (const field of ['position', 'velocity']) {
    earth[field].addScaledVector(moon[field], -moonShare)
    moon[field].add(earth[field])
  }
}

/**
 * Creates the solar system for a date.
 * position, velocity: real values in km and km/s.
 * display: compressed position for the 3D scene, so that everything fits in view.
 */
export function createSystem(date = new Date()) {
  const startDays = daysSinceEpoch(date, orbits.epoch)
  const system = {}
  for (const id of bodyIds) {
    const orbit = id === 'sun' ? null : createOrbit(id, startDays)
    system[id] = {
      id,
      orbit,
      gravityParameter: gravityParameters[id],
      acceleration: new Vector3(),
      display: new Vector3(),
      position: orbit ? orbit.pointAt(orbit.angle, new Vector3()) : new Vector3(),
      velocity: orbit?.velocity ?? new Vector3()
    }
  }
  const { earth, moon, sun, iss } = system
  separateEarthAndMoon(earth, moon)

  const heavyBodies = heavyBodyIds.map(id => system[id])
  const offset = new Vector3()

  /** Adds up the gravity of every pair of bodies. */
  function updateAccelerations() {
    for (const body of heavyBodies) body.acceleration.setScalar(0)
    for (let i = 0; i < heavyBodies.length; i++) {
      const first = heavyBodies[i]
      for (let j = i + 1; j < heavyBodies.length; j++) {
        const second = heavyBodies[j]
        offset.subVectors(second.position, first.position)
        const inverseCube = 1 / offset.length() ** 3
        first.acceleration.addScaledVector(offset, second.gravityParameter * inverseCube)
        second.acceleration.addScaledVector(offset, -first.gravityParameter * inverseCube)
      }
    }
  }

  /** One step of the velocity Verlet method, which keeps orbits from drifting. */
  function moveHeavyBodies(seconds) {
    for (const body of heavyBodies) {
      body.velocity.addScaledVector(body.acceleration, seconds / 2)
      body.position.addScaledVector(body.velocity, seconds)
    }
    updateAccelerations()
    for (const body of heavyBodies) body.velocity.addScaledVector(body.acceleration, seconds / 2)
  }

  function moveStation() {
    const angle = iss.orbit.angle + FULL_CIRCLE * days / bodies.iss.orbitalPeriodDays
    iss.orbit.pointAt(angle, iss.position).add(earth.position)
  }

  function updateDisplayPositions() {
    for (const id of bodyIds) {
      if (id === 'sun') continue
      const body = system[id]
      const parent = bodies[id].parent ? earth : sun
      body.display.subVectors(body.position, parent.position)
        .multiplyScalar(bodies[id].sceneOrbitRadius / body.orbit.axisKm)
        .add(parent.display)
    }
  }

  let days = 0
  /** Moves the whole system forward (or back) by a number of days. */
  function advance(daysForward) {
    const steps = Math.max(1, Math.ceil(Math.abs(daysForward) * orbits.stepsPerDay))
    const secondsPerStep = daysForward * SECONDS_PER_DAY / steps
    if (secondsPerStep) {
      for (let step = 0; step < steps; step++) moveHeavyBodies(secondsPerStep)
    }
    days += daysForward
    moveStation()
    updateDisplayPositions()
  }

  updateAccelerations()
  advance(0)
  return {
    system,
    advance,
    get days() { return days },
    get time() { return date.getTime() + daysToMilliseconds(days) }
  }
}

/**
 * The solar system plus a slow clock for the panels.
 * The 3D scene reads positions directly on every frame. Text panels subscribe here
 * and are updated only a few times a second, which keeps the page light.
 */
export function createSimulation(date) {
  const simulation = createSystem(date)
  const listeners = new Set()
  const roundingError = 1e-10
  let publishedTime = simulation.time
  let secondsSincePublish = 0

  simulation.subscribe = listener => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  simulation.snapshot = () => publishedTime
  /** The scene calls this on every frame. Listeners hear of it only when it is time. */
  simulation.publish = seconds => {
    secondsSincePublish += seconds
    const tooEarly = secondsSincePublish + roundingError < orbits.readoutIntervalS
    if (tooEarly || publishedTime === simulation.time) return
    secondsSincePublish = 0
    publishedTime = simulation.time
    listeners.forEach(listener => listener())
  }
  return simulation
}
