# Research tools and data interpretation

## Starting an experiment

Open Settings → Research. Enter a seed (integer from 0 to 4,294,967,295) and initial population counts within the configured caps. The input accepts at least one requested organism; a run with either species absent ends immediately. Starting the experiment replaces the current run using current simulation settings and the initial map dimensions below the toolbar. Display resizing fits the existing world without changing its simulation geometry.

## Observation modes

The population index shows species counts, generation and other sampled indicators; resource history is retained in scientific reports. On mobile, tap the compact population summary or chart icon to toggle the analytics drawer. On desktop, tap the population summary or chevron to toggle its details. Map modes are mutually exclusive:

| Mode | Interpretation |
|---|---|
| Off | Unmarked ecosystem |
| Communities | Reciprocal-bond groups |
| Specializations | Dominant learned skills |
| Family | Living relatives of the selected organism |
| Genetics | Sampled genetic similarity ranks |

Select an organism to inspect live traits, condition, behavior, relationships and genealogy. Relative records can include deceased organisms. Observation overlays do not change breeding rules. Community, specialization and genetic identifiers are displayed for marked organisms without the former 160-label cutoff. Family mode provides selection guidance through the notification component when no living organism is selected.

## Event history and coordinates

Open Events from the toolbar between Music and Settings. The panel groups records into Ecology, Environment, Observer and System categories. Expand an entry to review its description, simulated timestamp, location, object information and participant identities when available. Older entries can be loaded in batches. During an active run, participant references open the organism inspector or genealogy for deceased organisms; completed-run history is available through the scientific report, without active participant navigation.

| Event | Recorded information |
|---|---|
| Run lifecycle | Initial seed, world dimensions, population counts and termination information |
| Generation milestones | Species, generation and sample reward |
| Collective defense | Defeated predator, recorded contributing prey and event location |
| Purposeful object movement | Object ID, initial and final position, and organisms applying deliberate manipulation forces |
| Observer intervention | Introduced or removed organism identities and positions; manually repositioned object IDs and positions |

Object movement records require deliberate manipulation, at least 20 map units of displacement, intent within the preceding simulated second and a 15-second per-object cooldown. Incidental collisions cannot initiate a record, although incidental forces can contribute during deliberate manipulation. Recorded contributors are not proof of exclusive causation. The history is a selected event log, not a complete record of every birth, death, interaction or state change. Transient selection guidance and failed placement feedback are not included.

On desktop, the cursor readout shows map X/Y coordinates with the origin at the upper-left of the simulation area below the toolbar; X increases rightward and Y downward. Coordinates refer to world space rather than screen space, including when the display is scaled. Event locations are rounded to whole map units.

History is held for the current run and resets when a new run starts. Export JSON to retain it externally.

## Sampling and genetic measures

Population and food observations are nominally sampled once per simulated second. The live history retains up to 600 samples. Report history is bounded: beyond 1,800 entries it is thinned and its sampling interval doubles. A terminal sample is recorded when the run ends; a mid-run report or export may use the latest sampled values.

Genetic statistics are sampled every five simulated seconds, retaining up to 360 entries. Each expressed trait is normalized by its permitted range. Diversity summarizes normalized trait standard deviations. Genetic similarity uses greedy clustering with a 0.12 root-mean-square normalized distance threshold. Cluster ranks depend on the sampled population and are not persistent taxonomic identifiers. Regional divergence is the maximum distance between eligible quadrant centroids; each eligible region contains at least three organisms.

![Sampled genetic diversity in seed 1](figures/genetic-diversity.svg)

*Example measured series. See [Results](RESULTS.md) for conditions and limitations.*

## Data exports

The research dialog provides JSON and separate CSV exports. The end report also exposes export controls.

| Format | Contents |
|---|---|
| JSON (schema 1) | Application build, event history, setup, elapsed time, first extinction, reproductive diagnostics, final populations, configuration, birth and maturation counts, mortality, introductions, sampled history, genetic observations, genealogy and living-agent snapshots |
| Population CSV | Time, prey/predator counts, food fraction, generations, births, maturation, juvenile deaths, mortality counts and reference trajectories |
| Genetics CSV | Time, species, population, diversity, regional divergence, cluster count and trait statistics |
| Genealogy CSV | IDs, parent/child links, generation, times, mutation counts, lineage, death information and recorded traits |
| Living agents CSV | Identity, position, stage, behavior, specialization, skill scores, community and numerical biological fields |

Time is measured in simulated seconds. Positions and sizes are in simulation pixels. Food availability is the fraction of total patch biomass relative to total capacity, not the percentage of organisms that are fed. Generation reports the maximum observed generation; sample rewards use separate majority-generation milestones by species.

CSV compound fields use JSON text within quoted cells; missing values are empty. JSON provides mutation provenance in genealogy. The exported version field identifies the configured application build (2.0.0.0070 at the time of this documentation). Record the Git revision separately for exact source reproducibility. Event records are included in JSON, not in the existing CSV datasets.

## Reproductive diagnostics

Each species records periodic reproductive-health samples, nominally every 0.5 simulated seconds per organism. Eligibility means no recorded restriction at that sample. Restrictions include immaturity, age-related infertility, pregnancy, health, energy, stress, effective fertility, cooldown, dependent offspring and population cap. Restrictions overlap; percentages need not sum to 100%. Samples are organism-time observations, not counts of unique organisms.

Mate-search attempts, failed searches, kin-only searches, pairings, conceptions and births are recorded separately. Search success does not guarantee conception or delivery. Failed-search percentages use search attempts as the denominator.

Adaptive telemetry includes mean fertility multiplier, mate-range multiplier and local scarcity. Predator conservation telemetry includes mean conservation level, metabolism multiplier, hunting energy threshold, rest interval and effort multiplier. These are sample-weighted model values; emergency hunting can override nominal effort.

## Visual report

The first extinction of either species ends the run and opens a scientific report. Surviving organisms are retained. The report distinguishes prey extinction, predator extinction, total extinction and observer termination.

PNG reports use A4 proportions: 2970 × 2100 pixels in landscape and 2100 × 2970 pixels in portrait. The visual report includes population, resource and generation histories, mortality, initial parameters and leading reproductive restrictions. COPY REPORT IMAGE copies the rendered PNG; COPY REPORT TEXT provides detailed counts, adaptive averages, seed, initial configuration, final populations and recorded parameter changes. JSON includes first extinction and reproductive diagnostics but does not currently include the runtime parameter-change log. Browser download and clipboard availability depend on the platform.

## Observer interventions

The initial allocation is 15 prey samples and 5 predator samples. When more than half of a living species reaches its next generation milestone, the observer receives three additional prey samples or two additional predator samples, respectively. Introductions consume samples only when successful. The collapsible intervention tray supports random and manual placement. A tap on REMOVE requests random removals using the selected quantity. Holding REMOVE for one second removes all remaining organisms and ends the run. Extinction caused by observer removal is distinguished from natural extinction; observer removals and introductions are distinct from natural births and deaths.

See [experimental methodology](METHODOLOGY.md) before interpreting results.