const Config = {
  version: "2.0.0.0125",

  theme: {
    current: 'light',
    dark: {
      background: '#121212',
      text: '#E0E0E0',
      ui: '#888888',
      agents: {
        prey: ['#a7f3ff','#61d8e9','#77aaff','#b5a8ff'],
        preyEnd: '#0088FF',
        predator: ['#c65b43','#b54435','#a34a69','#b77931']
      }
    },
    light: {
      background: '#F0F0F0',
      text: '#121212',
      ui: '#666666',
      agents: {
        prey: ['#398caa','#268da6','#4679bb','#8273bd'],
        preyEnd: '#0170d1ff',
        predator: ['#963b29','#812c23','#823b57','#805019']
      }
    }
  },

  interaction: {
    predatorSpawnDelay: 600,
    maxSamples: {
        prey: { min: 15, max: 15 },
        predator: { min: 5, max: 5 }
    }
  },

  sim: {
    adaptation: {
      enabled: true,
      recoverySeconds: 8,
      densityRadius: 160,
      fertilityGain: 0.30,
      mateRangeGain: 0.45,
      predatorFertilityReduction: 0.35,
      searchEnergyCost: 0.15,
      conservation: true,
      conservationMetabolism: 0.35,
      conservationHuntThreshold: 24,
      conservationRestSeconds: 7,
      conservationEffort: 0.15
    },
    foodGrowthMultiplier: 1,
    foodDecayMultiplier: 1,
    mutationRate: 0.2,
    prey: {
      startCount: { min: 90, max: 121 },
      size: { min: 5, max: 10 },
      lifespan: { min: 120, max: 200 },
      reproduction: {
        ageThreshold: 15,
        chance: 0.0015,
        interval: 12.6,
        cap: 800
      },
      speed: 2.5,
      burstSpeedMultiplier: 2.0,
      exhaustedSpeedMultiplier: 0.8,
      stamina: {
          max: 4.5,
          recoveryRate: 0.9,
          drainRate: 1.0
      },
      fleeRadius: 160
    },
    predator: {
      populationCap: 200,
      startCount: { min: 14, max: 21 },
      size: { min: 6, max: 9 },
      lifespan: { min: 180, max: 300 },
      speed: { min: 2.8, max: 3.4 },
      burstSpeedMultiplier: 1.85,
      exhaustedSpeedMultiplier: 0.85,
      stamina: {
          max: 6.0,
          recoveryRate: 1.2,
          drainRate: 1.0
      },
      huntRadius: 150,
      starvationTime: { min: 15, max: 30 },
      reproduction: {
          window: 4.0,
          chanceSingle: 0.05,
          chanceDouble: 0.10,
          chanceTriple: 0.40,
          chanceMassive: 1.0
      },
      reproduceThreshold: 2,
      breedingInterval: 14,
      breedingEnergy: 68,
      breedingCost: 18,
      courtshipDuration: 1.2,
      mateSearchRadius: 260,
      birthEnergy: 36,
      attackDamage: 35,
      attackInterval: .55,
      reproduceChance: 0.4
    }
  },

  dynamic: {
    enabled: false,
    ratio: {
        optimal: 0.2, // 1 pred per 5 prey
        high: 0.35, // too many preds
        low: 0.10 // too few preds
    },
    prey: {
        highPopThreshold: 800, // nerf births above this
        lowPopThreshold: 70, // buff births below this
        reproductionNerf: 0.3, 
        reproductionBuff: 1.5,
        highRatioBuff: 1.8, // panic breeding
        lowRatioNerf: 0.8, // less breeding when safe
        // dependency on preds
        dependency: {
            enabled: true,
            minPredatorRatio: 0.20 // min 20% pred ratio
        }
    },
    predator: {
        highPopThreshold: 200,
        lowPopThreshold: 15,
        reproductionNerf: 0.3,
        reproductionBuff: 2.0,
        highRatioNerf: 0.2, // too much competition
        lowRatioBuff: 1.5, // food is abundant
        
        // hunting neeed nerfs if insufficient prey
        scarcity: {
            enabled: true,
            minPreyRatio: 0.60
        },
        lowPopSpeedBoost: 1.2,
        lowPopHuntBoost: 1.5
    }
  },

  audio: {
    musicVolume: 0.3,
    sfxVolume: 0.6,
    despawnThreshold: 15,
    spawnVolumeBoost: 1.0,
    despawnVolumeBoost: 0.65,
    killVolumeBoost: 1.0,
    tapVolumeBoost: 1.0,
    clickVolumeBoost: 2.0,
    nomnomVolumeBoost: 1.0,
    
    maxVoices: 12, // hard voice limit
    optimization: {
        enabled: true,
        lowFpsThreshold: 45, // throttle audio
        criticalFpsThreshold: 30, // bare minimum audio
        highPopThreshold: 400, // mute minor sounds
        nomnomThreshold: 150, // no nomnom sounds above this
        stackWindowNormal: 200,
        stackWindowThrottled: 600,
        maxStacksNormal: 3,
        maxStacksThrottled: 1
    }
  }
};