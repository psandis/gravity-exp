// The small panel about the chosen body. On a wide screen it can be dragged by its title.
import { useRef, useState, useSyncExternalStore } from 'react'
import planets from '../../../config/planets.json'
import settings from '../../../config/solar/settings.json'
import allTexts from '../../../config/solar/texts.json'
import {
  altitudeText, distanceText, gravityText, isStation, parentOf, periodText, shortName, sizeFact, speedText, temperatureText
} from '../../../format/bodyFacts'
import { fillText } from '../../../format/numbers'
import { clamp } from '../../../physics/formulas'
import Icon from '../../shared/Icon'

const texts = allTexts.body

/** Distance and speed change all the time, so they follow the simulation. */
function OrbitReadout({ id, simulation }) {
  useSyncExternalStore(simulation.subscribe, simulation.snapshot)
  return <>
    <dt>{fillText(texts.from, { parent: allTexts.parents[parentOf(id)].short })}</dt>
    <dd>{distanceText(id, simulation.system)}</dd>
    <dt>{texts.speed}</dt><dd>{speedText(id, simulation.system)}</dd>
  </>
}

/** Mouse and touch events for the title, to move the panel around the window. */
function usePanelDrag() {
  const grabbedAt = useRef(null) // place of the pointer inside the panel
  const { topPx, bottomPx } = settings.panelEdges
  return {
    onPointerDown(event) {
      if (event.target.closest('button') || innerWidth < settings.narrowBelowPx) return
      const panel = event.currentTarget.parentElement.getBoundingClientRect()
      grabbedAt.current = { x: event.clientX - panel.x, y: event.clientY - panel.y }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove(event) {
      if (!grabbedAt.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
      const panel = event.currentTarget.parentElement
      panel.style.left = clamp(event.clientX - grabbedAt.current.x, 0, innerWidth - panel.offsetWidth) + 'px'
      panel.style.top = clamp(event.clientY - grabbedAt.current.y, topPx, innerHeight - panel.offsetHeight - bottomPx) + 'px'
    },
    onLostPointerCapture() { grabbedAt.current = null }
  }
}

export default function Summary({ id, simulation, showDetails }) {
  const [isSmall, setIsSmall] = useState(false)
  const drag = usePanelDrag()
  const { kind, temperatureAt } = planets[id]
  const [sizeName, size] = sizeFact(id)
  return <section className={isSmall ? 'summary compact' : 'summary'}>
    <div className="target" {...drag}>
      <div><h1>{shortName(id)}</h1><small>{kind}</small></div>
      <button className="collapse" aria-label={isSmall ? texts.show : texts.hide} aria-expanded={!isSmall} onClick={() => setIsSmall(!isSmall)}>
        <Icon name={isSmall ? 'plus' : 'minus'} size={16}/>
      </button>
    </div>
    <dl className="readings">
      {isStation(id)
        ? <><dt>{texts.altitude}</dt><dd>{altitudeText(id)}</dd></>
        : <><dt>{texts.gravity}</dt><dd>{gravityText(id)}</dd></>}
      <dt>{sizeName}</dt><dd>{size}</dd>
      <dt>{texts.temperature[temperatureAt]}</dt><dd>{temperatureText(id)}</dd>
    </dl>
    {id !== 'sun' && <dl className="orbit">
      <OrbitReadout id={id} simulation={simulation}/>
      <dt>{texts.period}</dt><dd>{periodText(id)}</dd>
    </dl>}
    <button className="more" onClick={showDetails}>{texts.details}<Icon name="right" size={15}/></button>
  </section>
}
