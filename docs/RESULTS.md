# Experimental results

## Scope

Six headless runs were executed on 6 December 2026 using the V2 implementation corresponding to the V2 documentation-stage source snapshot. The engine source is unchanged in the public V2 candidate revision `54edbf6a` (relative to the documentation-stage experiment snapshot; capture and presentation changes do not modify the ecological engine). The headless harness supplies a deterministic pseudorandom generator and minimal p5-compatible vectors. Browser rendering and audio are excluded. Results are short-horizon historical observations, not evidence of long-term ecological stability. They predate the adaptive reproduction, local predator conservation and first-extinction changes of 7 December 2026. They must not be interpreted as validation of the current model.

## Ecological runs

Three independent seeds, 45 simulated seconds, 1280 × 720, no observer interventions. All runs began with exactly 100 prey and 17 predators.

| Seed | Final prey | Final predators | Births (prey / predator) | Juvenile deaths (prey / predator) | Maximum generation |
|---:|---:|---:|---:|---:|---:|
| 1 | 114 | 20 | 38 / 5 | 3 / 0 | 2 |
| 2 | 111 | 22 | 35 / 5 | 5 / 0 | 2 |
| 3 | 111 | 21 | 34 / 4 | 4 / 0 | 2 |

Neither species became extinct within the observed horizons. No biological offspring reached the maturation threshold. These runs do not establish generational replacement.

![Population history for seed 1](figures/population-dynamics.svg)

![Resource availability across seeds](figures/resources.svg)

![Maximum observed generation](figures/generations.svg)

![Recorded causes of mortality](figures/mortality.svg)

## Genetic and behavioral observations

![Genetic diversity for seed 1](figures/genetic-diversity.svg)

![Dominant learned specialization at end of seed 1](figures/specialization.svg)

Genetic diversity is an exploratory summary of expressed trait variation, not a measure of speciation. Specializations are learned activity labels, not inherited professions. The plotted specialization counts describe the living population at one endpoint.

## Computational scaling

Single two-second startup runs, seed 1, same viewport. Tick timings include the simulation and its sampled observations, but exclude browser rendering and audio. No repeated timing trials were performed.

| Actual initial population | Median tick (ms) | P95 tick (ms) |
|---:|---:|---:|
| 300 | 26.07 | 33.33 |
| 600 | 58.25 | 78.75 |
| 1,000 | 111.03 | 145.19 |

![Headless CPU tick duration by initial population](figures/performance.svg)

The nominal 60 Hz simulation budget is 16.67 ms per tick. The tested larger populations exceed that budget. These measurements are not browser FPS and should not be interpreted as a capacity guarantee.

## Data

- Ecological runs: [seed 1](data/seed-1.json), [seed 2](data/seed-2.json), [seed 3](data/seed-3.json).
- Scaling runs: [300](data/scale-300.json), [600](data/scale-600.json), [1,000](data/scale-1000.json).

See [methodology](METHODOLOGY.md) and [research data interpretation](RESEARCH.md). Long-duration experiments, repeated performance trials, community longevity and physical-device validation remain future work.

## Historical release validation limitations

The full 180-simulation-second smoke test for three seeds exceeded the 100-second wall-clock execution limit, including when seeds were executed separately. These tests are inconclusive, not passes. Twenty-four targeted smoke tests passed; headless Chrome and Edge verified HUD restoration, clean and full screenshots, five-second video downloads and mobile viewport recognition. Physical mobile devices and non-Chromium browsers remain unverified.
