// Small building blocks shared by the panels of the rocket view.

import texts from '../../../config/rocket/texts.json'
import Icon from '../../shared/Icon'

/** A few buttons of which one is chosen. options: { key: text } */
export function Choice({ label, value, options, onChange }) {
  return <div className="choice" role="radiogroup" aria-label={label}>
    <span>{label}</span>
    <div>{Object.entries(options).map(([key, text]) =>
      <button key={key} role="radio" aria-checked={value === key} onClick={() => onChange(key)}>{text}</button>)}
    </div>
  </div>
}

/** children: shown right under the slider, for example a ThrustScale. */
export function Slider({ label, unit, value, limits: [min, max], step, onChange, children }) {
  return <label className="slider">
    <span>{label}<strong>{value} {unit}</strong></span>
    <input type="range" {...{ min, max, step, value }} onChange={event => onChange(Number(event.target.value))}/>
    {children}
  </label>
}

/**
 * Coloured scale under the thrust slider: red = stays on the ground, green = lifts,
 * orange = lifts, but the real engines do not give that much. The mark shows the smallest thrust that lifts.
 */
export function ThrustScale({ limits: [min, max], needed, real, markText }) {
  const share = percent => Math.min(1, Math.max(0, (percent - min) / (max - min))) * 100
  const lifts = share(needed)
  const overReal = Math.max(lifts, share(real))
  const colors = `linear-gradient(90deg, var(--bad) ${lifts}%, var(--good) ${lifts}% ${overReal}%, var(--over) ${overReal}%)`
  return <div className="thrustScale">
    <div className="zones" style={{ background: colors }}>
      {needed <= max && <b style={{ left: `${lifts}%` }}/>}
    </div>
    {needed <= max && <span style={{ left: `${Math.min(82, Math.max(18, lifts))}%` }}>{markText}</span>}
  </div>
}

/** A bar with a mark that shows how much is needed. */
export function NeedBar({ label, text, value, needed, isEnough }) {
  const fullWidth = Math.max(value, needed) * 1.08
  const percent = amount => `${amount / fullWidth * 100}%`
  const quality = isEnough ? 'good' : 'bad'
  return <div className="need">
    <div>{label}<strong className={quality}>{text}</strong></div>
    <div className="track">
      <i className={quality} style={{ width: percent(value) }}/>
      <b style={{ left: percent(needed) }}/>
    </div>
  </div>
}

/** A list of names and values. rows: [name, value, optional class name] */
export function Rows({ rows }) {
  return <dl>{rows.map(([name, value, className]) =>
    <div className="row" key={name}><dt>{name}</dt><dd className={className}>{value}</dd></div>)}
  </dl>
}

/** A side panel with a title and a close button. */
export function SidePanel({ title, className, close, children }) {
  return <aside className={'panel ' + className} aria-label={title}>
    <div className="panel-title">
      <h2>{title}</h2>
      <button aria-label={texts.close} onClick={close}><Icon name="close"/></button>
    </div>
    {children}
  </aside>
}
