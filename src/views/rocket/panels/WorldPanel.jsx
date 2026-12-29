// Facts about launching from the chosen world, compared with Earth.

import planets from '../../../config/planets.json'
import allTexts from '../../../config/rocket/texts.json'
import { getWorld } from '../../../physics/flight'
import { nameInSentence } from '../../../format/flightResult'
import { fillText, formatNumber, formatPressure, formatRatio, formatSpeed } from '../../../format/numbers'
import { SidePanel } from './parts'

const texts = allTexts.world
const earth = getWorld('earth')

export default function WorldPanel({ worldId, close }) {
  const world = getWorld(worldId)
  const isEarth = worldId === 'earth'
  const headStart = ({ rotation, radius }) => rotation * radius
  const temperature = fillText(texts.celsius, { value: formatNumber(planets[worldId].surfaceTempC) })
  // name, value, compared with Earth
  const rows = [
    [texts.gravity, fillText(texts.gravityValue, { value: formatNumber(world.gravity, 2) }), world.gravity / earth.gravity],
    [texts.escape, formatSpeed(world.escape), world.escape / earth.escape],
    [texts.orbit, formatSpeed(world.circular), world.circular / earth.circular],
    [texts.rotation, formatSpeed(headStart(world)), headStart(world) / headStart(earth)],
    [texts.pressure, world.pressure ? formatPressure(world.pressure) : texts.none, world.pressure / earth.pressure],
    [texts.temperature, temperature, null]
  ]
  return <SidePanel className="rocketInfo" close={close} title={fillText(texts.title, { name: nameInSentence(world) })}>
    <table>
      <thead><tr><td/><th scope="col">{world.name}</th>{!isEarth && <th scope="col">{texts.ratio}</th>}</tr></thead>
      <tbody>{rows.map(([name, value, ratio]) => <tr key={name}>
        <th scope="row">{name}</th>
        <td>{value}</td>
        {!isEarth && <td>{ratio === null ? '' : formatRatio(ratio)}</td>}
      </tr>)}</tbody>
    </table>
    {world.place.air && <p>{fillText(texts.air, { name: world.place.air.name.toLowerCase() })}</p>}
    {world.place.considerations.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
  </SidePanel>
}
