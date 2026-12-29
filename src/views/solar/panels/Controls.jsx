// The bottom bar: date, play and pause, and speed of time.
// rate: place in the list daysPerSecond of config/solar/settings.json. 0 is real time.
import Icon from '../../shared/Icon'
import SimClock from './SimClock'
import settings from '../../../config/solar/settings.json'
import allTexts from '../../../config/solar/texts.json'
import { fillText, formatFact } from '../../../format/numbers'

const rates = settings.daysPerSecond
const texts = allTexts.time
const HOURS_PER_DAY = 24

function speedText(rate) {
  const days = rates[rate]
  if (rate === 0) return texts.real
  if (days < 1) return fillText(texts.hours, { value: formatFact(days * HOURS_PER_DAY) })
  return fillText(days === 1 ? texts.day : texts.days, { value: days })
}

export default function Controls({ simulation, rate, setRate, paused, pause, today, clock }) {
  const speed = speedText(rate)
  return <footer>
    <div className="date">{clock && <SimClock simulation={simulation}/>}
      <button title={texts.nowLabel} onClick={today}><Icon name="reset" size={16}/>{texts.now}</button>
    </div>
    <div className="playback">
      <button disabled={rate === 0} aria-label={texts.slower} onClick={() => setRate(rate - 1)}><Icon name="slower"/></button>
      <button className="play" aria-label={paused ? texts.play : texts.pause} title={texts.playLabel} onClick={pause}>
        <Icon name={paused ? 'play' : 'pause'}/>
      </button>
      <button disabled={rate === rates.length - 1} aria-label={texts.faster} onClick={() => setRate(rate + 1)}><Icon name="faster"/></button>
      <input type="range" min="0" max={rates.length - 1} step="1" value={rate}
        aria-label={texts.speed} aria-valuetext={speed} onChange={event => setRate(Number(event.target.value))}/>
      <output>{paused ? texts.paused : speed}</output>
    </div>
    <div className="scale">{allTexts.scale}</div>
  </footer>
}
