// Facts about the real rocket, what is estimated, and where the figures come from.

import vehicle from '../../../config/rocket/vehicle.json'
import allTexts from '../../../config/rocket/texts.json'
import { fillText, formatFlightTime, formatNumber } from '../../../format/numbers'
import { SidePanel } from './parts'

const texts = allTexts.about
const metres = value => fillText(texts.metres, { value })
const tonnes = value => fillText(texts.tonnes, { value: formatNumber(value) })

function listEngines(stage) {
  return Object.entries(stage.engines)
    .map(([id, count]) => fillText(texts.engineCount, { count, name: vehicle.engines[id].name }))
    .join(', ')
}

export default function RocketInfoPanel({ close }) {
  const stages = Object.values(vehicle.stages)
  const { flight, boosterCutoffS, shipCutoffS } = vehicle.reference
  const rows = [
    [texts.length, stage => metres(stage.lengthM)],
    [texts.diameter, () => metres(vehicle.diameterM)],
    [texts.propellant, stage => tonnes(stage.propellantT)],
    [texts.dry, stage => tonnes(stage.dryT)],
    [texts.engines, listEngines]
  ]
  return <SidePanel className="rocketInfo" title={fillText(texts.title, vehicle)} close={close}>
    <table>
      <thead><tr><td/>{stages.map(stage => <th key={stage.name} scope="col">{stage.name}</th>)}</tr></thead>
      <tbody>{rows.map(([name, getValue]) => <tr key={name}>
        <th scope="row">{name}</th>
        {stages.map(stage => <td key={stage.name}>{getValue(stage)}</td>)}
      </tr>)}</tbody>
    </table>
    <h3>{texts.compareTitle}</h3>
    <p>{fillText(texts.compare, { flight, booster: formatFlightTime(boosterCutoffS), ship: formatFlightTime(shipCutoffS) })}</p>
    <h3>{texts.estimatedTitle}</h3>
    {texts.notes.map(note => <p key={note}>{note}</p>)}
    <h3>{texts.sources}</h3>
    <ul>{vehicle.sources.map(({ url, label }) =>
      <li key={url}><a href={url} target="_blank" rel="noreferrer">{label} ↗</a></li>)}
    </ul>
  </SidePanel>
}
