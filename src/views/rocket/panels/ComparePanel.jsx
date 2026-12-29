// The same rocket with the same settings launched from every world.

import { useMemo } from 'react'
import allTexts from '../../../config/rocket/texts.json'
import { compareWorlds } from '../../../physics/flight'
import { fillText, formatNumber, formatSpeed } from '../../../format/numbers'
import WorldImage from '../../shared/WorldImage'
import { SidePanel } from './parts'

const texts = allTexts.compare

export default function ComparePanel({ settings, change, close }) {
  const flights = useMemo(() => compareWorlds(settings), [settings])
  const summary = fillText(texts.summary, { ...settings, vehicle: allTexts.setup.vehicles[settings.vehicle] })

  function choose(world) {
    change({ world })
    close()
  }

  return <SidePanel className="compare" title={texts.title} close={close}>
    <p>{summary}</p>
    <div className="scroll"><table>
      <thead><tr>{texts.columns.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{flights.map(({ world, status, pad }) => <tr key={world.id} aria-current={world.id === settings.world}>
        <th scope="row"><button onClick={() => choose(world.id)}><WorldImage id={world.id}/>{world.name}</button></th>
        <td className={'result ' + status}>{allTexts.result.titles[status]}</td>
        <td>{fillText(texts.percent, { value: formatNumber(Math.ceil(pad.needed)) })}</td>
        <td>{fillText(allTexts.world.gravityValue, { value: formatNumber(world.gravity, 1) })}</td>
        <td>{formatSpeed(world.circular)}</td>
        <td>{formatSpeed(world.escape)}</td>
      </tr>)}</tbody>
    </table></div>
  </SidePanel>
}
