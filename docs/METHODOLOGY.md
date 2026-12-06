# Experimental methodology

SY-01 is an exploratory artificial life model, not a fitted or validated predictor of real ecosystems. Its parameters, thresholds and behavior rules are modeling choices.

![Experimental workflow](figures/methodology.svg)

*Figure 5. Controlled experiment workflow.*

## Controlled observations

1. Record the exact source revision and initial parameter values.
2. Select a seed and initial prey/predator counts in Settings → Research.
3. Keep viewport dimensions, parameters and intervention conditions consistent.
4. Choose a fixed simulated-time horizon before running comparisons.
5. Export the run data and record actual initial populations, extinction outcomes, final populations, births, maturation, juvenile deaths and mortality.
6. Repeat with multiple independent seeds. Report variation and failed runs, not only favorable outcomes.

The seeded interface provides controlled initialization, not a complete intervention replay system. Requested counts may differ from actual counts when placement fails. Resizing changes the environment dimensions. Changes during a run must be recorded separately; initial and final configuration alone cannot reconstruct every intervention or parameter change.

## Population feedback

The engine includes experimental population-level pressure in addition to local agent behavior. With predators present, prey-to-predator ratios below 0.5 trigger critical scarcity; ratios below 2.5 trigger conservation; higher ratios trigger abundance. Numeric responses are smoothed over a five-second simulated time constant. These regimes modify hunting, rest, metabolism, aging and fertility. Population behavior is therefore not attributable exclusively to local interactions, and equilibrium is not guaranteed.

## Observational reference

The population chart data include an illustrative logistic predator-prey reference:

```text
dP/dt = 0.045 P (1 - P/K) - 0.002 P H
dH/dt = 0.00065 P H - 0.035 H
```

Here P is prey, H is predators, and K is bounded by the prey cap and 1.5 times the number of food patches, with a minimum of 1. The reference is integrated numerically and does not drive agent decisions. Its coefficients are illustrative, not fitted estimates.

## Historical development evidence

At an earlier V2 development revision, three headless runs used seeds 1–3, 100 requested prey, 17 requested predators, a 1280 × 720 viewport and 75 simulated seconds without observer interventions.

| Seed | Final prey | Final predators | Maximum generation |
|---:|---:|---:|---:|
| 1 | 95 | 24 | 3 |
| 2 | 94 | 25 | 3 |
| 3 | 84 | 28 | 3 |

Neither population became extinct within those horizons. Late prey decline and predator increase were observed. A subsequent 100-second run at another development revision ended with 65 prey and 27 predators, generation 4, and no spontaneous collective-defense kill.

These are historical, short-horizon observations, not results from the final release candidate. Later genetic changes alter seeded trajectories. Headless measurements excluded browser rendering and audio. Controlled mechanism tests have passed during development, but long-duration coexistence, spontaneous cooperation frequency, full browser determinism and real-device performance remain open validation questions.

## Interpretation

Distinguish inherited traits, learned state, observation labels and observer intervention. Genetic similarity clusters are descriptive and do not establish speciation. Group membership does not establish a stable society. A single surviving run does not establish ecological stability. Report the exact revision and experimental setup alongside any findings.