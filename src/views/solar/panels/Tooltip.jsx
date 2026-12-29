// Name and gravity of the body under the mouse. The scene calls show and hide through the ref,
// so moving the mouse does not draw the whole view again.
import { useImperativeHandle, useRef } from 'react'
import settings from '../../../config/solar/settings.json'
import texts from '../../../config/solar/texts.json'
import { gravityText, isStation, shortName } from '../../../format/bodyFacts'
import { fillText } from '../../../format/numbers'
import { clamp } from '../../../physics/formulas'

const { rightPx, downPx, edgePx } = settings.tooltip

export default function Tooltip({ ref: handle }) {
  const box = useRef()
  useImperativeHandle(handle, () => ({
    show(id, x, y) {
      const node = box.current
      const name = shortName(id)
      node.hidden = false
      node.textContent = isStation(id) ? name : fillText(texts.tooltip, { name, gravity: gravityText(id) })
      node.style.left = clamp(x + rightPx, edgePx, innerWidth - node.offsetWidth - edgePx) + 'px'
      node.style.top = clamp(y + downPx, edgePx, innerHeight - node.offsetHeight - edgePx) + 'px'
      document.body.style.cursor = 'pointer'
    },
    hide() {
      box.current.hidden = true
      document.body.style.cursor = ''
    }
  }), [])
  return <div hidden ref={box} className="tooltip"/>
}
