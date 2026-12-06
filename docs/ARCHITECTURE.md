# Architecture

SY-01 is a browser-based, agent-based artificial life system by Pax Red. It runs locally in the browser with JavaScript, p5.js, Canvas2D and Web Audio. No external AI inference is required for organism decisions.

![Conceptual system architecture](figures/architecture.svg)

*Figure 1. Conceptual organization of the simulation.*

## Modules

| Module | Responsibility |
|---|---|
| `Config.js` | Defaults, theme, population limits, audio parameters |
| `Simulation.js` | Run state, fixed-step updates, contact resolution, genealogy, interventions, exports |
| `Agent.js` | Inheritance, local memory, utility scores, social bonds and shared biological state |
| `Prey.js`, `Predator.js` | Species-specific movement, feeding, threats and decisions |
| `LifeCycle.js` | Development, fertility, courtship, gestation, parental care |
| `Environment.js` | Resources, walls, obstacles, movable bodies, cover and collision handling |
| `SpatialGrid.js` | Local spatial queries |
| `Ecology.js` | Population pressure, sampled statistics, genetic similarity and reference trajectory |
| `AgentFrame.js` | Packed render-state representation |
| `AgentInspector.js`, `UIManager.js` | Organism inspection, observation controls, settings, exports |
| `ScientificReport.js` | Canvas-based run report |
| `SoundManager.js` | Music and bounded sound-effect playback |
| `Sketch.js` | Browser lifecycle, rendering, pointer input and viewport changes |

## Execution

The engine advances by 1/60 simulated second per tick. The update accumulator is capped at 50 ms; long frame delays are not fully recovered. Under heavy load, simulated time therefore advances more slowly than wall-clock time.

Each tick updates resources and ecological pressure, rebuilds spatial indices, updates prey followed by predators, resolves body contacts, hunting and collective defense, then samples observations. Community scans occur every two simulated seconds. The renderer and interface consume the resulting state. Pausing stops biological ticks; observer actions and inspection remain available.

Live biological state is object-based. Reusable spatial buckets and batched drawing reduce repeated work. Numerical snapshots use typed arrays without replacing the live objects. There is no active GPU simulation or worker-based physics backend.

## Environment

The two-dimensional world uses pixel coordinates, randomized compact structures, permanent circular obstacles, walls and movable objects. Swept collision checks constrain movement; contact correction can permit tangential motion or escape from an existing overlap. Food patches have finite capacity, renewal and decay. Their normalized biomass is measured separately from population size.

## Observer boundary

Manual interventions are explicit and use available samples. Random and manual placement support batches of 1, 5 or 10; actual placement is limited by valid space, population caps and remaining samples. Default caps are 800 prey and 200 predators, not guaranteed performance targets. Removing organisms, moving objects and changing parameters can alter ecological outcomes.

## Related documentation

- [Biological model](BIOLOGY.md)
- [Behavior and social systems](BEHAVIOR.md)
- [Experimental methodology](METHODOLOGY.md)
- [Research tools and exports](RESEARCH.md)