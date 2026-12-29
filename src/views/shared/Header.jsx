// The top bar of both views: name of the app, "Solar System" and the Rocket menu.
// A view can put its own buttons on the right as children.
//
// rocketWorld: the world the rocket is on, or null in the solar system view.

import texts from '../../config/texts.json'
import intro from '../../config/solar/intro.json'
import Icon from './Icon'
import RocketMenu from '../rocket/RocketMenu'

function Logo() {
  return <svg width="35" height="35" viewBox="0 0 42 42" aria-hidden="true" fill="none" stroke="currentColor">
    <circle cx="21" cy="21" r="13.8" strokeWidth="1.6"/>
    <ellipse cx="21" cy="21" rx="22" ry="5.3" transform="rotate(-39 21 21)" strokeWidth="1.4"/>
    <circle cx="34" cy="6" r="2.6" fill="#9adfff" stroke="none"/>
  </svg>
}

export default function Header({ rocketWorld, showSolarSystem, playIntro, launchFrom, children }) {
  const [first, second] = texts.brand
  return <header>
    <button className="brand" title={texts.overview} onClick={showSolarSystem}>
      <Logo/><span>{first}<span>{second}</span></span>
    </button>
    <button className="playIntro" title={intro.texts.again} aria-label={intro.texts.again} onClick={playIntro}><Icon name="play" size={14}/></button>
    <button className="system" onClick={showSolarSystem}>{texts.solarSystem}</button>
    <RocketMenu rocketWorld={rocketWorld} launchFrom={launchFrom}/>
    {children}
  </header>
}
