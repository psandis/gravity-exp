// Everything on top of the 3D scene except the bottom bar: header, panels, camera buttons
// and the buttons to the previous and next body.
//
// panel: the open panel: 'explore', 'view', 'info' or null.
// navigation.current(factor): zooms the camera, set by Scene.jsx.
// Used by: ../SolarView.jsx.
import settings from '../../../config/solar/settings.json'
import texts from '../../../config/solar/texts.json'
import { shortName } from '../../../format/bodyFacts'
import Header from '../../shared/Header'
import Icon from '../../shared/Icon'
import Explore from './Explore'
import InfoPanel from './InfoPanel'
import Summary from './Summary'
import ViewSettings from './ViewSettings'

const { order, zoomStep } = settings

/** The body `step` places later in the list. After the last one comes the first one. */
export function neighbour(id, step) {
  return order[(order.indexOf(id) + step + order.length) % order.length]
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}

function HeaderButtons({ panel, toggle }) {
  const { header } = texts
  return <nav>
    <button aria-expanded={panel === 'explore'} onClick={() => toggle('explore')}>
      <Icon name="search" size={18}/>{header.explore}<Icon name="down" size={14}/>
    </button>
    <button aria-label={header.viewLabel} title={header.viewLabel} aria-expanded={panel === 'view'} onClick={() => toggle('view')}>
      <Icon name="layers"/><span>{header.view}</span>
    </button>
    {document.fullscreenEnabled && <button aria-label={header.fullscreenLabel} title={header.fullscreen} onClick={toggleFullscreen}>
      <Icon name="expand"/>
    </button>}
  </nav>
}

function CameraButtons({ zoom, reset }) {
  const { camera } = texts
  return <div className="camera">
    <button title={camera.in} aria-label={camera.in} onClick={() => zoom(zoomStep.in)}><Icon name="plus"/></button>
    <button title={camera.out} aria-label={camera.out} onClick={() => zoom(zoomStep.out)}><Icon name="minus"/></button>
    <button title={camera.reset} aria-label={camera.reset} onClick={reset}><Icon name="center"/></button>
  </div>
}

function Stepper({ id, select }) {
  const previous = neighbour(id, -1)
  const next = neighbour(id, 1)
  return <div className="stepper">
    <button onClick={() => select(previous)}><Icon name="left" size={17}/>{shortName(previous)}</button>
    <button onClick={() => select(next)}>{shortName(next)}<Icon name="right" size={17}/></button>
  </div>
}

export default function HUD({ id, select, panel, setPanel, simulation, options, setOptions, navigation, launchFrom, playIntro }) {
  const close = () => setPanel(null)
  const toggle = name => setPanel(panel === name ? null : name)
  return <>
    <Header showSolarSystem={() => select(null)} playIntro={playIntro} launchFrom={launchFrom}>
      <HeaderButtons panel={panel} toggle={toggle}/>
    </Header>
    {panel === 'explore' && <Explore select={select} close={close} selected={id}/>}
    {panel === 'view' && <ViewSettings {...{ options, setOptions, close }}/>}
    {panel === 'info' && id && <InfoPanel key={id} {...{ id, simulation, close }}/>}
    {!panel && id && <Summary {...{ id, simulation }} showDetails={() => setPanel('info')}/>}
    {!panel && !id && <div className="overviewTitle"><h1>{texts.overview.title}</h1><small>{texts.overview.subtitle}</small></div>}
    <CameraButtons zoom={factor => navigation.current?.(factor)} reset={() => select(id)}/>
    {!panel && id && <Stepper id={id} select={select}/>}
  </>
}
