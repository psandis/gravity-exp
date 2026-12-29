// Checks the rocket against published figures and laws of physics, not against its own earlier results.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createFlight, flyToEnd, pathAhead, getWorld, worldIds, checkLiftoff, smallestLiftingThrust, waysToLift } from '../src/physics/flight.js'
import { explainResult } from '../src/format/flightResult.js'
import { orbitShape } from '../src/physics/formulas.js'
import vehicle from '../src/config/rocket/vehicle.json' with { type: 'json' }
import rules from '../src/config/rocket/flight.json' with { type: 'json' }
import worldPlaces from '../src/config/rocket/worlds.json' with { type: 'json' }

const settings = changes => ({ ...rules.start, ...changes })
const near = (value, expected, share, name) =>
  assert.ok(Math.abs(value / expected - 1) < share, `${name}: ${value}, expected ${expected}`)
const timeOf = (flight, name) => flight.events.find(event => event.name === name).time

test('escape speeds match the NASA planetary fact sheets', () => {
  const published = { earth: 11.2, moon: 2.4, mars: 5.0, mercury: 4.3, venus: 10.4, pluto: 1.3, jupiter: 59.5, saturn: 35.5, uranus: 21.3, neptune: 23.5 }
  for (const id of worldIds) near(getWorld(id).escape / 1000, published[id], 0.08, id)
})

test('the flight from Earth is close to the real flight', () => {
  const flight = flyToEnd(settings())
  assert.equal(flight.status, 'orbiting')
  near(timeOf(flight, 'staging'), vehicle.reference.boosterCutoffS, 0.05, 'booster cutoff')
  near(timeOf(flight, 'cutoff'), vehicle.reference.shipCutoffS, 0.08, 'ship cutoff')
})

test('the nose turns from vertical towards the horizon without jumping back up', () => {
  const flight = createFlight(settings())
  let lowest = flight.angle
  while (flight.status === 'flying') {
    flight.advance(1)
    if (!flight.engineOn) continue
    assert.ok(flight.angle - lowest < 0.1, `nose rises at ${flight.time} s`)
    lowest = Math.min(lowest, flight.angle)
  }
})

test('thrust below weight does not lift, and the needed thrust does', () => {
  const { needed } = checkLiftoff(getWorld('earth'), settings())
  assert.equal(flyToEnd(settings({ thrust: needed - 1 })).status, 'grounded')
  assert.notEqual(flyToEnd(settings({ thrust: needed + 5 })).status, 'grounded')
  assert.equal(flyToEnd(settings({ vehicle: 'ship' })).status, 'grounded')
  assert.equal(flyToEnd(settings({ world: 'jupiter' })).status, 'grounded')
})

test('too little fuel falls back, and an empty hold can escape from Earth', () => {
  assert.equal(flyToEnd(settings({ fuel: 50 })).status, 'fell')
  assert.equal(flyToEnd(settings({ goal: 'escape', payload: 0, reserve: false })).status, 'escaped')
})

test('the ship alone reaches orbit from the small worlds', () => {
  for (const world of ['moon', 'mars', 'mercury', 'pluto']) {
    const flight = flyToEnd(settings({ world, vehicle: 'ship' }))
    assert.equal(flight.status, 'orbiting', world)
    assert.ok(flight.low > flight.world.airTop, world)
  }
})

test('an orbit without engines keeps its energy and shape', () => {
  const flight = flyToEnd(settings())
  const { low, high, energy } = flight
  flight.advance(24 * 3600)
  near(flight.energy, energy, 1e-3, 'energy')
  assert.ok(Math.abs(flight.low - low) < 5000 && Math.abs(flight.high - high) < 5000, `${flight.low} ${flight.high}`)
})

test('a round orbit is round and escape speed gives no highest point', () => {
  const mu = 3.986e14, r = 7e6
  near(orbitShape(mu, r, Math.sqrt(mu / r), Math.sqrt(mu / r)).highest, r, 1e-6, 'round')
  assert.equal(orbitShape(mu, r, Math.sqrt(2 * mu / r) * 1.001, 0.001).highest, Infinity)
})

test('the picture does not affect the flight: the result is the same at any frame rate', () => {
  const fly = frameSeconds => {
    const flight = createFlight(settings())
    while (flight.status === 'flying') flight.advance(frameSeconds)
    return flight
  }
  const reference = fly(1 / 60)
  for (const frameSeconds of [1 / 144, 1 / 30, 1 / 10, 25 / 60]) {
    const flight = fly(frameSeconds)
    assert.equal(flight.status, reference.status)
    for (const { name, time } of reference.events) assert.ok(Math.abs(timeOf(flight, name) - time) < 1, `${name} at ${frameSeconds}`)
    assert.ok(Math.abs(flight.high - reference.high) < 3000)
  }
})

test('the path ahead ends where the rocket really comes down, seen from the turning ground', () => {
  // Mercury has no air, so nothing else than gravity bends the path after the engines.
  const flight = createFlight(settings({ world: 'mercury', vehicle: 'ship', fuel: 40, payload: 200 }))
  while (flight.time < 150) flight.advance(0.1)
  flight.stages[0].propellant = 0
  while (flight.engineOn && flight.status === 'flying') flight.advance(0.1)
  let end
  pathAhead(flight, (_, x, y) => { end = [x, y] })
  assert.ok(Math.abs(Math.hypot(...end) - flight.world.radius) < 10, 'the path ends at the ground')
  const groundBefore = flight.ground
  const angleAhead = Math.atan2(end[0], end[1]) - Math.atan2(flight.x, flight.y)
  while (flight.status === 'flying') flight.advance(0.1)
  const missKm = Math.abs(flight.ground - groundBefore - angleAhead) * flight.world.radius / 1000
  assert.ok(missKm < 25, `${missKm} km`)
})

test('every way to lift that is offered really lifts the rocket', () => {
  for (const id of worldIds) for (const vehicle of ['ship', 'stack']) for (const thrust of [60, 100]) {
    const chosen = settings({ world: id, vehicle, thrust })
    const world = getWorld(id)
    if (checkLiftoff(world, chosen).ratio > 1) continue
    const text = explainResult(flyToEnd(chosen))
    for (const { change } of waysToLift(world, chosen)) {
      assert.ok(checkLiftoff(world, { ...chosen, ...change }).ratio > 1, `${id} ${JSON.stringify(change)}: ${text}`)
      assert.notEqual(flyToEnd({ ...chosen, ...change }).status, 'grounded')
    }
  }
})

test('the thrust marked on the slider lifts the rocket, and one percent less does not', () => {
  for (const id of worldIds) for (const vehicle of ['ship', 'stack']) {
    const lifts = thrust => checkLiftoff(getWorld(id), settings({ world: id, vehicle, thrust })).ratio > 1
    const needed = smallestLiftingThrust(checkLiftoff(getWorld(id), settings({ world: id, vehicle })))
    assert.ok(lifts(needed) && !lifts(needed - 1), `${id} ${vehicle} ${needed}`)
  }
})

test('every world has a fixed place for the Space camera, far enough to see the whole world', () => {
  for (const [id, { spaceCamera }] of Object.entries(worldPlaces)) {
    assert.ok(spaceCamera?.distanceRadii > 2.5, id)
    assert.ok(Number.isFinite(spaceCamera.turnDeg) && Number.isFinite(spaceCamera.riseDeg), id)
  }
})

test('the path ahead never goes through the world', () => {
  for (const world of worldIds) for (const goal of ['orbit', 'escape', 'up']) {
    const flight = createFlight({ ...rules.start, world, goal, thrust: 200 })
    const { radius } = flight.world
    let step = 0
    while (flight.time < 1500 && !['fell', 'grounded'].includes(flight.status)) {
      flight.advance(flight.engineOn ? 0.25 : 4)
      if (step++ % 40) continue
      let last = null
      pathAhead(flight, (_, x, y) => {
        // The middle of two points shows a line that jumps through the world.
        const lowest = last ? Math.hypot((x + last[0]) / 2, (y + last[1]) / 2) : radius
        assert.ok(lowest > radius * 0.999, `${world}, ${goal}, ${Math.round(flight.time)} s`)
        last = [x, y]
      })
    }
  }
})
