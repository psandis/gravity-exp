import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { ASTRONOMICAL_UNIT_KM as AU, createSimulation, createSystem } from '../src/physics/solar.js'
import { daysSinceEpoch, spinAngle } from '../src/physics/formulas.js'
import orbits from '../src/config/orbits.json' with { type:'json' }
import data from '../src/config/planets.json' with { type:'json' }

const epoch = new Date('2000-01-01T12:00:00Z')
const near = (a,b,tolerance) => assert.ok(Math.abs(a-b)<tolerance, a+' vs '+b)

test('J2000, eccentricity, inclination and Earth–Moon barycentre',()=>{
  assert.equal(daysSinceEpoch(epoch,orbits.epoch),0)
  const {system} = createSystem(epoch)
  const {earth,moon,mercury}=system
  const barycentre=earth.position.clone().lerp(moon.position,moon.gravityParameter/(earth.gravityParameter+moon.gravityParameter))
  near(barycentre.x/AU,-.17717,.0002)
  near(barycentre.z/AU,-.96721,.0002)
  const peri = mercury.orbit.pointAt(0,new Vector3()).length()
  const aph = mercury.orbit.pointAt(Math.PI,new Vector3()).length()
  assert.ok(aph>peri*1.5)
  assert.ok(Math.abs(mercury.position.y)>100000)
})

test('mutual forces balance and moving the visual scale cannot move a body',()=>{
  const sim=createSystem(epoch)
  const sum=new Vector3()
  for (const body of Object.values(sim.system)) {
    if (body.gravityParameter) sum.addScaledVector(body.acceleration,body.gravityParameter)
  }
  assert.ok(sum.length()<1e-10)
  assert.ok(sim.system.sun.acceleration.length()>0)
  const before=sim.system.earth.position.clone()
  sim.system.earth.display.set(4,2,1)
  sim.advance(0)
  assert.ok(sim.system.earth.position.equals(before))
})

test('a year of integration keeps the Moon bound and Earth near its starting position',()=>{
  const sim=createSystem(epoch)
  const {earth,moon,sun}=sim.system
  const p=earth.position.clone()
  for(let i=0;i<365;i++) {
    sim.advance(1)
    const km=moon.position.distanceTo(earth.position)
    assert.ok(km>325000 && km<440000)
  }
  sim.advance(.25)
  assert.ok(earth.position.clone().sub(sun.position).distanceTo(p)<AU*.003)
})

test('the ISS stays relative to Earth and completes one revolution per model period',()=>{
  const sim=createSystem(epoch)
  const {earth,iss}=sim.system
  const start=iss.position.clone().sub(earth.position)
  sim.advance(data.iss.orbitalPeriodDays/2)
  assert.ok(iss.position.clone().sub(earth.position).add(start).length()<1e-6)
  sim.advance(data.iss.orbitalPeriodDays/2)
  assert.ok(iss.position.clone().sub(earth.position).distanceTo(start)<1e-6)
})

test('rotation follows the body period and stops when the simulation stops',()=>{
  for (const body of Object.values(data)) {
    if (body.visualRotation!==false) near(spinAngle(body,body.rotationPeriodDays/2),Math.PI,1e-10)
  }
  const sim=createSystem(epoch)
  sim.advance(0)
  assert.equal(sim.days,0)
})

test('telemetry sends at most four snapshots per second and none while paused',()=>{
  const sim=createSimulation(epoch)
  let calls=0
  const stop=sim.subscribe(()=>calls++)
  for(let i=0;i<120;i++) {
    sim.advance(.001)
    sim.publish(1/120)
  }
  assert.ok(calls>=3 && calls<=4)
  const n=calls
  for(let i=0;i<120;i++) sim.publish(1/120)
  assert.equal(calls,n)
  stop()
  sim.advance(1)
  sim.publish(1)
  assert.equal(calls,n)
})

