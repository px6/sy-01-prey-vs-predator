# Biological model

Both species share a developmental and hereditary model. The rules are computational abstractions, not calibrated biological measurements.

## Inheritance

Each organism has two numerical alleles per locus. The expressed inherited value is their arithmetic mean. A biological offspring receives one randomly selected allele from each parent at each locus. Its generation is one greater than the higher parental generation.

| Locus | Permitted allele range | Model role |
|---|---:|---|
| Speed | 0.8–4 | Inherited movement speed |
| Size | 4–13 | Inherited body size |
| Sense | 40–210 | Perception distance |
| Curiosity | 0–1 | Exploration tendency |
| Boldness | 0–1 | Risk and defense tendency |
| Sociability | 0–1 | Social tendency |
| Pigment | 0–1 | Color variation |
| Efficiency | 0.7–1.25 | Metabolic efficiency |
| Learning rate | 0.03–0.25 | Rate of behavioral updating |
| Longevity | 0.75–1.3 | Lifespan modifier |
| Strength | 0.75–1.25 | Combat and metabolic trade-offs |

The default mutation probability is 0.20 per transmitted allele. A mutation adds a uniformly sampled perturbation within ±8% of the permitted locus range, clamped to that range. Changed alleles record locus, parent ID, original value and new value. The probability may be modified by a parent's defensive victories, increasing by 10% relative per victory up to a 50% relative increase. This is a deliberately experimental rule, not a claim about biological inheritance.

![Biparental allele selection](figures/inheritance.svg)

*Figure 2. Illustrative inheritance without mutation.*

## Development

Life stages are calculated from biological age divided by lifespan.

| Stage | Fraction of lifespan |
|---|---|
| Infant | Below 0.10 |
| Juvenile | 0.10 to below 0.25 |
| Young | 0.25 to below 0.40 |
| Adult | 0.40 to below 0.80 |
| Elder | 0.80 and above |

Founders and manually introduced organisms begin at 30% of their lifespan; biological offspring start at birth. Development alters body size, speed, vitality, fertility and exploration without rewriting inherited alleles. Fertility is zero before 25% and from 90% of lifespan onward. Maturation is counted once for biological offspring reaching 25%.

![Developmental phenotype curves](figures/lifecycle.svg)

*Figure 3. Implemented developmental curves, not empirical biological data.*

## Reproduction and dependency

Reproduction requires eligible opposite-sex partners, sufficient health and energy, fertility, cooldown completion, proximity and courtship. Parent-child and shared-parent pairings are excluded. Both parents expend energy. Gestation lasts five simulated seconds for prey and eight for predators; delivery may be postponed by stress, low energy, population limits or lack of valid space.

Dependent offspring can receive parental nutrition and follow nearby family members. Juvenile metabolism is reduced relative to mature organisms. These mechanisms influence survival without ensuring it.

## Adaptive reproduction

The default model evaluates local same-species density, resources, energy and stress. Scarcity increases potential fertility and mate-search range when individual condition permits; predators also experience reduced fertility when local prey resources are scarce. Responses are smoothed over an eight-second simulated time constant, and wider searches incur an energy cost. These adjustments do not rewrite inherited alleles, bypass eligibility checks or guarantee reproduction.

Baseline lifespans are 120–200 simulated seconds for prey and 180–300 for predators, before inherited longevity modifiers. Baseline reproductive cooldowns are 12 seconds for prey and 14 seconds for predators; effective fertility modifies the actual waiting requirement. Base mate-search radii are 165 and 260 simulation units respectively.

## Trade-offs

Energy, health, stamina and stress constrain activity. Inherited speed and strength raise some metabolic costs; higher speed also changes sprint expenditure. Predator meal reserves permit gradual nutritional recovery after feeding. Age, starvation, injury, predation and observer removal can end a life. Learned skills and acquired defensive strength are separate from inherited trait values.

## Genealogy

IDs are unique within a run. Parent and child links support family inspection and export; deceased records preserve selected traits, mutation provenance, age and cause of death. The registry resets on a new run and is not a permanent cross-run archive.