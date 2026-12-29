// A small line drawing for buttons, such as play, close or zoom.
//
// name: one of "drawings" in config/icons.json. A drawing is an SVG path in a square of 24 × 24.
// Used by: the buttons of both views.

import icons from '../../config/icons.json'

export default function Icon({ name, size = icons.sizePx }) {
  const isFilled = icons.filled.includes(name)
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
    fill={isFilled ? 'currentColor' : 'none'} stroke="currentColor"
    strokeWidth={icons.lineWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d={icons.drawings[name]}/>
  </svg>
}
