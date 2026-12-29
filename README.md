# GravityExp

[![npm](https://img.shields.io/npm/v/gravityexp?style=flat-square)](https://www.npmjs.com/package/gravityexp)

[Live Demo](https://psandis.github.io/gravity-exp/) | [GitHub](https://github.com/psandis/gravity-exp) | [Changelog](CHANGELOG.md)

![Starship lifting off from Earth, with gauges for speed, height, thrust, fuel and G-force](public/screenshots/rocket-launch.jpg)

GravityExp is a 3D gravity explorer for the browser. It has two views:

- **Solar System**: the Sun, the planets, Pluto, the Moon and the International Space Station, moving by their gravity from today's positions.
- **Rocket**: launch a SpaceX Starship V3 from ten worlds, set its thrust, fuel and cargo, and see whether it stays on the ground, falls back, reaches orbit or escapes.

The first visit starts with a short 3D flight through the solar system. **Skip**, a click, `Esc` or `Space` ends it, and the play button next to the logo shows it again.

## Solar System

![Saturn with its gravity, size, distance and orbital speed](public/screenshots/solar-system.jpg)

- Twelve destinations, from the Sun to Pluto, with the Moon and a 3D model of the ISS
- Time runs from real time up to 20 days per second
- Gravity, radius, temperature, distance, orbital speed and orbit period of the selected body
- Object details: mass, rotation, position in kilometres, your weight on that world and a Wikipedia summary
- Explore menu with search, and view settings for orbit paths, labels, clock and light
- Sizes and distances are compressed so that everything fits in view. The readings show the real values.

| Input | Action |
|-------|--------|
| Drag | Turn the camera |
| Scroll | Zoom |
| Click a body or its label | Fly to it |
| Click empty space | Return to the overview |
| `←` `→` | Previous or next destination |
| `/` | Open Explore |
| `Space` | Pause or continue |
| `Esc` | Close a panel or return to the overview |

## Rocket

Open the **Rocket** menu at the top and choose a world: Earth, Moon, Mars, Mercury, Venus, Jupiter, Saturn, Uranus, Neptune or Pluto.

### Before launch

| Setting | Values |
|---------|--------|
| Rocket | Booster + ship, or ship only |
| Goal | Orbit, escape or straight up |
| Thrust | 40 to 200 % of the real engines |
| Fuel | 10 to 100 % |
| Cargo | 0 to 200 t |
| Keep fuel for landing | On or off |

The scale under the thrust slider shows how much is needed to lift off: red does not lift, green lifts, and orange is more than the real engines give. **Show the calculation** opens the mass, weight and thrust behind it. When the rocket is too heavy, the panel offers changes that make it lift.

### During the flight

- Gauges for speed, height, thrust, fuel and G-force
- Mass, thrust against weight, escape speed, and the lowest and highest point of the path
- Gravity, air pressure, drag and speed against sound where the rocket is
- Events with their time and height, such as booster separation and orbit
- Speed of time from 1× to 500×, and up to 25× while the engines run or the rocket is in the air

| Camera | What it shows |
|--------|---------------|
| Follow | Flies with the rocket |
| Launch pad | Stands still near the pad |
| On board | Looks down along the ship |
| Space | Stands still in space and shows the whole world, with the path flown and the path if the engines stopped now |

| Input | Action |
|-------|--------|
| Drag | Turn the camera |
| Scroll or pinch | Zoom |
| `Space` | Launch, pause or continue |
| `R` | New launch |
| `1` to `4` | Choose the camera |
| `Esc` | Close a panel |

The panels at the bottom right tell about the world, compare the same rocket on every world, and list the rocket's figures and their sources.

## Requirements

- Node 22.12 or newer
- pnpm
- A browser with WebGL 2

## Install and run

```bash
git clone https://github.com/psandis/gravity-exp.git
cd gravity-exp
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

| Command | Action |
|---------|--------|
| `pnpm dev` | Start the development server |
| `pnpm build` | Build the site into `dist/` |
| `pnpm preview` | Serve the built site |
| `pnpm test` | Run the tests |

A push to `main` builds the site and deploys it to GitHub Pages.

## How it works

### Solar System

Start positions of the planets come from the JPL tables of approximate orbits, for the current date. After that the Sun, the planets, Pluto and the Moon pull each other with their gravity, and their positions are calculated step by step with the velocity Verlet method. The ISS follows an example orbit around Earth, not its live position.

### Rocket

The flight is calculated step by step from gravity, thrust, air drag and the mass that gets smaller as fuel burns.

- Gravity gets weaker with height.
- Thrust depends on the air pressure outside the engines.
- Drag depends on speed, air density and the speed of sound.
- The rotation of the world gives a head start towards the east.
- The rocket climbs, turns sideways, drops the booster and steers to orbit. On small worlds it coasts to the top of its path and lights the engines again.

Air gets thinner with one scale height per world, the flight stays in one plane, and wind is left out. The view shows the calculated flight, and the cameras do not affect it.

### Rocket data

Thrust, propellant, length and engine count are published Starship V3 figures. The empty masses and the fuel kept for landing are estimates. The **The rocket** panel lists which figures are estimated.

- [Super Heavy](https://en.wikipedia.org/wiki/SpaceX_Super_Heavy), [Starship](https://en.wikipedia.org/wiki/SpaceX_Starship) and [Raptor](https://en.wikipedia.org/wiki/SpaceX_Raptor)
- [NASA planetary fact sheets](https://nssdc.gsfc.nasa.gov/planetary/planetfact.html)
- [JPL approximate positions of the planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html) and [astrodynamic parameters](https://ssd.jpl.nasa.gov/astro_par.html)

## Project structure

```
gravityexp/
├── .github/workflows/deploy.yml   GitHub Pages deployment
├── public/
│   ├── favicon.svg                Icon of the browser tab
│   ├── models/                    3D model of the ISS
│   ├── screenshots/               Pictures of this page
│   └── textures/                  Surface maps of the worlds
├── src/
│   ├── config/                    Data, settings and texts as JSON
│   │   ├── planets.json           Facts of every body
│   │   ├── orbits.json            Orbits and gravity of the solar system
│   │   ├── app.json               Name for remembering the world over a reload
│   │   ├── icons.json             Drawings of the button icons
│   │   ├── units.json             Units and decimals of the readings
│   │   ├── texts.json             Texts of the top bar
│   │   ├── solar/
│   │   │   ├── settings.json      First settings, order of bodies and speeds of time
│   │   │   ├── look.json          Camera, light, glow, rings and stars
│   │   │   ├── intro.json         Route, times and texts of the intro
│   │   │   └── texts.json         Texts of the Solar System view
│   │   └── rocket/
│   │       ├── vehicle.json       Rocket, engines and sources
│   │       ├── worlds.json        Launch place, air, sky and Space camera of each world
│   │       ├── flight.json        First settings, limits, time and steering
│   │       ├── look.json          Cameras, rocket shape, light, smoke and gauges
│   │       └── texts.json         Texts of the Rocket view
│   ├── physics/
│   │   ├── formulas.js            The formulas of both views
│   │   ├── solar.js               Movement of the solar system
│   │   ├── flight.js              Flight of the rocket
│   │   └── launchClock.js         Countdown, pause and speed of time
│   ├── format/                    Numbers and results as text
│   ├── views/
│   │   ├── solar/                 Solar System view: panels, 3D scene, shaders and intro
│   │   ├── rocket/                Rocket view: panels, 3D scene and shaders
│   │   └── shared/                Header and icons
│   ├── styles/
│   ├── App.jsx                    Chooses the view
│   └── main.jsx
└── test/                          Tests of the physics and the texts
```

To change a text or a setting, edit the JSON files in `src/config`.

## Tech stack

- React 19
- Vite 8
- Three.js 0.188
- React Three Fiber 9
- drei 10

## License

MIT, see [LICENSE](LICENSE).
