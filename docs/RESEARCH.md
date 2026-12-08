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
| Territories | Dominant community occupancy over the preceding 300 simulated seconds |
| Density | Smoothed relative organism concentration at the latest spatial sample |
| Condition | Live organism rings representing a composite biological condition score |
| Mortality | Smoothed cumulative recorded death locations |
| Activity | Smoothed cumulative sampled movement distance |

Select an organism to inspect live traits, condition, behavior, relationships and genealogy. Relative records can include deceased organisms; compact family records and event participant labels include the recorded cause of death where available. The compact profile of a deceased organism displays its recorded cause and age at death instead of its last living behavior. Observation overlays do not change breeding rules. Community, specialization and genetic identifiers are displayed for marked organisms without the former 160-label cutoff. Family mode provides selection guidance through the notification component when no living organism is selected.

## Spatial observation methodology

The spatial observer samples the simulation nominally once per simulated second regardless of the visible map mode. The grid has approximately 32-map-unit cells, capped at 96 cells per axis. Data resets with each new run; browser refresh does not preserve previous occupancy. Rendering uses a cached low-resolution surface and spatial smoothing. Smoothing may cross walls and does not imply navigable space.

### Territorial influence

Community identity comes from the existing reciprocal-bond community detector. At each sample, living members contribute occupancy to their spatial cell. Contributions are retained for 300 simulated seconds and exponentially weighted by age with a 100-second time constant:

`weight = exp(-ageSeconds / 100)`

Dissolved community identities retain their historical contributions until they expire. After Gaussian-like spatial smoothing over a five-by-five-cell neighborhood, a cell is colored only when the leading community's weighted occupancy reaches 0.12 and accounts for at least 55% of the total local weighted occupancy. Opacity increases with weighted evidence and dominance, up to 0.55 before dominance scaling. Community colors are deterministic display identifiers, not guaranteed unique perceptual categories.

A blank or weakly colored map early in a run is expected when communities have not formed or influence is insufficient. This mode measures spatial association, not defended boundaries or political ownership. Community identifiers may change when groups split or merge.

### Density, condition, mortality and activity

- **Density:** counts living organisms by sampled location. The rendered intensity is normalized to the largest smoothed cell value at the latest sample, not an absolute count per unit area.
- **Condition:** averages clamped health/100, energy/100 and (1 - stress) with equal weights. The 0–100% ring color is an experimental visualization, not an independently validated fitness or survival probability. Species colors remain visible.
- **Mortality:** counts recorded death positions throughout the run, including observer removals. It does not divide deaths by population exposure, so the heatmap is not a mortality rate.
- **Activity:** sums sampled displacement between successive positions of each living organism. Distance is distributed along the approximate straight segment between samples; stationary organisms add no movement. Paths can differ from actual routes, particularly around obstacles.

Density, mortality and activity are smoothed and normalized to their own current maximum smoothed cell value. Their colors indicate relative intensity, not comparable absolute measurements across runs or times. The temporal history of territorial occupancy is bounded, but memory and compute requirements depend on the sampled population and number of occupied community/cell combinations. The current research JSON and CSV formats do not export these spatial grids or occupancy samples.

## Event history and coordinates

Open Events from the right-hand desktop toolbar or the mobile toolbar. The panel groups records into Ecology, Environment, Observer and System categories. Expand an entry to review its description, simulated timestamp, location, object information and participant identities when available. Older entries can be loaded in batches. During an active run, participant references open the organism inspector or genealogy for deceased organisms; completed-run history is available through the scientific report, without active participant navigation.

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

CSV compound fields use JSON text within quoted cells; missing values are empty. JSON provides mutation provenance in genealogy. The exported version field identifies the configured application build (2.0.135 at the time of this documentation). Record the Git revision separately for exact source reproducibility. Event records are included in JSON, not in the existing CSV datasets.

## Reproductive diagnostics

Each species records periodic reproductive-health samples, nominally every 0.5 simulated seconds per organism. Eligibility means no recorded restriction at that sample. Restrictions include immaturity, age-related infertility, pregnancy, health, energy, stress, effective fertility, cooldown, dependent offspring and population cap. Restrictions overlap; percentages need not sum to 100%. Samples are organism-time observations, not counts of unique organisms.

Mate-search attempts, failed searches, kin-only searches, pairings, conceptions and births are recorded separately. Search success does not guarantee conception or delivery. Failed-search percentages use search attempts as the denominator.

Adaptive telemetry includes mean fertility multiplier, mate-range multiplier and local scarcity. Predator conservation telemetry includes mean conservation level, metabolism multiplier, hunting energy threshold, rest interval and effort multiplier. These are sample-weighted model values; emergency hunting can override nominal effort.

## Visual report

The first extinction of either species ends the run and opens a scientific report. Surviving organisms are retained. The report distinguishes prey extinction, predator extinction, total extinction and observer termination.

PNG reports use A4 proportions: 2970 × 2100 pixels in landscape and 2100 × 2970 pixels in portrait. The visual report includes population, resource and generation histories, mortality, initial parameters and leading reproductive restrictions. COPY REPORT IMAGE copies the rendered PNG; COPY REPORT TEXT provides detailed counts, adaptive averages, seed, initial configuration, final populations and recorded parameter changes. JSON includes first extinction and reproductive diagnostics but does not currently include the runtime parameter-change log. Browser download and clipboard availability depend on the platform.

## Snapshot capture and metadata

Use the desktop camera shortcut or Settings → Snapshot. With HUD captures the visible interface apart from the settings panel and transient capture-related UI. Clean captures the map with its active observation layer, but without the live interface. The clean footer includes species counts, elapsed simulation time, maximum generation, mode-specific legend and the capture-year copyright attribution.

Both capture modes use a single PNG for clipboard copying and saving. A native file picker is requested when available; other browsers fall back to ordinary downloads. Cancellation of the file picker does not intentionally cancel clipboard copying. Clipboard access requires browser support and permissions, and a requested download does not prove that the file was saved.

PNG international text (iTXt) chunks contain Title, Author, Copyright, Software, Creation Time, Source, Description, Simulation Seed, Prey, Predators, Elapsed Seconds, Generation, Observation Mode and Snapshot Mode. Capture time is an ISO 8601 timestamp; elapsed seconds and generation refer to the simulation. These fields identify a snapshot but do not constitute a complete experiment configuration or a restorable world state. Metadata insertion is best-effort; clipboard destinations, image processing tools and messaging platforms may strip these fields. The copyright notice identifies the attribution of the snapshot and does not replace the repository's software license.

## Observer interventions

The initial allocation is 15 prey samples and 5 predator samples. When more than half of a living species reaches its next generation milestone, the observer receives three additional prey samples or two additional predator samples, respectively. Introductions consume samples only when successful. The collapsible intervention tray supports random and manual placement. In Random mode, a tap on REMOVE requests random removals using the selected quantity; holding REMOVE for one second removes all remaining organisms and ends the run. In Manual mode, REMOVE arms individual targeting. Select an organism on the map to remove it; the tool remains armed until cancelled by selecting REMOVE again, pressing Escape or leaving the intervention mode. Quantity and hold-to-remove-all are unavailable during manual targeting. Empty or invalid targets do not remove an organism. Extinction caused by observer removal is distinguished from natural extinction; observer removals and introductions are distinct from natural births and deaths.

See [experimental methodology](METHODOLOGY.md) before interpreting results.