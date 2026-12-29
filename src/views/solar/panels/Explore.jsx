// List of all bodies, with a search. Enter opens the first one in the list.
import { useState } from 'react'
import planets from '../../../config/planets.json'
import settings from '../../../config/solar/settings.json'
import allTexts from '../../../config/solar/texts.json'
import { shortName } from '../../../format/bodyFacts'
import Icon from '../../shared/Icon'
import WorldImage from '../../shared/WorldImage'

const texts = allTexts.explore

export default function Explore({ select, close, selected }) {
  const [query, setQuery] = useState('')
  const wanted = query.trim().toLowerCase()
  const found = settings.order.filter(id => `${id} ${planets[id].name}`.toLowerCase().includes(wanted))

  function onKeyDown(event) {
    if (event.key === 'Enter' && found.length > 0) select(found[0])
  }

  return <aside className="panel explore" aria-label={texts.label}>
    <div className="panel-title">
      <h2>{texts.title}</h2>
      <button aria-label={texts.close} onClick={close}><Icon name="close"/></button>
    </div>
    <input autoFocus type="search" aria-label={texts.find} placeholder={texts.find} value={query}
      onChange={event => setQuery(event.target.value)} onKeyDown={onKeyDown}/>
    {!query && <button className="destination" onClick={() => select(null)}><Icon name="center" size={26}/>{texts.overview}</button>}
    {found.map(id => <button className="destination" key={id} aria-current={id === selected} onClick={() => select(id)}>
      {planets[id].texture ? <WorldImage id={id}/> : <Icon name="expand" size={26}/>}
      {shortName(id)}<Icon name="right" size={16}/>
    </button>)}
    {found.length === 0 && <p>{texts.nothing}</p>}
  </aside>
}
