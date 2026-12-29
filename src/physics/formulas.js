// The formulas of the app, for the solar system and for the rocket.
// The numbers written here never change: seconds in a day, degrees in a circle, zero Celsius in kelvins.
//
// Everything that can be set comes as an argument, and is in src/config.
// Used by: solar.js (planets), flight.js (rocket) and the views, for gauges and cameras.
//
// Units: the rocket uses metres, kilograms, seconds, newtons and pascals.
//        The solar system uses kilometres, seconds and days.

export const FULL_CIRCLE = 2 * Math.PI
export const SECONDS_PER_DAY = 86400
export const MINUTES_PER_DAY = SECONDS_PER_DAY / 60
const MILLISECONDS_PER_DAY = SECONDS_PER_DAY * 1000
const DAYS_PER_CENTURY = 36525
const ZERO_CELSIUS_IN_KELVIN = 273.15

// ─── General ───────────────────────────────────────────────────────────────

/** Keeps a value between a lowest and a highest allowed value. */
export function clamp(value, lowest, highest) {
  return Math.min(highest, Math.max(lowest, value))
}

export function degreesToRadians(degrees) {
  return degrees * Math.PI / 180
}

export function celsiusToKelvin(celsius) {
  return celsius + ZERO_CELSIUS_IN_KELVIN
}

/** Turns a steady 0–1 into one that starts and ends softly. */
export function smoothStep(share) {
  return share * share * (3 - 2 * share)
}

/** Point of a smooth curve (cubic Hermite) from start to end. The speeds are for the whole curve, share is 0–1. */
export function smoothCurve(start, startSpeed, end, endSpeed, share) {
  const square = share * share
  const cube = square * share
  return start * (2 * cube - 3 * square + 1) + startSpeed * (cube - 2 * square + share)
    + end * (3 * square - 2 * cube) + endSpeed * (cube - square)
}

/** Place of a value on a round gauge. share: 0 = start of the scale, 1 = end. The gap of the scale is at the bottom. */
export function gaugePoint(share, sweepDegrees, radius) {
  const angle = degreesToRadians((share - 0.5) * sweepDegrees)
  return [Math.sin(angle) * radius, -Math.cos(angle) * radius]
}

/** Reads a value from a list of [x, y] points, with straight lines between the points. */
export function interpolate(points, x) {
  const next = points.findIndex(point => point[0] >= x)
  if (next === 0) return points[0][1]
  if (next < 0) return points.at(-1)[1]
  const [x1, y1] = points[next - 1]
  const [x2, y2] = points[next]
  return y1 + (y2 - y1) * (x - x1) / (x2 - x1)
}

// ─── Gravity and orbits ────────────────────────────────────────────────────
// "gravityParameter" is the mass of a world times the gravitational constant (GM).
// "distance" is always measured from the centre of the world, not from the ground.

/** How strongly gravity pulls at a distance. Twice as far away it is four times weaker. */
export function gravityAt(gravityParameter, distance) {
  return gravityParameter / distance ** 2
}

/** Weight in newtons: the force that gravity pulls a mass with. */
export function weight(mass, gravity) {
  return mass * gravity
}

/** Speed that is enough to never fall back. */
export function escapeSpeed(gravityParameter, distance) {
  return Math.sqrt(2 * gravityParameter / distance)
}

/** Sideways speed that keeps a round orbit. */
export function circularOrbitSpeed(gravityParameter, distance) {
  return Math.sqrt(gravityParameter / distance)
}

/** Speed of a round orbit when the time of one revolution is known. */
export function speedFromPeriod(distance, periodSeconds) {
  return FULL_CIRCLE * distance / periodSeconds
}

/**
 * The orbit that would follow if the engines stopped now.
 * energy: below zero the rocket is bound to the world, from zero up it escapes.
 * lowest and highest: distances from the centre of the world.
 */
export function orbitShape(gravityParameter, distance, speed, sidewaysSpeed) {
  const energy = speed ** 2 / 2 - gravityParameter / distance
  const angularMomentum = distance * sidewaysSpeed
  const eccentricity = Math.sqrt(Math.max(0, 1 + 2 * energy * angularMomentum ** 2 / gravityParameter ** 2))
  const size = angularMomentum ** 2 / gravityParameter
  return {
    energy,
    eccentricity,
    lowest: size / (1 + eccentricity),
    highest: eccentricity < 1 ? size / (1 - eccentricity) : Infinity
  }
}

/**
 * Seconds from the lowest point of an orbit to a place on it.
 * angle = direction of the place seen from the centre of the world, 0 at the lowest point.
 */
export function timeFromLowest(gravityParameter, semiMajorAxis, eccentricity, angle) {
  const turns = Math.floor((angle + Math.PI) / FULL_CIRCLE)
  const half = (angle - turns * FULL_CIRCLE) / 2
  const eccentricAnomaly = 2 * Math.atan2(Math.sqrt(1 - eccentricity) * Math.sin(half), Math.sqrt(1 + eccentricity) * Math.cos(half))
  const meanAnomaly = eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) + turns * FULL_CIRCLE
  return meanAnomaly * Math.sqrt(semiMajorAxis ** 3 / gravityParameter)
}

/** Direction (0 = the lowest point) where the path is at a distance from the centre, on the way up. */
export function angleAtDistance(orbitSize, eccentricity, distance) {
  return Math.acos(clamp((orbitSize / distance - 1) / eccentricity, -1, 1))
}

/** Direction where the path meets the ground on the way down. */
export function impactAngle(orbitSize, eccentricity, radius) {
  return FULL_CIRCLE - angleAtDistance(orbitSize, eccentricity, radius)
}

/** Is a point behind a ball, seen from the camera? The points have x, y and z. */
export function isBehindBall(camera, point, center, radius) {
  const minus = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const toPoint = minus(point, camera)
  const toCenter = minus(center, camera)
  // Place on the line of sight that is nearest to the centre: 0 = the camera, 1 = the point.
  const share = dot(toCenter, toPoint) / dot(toPoint, toPoint)
  const nearestSquared = dot(toCenter, toCenter) - share ** 2 * dot(toPoint, toPoint)
  return share > 0 && share < 1 && nearestSquared < radius ** 2
}

// ─── Planets ───────────────────────────────────────────────────────────────

/** Days from the start of the orbit tables (year 2000) to a date. */
export function daysSinceEpoch(date, epoch) {
  return (date.getTime() - new Date(epoch).getTime()) / MILLISECONDS_PER_DAY
}

export function daysToMilliseconds(days) {
  return days * MILLISECONDS_PER_DAY
}

/** Orbit values on a given day: the value in the table plus its slow change per century. */
export function orbitElementsOnDay(atEpoch, perCentury, days) {
  return atEpoch.map((value, index) => value + perCentury[index] * days / DAYS_PER_CENTURY)
}

/** Kepler's equation: where on its ellipse a body is. Solved with Newton's method. */
export function solveKepler(meanAnomaly, eccentricity, rounds) {
  let angle = meanAnomaly
  for (let round = 0; round < rounds; round++) {
    angle -= (angle - eccentricity * Math.sin(angle) - meanAnomaly) / (1 - eccentricity * Math.cos(angle))
  }
  return angle
}

/** How far a body has turned around its own axis, in radians. */
export function spinAngle(body, days) {
  if (body.visualRotation === false) return 0
  return FULL_CIRCLE * ((days / body.rotationPeriodDays) % 1)
}

// ─── Air ───────────────────────────────────────────────────────────────────

/** Share of the ground pressure left at a height. It falls to about a third over one scale height. */
export function airShare(height, scaleHeight) {
  return Math.exp(-Math.max(0, height) / scaleHeight)
}

/** Height where the air has thinned to a given density. */
export function heightOfDensity(groundDensity, density, scaleHeight) {
  return groundDensity > density ? scaleHeight * Math.log(groundDensity / density) : 0
}

export function soundSpeed(heatRatio, gasConstant, kelvin, molarMassGrams) {
  return Math.sqrt(heatRatio * gasConstant * kelvin / (molarMassGrams / 1000))
}

/** Push of the air against the rocket, per square metre. */
export function dynamicPressure(density, speed) {
  return density * speed ** 2 / 2
}

export function dragForce(airPush, area, dragCoefficient) {
  return airPush * area * dragCoefficient
}

// ─── Engines ───────────────────────────────────────────────────────────────

/** Kilograms of propellant an engine burns in a second. */
export function massFlow(thrust, specificImpulse, standardGravity) {
  return thrust / (specificImpulse * standardGravity)
}

/** Thrust in empty space, from the propellant burned in a second. */
export function vacuumThrust(flow, specificImpulse, standardGravity) {
  return flow * specificImpulse * standardGravity
}

/** Area of a round rocket seen from the front. */
export function circleArea(diameter) {
  return Math.PI * (diameter / 2) ** 2
}

/** How much thrust a nozzle gives when the exhaust can only expand to the outside pressure. */
export function thrustCoefficient(pressureRatio, heatRatio) {
  if (pressureRatio >= 1) return 0
  const throat = (2 / (heatRatio + 1)) ** ((heatRatio + 1) / (heatRatio - 1))
  const expansion = 1 - pressureRatio ** ((heatRatio - 1) / heatRatio)
  return Math.sqrt(2 * heatRatio ** 2 / (heatRatio - 1) * throat * expansion)
}

/**
 * Thrust of one engine in the pressure around it.
 * Outside pressure pushes back on the nozzle. In very thick air, as on Venus, the exhaust
 * comes loose from the nozzle wall and the engine works like one with a shorter nozzle.
 */
export function engineThrustAt(engine, outsidePressure, chamberPressure, engineModel) {
  const attachedFlow = engine.vacuumThrust - outsidePressure * engine.exitArea
  const coefficient = thrustCoefficient(outsidePressure / chamberPressure, engineModel.exhaustHeatRatio)
  const separatedFlow = engine.vacuumThrust * engineModel.separatedFlowEfficiency * coefficient / engineModel.vacuumThrustCoefficient
  return Math.max(attachedFlow, separatedFlow)
}

/** The rocket equation: how much speed a stage can give (delta-v). */
export function rocketEquation(exhaustSpeed, massBefore, massAfter) {
  return exhaustSpeed * Math.log(massBefore / massAfter)
}

// ─── Steering ──────────────────────────────────────────────────────────────

/** Seconds the engines must still burn to gain the missing speed. */
export function burnTime(mass, flow, missingSpeed, exhaustSpeed) {
  return mass / flow * (1 - Math.exp(-missingSpeed / exhaustSpeed))
}

/** How much of the fuel the thrust can lift from the ground, 1 = all of it. */
export function liftableFuelShare(thrust, gravity, massWithoutFuel, fuelMass) {
  return (thrust / gravity - massWithoutFuel) / fuelMass
}

/** Seconds until the rocket reaches the top of its path without engines. */
export function timeToTop(climbSpeed, gravity, sidewaysSpeed, distance) {
  const pullDown = gravity - sidewaysSpeed ** 2 / distance
  return pullDown > 0 ? climbSpeed / pullDown : Infinity
}

/**
 * Upward acceleration that brings the rocket to the orbit height, flying level, when the burn ends.
 * 6 and 4 come from the maths: they are the start of the only path with evenly changing acceleration
 * that covers the missing height and has no climb speed left at the end.
 */
export function climbAcceleration({ heightLeft, climbSpeed, secondsLeft, gravity, sidewaysSpeed, distance }) {
  const toHeight = 6 * heightLeft / secondsLeft ** 2
  const levelOff = 4 * climbSpeed / secondsLeft
  const centrifugal = sidewaysSpeed ** 2 / distance
  return toHeight - levelOff + gravity - centrifugal
}

/** Angle above the horizon while climbing through air. airPassed: 0 on the ground, 1 above the air. */
export function gravityTurnAngle(airPassed, rules) {
  return Math.PI / 2 - rules.turnAngleRad * airPassed ** rules.turnExponent
}

/** Share of full thrust to use, from 0 to 1. Each rule gives a limit and the lowest one wins. */
export function throttleShare({ mass, fullThrust, gravity, airPush, missingSpeed, goal }, rules) {
  const shareForAcceleration = acceleration => acceleration * mass / fullThrust
  const limits = [1]

  // The crew and the structure can only take so much acceleration.
  limits.push(shareForAcceleration(rules.maxAcceleration))

  // Ease off while the air pushes hardest.
  const overLimit = (airPush - rules.dynamicPressureFromPa) / rules.dynamicPressureRangePa
  limits.push(clamp(1 - overLimit, rules.dynamicPressureMin, 1))

  // On a small world full thrust would overshoot the orbit.
  if (goal !== 'up' && missingSpeed > 0) {
    limits.push(shareForAcceleration(Math.max(rules.gravityMultiple * gravity, rules.minAcceleration)))
  }
  // Slow down at the end to stop at exactly the right speed.
  if (goal === 'orbit') {
    limits.push(shareForAcceleration(Math.max(missingSpeed / rules.finishS, gravity * rules.finishGravity)))
  }
  return Math.min(...limits)
}
