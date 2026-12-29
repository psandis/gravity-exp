// The bar at the bottom: cameras, speed of time and the information panels.

import rules from '../../config/rocket/flight.json'
import allTexts from '../../config/rocket/texts.json'
import { fillText } from '../../format/numbers'
import Icon from '../shared/Icon'

const texts = allTexts.bar
const infoPanels = ['world', 'compare', 'about']

export default function ControlBar({ launchClock, view, chooseView, openPanel, togglePanel, reset }) {
  const { paused } = launchClock
  return <footer className="rocketBar">
    <div className="views" role="radiogroup" aria-label={texts.camera}>
      {Object.entries(texts.views).map(([name, text]) =>
        <button key={name} role="radio" aria-checked={view === name} onClick={() => chooseView(name)}>{text}</button>)}
    </div>
    {launchClock.phase !== 'ready' && <div className="flightTime">
      <button className="play" aria-label={paused ? texts.continue : texts.pause} onClick={launchClock.togglePause}>
        <Icon name={paused ? 'play' : 'pause'}/>
      </button>
      <div role="radiogroup" aria-label={texts.rate}>
        {rules.time.rates.map(rate =>
          <button key={rate} role="radio" aria-checked={launchClock.currentRate === rate}
            disabled={rate > launchClock.fastestRate} onClick={() => launchClock.setRate(rate)}>
            {fillText(texts.rateValue, { rate })}
          </button>)}
      </div>
      <button onClick={reset}><Icon name="reset" size={16}/>{texts.again}</button>
    </div>}
    <div className="infos">
      {infoPanels.map(name =>
        <button key={name} aria-expanded={openPanel === name} onClick={() => togglePanel(name)}>{texts[name]}</button>)}
    </div>
  </footer>
}
