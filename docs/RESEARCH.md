# Research tools and data interpretation

## Starting an experiment

Open Settings → Research. Enter a seed (integer from 0 to 4,294,967,295) and initial population counts within the configured caps. At least one organism must be requested. Starting the experiment replaces the current run using current simulation settings and viewport dimensions.

## Observation modes

The population index shows species counts, resource history, generation and other sampled indicators. On mobile, open the analytics drawer. Map modes are mutually exclusive:

| Mode | Interpretation |
|---|---|
| Off | Unmarked ecosystem |
| Communities | Reciprocal-bond groups |
| Specializations | Dominant learned skills |
| Family | Living relatives of the selected organism |
| Genetics | Sampled genetic similarity ranks |

Select an organism to inspect live traits, condition, behavior, relationships and genealogy. Relative records can include deceased organisms. Observation overlays do not change breeding rules.

## Sampling and genetic measures

Population and food observations are nominally sampled once per simulated second. The live history retains up to 600 samples. Report history is bounded: beyond 1,800 entries it is thinned and its sampling interval doubles. A terminal sample is recorded when the run ends; a mid-run report or export may use the latest sampled values.

Genetic statistics are sampled every five simulated seconds, retaining up to 360 entries. Each expressed trait is normalized by its permitted range. Diversity summarizes normalized trait standard deviations. Genetic similarity uses greedy clustering with a 0.12 root-mean-square normalized distance threshold. Cluster ranks depend on the sampled population and are not persistent taxonomic identifiers. Regional divergence is the maximum distance between eligible quadrant centroids; each eligible region contains at least three organisms.

![Sampled genetic diversity in seed 1](figures/genetic-diversity.svg)

*Example measured series. See [Results](RESULTS.md) for conditions and limitations.*

## Data exports

The research dialog provides JSON and separate CSV exports. The end report also exposes export controls.

| Format | Contents |
|---|---|
| JSON (schema 1) | Setup, elapsed time, final populations, configuration, birth and maturation counts, mortality, introductions, sampled history, genetic observations, genealogy and living-agent snapshots |
| Population CSV | Time, prey/predator counts, food fraction, generations, births, maturation, juvenile deaths, mortality counts and reference trajectories |
| Genetics CSV | Time, species, population, diversity, regional divergence, cluster count and trait statistics |
| Genealogy CSV | IDs, parent/child links, generation, times, mutation counts, lineage, death information and recorded traits |
| Living agents CSV | Identity, position, stage, behavior, specialization, skill scores, community and numerical biological fields |

Time is measured in simulated seconds. Positions and sizes are in simulation pixels. Food availability is the fraction of total patch biomass relative to total capacity, not the percentage of organisms that are fed. Generation reports the maximum observed generation; sample rewards use separate majority-generation milestones by species.

CSV compound fields use JSON text within quoted cells; missing values are empty. JSON provides mutation provenance in genealogy. The exported version field currently identifies an earlier alpha label and should not be used as the sole source-revision identifier.

## Visual report

Total extinction ends the run and opens a scientific report. The report summarizes population history, generation progression, mortality, births, introductions and time-weighted food availability. PNG layouts use 1400 × 1400 pixels on desktop and a portrait layout on phones. Browser download and clipboard availability depend on the platform.

## Observer interventions

The initial allocation is 15 prey samples and 5 predator samples. When more than half of a living species reaches its next generation milestone, the observer receives three additional prey samples or two additional predator samples, respectively. Introductions consume samples only when successful. Single-species extinction does not automatically end the run; extinction of both species does. Observer removals and introductions are distinct from natural births and deaths.

See [experimental methodology](METHODOLOGY.md) before interpreting results.