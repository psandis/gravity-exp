// The Rocket menu in the top bar. Choosing a world opens the rocket view there.
// Used by: views/shared/Header.jsx.

import { useEffect, useRef, useState } from 'react'
import planets from '../../config/planets.json'
import launchPlaces from '../../config/rocket/worlds.json'
import texts from '../../config/rocket/texts.json'
import Icon from '../shared/Icon'
import StarshipIcon from '../shared/StarshipIcon'
import WorldImage from '../shared/WorldImage'

export default function RocketMenu({ rocketWorld, launchFrom }) {
  const [isOpen, setIsOpen] = useState(false)
  const menu = useRef()

  // Closes the menu with Escape or a click outside it.
  useEffect(() => {
    if (!isOpen) return
    function onPointerDown(event) {
      if (!menu.current.contains(event.target)) setIsOpen(false)
    }
    function onKeyDown(event) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setIsOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [isOpen])

  function choose(id) {
    setIsOpen(false)
    launchFrom(id)
  }

  return <div className="rocketMenu" ref={menu}>
    <button className="rocketButton" aria-expanded={isOpen} aria-current={Boolean(rocketWorld)} onClick={() => setIsOpen(!isOpen)}>
      <StarshipIcon/>{texts.menu.button}<Icon name="down" size={14}/>
    </button>
    {isOpen && <div className="rocketList">
      <h3>{texts.menu.title}</h3>
      {Object.entries(launchPlaces).map(([id, { place }]) =>
        <button key={id} className="destination" aria-current={id === rocketWorld} onClick={() => choose(id)}>
          <WorldImage id={id}/>{planets[id].name}<small>{place}</small>
        </button>)}
    </div>}
  </div>
}
