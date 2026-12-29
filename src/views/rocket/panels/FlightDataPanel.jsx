// Readings of the rocket during the flight: time, gauges, forces and events.
// They come from the flight itself, whichever camera is chosen, and are renewed ten times a second
// (time.panelUpdateS in config/rocket/flight.json).

import look from '../../../config/rocket/look.json'
import rules from '../../../config/rocket/flight.json'
import vehicle from '../../../config/rocket/vehicle.json'
import allTexts from '../../../config/rocket/texts.json'
import { standardGravity } from '../../../physics/flight'
import { circularOrbitSpeed } from '../../../physics/formulas'
import { fillText, formatDistance, formatFlightTime, formatNumber, formatSpeed } from '../../../format/numbers'
import Gauge from './Gauge'
import { Rows } from './parts'

const { gauges } = look
const texts = allTexts.telemetry
const tonnes = kilograms => fillText(texts.tonnes, { value: formatNumber(kilograms / 1000) })

/** Speed, height, thrust, fuel and acceleration as round gauges. Every value is read straight from the flight. */
function Gauges({ flight, fuelPercent }) {
  // Close to the ground speed is measured against the ground, in space against the stars.
  const isInSpace = flight.height > flight.world.airTop
  const height = Math.max(0, flight.height)
  const heightScale = gauges.heightScalesM.find(full => height <= full) ?? height
  const thrustPercent = flight.engineOn ? flight.throttle * flight.settings.thrust : 0
  const upTo = value => fillText(texts.upTo, { value })
  return <div className="gauges">
    <Gauge isBig label={isInSpace ? texts.speedInSpace : texts.speedFromGround}
      value={isInSpace ? flight.speed : flight.airspeed} full={flight.escape}
      text={formatSpeed(isInSpace ? flight.speed : flight.airspeed)}
      mark={circularOrbitSpeed(flight.world.mu, flight.distance)} scale={texts.speedScale}/>
    <Gauge isBig label={texts.height} value={height} full={heightScale}
      text={formatDistance(height)} scale={upTo(formatDistance(heightScale))}/>
    <Gauge label={texts.thrust} value={thrustPercent} full={Math.max(100, flight.settings.thrust)}
      text={fillText(texts.percent, { value: formatNumber(thrustPercent) })}/>
    <Gauge label={texts.fuelGauge} value={fuelPercent} full={100} danger={[0, gauges.lowFuelPercent]}
      text={fillText(texts.percent, { value: formatNumber(fuelPercent) })}/>
    <Gauge label={texts.feltGauge} value={flight.felt / standardGravity} full={gauges.fullG} danger={[rules.display.highG, gauges.fullG]}
      text={fillText(texts.gees, { value: formatNumber(flight.felt / standardGravity, 1) })}/>
  </div>
}

export default function FlightDataPanel({ flight, launchClock }) {
  const [stage] = flight.stages
  const stageInfo = vehicle.stages[stage.name]
  const isCountdown = launchClock.phase === 'countdown'
  const time = isCountdown
    ? fillText(texts.before, { time: formatFlightTime(Math.ceil(launchClock.countdown)) })
    : fillText(texts.after, { time: formatFlightTime(flight.time) })
  const throttle = fillText(texts.throttle, { value: formatNumber(flight.throttle * flight.settings.thrust) })
  const status = flight.engineOn && !isCountdown ? fillText(texts.stage, { stage: stageInfo.name, throttle }) : stageInfo.name

  const fuelPercent = stage.propellant / (stageInfo.propellantT * 1000) * 100
  const isDeepUnderground = flight.low < -flight.world.radius / 2

  return <section className="rocketPanel telemetry" aria-label={texts.label}>
    <div className="time"><strong>{time}</strong><small>{status}</small></div>
    <Gauges {...{ flight, fuelPercent }}/>
    <Rows rows={[
      [texts.escape, formatSpeed(flight.escape)],
      [texts.fuel, fillText(texts.fuelValue, { percent: formatNumber(fuelPercent), tonnes: formatNumber(stage.propellant / 1000) })],
      [texts.mass, tonnes(flight.mass)],
      [texts.thrust, fillText(texts.meganewtons, { value: formatNumber(flight.thrust / 1e6, 1) })],
      [texts.ratio, fillText(allTexts.setup.times, { value: formatNumber(flight.thrust / (flight.mass * flight.gravity), 2) })],
      [texts.felt, fillText(texts.gees, { value: formatNumber(flight.felt / standardGravity, 2) })],
      [texts.low, isDeepUnderground ? texts.below : formatDistance(flight.low)],
      [texts.high, formatDistance(Math.max(0, flight.high))]
    ]}/>
    <ol className="events">
      {flight.events.map(event => <li key={event.name}>
        <time>{formatFlightTime(event.time)}</time>
        {allTexts.events[event.name]}
        <span>{formatDistance(Math.max(0, event.height))}</span>
      </li>)}
    </ol>
  </section>
}
