// Explains the two lines of the Space view: the path already flown and the path ahead.
// Only text on the picture. The lines are drawn by scene/FlightPath.jsx.

import look from '../../../config/rocket/look.json'
import allTexts from '../../../config/rocket/texts.json'

const texts = allTexts.legend
const { flown, ahead, showAheadAboveM } = look.path

export default function PathLegend({ flight }) {
  const hasPathAhead = flight.height > showAheadAboveM && flight.status !== 'fell'
  return <ul className="pathLegend" aria-label={texts.label}>
    <li><i style={{ borderColor: flown.color }}/>{texts.flown}</li>
    {hasPathAhead && <li>
      <i className="dashed" style={{ borderColor: ahead.color }}/>{flight.engineOn ? texts.ahead : texts.aheadCoasting}
    </li>}
  </ul>
}
