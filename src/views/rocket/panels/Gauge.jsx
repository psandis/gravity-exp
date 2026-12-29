// A round gauge with a needle, like in a cockpit. It only shows the value it is given.
// Used by: FlightDataPanel.jsx. Sizes: "gauges" in config/rocket/look.json.

import look from '../../../config/rocket/look.json'
import { clamp, gaugePoint } from '../../../physics/formulas'

const { sweepDeg, radius, ticks } = look.gauges
const at = (share, distance = radius) => gaugePoint(share, sweepDeg, distance).map(value => value.toFixed(2)).join(' ')

/** Part of the round scale as an SVG path. from and to: 0–1. */
function arc(from, to) {
  const isOverHalf = (to - from) * sweepDeg > 180 ? 1 : 0
  return `M${at(from)} A${radius} ${radius} 0 ${isOverHalf} 1 ${at(to)}`
}

/**
 * value and full: the reading and the end of the scale. text: the reading in words, scale: what the end of the scale is.
 * mark: a place on the scale worth showing. danger: [from, to], the red part of the scale.
 */
export default function Gauge({ label, value, full, text, scale, mark, danger, isBig = false }) {
  const share = clamp(value / full, 0, 1)
  const isInDanger = danger && value >= danger[0] && value <= danger[1]
  return <div className={`gauge${isBig ? ' isBig' : ''}${isInDanger ? ' isInDanger' : ''}`}
    role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={full} aria-valuenow={clamp(value, 0, full)} aria-valuetext={text}>
    <svg viewBox="-50 -50 100 80" aria-hidden="true">
      <path className="scale" d={arc(0, 1)}/>
      {danger && <path className="danger" d={arc(danger[0] / full, Math.min(1, danger[1] / full))}/>}
      {share > 0 && <path className="reading" d={arc(0, share)}/>}
      {Array.from({ length: ticks + 1 }, (_, i) =>
        <path key={i} className="tick" d={`M${at(i / ticks, radius - 4)} L${at(i / ticks, radius - 9)}`}/>)}
      {mark && <path className="mark" d={`M${at(Math.min(1, mark / full), radius - 8)} L${at(Math.min(1, mark / full), radius + 6)}`}/>}
      <path className="needle" d={`M0 0 L${at(share, radius - 11)}`}/>
      <circle r="3.5"/>
    </svg>
    <strong>{text}</strong>
    <span>{label}</span>
    {scale && <small>{scale}</small>}
  </div>
}
