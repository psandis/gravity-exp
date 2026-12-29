// Checks that every text the views ask for exists. A missing text would stop the whole view.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import rocketTexts from '../src/config/rocket/texts.json' with { type: 'json' }
import solarTexts from '../src/config/solar/texts.json' with { type: 'json' }

const allTexts = { rocket: rocketTexts, solar: solarTexts }
const folders = ['src/views/rocket', 'src/views/rocket/panels', 'src/views/rocket/scene', 'src/views/solar/panels', 'src/format']
const files = folders.flatMap(folder => readdirSync(new URL(`../${folder}/`, import.meta.url), { withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => `${folder}/${entry.name}`))

/** Follows a name such as "setup.lifts" in the texts. Stops at a text, because it may be followed by .replace(). */
function find(start, path) {
  let value = start
  for (const key of path) {
    if (typeof value === 'string' || Array.isArray(value)) return value
    value = value?.[key]
  }
  return value
}

test('every text used in the code is in texts.json', () => {
  let checked = 0
  for (const file of files) {
    const code = readFileSync(new URL('../' + file, import.meta.url), 'utf8')
    const [, imported, view] = code.match(/import (\w+) from '[^']*(rocket|solar)\/texts\.json'/) ?? []
    if (!imported) continue
    const texts = allTexts[view]
    const sources = { [imported]: texts }
    for (const [, name, path] of code.matchAll(new RegExp(`const (\\w+) = ${imported}\\.([\\w.]+)`, 'g'))) sources[name] = find(texts, path.split('.'))
    for (const [, name] of code.matchAll(new RegExp(`const \\{ (\\w+) \\} = ${imported}\\b(?!\\.)`, 'g'))) sources[name] = texts[name]
    for (const [name, start] of Object.entries(sources)) {
      for (const [, path] of code.matchAll(new RegExp(`(?<![\\w./])${name}\\.([A-Za-z][\\w.]*)`, 'g'))) {
        checked++
        assert.notEqual(find(start, path.split('.')), undefined, `${file}: ${name}.${path}`)
      }
    }
  }
  assert.ok(checked > 120, `only ${checked} texts were found in the code`)
})
