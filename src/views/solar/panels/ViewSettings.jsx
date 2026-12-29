// Switches and sliders of the view: orbits, labels, clock and light.
import { Fragment } from 'react'
import allTexts from '../../../config/solar/texts.json'
import Icon from '../../shared/Icon'

const texts = allTexts.view

export default function ViewSettings({ options, setOptions, close }) {
  const change = (name, value) => setOptions(current => ({ ...current, [name]: value }))
  return <aside className="panel layers" aria-label={texts.title}>
    <div className="panel-title">
      <h2>{texts.title}</h2>
      <button aria-label={texts.close} onClick={close}><Icon name="close"/></button>
    </div>
    {Object.entries(texts.switches).map(([name, label]) => <label key={name}>{label}
      <input type="checkbox" checked={options[name]} onChange={event => change(name, event.target.checked)}/>
    </label>)}
    {Object.entries(texts.sliders).map(([name, { label, most }]) => <label key={name}>{label}
      <input type="range" min="0" max={most} step=".01" value={options[name]} onChange={event => change(name, Number(event.target.value))}/>
    </label>)}
    <p>{texts.help.map((line, i) => <Fragment key={line}>{i > 0 && <br/>}{line}</Fragment>)}</p>
  </aside>
}
