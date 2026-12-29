// The rocket view: the 3D scene in the background, and the panels and the control bar on it.
//
// flight       = the numbers of the flight (physics/flight.js)
// launchClock  = countdown, pause and the speed of time (physics/launchClock.js)
// sceneState   = values the 3D parts share on every frame (scene/RocketScene.jsx)
//
// Used by: App.jsx. Keys: Space launches and pauses, R starts over, 1–4 choose the camera.

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas } from '@react-three/fiber'
import { ACESFilmicToneMapping } from 'three'
import look from '../../config/rocket/look.json'
import rules from '../../config/rocket/flight.json'
import texts from '../../config/rocket/texts.json'
import { createFlight } from '../../physics/flight'
import { createLaunchClock } from '../../physics/launchClock'
import RocketScene, { createSceneState } from './scene/RocketScene'
import ControlBar from './ControlBar'
import SetupPanel from './panels/SetupPanel'
import FlightDataPanel from './panels/FlightDataPanel'
import EffectsPanel from './panels/EffectsPanel'
import WorldPanel from './panels/WorldPanel'
import ComparePanel from './panels/ComparePanel'
import RocketInfoPanel from './panels/RocketInfoPanel'
import ResultCard from './panels/ResultCard'
import PathLegend from './panels/PathLegend'
import '../../styles/rocket.css'

const views = Object.keys(texts.bar.views)
const renderer = { antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: look.render.exposure }
const pixelRatio = [1, look.render.maxPixelRatio]

/** worldId: where to launch from. changeWorld(id): tells the app that the user chose another world. */
export default function RocketLab({ worldId, changeWorld, children }) {
  const [options, setOptions] = useState(rules.start)
  const [launchNumber, setLaunchNumber] = useState(0)
  const [view, setView] = useState(views[0])
  const [openPanel, setOpenPanel] = useState(null)
  const [resultClosed, setResultClosed] = useState(false)

  const settings = useMemo(() => ({ ...options, world: worldId }), [options, worldId])
  // A new flight stands on the pad when a setting changes or the user starts over.
  const flight = useMemo(() => createFlight(settings), [settings, launchNumber])
  const currentFlight = useRef(flight)
  currentFlight.current = flight
  const [launchClock] = useState(() => createLaunchClock(() => currentFlight.current))
  const [sceneState] = useState(createSceneState)
  useSyncExternalStore(launchClock.subscribe, launchClock.snapshot)

  function reset() {
    launchClock.reset()
    setLaunchNumber(number => number + 1)
    setResultClosed(false)
  }
  function change({ world, ...values }) {
    reset()
    if (world) changeWorld(world)
    setOptions(current => ({ ...current, ...values }))
  }
  function launch() {
    setOpenPanel(null)
    launchClock.launch()
  }
  function chooseView(name) {
    if (name === view) sceneState.resetView()
    setView(name)
  }
  const closePanel = () => setOpenPanel(null)
  const togglePanel = name => setOpenPanel(openPanel === name ? null : name)

  // The world can also be changed from the Rocket menu, during a flight.
  useEffect(() => {
    launchClock.reset()
    setResultClosed(false)
  }, [worldId, launchClock])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Escape') closePanel()
      if (event.target.closest('input, button, a')) return
      if (event.code === 'Space') {
        event.preventDefault()
        if (launchClock.phase === 'ready') launch()
        else launchClock.togglePause()
      }
      if (event.key === 'r') reset()
      const viewByNumber = views[Number(event.key) - 1]
      if (viewByNumber) setView(viewByNumber)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const isReady = launchClock.phase === 'ready'
  const isOver = flight.status !== 'flying'
  // Tells where the rocket is when a camera that stands still does not show it.
  let note = null
  if (view === 'space' && sceneState.isRocketBehindWorld) note = texts.bar.rocketBehind
  else if ((view === 'pad' || view === 'space') && !sceneState.isRocketInPicture) note = texts.bar.rocketLost
  // A mouse click does not leave a button selected. Otherwise Space would press it again instead of pausing.
  function keepKeysFree(event) {
    if (event.target.closest('button')) event.preventDefault()
  }
  return <main className="rocketLab" onMouseDown={keepKeysFree}>
    <Canvas gl={renderer} dpr={pixelRatio} shadows="percentage">
      <Suspense fallback={null}>
        <RocketScene {...{ flight, launchClock, sceneState, view, launchNumber }}/>
      </Suspense>
    </Canvas>
    {children}

    {/* Side by side in a wide window. In a narrow one they are one list that scrolls. */}
    <div className="flightPanels">
      {isReady
        ? <SetupPanel {...{ settings, change, launch }}/>
        : <FlightDataPanel flight={flight} launchClock={launchClock}/>}
      {!openPanel && <EffectsPanel flight={flight} isFlying={launchClock.phase === 'flight'}/>}
    </div>
    {openPanel === 'world' && <WorldPanel worldId={worldId} close={closePanel}/>}
    {openPanel === 'compare' && <ComparePanel {...{ settings, change }} close={closePanel}/>}
    {openPanel === 'about' && <RocketInfoPanel close={closePanel}/>}
    {launchClock.phase === 'countdown' &&
      <div className="count" aria-live="assertive">{Math.ceil(launchClock.countdown)}</div>}
    {launchClock.phase === 'flight' && note && <p className={view === 'space' ? 'viewNote belowLegend' : 'viewNote'} role="status">{note}</p>}
    {view === 'space' && launchClock.phase === 'flight' && <PathLegend flight={flight}/>}
    {isOver && !resultClosed && !openPanel &&
      <ResultCard flight={flight} tryAgain={reset} close={() => setResultClosed(true)}/>}
    <ControlBar {...{ launchClock, view, chooseView, openPanel, togglePanel, reset }}/>
  </main>
}
