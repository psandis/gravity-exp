// The outline of the real Starship, drawn from the same measures as the 3D model:
// config/rocket/vehicle.json and "model" in config/rocket/look.json.
// Used by: views/rocket/RocketMenu.jsx.

import look from '../../config/rocket/look.json'
import vehicle from '../../config/rocket/vehicle.json'

const { shipBodyM, aftFlap, foreFlap } = look.model
const radius = vehicle.diameterM / 2
const length = vehicle.stages.ship.lengthM

/** Outline of a flap on one side: 1 = right, -1 = left. In the picture y grows downwards. */
function flapPath({ outlineM }, bottom, distanceFromMiddle, side) {
  return 'M' + outlineM.map(([out, up]) => `${side * (distanceFromMiddle + out)} ${length - bottom - up}`).join('L') + 'Z'
}

const body = `M${-radius} ${length}V${length - shipBodyM}Q${-radius} ${length * 0.12} 0 0Q${radius} ${length * 0.12} ${radius} ${length - shipBodyM}V${length}Z`
const flaps = [1, -1].map(side =>
  flapPath(aftFlap, aftFlap.heightM, radius - 0.2, side) + flapPath(foreFlap, shipBodyM + foreFlap.aboveBodyM, radius * 0.8, side)
).join('')

export default function StarshipIcon({ height = 26 }) {
  const halfWidth = 11
  return <svg height={height} width={height * 2 * halfWidth / length} viewBox={`${-halfWidth} 0 ${2 * halfWidth} ${length}`} fill="currentColor" aria-hidden="true">
    <path d={body + flaps}/>
  </svg>
}
