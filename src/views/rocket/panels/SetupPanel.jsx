// Settings before launch: world, rocket, goal, thrust, fuel and cargo.
// The thrust slider shows how much is needed to lift off, and the bar at the bottom whether the goal can be reached.

import planets from '../../../config/planets.json'
import vehicle from '../../../config/rocket/vehicle.json'
import rules from '../../../config/rocket/flight.json'
import allTexts from '../../../config/rocket/texts.json'
import { checkLiftoff, getWorld, smallestLiftingThrust, speedInTanks, waysToLift, worldIds } from '../../../physics/flight'
import { fillText, formatNumber, formatSpeed } from '../../../format/numbers'
import { describeWay } from '../../../format/flightResult'
import WorldImage from '../../shared/WorldImage'
import { Choice, NeedBar, Slider, ThrustScale } from './parts'

const texts = allTexts.setup
const { limits, sliderSteps, display } = rules
const REAL_THRUST_PERCENT = 100 // by definition: 100 % is the published thrust of the real engines

/** The thrust slider, the thrust that is needed to lift off, and the reason in one line. */
function ThrustControl({ settings, world, liftoff, change }) {
  const needed = smallestLiftingThrust(liftoff)
  const lifts = liftoff.ratio > 1
  const values = {
    percent: settings.thrust,
    needed: formatNumber(needed),
    mass: formatNumber(liftoff.mass / 1000),
    gravity: formatNumber(world.gravity, 2),
    weight: formatNumber(liftoff.weight / 1e6, 1),
    thrust: formatNumber(liftoff.thrust / 1e6, 1)
  }
  const answer = lifts ? texts.lifts : needed > limits.thrust[1] ? texts.neverLifts : texts.staysDown
  return <div className="thrustControl">
    <Slider label={texts.thrust} unit={texts.thrustUnit} value={settings.thrust} limits={limits.thrust} step={sliderSteps.thrust}
      onChange={thrust => change({ thrust })}>
      <ThrustScale limits={limits.thrust} needed={needed} real={REAL_THRUST_PERCENT}
        markText={fillText(texts.liftMark, { percent: values.needed })}/>
    </Slider>
    <p className={lifts ? 'good' : 'bad'} role="status">{fillText(answer, values)}</p>
    <p>{fillText(texts.why, values)}{settings.thrust > REAL_THRUST_PERCENT && ` ${texts.thrustOver}`}</p>
  </div>
}

/** Every step from the settings to "does it lift", with the numbers in use. */
function LiftCalculation({ settings, world, liftoff }) {
  const tonnes = kilograms => formatNumber(kilograms / 1000)
  const meganewtons = newtons => formatNumber(newtons / 1e6, 1)
  const { engines } = vehicle.stages[settings.vehicle === 'ship' ? 'ship' : 'booster']
  const values = {
    empty: tonnes(liftoff.mass - liftoff.propellant - settings.payload * 1000),
    fuel: tonnes(liftoff.propellant),
    cargo: formatNumber(settings.payload),
    mass: tonnes(liftoff.mass),
    gravity: formatNumber(world.gravity, 2),
    weight: meganewtons(liftoff.weight),
    engines: Object.values(engines).reduce((sum, count) => sum + count, 0),
    percent: settings.thrust,
    thrust: meganewtons(liftoff.thrust),
    full: meganewtons(liftoff.weight / liftoff.needed * 100),
    ratio: formatNumber(liftoff.ratio, 2),
    needed: formatNumber(liftoff.needed, 1)
  }
  return <details className="sums">
    <summary>{texts.calculation}</summary>
    <dl>
      {Object.values(texts.sums).map(({ name, sum, result }) => <div key={name}>
        <dt>{name}<small>{fillText(sum, values)}</small></dt>
        <dd>{fillText(result, values)}</dd>
      </div>)}
    </dl>
  </details>
}

/** Ready-made changes for a rocket that is too heavy. A click takes the change into use. */
function LiftHelp({ settings, world, change }) {
  const ways = waysToLift(world, settings)
  return <div className="liftHelp" role="status">
    <p>{ways.length ? texts.tooHeavy : allTexts.result.noWay}</p>
    {ways.map(way => <button key={way.name} onClick={() => change(way.change)}>{describeWay(way)}</button>)}
  </div>
}

export default function SetupPanel({ settings, change, launch }) {
  const world = getWorld(settings.world)
  const liftoff = checkLiftoff(world, settings)
  const availableSpeed = speedInTanks(settings)
  const neededSpeed = settings.goal === 'escape' ? world.escape : world.circular

  return <section className="rocketPanel setup" aria-label={texts.label}>
    <div className="rocketTitle">
      <h1>{vehicle.name}</h1>
      <small>{fillText(texts.place, { world: world.name, place: world.place.place })}</small>
    </div>
    <div className="worlds" role="radiogroup" aria-label={texts.from}>
      {worldIds.map(id =>
        <button key={id} role="radio" aria-checked={id === settings.world} onClick={() => change({ world: id })}>
          <WorldImage id={id}/>{planets[id].name}
        </button>)}
    </div>
    <Choice label={texts.rocket} value={settings.vehicle} options={texts.vehicles} onChange={value => change({ vehicle: value })}/>
    <Choice label={texts.goal} value={settings.goal} options={texts.goals} onChange={goal => change({ goal })}/>
    <ThrustControl {...{ settings, world, liftoff, change }}/>
    <Slider label={texts.fuel} unit={texts.fuelUnit} value={settings.fuel} limits={limits.fuel} step={sliderSteps.fuel}
      onChange={fuel => change({ fuel })}/>
    <Slider label={texts.payload} unit={texts.payloadUnit} value={settings.payload} limits={limits.payload} step={sliderSteps.payload}
      onChange={payload => change({ payload })}/>
    <label className="check">
      <input type="checkbox" checked={settings.reserve} onChange={event => change({ reserve: event.target.checked })}/>
      {texts.reserve}
    </label>
    <div className="needs">
      <NeedBar label={fillText(texts.speed, { goal: texts.goalSpeeds[settings.goal], need: formatSpeed(neededSpeed) })}
        text={formatSpeed(availableSpeed)} value={availableSpeed} needed={neededSpeed}
        isEnough={availableSpeed > neededSpeed * display.speedMargin}/>
    </div>
    {liftoff.ratio <= 1 && <LiftHelp {...{ settings, world, change }}/>}
    <button className="launch" onClick={launch}>{texts.launch}</button>
    <LiftCalculation {...{ settings, world, liftoff }}/>
  </section>
}
