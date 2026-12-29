// Turns plain numbers into the text shown on screen, for example 7800 → "7.80 km/s".
// Units, limits and decimals are in config/units.json.
// Used by: every rocket panel and flightResult.js.

import units from '../config/units.json' with { type: 'json' }

export function formatNumber(value, decimals = 0) {
  return value.toLocaleString(units.locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** Picks the first unit that is large enough for the value, for example m or km. */
function formatWithUnit(value, choices) {
  if (!Number.isFinite(value)) return units.missing
  const choice = choices.find(option => option.below === undefined || Math.abs(value) < option.below)
  return formatNumber(value / choice.divideBy, choice.decimals) + ' ' + choice.unit
}

export const formatDistance = metres => formatWithUnit(metres, units.distance)
export const formatSpeed = metresPerSecond => formatWithUnit(metresPerSecond, units.speed)
export const formatPressure = pascals => formatWithUnit(pascals, units.pressure)

/** Flight time as minutes:seconds. Hours and days are added when the flight is that long. */
export function formatFlightTime(totalSeconds) {
  const wholeSeconds = Math.floor(totalSeconds)
  const seconds = wholeSeconds % 60
  const minutes = Math.floor(wholeSeconds / 60) % 60
  const hours = Math.floor(wholeSeconds / 3600) % 24
  const days = Math.floor(wholeSeconds / 86400)

  const parts = [minutes, seconds]
  if (wholeSeconds >= 3600) parts.unshift(hours)
  const time = parts.map(part => String(part).padStart(2, '0')).join(':')
  return days > 0 ? fillText(units.days, { days, time }) : time
}

/** Puts values into a text from the config: fillText('{value} km', { value: 5 }) → "5 km". */
export function fillText(text, values) {
  return text.replace(/\{(\w+)\}/g, (placeholder, name) => values[name] ?? placeholder)
}

/** A comparison such as 0.38 or 91, with only the digits that matter. */
export function formatRatio(value) {
  return value.toLocaleString(units.locale, { maximumSignificantDigits: units.ratioDigits })
}

/** A number with all the decimals it has in the config, for example 2439.7 → "2,439.7". */
export function formatFact(value) {
  return value.toLocaleString(units.locale)
}
