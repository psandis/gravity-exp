// Chooses which view is shown: the solar system or the rocket.
// The rocket view is loaded only when it is opened, so the first page stays light.

import { lazy, Suspense, useCallback, useState } from 'react'
import settings from './config/solar/settings.json'
import intro from './config/solar/intro.json'
import { createSimulation } from './physics/solar'
import SolarView from './views/solar/SolarView'
import RocketGuard, { loadRocketLab, worldToReopen } from './views/rocket/RocketGuard'
import Header from './views/shared/Header'
import './styles/app.css'

const RocketLab = lazy(loadRocketLab)

/** The intro is shown on the first visit. A browser can refuse to remember it, and then it is shown again. */
function isIntroSeen() {
  try { return localStorage.getItem(intro.storageKey) !== null } catch { return false }
}
function rememberIntro() {
  try { localStorage.setItem(intro.storageKey, '1') } catch { /* nothing is remembered */ }
}

export default function App() {
  const [hasIntro, setHasIntro] = useState(() => !isIntroSeen())
  const [simulation, setSimulation] = useState(() => createSimulation())
  const [focus, setFocus] = useState({ id: settings.startBody })
  const [rocketWorld, setRocketWorld] = useState(worldToReopen) // null = solar system view

  function showSolarSystem() {
    setFocus({ id: null })
    setRocketWorld(null)
  }

  function playIntro() {
    setRocketWorld(null)
    setHasIntro(true)
  }
  const finishIntro = useCallback(world => {
    rememberIntro()
    setHasIntro(false)
    setFocus({ id: settings.startBody })
    if (world) setRocketWorld(world)
  }, [])

  if (!rocketWorld) {
    return <SolarView {...{ simulation, setSimulation, focus, setFocus, hasIntro, finishIntro, playIntro }} launchFrom={setRocketWorld}/>
  }
  const header = <Header {...{ rocketWorld, showSolarSystem, playIntro }} launchFrom={setRocketWorld}/>
  return <RocketGuard worldId={rocketWorld} header={header}>
    <Suspense fallback={<main>{header}</main>}>
      <RocketLab worldId={rocketWorld} changeWorld={setRocketWorld}>{header}</RocketLab>
    </Suspense>
  </RocketGuard>
}
