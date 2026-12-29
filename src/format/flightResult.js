// Explains in words how a flight ended and why, with the numbers of that flight.
// The sentences are in config/rocket/texts.json.
// Used by: the result card in views/rocket.

import texts from '../config/rocket/texts.json' with { type: 'json' }
import rules from '../config/rocket/flight.json' with { type: 'json' }
import { waysToLift } from '../physics/flight.js'
import { gravityAt } from '../physics/formulas.js'
import { fillText, formatDistance, formatNumber, formatSpeed } from './numbers.js'

const sentences = texts.result
const formatMeganewtons = newtons => formatNumber(newtons / 1e6, 1)

export function nameInSentence(world) {
  return world.id === 'moon' ? texts.world.theMoon : world.name
}

/** "a", "a or b" or "a, b, or c". */
const listOfChoices = choices => new Intl.ListFormat('en', { type: 'disjunction' }).format(choices)

/** A change of waysToLift in words, such as "set the thrust to 123 %". */
export const describeWay = ({ name, change }) => fillText(sentences.ways[name], change)

/** Why the rocket stays on the pad, and which settings would lift it. */
function explainNoLiftoff({ world, pad, settings }) {
  const isShipOnly = settings.vehicle === 'ship'
  const why = [fillText(sentences.grounded, {
    rocket: sentences.groundedNames[settings.vehicle],
    world: nameInSentence(world),
    weight: formatMeganewtons(pad.weight),
    thrust: formatMeganewtons(pad.thrust)
  })]
  if (isShipOnly && world.pressure >= rules.constants.seaLevelPressurePa) why.push(sentences.whyShip)

  const helps = waysToLift(world, settings).map(describeWay)
  const advice = helps.length ? `${sentences.waysTitle} ${listOfChoices(helps)}.` : sentences.noWay
  return [...why, advice].join(' ')
}

function explainOrbit(flight) {
  const orbit = fillText(sentences.orbiting, { speed: formatSpeed(flight.speed) })
  if (flight.settings.goal !== 'escape') return orbit + ' ' + sentences.orbitDone
  return orbit + ' ' + fillText(sentences.orbitShort, { escape: formatSpeed(flight.escape) })
}

function explainEscape(flight) {
  return fillText(sentences.escaped, { height: formatDistance(flight.height), escape: formatSpeed(flight.escape) })
}

function explainFall(flight) {
  const { world, max } = flight
  const impact = fillText(sentences.impact, { impact: formatSpeed(flight.impact) })
  if (flight.settings.goal !== 'up') {
    const reason = fillText(sentences.fell, { fastest: formatSpeed(max.speed), orbit: formatSpeed(world.circular) })
    return reason + ' ' + impact
  }
  const gravityAtTop = gravityAt(world.mu, world.radius + max.height)
  const reason = fillText(sentences.fellUp, {
    height: formatDistance(max.height),
    percent: formatNumber(gravityAtTop / world.gravity * 100)
  })
  return reason + ' ' + impact
}

export function explainResult(flight) {
  const explanations = {
    grounded: explainNoLiftoff,
    orbiting: explainOrbit,
    escaped: explainEscape,
    fell: explainFall
  }
  return explanations[flight.status](flight)
}
