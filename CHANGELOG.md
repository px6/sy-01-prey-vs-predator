# Changelog

Significant changes to SY-01 are documented here. V2 is published as an experimental preview; the original V1 release remains available on main.

## [Unreleased]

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
