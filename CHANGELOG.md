# Changelog

Significant changes to SY-01 are documented here. V2 is published as an experimental preview; the original V1 release remains available on main.

## [2.0.135] - 2026-12-08

### Observer controls
- Add manual removal of individual organisms using the same intervention mode selector as manual introduction.
- Highlight the target with a red outline on desktop; retain the organism selected at pointer-down rather than substituting another individual at pointer-up.
- Keep removal mode armed for consecutive selections until cancelled; empty space and invalid or already removed targets do nothing.
- Disable quantity selection while targeting and restrict hold-to-remove-all to Random mode.
- Record targeted removals through the existing observer mortality, genealogy and event systems; preserve first-extinction termination rules.

### Organism inspection
- Replace the last living behavior in the compact deceased profile with the recorded cause of death, retaining age at death.
- Preserve live behavior and age for living organisms, and display Unknown when the cause is unavailable.

### Build identity and validation
- Adopt three-component build numbering without leading zeros (2.0.135, followed by 2.0.140). Historical version labels and release tags are unchanged.
- Synchronize application version and affected asset cache identifiers.
- Source syntax and focused logic tests passed for target identity, invalid and duplicate removal, extinction, recorded death cause and frozen age. Full browser and touch regression remains outstanding.

## [2.0.0.0125] — 2026-12-08

Incremental V2 preview build. No change to the original preview tag or V1 branch.

### Spatial observation
- Expand the mutually exclusive map dock to ten modes, including Off, with five additional views: Territories, Density, Condition, Mortality and Activity.
- Collect run-local spatial observations nominally once per simulated second, independently of the selected map mode.
- Estimate territorial influence from community occupancy over the preceding 300 simulated seconds, exponentially weighted with a 100-second decay constant. Retain historical traces of dissolved communities until their contributions expire.
- Render dominant community influence while leaving weak and contested cells unmarked. These regions describe sampled occupancy, not territorial ownership or verified defense.
- Add a smoothed population-density view, a live biological condition ring based on equally weighted normalized health, energy and inverse stress, and cumulative mortality and sampled movement-distance heatmaps.
- Cache low-resolution overlay surfaces between spatial updates; bound grid resolution to 96 cells per axis. Territorial history is time-bounded, but its storage and processing costs also depend on population and community complexity.
- Add contextual legends and guidance when communities or meaningful territorial patterns have not yet formed. Exclude these guidance messages from event history.
- Display recorded causes of death in compact family records and deceased event participants, with an explicit unknown fallback.

### Snapshot capture and provenance
- Add desktop snapshot access with separate Clean and With HUD choices and explanatory descriptions.
- Copy the generated PNG to the clipboard and request a native Save As destination where supported; retain normal browser downloads as the fallback. Report save and clipboard outcomes separately.
- Retain active map observations in clean captures and add a compact two-row, theme-aware footer containing species counts, elapsed simulated time, maximum generation, mode-specific interpretation and attribution.
- Generate the copyright year from the capture date and balance vertical footer padding.
- Embed UTF-8 PNG international text metadata for authorship, copyright, software build, capture time, source URL, run seed, population counts, elapsed simulation time, maximum generation and observation/capture modes.
- Use the same encoded PNG for file saving and clipboard copying. Browser permissions and downstream applications may affect clipboard access and metadata retention.

### Interface and dependencies
- Center pause, reset, theme and music controls on desktop; group snapshot, HUD visibility, Events and Settings on the right.
- Preserve mobile access to snapshot/HUD controls through Settings.
- Use persistent inverted monochrome fills for selected controls, open panels, map modes, intervention choices and recording durations in both themes.
- Synchronize toolbar state with actual panel visibility and simulation/audio state.
- Replace the external Phosphor Icons loader with locally bundled regular and bold WOFF2 assets from version 2.1.1, including the upstream MIT license.

### Validation and limitations
- Source syntax, spatial accumulation, stationary-motion exclusion, rolling-history expiry, mortality counting, condition endpoints, PNG UTF-8 metadata and scoped whitespace checks passed.
- Heatmaps use relative, run-dependent normalization and spatial smoothing; the activity view approximates displacement between samples and is not an exact trajectory record.
- Spatial overlays are visual observation tools, not validated biological indices. Their underlying grids are not included in the existing research JSON/CSV schema.
- User visual review informed the interface refinements. Full browser/device regression, native save and clipboard compatibility, and long-duration performance profiling remain outstanding.

## [2.0.0.0070] — 2026-12-08

Incremental build of the V2 preview branch; the original preview release tag is unchanged.

### Event history and observation
- Add a filterable, expandable Events panel with timestamps, category icons, participant references and older-event pagination.
- Record run lifecycle, generation milestones, collective defense, observer introductions and removals, and meaningful environmental manipulation.
- Record available world coordinates, object identifiers, origins and organism identities.
- Require recent deliberate manipulation and at least 20 map units of displacement for organism-driven object events; apply a 15-second per-object cooldown. Incidental contact alone does not initiate a record.
- Exclude transient family-selection guidance and failed placement feedback from event history.
- Expose completed-run event history from the scientific report and participant inspection or genealogy navigation during active runs.
- Restore observation labels beyond the previous 160-marked-organism threshold and reuse notifications for family-selection guidance.

### Workspace and responsive interface
- Reserve the measured toolbar height before generating the map and preserve world geometry when fitting the display to a changed viewport.
- Add a desktop cursor-coordinate indicator and retain the map aspect ratio in clean snapshots.
- Place Events between Music and Settings; center the mobile panel and constrain its controls.
- Add a compact mobile population summary synchronized with the chart button; make desktop population summaries clickable alongside the chevron.
- Arrange inspector detail sections in independent desktop columns with tighter spacing, retaining a single-column mobile layout.
- Compact the mobile intervention tray, anchor its chevron, restrict hover highlighting to appropriate pointer devices and standardize click audio.

### Build and research exports
- Centralize the incremental build version, display it below the desktop footer links and synchronize affected asset cache identifiers.
- Include event history and the current application build in JSON research exports.
- JavaScript syntax and scoped whitespace checks passed; browser, mobile and long-duration regression validation remain outstanding.

## Changes since V2 preview preceding build 0070

### Adaptive ecology
- Add local reproductive adaptation and individual predator conservation with smoothed responses and condition-dependent costs.
- Extend baseline lifespans, shorten reproductive cooldowns, increase predator mate-search radius, reduce attack damage and increase movable object density.

### Experimental research
- Record seeds for ordinary runs, initial conditions, first extinction and selected runtime parameter edits.
- End runs at the first species extinction and distinguish observer-induced termination from natural extinction.
- Add species-specific reproductive restrictions, mate-search outcomes, conceptions and adaptive telemetry.
- Extend JSON research exports with extinction and reproductive diagnostics.

### Reports and interface
- Add high-resolution A4-proportioned landscape and portrait reports with reproductive diagnostics and separate image/text clipboard actions.
- Add collapsible intervention controls, placement guidance and hold-to-remove-all functionality.
- Update research documentation; previously published measurements remain historical.
- Long-duration and runtime regression validation of these changes remains outstanding.

## [2.0.0-preview] — 2026-12-06

### Core engine
- Replace the original simplified simulation with a fixed-timestep, object-based artificial life engine.
- Add reusable spatial indexing, local collision resolution, swept terrain checks and batched Canvas2D rendering.
- Provide on-demand numerical state snapshots without requiring GPU physics or a worker backend.
- Introduce randomized permanent terrain, open-door structures, renewable food patches and movable objects.

### Genetics and lifecycle
- Introduce eleven diploid genetic loci, biparental inheritance, bounded mutations and allele-level mutation provenance.
- Add biological sex, age-dependent development, fertility, mate seeking, courtship, gestation and parental energy investment.
- Distinguish biological births, introductions, maturation, juvenile mortality and causes of death.
- Add run-local genealogy with parent, child and grandparent navigation, including deceased records.
- Introduce strength, speed and metabolic trade-offs.

### Ecology and adaptive behavior
- Add energy, stamina, stress, local resource perception and contextual utility-based decisions.
- Improve hunting through target scoring, short interception, pursuit abandonment, reserves and learned danger avoidance.
- Add experimental population-pressure feedback and a separate illustrative logistic predator-prey reference.
- Introduce shelter recognition, local memory and experimental contact-force object repositioning.
- Add reciprocal social bonds, emergent community observation, peer influence and local information sharing.
- Support family-based knowledge transmission, coordinated pursuit and collective prey defense.
- Add learned defensive experience and flexible behavioral specialization.

### Observation and research
- Add live organism inspection, family navigation, inherited and acquired trait views and animated organism portraits.
- Add population and food history, sampled genetic diversity, regional divergence and optional map overlays.
- Introduce seeded experiments with configurable initial populations and validation of input ranges.
- Add JSON research exports, population/genetics/genealogy/agent CSV exports and scientific PNG reports.
- Record peak counts, introductions, births, maturation, generation progression and mortality.

### Interface and audio
- Introduce the global observer toolbar and explicit random/manual intervention tray with batch sizes of 1, 5 and 10.
- Replace legacy implicit spawning shortcuts with explicit intervention controls and passive organism selection.
- Add responsive analytics, stationary inspection, scrollable settings and inverted-theme notifications.
- Revise onboarding and the About control reference.
- Improve audio playback with bounded native Web Audio sound effects, density throttling and cancellable music transitions.

- Add HUD visibility controls, clean and full PNG snapshots, and HUD-free video recording.
- Simplify the live population index while retaining food history in scientific reports.

### Documentation and discovery
- Reposition SY-01 around artificial life, evolution and emergent intelligence.
- Add technical model documentation, experimental methodology and export interpretation.
- Update the README, application metadata, canonical URL, structured data and social sharing preview.
- Add crawler discovery files and an optional AI-readable project summary.

### Validation status
- Controlled headless tests cover biological, environmental, social, research and interface mechanisms.
- Sustained coexistence, spontaneous group behavior, browser performance and device-specific interaction remain open validation areas.
- V2 remains an experimental model and does not claim predictive accuracy.

## [1.1] — 2026-01-01

- Add an obstacle system with collision and repulsion mechanics.
- Extend obstacle-related agent interactions and configuration.
- Improve mobile layout and touch controls.
- Update the public version to 1.1.

## Initial public release — 2025-12-18

- Publish the original SY-01 predator-prey simulation and project documentation.
- Update preview links and remove video files from the public repository.

The existing public Git history remains the authoritative record of V1 changes.
