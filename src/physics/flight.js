// Flight of the rocket, from the launch pad to orbit, escape or a fall back to the ground.
//
// What happens on every small step of time (see "step" below):
//   1. the engines push and burn propellant   2. the air slows the rocket down
//   3. gravity pulls it towards the world     4. position and speed are updated
//   5. it is checked whether the flight is over
//
// The formulas are in formulas.js. All values are in config/rocket:
//   vehicle.json (the rocket), worlds.json (the launch places), flight.json (rules of the flight).
// Used by: the views in views/rocket, launchClock.js and format/flightResult.js.

import planets from '../config/planets.json' with { type: 'json' }
import orbits from '../config/orbits.json' with { type: 'json' }
import launchPlaces from '../config/rocket/worlds.json' with { type: 'json' }
import vehicle from '../config/rocket/vehicle.json' with { type: 'json' }
import rules from '../config/rocket/flight.json' with { type: 'json' }
import * as formulas from './formulas.js'

const { clamp } = formulas
const { constants, steps, guidance, atmosphere } = rules
const STRAIGHT_UP = Math.PI / 2
const KG_PER_TONNE = 1000
// Differences smaller than these are only rounding of the computer.
const EMPTY_TANK_KG = 1e-6
const NO_TIME_LEFT_S = 1e-9

export const standardGravity = constants.standardGravity
export const worldIds = Object.keys(launchPlaces)

// ─── The world ─────────────────────────────────────────────────────────────

/** Everything the flight needs to know about the world it starts from. */
export function getWorld(id) {
  const place = launchPlaces[id]
  const planet = planets[id]
  const air = place.air
  const mu = orbits.gravityKm3S2[id] * 1e9 // km³/s² → m³/s²
  const radius = planet.radiusKm * 1000
  const density = air?.density ?? 0
  const scaleHeight = (air?.scaleHeightKm ?? 0) * 1000
  const airTop = formulas.heightOfDensity(density, atmosphere.topDensity, scaleHeight)

  // The rocket is launched in the direction the world turns, which gives a head start.
  const turnSeconds = Math.abs(planet.rotationPeriodDays) * formulas.SECONDS_PER_DAY
  const latitude = formulas.degreesToRadians(place.latitude)
  const rotation = formulas.FULL_CIRCLE / turnSeconds * Math.cos(latitude)

  return {
    id,
    name: planet.name,
    place,
    mu,                 // gravity parameter
    radius,
    rotation,           // radians per second
    density,            // of the air on the ground
    scaleHeight,
    pressure: air?.pressurePa ?? 0,
    airTop,             // above this height the air no longer matters
    turnHeight: formulas.heightOfDensity(density, atmosphere.turnDensity, scaleHeight),
    orbitHeight: Math.max(rules.orbit.minHeightM, airTop * rules.orbit.topFactor),
    gravity: formulas.gravityAt(mu, radius),
    escape: formulas.escapeSpeed(mu, radius),
    circular: formulas.circularOrbitSpeed(mu, radius),
    sound: air
      ? formulas.soundSpeed(air.heatRatio, constants.gasConstant, formulas.celsiusToKelvin(planet.surfaceTempC), air.molarMass)
      : 0
  }
}

/** Density and pressure of the air at a height. */
export function airAt(world, height) {
  if (!world.density || height > world.airTop * atmosphere.ignoreAboveTops) return { density: 0, pressure: 0 }
  const share = formulas.airShare(height, world.scaleHeight)
  return { density: world.density * share, pressure: world.pressure * share }
}

// ─── The rocket ────────────────────────────────────────────────────────────

/** Turns the published figures of an engine into the values the formulas need. */
function prepareEngine(engine) {
  const flow = engine.thrustSeaLevelN
    ? formulas.massFlow(engine.thrustSeaLevelN, engine.ispSeaLevel, standardGravity)
    : formulas.massFlow(engine.thrustVacuumN, engine.ispVacuum, standardGravity)
  const vacuumThrust = formulas.vacuumThrust(flow, engine.ispVacuum, standardGravity)
  const exitArea = engine.exitAreaM2 ?? (vacuumThrust - engine.thrustSeaLevelN) / constants.seaLevelPressurePa
  return { flow, vacuumThrust, exitArea }
}
const engines = {}
for (const [name, engine] of Object.entries(vehicle.engines)) engines[name] = prepareEngine(engine)

/** Thrust and propellant flow of all engines of a stage together. */
function stagePower(stage, outsidePressure, thrustSetting) {
  let thrust = 0
  let flow = 0
  for (const [name, count] of Object.entries(stage.engines)) {
    const oneEngine = formulas.engineThrustAt(engines[name], outsidePressure, vehicle.chamberPressurePa, vehicle.engineModel)
    thrust += count * oneEngine * thrustSetting
    flow += count * engines[name].flow * thrustSetting
  }
  return { thrust, flow }
}

/** The stages with the fuel and cargo the user chose. The first one in the list is burning. */
function loadStages(settings) {
  const names = settings.vehicle === 'ship' ? ['ship'] : ['booster', 'ship']
  return names.map(name => {
    const stage = vehicle.stages[name]
    const propellant = stage.propellantT * KG_PER_TONNE * settings.fuel / 100
    return {
      name,
      engines: stage.engines,
      emptyMass: stage.dryT * KG_PER_TONNE,
      propellant,
      reserve: settings.reserve ? Math.min(stage.landingReserveT * KG_PER_TONNE, propellant) : 0,
      cargo: name === 'ship' ? settings.payload * KG_PER_TONNE : 0
    }
  })
}

function totalMass(stages) {
  return stages.reduce((sum, stage) => sum + stage.emptyMass + stage.propellant + stage.cargo, 0)
}

/** Speed that the fuel in the tanks can give when gravity and air are left out. */
export function speedInTanks(settings) {
  const stages = loadStages(settings)
  let speed = 0
  while (stages.length > 0) {
    const [burning] = stages
    const { thrust, flow } = stagePower(burning, 0, 1)
    const mass = totalMass(stages)
    speed += formulas.rocketEquation(thrust / flow, mass, mass - (burning.propellant - burning.reserve))
    stages.shift()
  }
  return speed
}

/**
 * Compares thrust and weight on the pad.
 * needed: percent of thrust that just lifts the rocket. liftingFuel: percent of fuel that the chosen thrust can lift.
 */
export function checkLiftoff(world, settings) {
  const stages = loadStages(settings)
  const mass = totalMass(stages)
  const weight = mass * world.gravity
  const fullThrust = stagePower(stages[0], world.pressure, 1).thrust
  const thrust = fullThrust * settings.thrust / 100
  const propellant = stages.reduce((sum, stage) => sum + stage.propellant, 0)
  const liftingFuel = formulas.liftableFuelShare(thrust, world.gravity, mass - propellant, propellant) * settings.fuel
  return { mass, propellant, weight, thrust, ratio: thrust / weight, needed: weight / fullThrust * 100, liftingFuel }
}

/** Smallest whole percent of thrust that lifts the rocket. pad: from checkLiftoff. */
export const smallestLiftingThrust = pad => Math.floor(pad.needed) + 1

/** Changes of settings that would make the rocket lift. Each one is enough alone. Empty when nothing helps. */
export function waysToLift(world, settings) {
  const pad = checkLiftoff(world, settings)
  const { limits } = rules
  const ways = []
  const withBooster = { ...settings, vehicle: 'stack' }
  if (settings.vehicle === 'ship' && checkLiftoff(world, withBooster).ratio > 1) ways.push({ name: 'booster', change: { vehicle: 'stack' } })
  const thrust = smallestLiftingThrust(pad)
  if (thrust <= limits.thrust[1]) ways.push({ name: 'thrust', change: { thrust } })
  const fuel = Math.ceil(pad.liftingFuel) - 1
  if (fuel >= limits.fuel[0]) ways.push({ name: 'fuel', change: { fuel } })
  return ways
}

// ─── The flight ────────────────────────────────────────────────────────────

/**
 * Creates a flight that is standing on the pad. Call flight.advance(seconds) to fly it.
 *
 * Positions x and y are metres from the centre of the world, seen from the stars.
 * The world turns below the rocket.
 *
 * status: flying, grounded (never lifted), fell, orbiting or escaped.
 */
export function createFlight(settings) {
  const world = getWorld(settings.world)
  const { mu, radius, rotation } = world
  const stages = loadStages(settings)
  const pad = checkLiftoff(world, settings)
  const thrustSetting = settings.thrust / 100
  const frontArea = formulas.circleArea(vehicle.diameterM)

  const flight = {
    world, settings, stages, pad,
    status: 'flying',
    time: 0,
    // Movement
    x: 0,
    y: radius,
    vx: rotation * radius,
    vy: 0,
    angle: STRAIGHT_UP,        // direction of the nose above the horizon
    // Forces
    mass: pad.mass,
    thrust: pad.thrust,
    drag: 0,
    dynamic: 0,                // push of the air per square metre
    density: 0,
    mach: 0,
    felt: world.gravity,       // acceleration felt on board
    // Engines
    engineOn: true,
    coasting: false,           // engines off for a while, on the way to the top of the path
    lifted: false,
    throttle: 1,
    shipOn: settings.vehicle === 'ship',
    booster: null,             // filled in when the booster separates
    // History
    events: [],
    path: [],
    max: { height: 0, speed: 0, felt: 0, dynamic: 0, dynamicTime: 0 }
  }

  function addEvent(name) {
    flight.events.push({ name, time: flight.time, height: flight.height, speed: flight.airspeed })
  }

  /** Works out height, speeds and orbit from the position and velocity. */
  function updateReadings() {
    const { x, y, vx, vy } = flight
    flight.distance = Math.hypot(x, y)                         // from the centre of the world
    flight.height = flight.distance - radius
    flight.speed = Math.hypot(vx, vy)                          // seen from the stars
    flight.climb = (x * vx + y * vy) / flight.distance         // upwards
    flight.across = (y * vx - x * vy) / flight.distance        // sideways
    flight.airspeed = Math.hypot(flight.climb, flight.across - rotation * flight.distance)
    flight.ground = Math.atan2(x, y) - rotation * flight.time  // angle travelled from the pad
    flight.gravity = formulas.gravityAt(mu, flight.distance)
    flight.escape = formulas.escapeSpeed(mu, flight.distance)
    const orbit = formulas.orbitShape(mu, flight.distance, flight.speed, flight.across)
    flight.energy = orbit.energy
    flight.low = orbit.lowest - radius
    flight.high = orbit.highest - radius
  }

  /** Sideways speed still missing from the wanted orbit. */
  function missingOrbitSpeed() {
    return formulas.circularOrbitSpeed(mu, radius + world.orbitHeight) - flight.across
  }

  /** True when the burning stage has enough fuel to reach orbit speed by itself. */
  function canReachOrbit(thrust, flow, missingSpeed) {
    const [burning, next] = stages
    if (!next) return true
    const usable = burning.propellant - burning.reserve
    return formulas.rocketEquation(thrust / flow, flight.mass, flight.mass - usable) > missingSpeed
  }

  /** The angle that takes the rocket to its orbit height with the engines that are burning. */
  function angleToOrbit(thrust, flow, missingSpeed) {
    const timeLeft = formulas.burnTime(flight.mass, flow, missingSpeed, thrust / flow)
    const upward = formulas.climbAcceleration({
      heightLeft: world.orbitHeight - flight.height,
      climbSpeed: flight.climb,
      secondsLeft: Math.max(guidance.minTimeLeftS, timeLeft),
      gravity: flight.gravity,
      sidewaysSpeed: flight.across,
      distance: flight.distance
    })
    return Math.asin(clamp(upward * flight.mass / thrust, guidance.pitchSineMin, guidance.pitchSineMax))
  }

  /** The angle the rocket should fly at now. */
  function chooseAngle(thrust, flow) {
    if (settings.goal === 'up' || flight.height < guidance.verticalUntilM) return STRAIGHT_UP
    const missingSpeed = missingOrbitSpeed()
    if (missingSpeed <= 0) return Math.atan2(flight.climb, flight.across)

    // Above the air a booster that cannot reach orbit alone follows its path, and gravity bends
    // the path towards the horizon. The last stage steers to the orbit height.
    const pathAngle = Math.atan2(flight.climb, flight.across - rotation * flight.distance)
    const inSpace = canReachOrbit(thrust, flow, missingSpeed) ? angleToOrbit(thrust, flow, missingSpeed) : pathAngle
    const hasThickAir = world.turnHeight > guidance.airTurnMinM
    const airPassed = hasThickAir ? clamp(flight.height / world.turnHeight, 0, 1) : 1
    if (airPassed >= 1) return inSpace

    // In the air the rocket turns slowly, and the last part blends into the angle used in space.
    const inAir = formulas.gravityTurnAngle(airPassed, guidance)
    if (airPassed <= guidance.blendFrom) return inAir
    const blend = (airPassed - guidance.blendFrom) / (1 - guidance.blendFrom)
    return inAir + (inSpace - inAir) * blend
  }

  function shutDownEngines() {
    flight.engineOn = false
    flight.thrust = 0
  }

  function finish(status) {
    shutDownEngines()
    flight.status = status
    addEvent(status)
  }

  function cutOffEngines() {
    shutDownEngines()
    addEvent('cutoff')
  }

  /** Seconds to wait before the last burn, so that half of it is done before the top of the path. */
  function timeBeforeLastBurn() {
    const { thrust, flow } = stagePower(stages[0], 0, thrustSetting)
    const share = Math.min(1, rules.throttle.gravityMultiple * flight.gravity * flight.mass / thrust)
    const burn = formulas.burnTime(flight.mass, flow * share, missingOrbitSpeed(), thrust / flow)
    return formulas.timeToTop(flight.climb, flight.gravity, flight.across, flight.distance) - burn / 2
  }

  /** When the path already reaches the orbit height, the rocket coasts up and burns again at the top. */
  function updateCoasting() {
    if (settings.goal !== 'orbit' || flight.status !== 'flying') return
    if (flight.coasting) {
      if (timeBeforeLastBurn() > 0) return
      flight.coasting = false
      flight.engineOn = true
      addEvent('relight')
      return
    }
    const hasCoasted = flight.events.some(event => event.name === 'coast')
    const isHighEnough = flight.high >= world.orbitHeight && flight.height > world.turnHeight
    if (!flight.engineOn || hasCoasted || !isHighEnough || missingOrbitSpeed() <= 0) return
    if (timeBeforeLastBurn() < guidance.shortestCoastS) return
    shutDownEngines()
    flight.coasting = true
    addEvent('coast')
  }

  function separateBooster() {
    const [stage] = stages
    flight.booster = {
      x: flight.x, y: flight.y, vx: flight.vx, vy: flight.vy,
      angle: flight.angle,
      time: flight.time,
      mass: stage.emptyMass + stage.propellant
    }
    flight.mass -= flight.booster.mass
    stages.shift()
    flight.shipOn = true
    addEvent('staging')
  }

  /** Burns propellant and returns the acceleration the engines give. */
  function burn(seconds, outsidePressure) {
    const [stage] = stages
    const full = stagePower(stage, outsidePressure, thrustSetting)
    flight.throttle = formulas.throttleShare({
      mass: flight.mass,
      fullThrust: full.thrust,
      gravity: flight.gravity,
      airPush: flight.dynamic,
      missingSpeed: missingOrbitSpeed(),
      goal: settings.goal
    }, rules.throttle)
    flight.thrust = full.thrust * flight.throttle
    const flow = full.flow * flight.throttle

    const maxTurn = guidance.turnRateRadS * seconds
    flight.angle += clamp(chooseAngle(flight.thrust, flow) - flight.angle, -maxTurn, maxTurn)

    const acceleration = flight.thrust / flight.mass
    const burned = Math.min(flow * seconds, stage.propellant - stage.reserve)
    stage.propellant -= burned
    flight.mass -= burned
    if (stage.propellant <= stage.reserve + EMPTY_TANK_KG) {
      if (stages.length > 1) separateBooster()
      else cutOffEngines()
    }
    return acceleration
  }

  /** Checks on the pad that the engines are stronger than gravity. */
  function tryLiftoff(outsidePressure) {
    flight.thrust = stagePower(stages[0], outsidePressure, thrustSetting).thrust
    if (flight.thrust <= flight.mass * flight.gravity) return false
    flight.lifted = true
    addEvent('liftoff')
    return true
  }

  function step(seconds) {
    const air = airAt(world, flight.height)
    // Direction straight up from the centre of the world.
    const upX = flight.x / flight.distance
    const upY = flight.y / flight.distance
    let pushX = 0
    let pushY = 0

    // 1. Engines
    if (flight.engineOn) {
      if (!flight.lifted && !tryLiftoff(air.pressure)) return finish('grounded')
      const acceleration = burn(seconds, air.pressure)
      const upward = Math.sin(flight.angle)
      const sideways = Math.cos(flight.angle)
      pushX = acceleration * (upX * upward + upY * sideways)
      pushY = acceleration * (upY * upward - upX * sideways)
    }

    // While coasting the nose turns to point along the horizon, ready for the next burn.
    if (flight.coasting) {
      const maxTurn = guidance.turnRateRadS * seconds
      flight.angle += clamp(-flight.angle, -maxTurn, maxTurn)
    }

    // 2. Air. It turns with the world, so what matters is the speed against the air.
    const airX = flight.vx - rotation * flight.y
    const airY = flight.vy + rotation * flight.x
    const airspeed = Math.hypot(airX, airY)
    const machBefore = flight.mach
    flight.mach = world.sound ? airspeed / world.sound : 0
    flight.density = air.density
    flight.dynamic = formulas.dynamicPressure(air.density, airspeed)
    flight.drag = formulas.dragForce(flight.dynamic, frontArea, formulas.interpolate(vehicle.drag.machPoints, flight.mach))
    if (airspeed > 0) {
      const slowdown = Math.min(flight.drag / flight.mass, airspeed / seconds)
      pushX -= slowdown * airX / airspeed
      pushY -= slowdown * airY / airspeed
    }
    // Gravity is not felt on board, only the engines and the air are.
    flight.felt = Math.hypot(pushX, pushY)

    // 3. Gravity, taken from the middle of the step so that a long orbit does not drift.
    const middleX = flight.x + flight.vx * seconds / 2
    const middleY = flight.y + flight.vy * seconds / 2
    const pull = mu / Math.hypot(middleX, middleY) ** 3
    const accelerationX = pushX - pull * middleX
    const accelerationY = pushY - pull * middleY

    // 4. Movement
    flight.x += flight.vx * seconds + accelerationX * seconds ** 2 / 2
    flight.y += flight.vy * seconds + accelerationY * seconds ** 2 / 2
    flight.vx += accelerationX * seconds
    flight.vy += accelerationY * seconds
    flight.time += seconds
    updateReadings()

    // 5. Records, events and the end of the flight
    const brokeSoundBarrier = flight.engineOn && machBefore < 1 && flight.mach >= 1
    if (brokeSoundBarrier && !flight.events.some(event => event.name === 'sound')) addEvent('sound')
    updateRecords()
    updateCoasting()
    checkEnd()
  }

  function updateRecords() {
    const { max } = flight
    max.height = Math.max(max.height, flight.height)
    max.speed = Math.max(max.speed, flight.speed)
    if (!flight.engineOn) return
    max.felt = Math.max(max.felt, flight.felt)
    if (flight.dynamic > max.dynamic) {
      max.dynamic = flight.dynamic
      max.dynamicTime = flight.time
    }
  }

  function reachedGoal() {
    if (settings.goal !== 'orbit') return flight.energy >= 0
    const roundOrbitSpeed = formulas.circularOrbitSpeed(mu, flight.distance)
    return flight.low >= world.airTop && flight.across >= roundOrbitSpeed * guidance.orbitSpeedTolerance
  }

  function checkEnd() {
    if (flight.height <= 0) {
      flight.impact = flight.airspeed
      return finish('fell')
    }
    if (flight.engineOn && reachedGoal()) cutOffEngines()
    if (flight.engineOn || flight.status !== 'flying') return

    const isFree = flight.energy >= 0
    if (isFree && flight.height > world.airTop) finish('escaped')
    if (!isFree && flight.low > world.airTop) finish('orbiting')
  }

  /** The empty booster falls freely. It is only drawn, nothing else depends on it. */
  function moveBooster(seconds) {
    const { booster } = flight
    if (!booster || booster.down) return
    const distance = Math.hypot(booster.x, booster.y)
    const airX = booster.vx - rotation * booster.y
    const airY = booster.vy + rotation * booster.x
    const airspeed = Math.hypot(airX, airY)
    const airPush = formulas.dynamicPressure(airAt(world, distance - radius).density, airspeed)
    const drag = formulas.dragForce(airPush, frontArea, vehicle.drag.emptyBoosterCoefficient)
    const slowdown = airspeed ? Math.min(drag / booster.mass / airspeed, 1 / seconds) : 0
    const pull = mu / distance ** 3
    booster.vx -= (pull * booster.x + slowdown * airX) * seconds
    booster.vy -= (pull * booster.y + slowdown * airY) * seconds
    booster.x += booster.vx * seconds
    booster.y += booster.vy * seconds
    booster.down = Math.hypot(booster.x, booster.y) < radius
  }

  /** Saves the path for drawing. Fewer points are needed when the rocket only coasts. */
  let nextPathPointAt = 0
  function savePathPoint(coasting) {
    if (flight.time < nextPathPointAt) return
    flight.path.push([flight.x, flight.y, flight.time])
    if (flight.path.length > steps.pathPoints) flight.path.shift()
    const slowInterval = flight.distance / flight.speed / steps.pathFraction
    nextPathPointAt = flight.time + (coasting ? Math.max(steps.pathS, slowInterval) : steps.pathS)
  }

  /** Short steps under power and in the air, longer ones when coasting in space. */
  function chooseStep(coasting) {
    if (!coasting) return steps.poweredS
    return clamp(flight.distance / flight.speed / steps.coastFraction, steps.coastMinS, steps.coastMaxS)
  }

  /** Flies the rocket forward by a number of seconds. */
  flight.advance = seconds => {
    let timeLeft = seconds
    while (timeLeft > NO_TIME_LEFT_S) {
      const isOver = flight.status === 'grounded' || flight.status === 'fell'
      if (isOver || flight.distance > steps.stopAtRadii * radius) return
      const coasting = !flight.engineOn && flight.height > world.airTop
      const stepSeconds = Math.min(timeLeft, chooseStep(coasting))
      step(stepSeconds)
      moveBooster(stepSeconds)
      savePathPoint(coasting)
      timeLeft -= stepSeconds
    }
  }

  updateReadings()
  return flight
}

// ─── Whole flights and the path ahead ──────────────────────────────────────

/** Flies a whole flight at once, without showing it. */
export function flyToEnd(settings) {
  const flight = createFlight(settings)
  const { maxTimeS, poweredStepS, coastStepS } = rules.compare
  while (flight.status === 'flying' && flight.time < maxTimeS) {
    flight.advance(flight.engineOn ? poweredStepS : coastStepS)
  }
  return flight
}

/** The same rocket with the same settings from every world. */
export function compareWorlds(settings) {
  return worldIds.map(id => flyToEnd({ ...settings, world: id }))
}

const ROUNDING_ROOM = 1.000001 // the last point is exactly at the limit

/**
 * The path the rocket would follow if the engines stopped now.
 * Calls addPoint(index, x, y) for each point and returns how many there were.
 * A path that comes down is given as seen from the turning ground, and an orbit as seen from the stars.
 */
export function pathAhead(flight, addPoint, pointCount = rules.display.aheadPoints) {
  const { mu, radius, rotation } = flight.world
  const { x, y, vx, vy, distance } = flight
  const spin = x * vy - y * vx // angular momentum, its sign tells the direction
  if (Math.abs(spin) < rules.display.aheadMinSpin) return 0

  // The eccentricity vector points at the lowest point of the path.
  const towardsLowX = vy * spin / mu - x / distance
  const towardsLowY = -vx * spin / mu - y / distance
  const eccentricity = Math.hypot(towardsLowX, towardsLowY)
  const lowAngle = Math.atan2(towardsLowY, towardsLowX)
  const size = spin ** 2 / mu
  const direction = Math.sign(spin)
  const fromLow = (((Math.atan2(y, x) - lowAngle) * direction) % formulas.FULL_CIRCLE + formulas.FULL_CIRCLE) % formulas.FULL_CIRCLE

  const comesDown = eccentricity < 1 && size / (1 + eccentricity) < radius
  // A path that goes very far, or never comes back, is drawn only up to the limit. Beyond it the same
  // formula would give the other half of the curve, which goes through the world.
  const limit = rules.display.aheadMaxRadii * radius
  const highest = eccentricity < 1 ? size / (1 - eccentricity) : Infinity
  const isRising = fromLow < Math.PI
  let sweep = formulas.FULL_CIRCLE
  if (highest > limit && isRising) sweep = formulas.angleAtDistance(size, eccentricity, limit) - fromLow
  else if (comesDown) sweep = formulas.impactAngle(size, eccentricity, radius) - fromLow
  if (sweep <= 0) return 0
  const semiMajorAxis = size / (1 - eccentricity ** 2)
  const secondsAt = place => formulas.timeFromLowest(mu, semiMajorAxis, eccentricity, place)
  const startSeconds = comesDown ? secondsAt(fromLow) : 0

  let drawn = 0
  for (let index = 0; index < pointCount; index++) {
    const place = fromLow + sweep * index / (pointCount - 1)
    const divider = 1 + eccentricity * Math.cos(place)
    const pointDistance = size / divider
    if (divider <= 0 || pointDistance > limit * ROUNDING_ROOM) break
    const groundTurn = comesDown ? rotation * (secondsAt(place) - startSeconds) : 0
    const angle = lowAngle + direction * place + groundTurn
    addPoint(drawn, Math.cos(angle) * pointDistance, Math.sin(angle) * pointDistance)
    drawn++
  }
  return drawn
}
