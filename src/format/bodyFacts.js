// Facts of a planet, moon or station as text, for example "6,371 km" or "From Sun: 0.9834 AU".
// Used by: Summary.jsx, InfoPanel.jsx and Tooltip.jsx in views/solar/panels.

import planets from '../config/planets.json' with { type: 'json' }
import texts from '../config/solar/texts.json' with { type: 'json' }
import { ASTRONOMICAL_UNIT_KM, stationSpeed } from '../physics/solar.js'
import { MINUTES_PER_DAY } from '../physics/formulas.js'
import { fillText, formatFact, formatNumber } from './numbers.js'

const { units } = texts

export const isStation = id => planets[id].type === 'station'
export const shortName = id => planets[id].shortName ?? planets[id].name
export const parentOf = id => planets[id].parent ?? 'sun'

export const gravityText = id => fillText(units.gravity, { value: planets[id].surfaceGravity })
export const temperatureText = id => fillText(units.celsius, { value: planets[id].surfaceTempC })
export const altitudeText = id => fillText(units.about, { value: fillText(units.km, { value: planets[id].altitudeKm }) })

/** Name and value of the size: a radius, or the span of a station. */
export function sizeFact(id) {
  const { radiusKm, spanM } = planets[id]
  return isStation(id)
    ? [texts.body.span, fillText(units.m, { value: spanM })]
    : [texts.body.radius, fillText(units.km, { value: formatFact(radiusKm) })]
}

/** Time of one orbit: minutes for a station, days for the others. */
export function periodText(id) {
  const days = planets[id].orbitalPeriodDays
  return isStation(id)
    ? fillText(units.minutes, { value: formatNumber(days * MINUTES_PER_DAY, 1) })
    : fillText(units.days, { value: formatFact(days) })
}

/** Distance now: to Earth in km for the Moon and the station, to the Sun in AU for the others. */
export function distanceText(id, system) {
  const km = system[id].position.distanceTo(system[parentOf(id)].position)
  return parentOf(id) === 'sun'
    ? fillText(units.au, { value: formatNumber(km / ASTRONOMICAL_UNIT_KM, 4) })
    : fillText(units.km, { value: formatNumber(km) })
}

/** Speed now, compared to the body it goes around. */
export function speedText(id, system) {
  const kmPerS = isStation(id) ? stationSpeed : system[id].velocity.distanceTo(system[parentOf(id)].velocity)
  return fillText(units.speed, { value: formatNumber(kmPerS, 2) })
}
