// Small round picture of a planet, used in lists and buttons.

import planets from '../../config/planets.json'

export default function WorldImage({ id }) {
  const url = import.meta.env.BASE_URL + planets[id].texture.slice(1)
  return <span className="world" style={{ backgroundImage: `url(${url})` }}/>
}
