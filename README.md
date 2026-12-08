<p align="center"><img src="preview/screenshots/ecosystem.jpg" alt="SY-01 Artificial Life and Emergent Intelligence" width="100%"></p>

<h1 align="center">SY-01</h1>
<p align="center">An experiment in artificial life, evolution and emergent intelligence.</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-V2%20preview-555?style=flat-square" alt="V2 preview">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-397d9c?style=flat-square" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/platform-browser-555?style=flat-square" alt="Browser">
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-8a772c?style=flat-square" alt="JavaScript">
</p>
<p align="center"><a href="https://simulation01.vrsm.cc/">Live simulation</a> · <a href="docs/ARCHITECTURE.md">Documentation</a> · <a href="CHANGELOG.md">Changelog</a></p>

SY-01 is an interactive agent-based ecological simulation by [Pax Red](https://pax.red/). Observe autonomous prey and predators as they inherit traits, adapt through experience, compete for resources and develop social relationships.

<sub>Project inception: 2023 · First public release: 2025</sub>

## Simulation in motion

<p align="center"><a href="preview/simulation-clean.mp4"><img src="preview/screenshots/simulation-clean.jpg" alt="Watch the SY-01 simulation in motion" width="100%"></a></p>

<p align="center"><a href="preview/simulation-clean.mp4">▶ Watch simulation</a> · 30 seconds · HUD-free capture</p>

## Simulation model

SY-01 explores how individual biological traits, local decisions and ecological feedback shape population-level behavior over successive generations.

| System | Capabilities |
| --- | --- |
| Genetics and evolution | 11 diploid loci, genetic inheritance, mutation and generational variation |
| Reproduction and lifecycle | Sexual reproduction, pregnancy, maturation and genealogy |
| Autonomous behavior | Contextual decision-making, individual memory and learned specialization |
| Social dynamics | Social bonds, communities, cooperative hunting and collective defense |
| Ecology | Metabolism, renewable resources, predation, local reproductive adaptation and predator energy conservation |
| Environment | Terrain, shelters and movable objects |

## Observation and interaction

Observe population histories, inspect individual organisms, trace family relationships and explore genetic similarity, communities and specialization through dedicated observation modes. Five additional views visualize rolling territorial influence, population density, biological condition, mortality and movement activity. Territorial regions indicate measured community occupancy rather than ownership; heatmaps are relative visual summaries. The Events panel records selected ecological milestones, collective defense, purposeful object movement and observer interventions, with timestamps, locations and participant references where available. Intervene by introducing limited samples, removing organisms randomly or through individual targeting, or manipulating environmental objects.

Capture the ecosystem with or without the HUD. Clean PNGs retain selected map observations and include a scientific footer, live population statistics, attribution and embedded capture metadata. Snapshots can be copied to the clipboard and saved locally, subject to browser support. See [research tools and interpretation](docs/RESEARCH.md#spatial-observation-methodology) for the observation windows, measurements and limitations.

<table>
<tr>
<td width="50%"><img src="preview/screenshots/organism-inspection.jpg" alt="Organism inspection"></td>
<td width="50%"><img src="preview/screenshots/genetic-clusters.jpg" alt="Genetic clusters"></td>
</tr>
<tr><td align="center">Organism inspection</td><td align="center">Genetic similarity</td></tr>
<tr>
<td><img src="preview/screenshots/family-relationships.jpg" alt="Family relationships"></td>
<td align="center"><img src="preview/screenshots/mobile-interface.png" width="180" alt="Mobile interface"></td>
</tr>
<tr><td align="center">Family relationships</td><td align="center">Mobile interface</td></tr>
</table>

## Experimental research

Seeded experiments, configurable parameters, reproductive diagnostics, JSON and CSV exports, and high-resolution visual and text reports support systematic exploration of population dynamics. Runs end when either species becomes extinct, retaining surviving organisms. Seeded comparisons require consistent parameters and initial simulation dimensions. Research JSON exports include the run-local event history and application build version.

![Population dynamics, seed 1](docs/figures/population-dynamics.svg)

*Historical measured trajectory before the adaptive ecology update: seed 1, 45 simulated seconds, 100 prey and 17 predators initially. See [experimental results](docs/RESULTS.md) for all runs and limitations.*

## Technical architecture

SY-01 runs locally in the browser using JavaScript, p5.js, Canvas2D and Web Audio. The CPU simulation uses fixed-timestep updates and spatial partitioning, with dedicated modules for biological state, environmental interactions, observation and audio. Interface icons are bundled locally; see [third-party license](libraries/phosphor/LICENSE).

![Conceptual architecture](docs/figures/architecture.svg)

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Biological model](docs/BIOLOGY.md)
- [Behavior and social systems](docs/BEHAVIOR.md)
- [Experimental methodology](docs/METHODOLOGY.md)
- [Research tools and exports](docs/RESEARCH.md)
- [Experimental results](docs/RESULTS.md)

## Run locally

```bat
py -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765.

## License

[Apache License 2.0](LICENSE). SY-01 is experimental and is not a validated predictor of real ecosystems.