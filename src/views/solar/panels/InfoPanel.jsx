// Everything about one body: description, facts, your weight there, its place now and Wikipedia.
import { useEffect, useState, useSyncExternalStore } from 'react'
import planets from '../../../config/planets.json'
import settings from '../../../config/solar/settings.json'
import allTexts from '../../../config/solar/texts.json'
import generalUnits from '../../../config/units.json'
import { distanceText, isStation, parentOf, periodText, sizeFact } from '../../../format/bodyFacts'
import { fillText, formatNumber } from '../../../format/numbers'
import { weight } from '../../../physics/formulas'
import Icon from '../../shared/Icon'

const texts = allTexts.details
const { units } = allTexts
const { firstKg, mostKg } = settings.weight

/** Distance and x, y, z from the body it goes around. */
function Place({ id, simulation }) {
  useSyncExternalStore(simulation.subscribe, simulation.snapshot)
  const { system } = simulation
  const { position } = system[id]
  const parent = system[parentOf(id)].position
  return <>
    <h3>{fillText(texts.relative, { parent: allTexts.parents[parentOf(id)].long })}</h3>
    <dl>
      <dt>{texts.distance}</dt><dd>{distanceText(id, system)}</dd>
      {Object.entries(texts.axes).map(([axis, name]) => <div className="row" key={axis}>
        <dt>{name}</dt><dd>{fillText(units.km, { value: formatNumber(position[axis] - parent[axis]) })}</dd>
      </div>)}
    </dl>
  </>
}

function Weight({ name, gravity }) {
  const [mass, setMass] = useState(String(firstKg))
  const isValid = mass !== '' && Number(mass) >= 0 && Number(mass) <= mostKg
  return <>
    <h3>{fillText(texts.weight, { name })}</h3>
    <label className="weight">{texts.yourMass}
      <input type="number" min="0" max={mostKg} value={mass} onChange={event => setMass(event.target.value)}/>
      <strong>{isValid ? fillText(units.newton, { value: formatNumber(weight(Number(mass), gravity), 1) }) : generalUnits.missing}</strong>
    </label>
  </>
}

/** First paragraph of the article. The rest of the panel works without a connection. */
function Wikipedia({ articleName }) {
  const [summary, setSummary] = useState(null) // null = loading, '' = not available
  const page = encodeURIComponent(articleName)
  useEffect(() => {
    const request = new AbortController()
    async function read() {
      let text = ''
      try {
        const response = await fetch(settings.wikipedia.summary + page, { signal: request.signal })
        if (response.ok) text = (await response.json()).extract ?? ''
      } catch { /* no connection: the text stays empty */ }
      if (!request.signal.aborted) setSummary(text)
    }
    read()
    return () => request.abort()
  }, [page])
  return <>
    <h3>{texts.wikipedia}</h3>
    <p>{summary === null ? texts.loading : summary || texts.unavailable}</p>
    <a target="_blank" rel="noreferrer" href={settings.wikipedia.article + page}>{texts.open}</a>
  </>
}

export default function InfoPanel({ id, close, simulation }) {
  const body = planets[id]
  const [massDigits, massPower] = body.massKg.toExponential(3).split('e+')
  const [sizeName, size] = sizeFact(id)
  return <aside className="panel details" aria-label={texts.label}>
    <div className="panel-title">
      <h2>{body.name}</h2>
      <button aria-label={texts.close} onClick={close}><Icon name="close"/></button>
    </div>
    <p>{body.description}</p>
    {body.note && <p>{body.note}</p>}
    <dl>
      <dt>{texts.mass}</dt><dd>{massDigits} × 10<sup>{massPower}</sup> {units.kg}</dd>
      <dt>{sizeName}</dt><dd>{size}</dd>
      {!isStation(id) && <><dt>{texts.rotation}</dt><dd>{fillText(units.days, { value: body.rotationPeriodDays })}</dd></>}
      {body.orbitalPeriodDays > 0 && <><dt>{allTexts.body.period}</dt><dd>{periodText(id)}</dd></>}
    </dl>
    {!isStation(id) && <Weight name={body.name} gravity={body.surfaceGravity}/>}
    {id !== 'sun' && <Place id={id} simulation={simulation}/>}
    <Wikipedia articleName={body.wikipediaKey}/>
  </aside>
}
