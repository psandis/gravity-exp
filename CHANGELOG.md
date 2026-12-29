# Changelog

## 0.3.2 - 2026-12-29

### Added

- The Space view tells when the rocket is on the far side of the world

### Fixed

- The path ahead went through the world after a launch straight up that escapes
- The dot of the rocket was drawn on top of the world when the rocket was behind it
- The page went black when the rocket view could not be loaded, for example on a page opened before a new release. The page now loads again and opens the same world, or shows a message with a Reload button

## 0.3.1 - 2026-12-29

### Changed

- All packages updated, including Three.js 0.188, React 19.3 and Vite 8.4
- Package versions are written in `package.json` instead of `latest`
- GitHub Pages deployment uses Node 26 and the current versions of its actions

### Security

- Known vulnerabilities in Vite, cross-spawn, PostCSS, nanoid, source-map-js and fflate are fixed by the updates

## 0.3.0 - 2026-12-29

### Added

- 3D intro on the first visit, with a button to skip it and a button to see it again
- Rocket view: launch a SpaceX Starship V3 from Earth, Moon, Mars, Mercury, Venus, Jupiter, Saturn, Uranus, Neptune or Pluto
- Settings for rocket, goal, thrust, fuel, cargo and landing fuel, with the thrust needed to lift off and the calculation behind it
- Gauges and readings of the flight, events, and an explanation of how the flight ended
- Four cameras: Follow, Launch pad, On board, and Space with a fixed place for every world
- Speed of time from 1× to 500×
- Panels about the world, the rocket and the same launch on every world
- Explore menu with search, view settings, fullscreen and keyboard shortcuts
- Your own weight on each world
- Icon for the browser tab
- Tests of the physics and the texts

### Changed

- Planets, Pluto and the Moon move by their gravity, from JPL orbits for the current date
- Time runs in real time at first, up to 20 days per second
- New layout of the Solar System view, also for phones
- Texts, settings and icons are in JSON files in `src/config`
- Source code is divided into `config`, `physics`, `format`, `views` and `styles`, and all formulas are in `src/physics/formulas.js`

### Removed

- Quick Jump menu, replaced by Explore

## 0.2.0 - 2026-05-01

### Added

- 3D model of the International Space Station
- Quick Jump menu

### Removed

- Selection ring

### Fixed

- Texture and model paths on GitHub Pages

## 0.1.0 - 2026-05-01

- First version: 3D solar system from Mercury to Pluto with real-time positions
