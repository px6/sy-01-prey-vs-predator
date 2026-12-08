# Architecture

SY-01 is a browser-based, agent-based artificial life system by Pax Red. It runs locally in the browser with JavaScript, p5.js, Canvas2D and Web Audio. No external AI inference is required for organism decisions.

![Conceptual system architecture](figures/architecture.svg)

*Figure 1. Conceptual organization of the simulation.*

## Modules

| Module | Responsibility |
|---|---|
| `Config.js` | Defaults, adaptation parameters, theme, population limits, audio parameters |
| `Simulation.js` | Run state, fixed-step updates, extinction tracking, contact resolution, genealogy, interventions, exports |
| `Agent.js` | Inheritance, local memory, utility scores, social bonds and shared biological state |
| `Prey.js`, `Predator.js` | Species-specific movement, feeding, threats and decisions |
| `LifeCycle.js` | Development, adaptive fertility and mate search, diagnostics, courtship, gestation, parental care |
| `Environment.js` | Resources, walls, obstacles, movable bodies, cover and collision handling |
| `SpatialGrid.js` | Local spatial queries |
| `Ecology.js` | Population feedback, reproductive diagnostics, sampled statistics, genetic similarity and reference trajectory |
| `AgentFrame.js` | Packed render-state representation |
| `ObservationMap.js` | Run-local spatial sampling, rolling community occupancy, cumulative mortality and displacement grids, cached heatmaps and condition rings |
| `AgentInspector.js`, `UIManager.js` | Organism inspection, observation controls, settings, exports |
| `ScientificReport.js` | Canvas-based run report |
| `SoundManager.js` | Music and bounded sound-effect playback |
| `Sketch.js` | Browser lifecycle, rendering, pointer input and viewport changes |

## Execution

The engine advances by 1/60 simulated second per tick. The update accumulator is capped at 50 ms; long frame delays are not fully recovered. Under heavy load, simulated time therefore advances more slowly than wall-clock time.

Each tick updates resources and ecological pressure, rebuilds spatial indices, updates prey followed by predators, resolves body contacts, hunting and collective defense, then samples observations. Community scans occur every two simulated seconds. The renderer and interface consume the resulting state. Spatial observations are collected independently of the selected mode and are not inputs to organism decisions. The observation module retains sparse community/cell samples for the preceding 300 simulated seconds, alongside fixed-size density, mortality and activity grids. Overlay buffers are regenerated on changed samples or recorded deaths, rather than recalculated on every rendered frame. Pausing stops biological ticks and clears the update accumulator; observer actions and inspection remain available. The first extinction of either species ends the run.

Live biological state is object-based. Reusable spatial buckets and batched drawing reduce repeated work. Numerical snapshots use typed arrays without replacing the live objects. There is no active GPU simulation or worker-based physics backend.

## Environment

The two-dimensional world uses pixel coordinates, randomized compact structures, permanent circular obstacles, walls and movable objects. Swept collision checks constrain movement; contact correction can permit tangential motion or escape from an existing overlap. Food patches have finite capacity, renewal and decay. Their normalized biomass is measured separately from population size.

## Observer boundary

Manual interventions are explicit and use available samples. Random and manual placement support batches of 1, 5 or 10; actual placement is limited by valid space, population caps and remaining samples. Default caps are 800 prey and 200 predators, not guaranteed performance targets. Removing organisms, moving objects and changing parameters can alter ecological outcomes. Holding the removal control for one second in Random mode terminates the run through observer removal. Manual removal targets a single living organism, preserves pointer-down identity, and updates mortality, genealogy, event records and spatial indices before checking extinction.

## Interface and capture dependencies

The interface uses local regular and bold Phosphor Icons 2.1.1 styles and WOFF2 assets, distributed under the upstream [MIT license](../libraries/phosphor/LICENSE). The snapshot pipeline uses Canvas2D for clean captures and the bundled html2canvas renderer for captures including the HUD. File picker and Clipboard APIs are conditional browser capabilities. The PNG export pipeline appends UTF-8 iTXt chunks with calculated CRCs, preserving the original image payload.

## Related documentation

- [Biological model](BIOLOGY.md)
- [Behavior and social systems](BEHAVIOR.md)
- [Experimental methodology](METHODOLOGY.md)
- [Research tools and exports](RESEARCH.md)