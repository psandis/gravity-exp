// Keeps the page usable when the rocket view cannot be opened.
//
// The files of the rocket view are loaded when it is opened. After a new release an old page asks for
// files that no longer exist. The page is then loaded again once, and the same world is opened.
// If that does not help, or the view stops for another reason, a message is shown.
//
// Used by: App.jsx. Texts: "rocketFailed" in config/texts.json.

import { Component } from 'react'
import app from '../../config/app.json'
import allTexts from '../../config/texts.json'
import planets from '../../config/planets.json'

const texts = allTexts.rocketFailed

class LoadError extends Error {}

/** Loads the files of the rocket view. A failure can be told apart from other errors. */
export async function loadRocketLab() {
  try {
    return await import('./RocketLab')
  } catch (cause) {
    throw new LoadError('The rocket view could not be loaded', { cause })
  }
}

// The world that was being opened when the page was loaded again, or null.
// It is read and forgotten at once, so the next visit starts normally.
export const worldToReopen = (() => {
  try {
    const worldId = sessionStorage.getItem(app.reopenKey)
    sessionStorage.removeItem(app.reopenKey)
    return Object.hasOwn(planets, worldId) ? worldId : null
  } catch {
    return null // the browser does not allow storage
  }
})()

/** Loads the page again and opens the world. Returns false when the browser cannot remember the world. */
function reopen(worldId) {
  try {
    sessionStorage.setItem(app.reopenKey, worldId)
  } catch {
    return false
  }
  location.reload()
  return true
}

/** children: the rocket view. header: the top bar, shown with the message. */
export default class RocketGuard extends Component {
  state = { error: null, isReloading: false }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    const isFirstTry = worldToReopen === null
    if (error instanceof LoadError && isFirstTry) this.setState({ isReloading: reopen(this.props.worldId) })
  }

  render() {
    const { worldId, header, children } = this.props
    if (!this.state.error) return children
    return <main>
      {header}
      {!this.state.isReloading && <section className="failed" role="alert">
        <h1>{texts.title}</h1>
        <p>{texts.text}</p>
        <button onClick={() => reopen(worldId) || location.reload()}>{texts.reload}</button>
      </section>}
    </main>
  }
}
