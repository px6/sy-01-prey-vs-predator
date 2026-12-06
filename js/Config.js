const Config = {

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
    foodGrowthMultiplier: 1,
    foodDecayMultiplier: 1,
    mutationRate: 0.2, // global
    prey: {
      startCount: { min: 90, max: 121 },
      size: { min: 5, max: 10 },
      lifespan: { min: 90, max: 150 },
      reproduction: {
        ageThreshold: 15, // sec
        chance: 0.0015,
        interval: 19,
        cap: 800
      },
      speed: 2.5,
      burstSpeedMultiplier: 2.0, // flee speed boost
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
      lifespan: { min: 140, max: 240 },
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
      breedingInterval: 18,
      breedingEnergy: 68,
      breedingCost: 18,
      courtshipDuration: 1.2,
      mateSearchRadius: 180,
      birthEnergy: 36,
      attackDamage: 42,
      attackInterval: .55,
      reproduceChance: 0.4
    }
  },

  // dynamics
  dynamic: {
    enabled: false,
    // ecosys ratio
    ratio: {
        optimal: 0.2,       // ideal: 1 pred per 5 prey
        high: 0.35,         // > 0.35: too many predators
        low: 0.10           // < 0.10: too few predators
    },
    prey: {
        highPopThreshold: 800, // above this, nerf birth rate
        lowPopThreshold: 70,   // below this, buff birth rate
        reproductionNerf: 0.3, 
        reproductionBuff: 1.5,
        highRatioBuff: 1.8,    // panic breeding when predators are rampant
        lowRatioNerf: 0.8,     // relaxed breeding when safe
        // dependency: reproduction stops if insufficient preds
        dependency: {
            enabled: true,
            minPredatorRatio: 0.20 // need at least 20% predator pop to reproduce
        }
    },
    predator: {
        highPopThreshold: 200,
        lowPopThreshold: 15,
        reproductionNerf: 0.3,
        reproductionBuff: 2.0,
        highRatioNerf: 0.2,    // intense competition when overcrowded relative to prey
        lowRatioBuff: 1.5,     // thriving when food is abundant relative to population
        
        // hunting neeed nerfs if insufficient prey
        scarcity: {
            enabled: true,
            minPreyRatio: 0.60
        },
        // endangered buff
        lowPopSpeedBoost: 1.2,
        lowPopHuntBoost: 1.5
    }
  },

  // audio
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
    
    // optimization settings
    maxVoices: 12, // hard limit on concurrent sounds
    optimization: {
        enabled: true,
        lowFpsThreshold: 45, // below this, throttle audio
        criticalFpsThreshold: 30, // below this, minimal audio
        highPopThreshold: 400, // mute minor sounds above this
        nomnomThreshold: 150, // mute feeding sounds above this population
        stackWindowNormal: 200,
        stackWindowThrottled: 600,
        maxStacksNormal: 3,
        maxStacksThrottled: 1
    }
  }
};