// Shown when the flight is over: what happened, why, and the best readings.

import allTexts from '../../../config/rocket/texts.json'
import { standardGravity } from '../../../physics/flight'
import { explainResult } from '../../../format/flightResult'
import { fillText, formatDistance, formatNumber, formatSpeed } from '../../../format/numbers'
import Icon from '../../shared/Icon'

const texts = allTexts.result

export default function ResultCard({ flight, tryAgain, close }) {
  const { status, max, stages } = flight
  const readings = [
    [status === 'fell' ? texts.highest : texts.height, formatDistance(max.height)],
    [texts.fastest, formatSpeed(max.speed)],
    [texts.push, fillText(allTexts.telemetry.gees, { value: formatNumber(max.felt / standardGravity, 1) })],
    [texts.left, fillText(allTexts.telemetry.tonnes, { value: formatNumber(stages[0].propellant / 1000) })]
  ]
  return <section className={'result-card ' + status} role="status">
    <div className="panel-title">
      <h2>{texts.titles[status]}</h2>
      <button aria-label={allTexts.close} onClick={close}><Icon name="close"/></button>
    </div>
    <p>{explainResult(flight)}</p>
    {status !== 'grounded' && <dl className="peaks">
      {readings.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>}
    <button className="launch" onClick={tryAgain}>{texts.again}</button>
  </section>
}
