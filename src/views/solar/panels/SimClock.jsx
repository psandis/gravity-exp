// Date and time of the simulation, in UTC.
import { useSyncExternalStore } from 'react'
import texts from '../../../config/solar/texts.json'
import { fillText } from '../../../format/numbers'

const date = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })

export default function SimClock({ simulation }) {
  const time = new Date(useSyncExternalStore(simulation.subscribe, simulation.snapshot))
  const iso = time.toISOString() // 2026-12-29T10:15:00.000Z
  const hoursAndMinutes = iso.slice(11, 16)
  return <time dateTime={iso}>{date.format(time)} <span>{fillText(texts.time.clock, { time: hoursAndMinutes })}</span></time>
}
