// The clock of a launch: countdown, pause and the speed of time.
//
// The 3D scene calls tick() on every frame and the clock flies the rocket forward.
// The panels subscribe and are updated only a few times a second.
// Values are in config/rocket/flight.json, under "time".
// Used by: views/rocket/RocketLab.jsx and RocketScene.jsx.

import rules from '../config/rocket/flight.json' with { type: 'json' }

const { time } = rules

/**
 * getFlight: a function that returns the flight being flown.
 * phase: ready (on the pad), countdown or flight.
 */
export function createLaunchClock(getFlight) {
  const listeners = new Set()
  let version = 0
  let secondsSinceUpdate = 0

  function updatePanels() {
    version++
    secondsSinceUpdate = 0
    listeners.forEach(listener => listener())
  }

  const clock = {
    phase: 'ready',
    countdown: time.countdownS,
    rate: time.startRate,       // speed of time the user chose
    paused: false,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    snapshot: () => version,

    launch() {
      clock.phase = 'countdown'
      clock.countdown = time.countdownS
      clock.rate = time.startRate
      clock.paused = false
      updatePanels()
    },
    reset() {
      clock.phase = 'ready'
      clock.rate = time.startRate
      clock.paused = false
      updatePanels()
    },
    setRate(rate) {
      clock.rate = rate
      updatePanels()
    },
    togglePause() {
      clock.paused = !clock.paused
      updatePanels()
    },

    /** Under power and in the air very fast time would skip the interesting part. */
    get fastestRate() {
      const flight = getFlight()
      const needsCare = flight.engineOn || flight.height < flight.world.airTop
      return needsCare ? time.fastestUnderPower : Math.max(...time.rates)
    },
    /** Speed of time in use now. */
    get currentRate() {
      return Math.min(clock.rate, clock.fastestRate)
    },
    /** The engines light a moment before liftoff. */
    get enginesLit() {
      if (clock.phase === 'countdown') return clock.countdown < time.ignitionBeforeLiftoffS
      return clock.phase === 'flight' && getFlight().engineOn
    },

    /** Moves time forward by one frame. Returns how many seconds passed in the flight. */
    tick(frameSeconds) {
      if (clock.phase === 'ready' || clock.paused) return 0
      secondsSinceUpdate += frameSeconds
      return clock.phase === 'countdown' ? tickCountdown(frameSeconds) : tickFlight(frameSeconds)
    }
  }

  function tickCountdown(frameSeconds) {
    const shownBefore = Math.ceil(clock.countdown)
    clock.countdown -= frameSeconds
    if (clock.countdown <= 0) clock.phase = 'flight'
    if (Math.ceil(clock.countdown) !== shownBefore) updatePanels()
    return frameSeconds
  }

  function tickFlight(frameSeconds) {
    const flight = getFlight()
    const statusBefore = flight.status
    const shipOnBefore = flight.shipOn
    const flightSeconds = frameSeconds * clock.currentRate
    flight.advance(flightSeconds)

    const somethingHappened = flight.status !== statusBefore || flight.shipOn !== shipOnBefore
    if (flight.status !== statusBefore && flight.status === 'orbiting') {
      clock.rate = Math.max(clock.rate, time.rateInOrbit)
    }
    if (somethingHappened || secondsSinceUpdate > time.panelUpdateS) updatePanels()
    return flightSeconds
  }

  return clock
}
