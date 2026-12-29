// The solar system view: the 3D scene, labels, panels and time controls.
//
// simulation and focus are kept in App.jsx, so they stay when the user visits the rocket view.
// Used by: App.jsx.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import planets from '../../config/planets.json'
import settings from '../../config/solar/settings.json'
import { createSimulation } from '../../physics/solar'
import Scene from './scene/Scene'
import HUD, { neighbour } from './panels/HUD'
import Controls from './panels/Controls'
import Tooltip from './panels/Tooltip'
import IntroTexts from './intro/IntroTexts'

const renderer = { antialias: true, toneMapping: 0 }
const { canvas, order } = settings

export default function SolarView({ simulation, setSimulation, focus, setFocus, launchFrom, hasIntro, finishIntro, playIntro }) {
  const [panel, setPanel] = useState(null)
  const [rate, setRate] = useState(settings.defaultRate)
  const [paused, setPaused] = useState(false)
  const [options, setOptions] = useState(settings.display)
  const [introShot, setIntroShot] = useState(0)
  const navigation = useRef()
  const tooltip = useRef()
  const labels = useRef({})
  const { id } = focus

  /** Moves to a body. null shows the whole solar system. */
  const select = useCallback(nextId => {
    tooltip.current?.hide()
    setFocus({ id: nextId })
    setPanel(null)
  }, [setFocus])
  const togglePause = useCallback(() => setPaused(current => !current), [])

  useEffect(() => {
    if (hasIntro) return
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        if (panel) setPanel(null)
        else select(null)
        return
      }
      if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches('input, select, textarea')) return
      if (event.code === 'Space' && !event.target.closest('button')) {
        event.preventDefault()
        togglePause()
      }
      if (event.key === 'ArrowRight') select(neighbour(id, 1))
      if (event.key === 'ArrowLeft') select(neighbour(id, -1))
      if (event.key === '/') {
        event.preventDefault()
        setPanel('explore')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [id, panel, togglePause, select, hasIntro])

  const showLabels = !id && options.labels
  const isWide = hasIntro || !id
  return <main className={isWide ? 'wide' : 'focused'}>
    <Canvas camera={canvas.camera} gl={renderer} dpr={canvas.pixelRatio}
      onPointerMissed={() => panel ? setPanel(null) : select(null)}>
      <Scene {...{ simulation, focus, select, options, navigation, tooltip, labels, hasIntro }} showIntroShot={setIntroShot}
        speed={paused ? 0 : settings.daysPerSecond[rate]}/>
    </Canvas>
    {hasIntro ? <IntroTexts shot={introShot} finish={finishIntro}/> : <>
      {showLabels && order.filter(key => !planets[key].parent).map(key =>
        <button className="label" key={key} ref={node => { labels.current[key] = node }} onClick={() => select(key)}>
          {planets[key].name}
        </button>)}
      <HUD {...{ id, select, simulation, panel, setPanel, options, setOptions, navigation, launchFrom, playIntro }}/>
      <Controls {...{ simulation, rate, setRate, paused }} pause={togglePause}
        clock={options.clock} today={() => setSimulation(createSimulation())}/>
    </>}
    <Tooltip ref={tooltip}/>
  </main>
}
