// Texts and buttons on top of the intro. A click, Esc or Space skips it.
//
// shot: number of the shot that is shown, or null while the camera flies to the next one.
// finish(world): ends the intro. With a world the rocket view opens there.
// Used by: ../SolarView.jsx. Texts: config/solar/intro.json.

import { useEffect } from 'react'
import planets from '../../../config/planets.json'
import intro from '../../../config/solar/intro.json'
import { fillText, formatNumber } from '../../../format/numbers'
import StarshipIcon from '../../shared/StarshipIcon'

const { shots, texts, launchWorld } = intro

function Caption({ shot }) {
  const { body, text } = shots[shot]
  const { name, surfaceGravity } = planets[body]
  return <div className="introCaption" key={shot}>
    <p>{text}</p>
    {body !== 'sun' && <small>{fillText(texts.gravity, { name, gravity: formatNumber(surfaceGravity, 1) })}</small>}
  </div>
}

function LastCard({ finish }) {
  return <div className="introEnd">
    <h1>{texts.title}</h1>
    <p>{texts.summary}</p>
    <div>
      <button className="introLaunch" autoFocus onClick={() => finish(launchWorld)}><StarshipIcon/>{texts.launch}</button>
      <button className="introExplore" onClick={() => finish()}>{texts.explore}</button>
    </div>
  </div>
}

export default function IntroTexts({ shot, finish }) {
  const isEnd = shot === shots.length - 1

  useEffect(() => {
    function onKeyDown(event) {
      const isSkip = event.key === 'Escape' || (event.code === 'Space' && !event.target.closest('button'))
      if (!isSkip) return
      event.preventDefault()
      finish()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [finish])

  return <section className="intro" aria-label={texts.label} onClick={isEnd ? undefined : () => finish()}>
    {isEnd ? <LastCard finish={finish}/> : shot !== null && <Caption shot={shot}/>}
    {!isEnd && <button className="introSkip">{texts.skip}</button>}
  </section>
}
