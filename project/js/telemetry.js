// ===== 演化观测与健康评分 =====
class Telemetry {
  constructor() {
    this.samples = [];
    this.lastSample = null;
    this.lastLogTick = -Infinity;
    this.startedAt = performance.now();
    this.traumaState = {
      peakPopulation: 0,
      peakEnergy: 0,
      peakSpecies: 0,
      lastTraumaTick: null,
      recoveryStartedAt: null,
      recoveryTicks: 0,
      maxTraumaScore: 0,
    };
  }

  record(context) {
    const cfg = CONFIG.TELEMETRY;
    const tick = context.tick;
    if (tick % cfg.SAMPLE_INTERVAL !== 0) return;

    const sample = this.createSample(context);
    this.samples.push(sample);
    if (this.samples.length > cfg.MAX_SAMPLES) this.samples.shift();
    this.lastSample = sample;

    if (tick - this.lastLogTick >= cfg.LOG_INTERVAL) {
      console.log('[evolution]', JSON.stringify(sample));
      this.lastLogTick = tick;
    }
  }

  createSample(context) {
    const { tick, world, entities, evolution, wisdom, tickCostMs, pressure } = context;
    const population = entities.length;
    const livingSpecies =
      typeof speciesManager !== 'undefined' && speciesManager
        ? speciesManager.getLivingSpeciesCount(entities)
        : 0;

    let foodCount = 0;
    let dangerCount = 0;
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const type = world.grid[y][x].type;
        if (type === 'food' || type === 'food_high') foodCount++;
        else if (type === 'danger') dangerCount++;
      }
    }

    const avg = (selector) =>
      population > 0
        ? entities.reduce((sum, entity) => sum + selector(entity), 0) / population
        : 0;

    const sample = {
      tick,
      population,
      births: evolution.totalBirths,
      deaths: evolution.totalDeaths,
      maxGeneration: evolution.maxGeneration || 0,
      averageGeneration: +avg(e => e.generation || 0).toFixed(2),
      livingSpecies,
      totalSpecies:
        typeof speciesManager !== 'undefined' && speciesManager
          ? speciesManager.getSpeciesCount()
          : 0,
      averageEnergy: +avg(e => e.energy || 0).toFixed(2),
      averageAge: +avg(e => e.age || 0).toFixed(1),
      averageFood: +avg(e => e.foodEaten || 0).toFixed(2),
      averageChildren: +avg(e => e.children || 0).toFixed(2),
      averageCooperation: +avg(e => e.cooperations || 0).toFixed(2),
      averageTraumaExposure: +avg(e => e.traumaExposure || 0).toFixed(2),
      collectiveWisdom: +(wisdom.currentCW || 0).toFixed(2),
      foodCount,
      dangerCount,
      pressure: pressure ? pressure.getState(tick) : null,
      tickCostMs: +tickCostMs.toFixed(2),
    };
    sample.trauma = this.calculateTrauma(sample);
    sample.healthScore = this.calculateHealth(sample);
    sample.healthLabel = this.labelHealth(sample.healthScore);
    return sample;
  }

  calculateTrauma(sample) {
    const state = this.traumaState;
    state.peakPopulation = Math.max(state.peakPopulation, sample.population);
    state.peakEnergy = Math.max(state.peakEnergy, sample.averageEnergy);
    state.peakSpecies = Math.max(state.peakSpecies, sample.livingSpecies);

    const populationCrash = state.peakPopulation > 0
      ? Utils.clamp((state.peakPopulation - sample.population) / state.peakPopulation, 0, 1)
      : 0;
    const energyCrash = state.peakEnergy > 0
      ? Utils.clamp((state.peakEnergy - sample.averageEnergy) / state.peakEnergy, 0, 1)
      : 0;
    const speciesCrash = state.peakSpecies > 0
      ? Utils.clamp((state.peakSpecies - sample.livingSpecies) / state.peakSpecies, 0, 1)
      : 0;

    const traumaScore = Math.round((
      populationCrash * 0.48 +
      energyCrash * 0.22 +
      speciesCrash * 0.30
    ) * 100);

    const inTrauma = traumaScore >= 28 || populationCrash >= 0.35 || speciesCrash >= 0.55;
    const recovered = traumaScore <= 14 && populationCrash <= 0.18;
    if (inTrauma) {
      state.lastTraumaTick = sample.tick;
      state.recoveryStartedAt = null;
      state.recoveryTicks = 0;
    } else if (!recovered && state.lastTraumaTick != null) {
      if (state.recoveryStartedAt == null) state.recoveryStartedAt = sample.tick;
      state.recoveryTicks = sample.tick - state.recoveryStartedAt;
    } else if (recovered) {
      state.recoveryStartedAt = null;
      state.recoveryTicks = 0;
    }
    state.maxTraumaScore = Math.max(state.maxTraumaScore, traumaScore);

    return {
      score: traumaScore,
      maxScore: state.maxTraumaScore,
      state: inTrauma ? 'trauma' : recovered ? 'recovered' : 'recovering',
      populationCrashPct: Math.round(populationCrash * 100),
      energyCrashPct: Math.round(energyCrash * 100),
      speciesCrashPct: Math.round(speciesCrash * 100),
      recoveryTicks: state.recoveryTicks,
      lastTraumaTick: state.lastTraumaTick,
      peakPopulation: state.peakPopulation,
      peakSpecies: state.peakSpecies,
      avgExposure: sample.averageTraumaExposure || 0,
    };
  }

  calculateHealth(sample) {
    const maxPop = CONFIG.ENTITY.MAX_COUNT;
    const populationRatio = sample.population / maxPop;
    const populationScore =
      populationRatio < 0.05
        ? populationRatio / 0.05
        : populationRatio > 0.98
          ? Math.max(0.2, 1 - (populationRatio - 0.98) * 10)
          : 1;
    const generationScore = Math.min(1, sample.maxGeneration / 12);
    const speciesScore = Math.min(1, sample.livingSpecies / 8);
    const energyScore = Utils.clamp(sample.averageEnergy / 55, 0, 1);
    const performanceScore = Utils.clamp(1 - sample.tickCostMs / 40, 0, 1);
    const wisdomScore = Utils.clamp(sample.collectiveWisdom / 60, 0, 1);
    const traumaPenalty = sample.trauma
      ? Utils.clamp(sample.trauma.score / 100, 0, 0.45)
      : 0;

    return Math.round(Math.max(0, (
      populationScore * 0.20 +
      generationScore * 0.25 +
      speciesScore * 0.15 +
      energyScore * 0.10 +
      performanceScore * 0.15 +
      wisdomScore * 0.15
    ) * (1 - traumaPenalty)) * 100);
  }

  labelHealth(score) {
    if (score >= 80) return '强健';
    if (score >= 60) return '稳定';
    if (score >= 40) return '脆弱';
    return '失衡';
  }

  getLatest() {
    return this.lastSample;
  }

  exportData() {
    return {
      createdAt: new Date().toISOString(),
      elapsedMs: Math.round(performance.now() - this.startedAt),
      config: {
        world: CONFIG.WORLD,
        entity: CONFIG.ENTITY,
        environment: CONFIG.ENVIRONMENT,
        pressure: CONFIG.PRESSURE,
      },
      samples: this.samples,
    };
  }

  downloadJSON() {
    const blob = new Blob([JSON.stringify(this.exportData(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `wisdom-evolution-${Date.now()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }
}
