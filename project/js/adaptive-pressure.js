// ===== 韧性压力：河流、泛滥、淤积、旱季 =====
class AdaptivePressure {
  constructor() {
    this.enabled = CONFIG.PRESSURE.ENABLED;
    this.phase = null;
    this.phaseStartedAt = 0;
    this.pressureCells = new Map();
    this.history = [];
    this.lastFoodBurstTick = -Infinity;
    this.lastFloodRefreshTick = -Infinity;
    this.lastRenderDriftBucket = null;
    this.currentTick = 0;
  }

  update(world, tick, entities) {
    if (!this.enabled) return;
    this.currentTick = tick;

    const phase = this.getPhase(tick);
    const driftBucket = Math.floor(tick / CONFIG.PRESSURE.RIVER_RENDER_REFRESH);
    if (this.lastRenderDriftBucket !== driftBucket) {
      this.lastRenderDriftBucket = driftBucket;
      if (typeof renderer !== 'undefined' && renderer.invalidateCache) {
        renderer.invalidateCache();
      }
    }

    if (!this.phase || this.phase.name !== phase.name) {
      this.clearPressureCells(world);
      this.phase = phase;
      this.phaseStartedAt = tick;
      this.lastFloodRefreshTick = -Infinity;
      if (phase.name === 'flood') {
        this.applyFloodCells(world, tick);
      }
      this.history.push({ tick, phase: phase.name });
      if (this.history.length > 100) this.history.shift();
      if (typeof renderer !== 'undefined' && renderer.invalidateCache) {
        renderer.invalidateCache();
      }
    } else {
      this.phase = phase;
    }

    if (
      phase.name === 'flood' &&
      tick - this.lastFloodRefreshTick >= CONFIG.PRESSURE.FLOOD_REFRESH_INTERVAL
    ) {
      this.clearPressureCells(world);
      this.applyFloodCells(world, tick);
      this.lastFloodRefreshTick = tick;
    }

    if (tick - this.lastFoodBurstTick >= phase.foodInterval) {
      this.spawnRiverFood(world, phase, tick);
      this.lastFoodBurstTick = tick;
    }

    if (phase.name === 'flood') {
      this.applyFloodPressure(entities, tick);
    } else if (phase.name === 'drought') {
      this.applyDroughtPressure(entities, tick);
    }
    this.applySolarPressure(entities, tick);
    this.applyCrowdingPressure(entities, tick);

    world.pressureState = this.getState(tick);
  }

  getPhase(tick) {
    const cycleLength = CONFIG.PRESSURE.CYCLE_LENGTH;
    const progress = (tick % cycleLength) / cycleLength;
    if (progress < 0.34) {
      return {
        name: 'fertile',
        label: '河岸丰饶',
        intensity: Utils.lerp(0.35, 0.75, progress / 0.34),
        foodInterval: 14,
      };
    }
    if (progress < 0.48) {
      return {
        name: 'flood',
        label: '河流泛滥',
        intensity: 0.75 + 0.25 * Math.sin((progress - 0.34) / 0.14 * Math.PI),
        foodInterval: 36,
      };
    }
    if (progress < 0.72) {
      return {
        name: 'silt',
        label: '淤积复苏',
        intensity: Utils.lerp(0.8, 0.45, (progress - 0.48) / 0.24),
        foodInterval: 10,
      };
    }
    return {
      name: 'drought',
      label: '旱季收缩',
      intensity: 0.35 + 0.35 * Math.sin((progress - 0.72) / 0.28 * Math.PI),
      foodInterval: 28,
    };
  }

  getRiverDrift(tick = 0) {
    const rate = CONFIG.PRESSURE.RIVER_DRIFT_RATE;
    const amp = CONFIG.PRESSURE.RIVER_DRIFT_AMPLITUDE;
    return {
      offset:
        Math.sin(tick * rate) * amp * 0.7 +
        Math.sin(tick * rate * 0.37 + 2.1) * amp * 0.3,
      phase:
        Math.sin(tick * rate * 0.23 + 1.3) * 1.6 +
        Math.sin(tick * rate * 0.11) * 0.9,
    };
  }

  riverYAt(x, tick = this.currentTick || 0) {
    const h = CONFIG.WORLD.HEIGHT;
    const amp = CONFIG.PRESSURE.RIVER_AMPLITUDE;
    const drift = this.getRiverDrift(tick);
    return Math.round(
      h / 2 +
      drift.offset +
      Math.sin(x / 18 + drift.phase) * amp * 0.65 +
      Math.sin(x / 41 + 1.7 - drift.phase * 0.6) * amp * 0.35
    );
  }

  distanceToRiver(x, y, tick = 0) {
    const rx = Utils.wrap(Math.round(x), CONFIG.WORLD.WIDTH);
    const riverY = this.riverYAt(rx, tick);
    const dy = Math.abs(Utils.wrap(Math.round(y), CONFIG.WORLD.HEIGHT) - riverY);
    return Math.min(dy, CONFIG.WORLD.HEIGHT - dy);
  }

  clearPressureCells(world) {
    for (const [key, original] of this.pressureCells) {
      const [x, y] = key.split(',').map(Number);
      const current = world.getCell(x, y);
      if (current && current.source === 'pressure') {
        world.setCell(x, y, original);
      }
    }
    this.pressureCells.clear();
  }

  applyFloodCells(world, tick) {
    const coreWidth = CONFIG.PRESSURE.FLOOD_CORE_WIDTH;
    const bankWidth = CONFIG.PRESSURE.FLOOD_BANK_WIDTH;
    for (let x = 0; x < CONFIG.WORLD.WIDTH; x++) {
      const riverY = this.riverYAt(x, tick);
      for (let dy = -bankWidth; dy <= bankWidth; dy++) {
        const y = Utils.wrap(riverY + dy, CONFIG.WORLD.HEIGHT);
        const cell = world.getCell(x, y);
        if (!cell || cell.type === 'obstacle') continue;
        const distance = Math.abs(dy);
        if (distance <= coreWidth || Math.random() < 0.45) {
          const key = `${x},${y}`;
          if (!this.pressureCells.has(key)) {
            this.pressureCells.set(key, { ...cell });
          }
          if (
            (cell.type === 'food' || cell.type === 'food_high') &&
            Math.random() < CONFIG.PRESSURE.FLOOD_FOOD_EROSION_CHANCE
          ) {
            this.pressureCells.set(key, { type: 'empty' });
          }
          world.setCell(x, y, {
            type: 'danger',
            source: 'pressure',
            pressure: 'flood',
            intensity: 1 - Math.min(1, distance / Math.max(1, bankWidth)),
          });
        }
      }
    }
  }

  spawnRiverFood(world, phase, tick) {
    const amount = Math.max(
      1,
      Math.round(CONFIG.PRESSURE.FOOD_PER_BURST * phase.intensity)
    );
    const bankWidth = phase.name === 'drought'
      ? Math.max(3, Math.floor(CONFIG.PRESSURE.FERTILE_BANK_WIDTH * 0.5))
      : CONFIG.PRESSURE.FERTILE_BANK_WIDTH;

    for (let i = 0; i < amount; i++) {
      const x = Utils.randomInt(0, CONFIG.WORLD.WIDTH - 1);
      const riverY = this.riverYAt(x, tick);
      const side = Math.random() < 0.5 ? -1 : 1;
      const offset = side * Utils.randomInt(2, bankWidth);
      const y = Utils.wrap(riverY + offset, CONFIG.WORLD.HEIGHT);
      const highChance = phase.name === 'silt' ? 0.24 : 0.07;
      world.spawnFoodAt(x, y, Math.random() < highChance ? 'food_high' : 'food');
    }
  }

  applyFloodPressure(entities, tick) {
    const bankWidth = CONFIG.PRESSURE.FLOOD_BANK_WIDTH;
    const drain = CONFIG.PRESSURE.FLOOD_ENERGY_DRAIN * this.phase.intensity;
    for (const entity of entities) {
      if (entity.dead) continue;
      const distance = this.distanceToRiver(entity.x, entity.y, tick);
      if (distance > bankWidth) continue;
      const exposure = 1 - distance / Math.max(1, bankWidth);
      entity.energy -= drain * exposure;
      entity.pendingPressureReward = (entity.pendingPressureReward || 0) - 0.08 * exposure;
      entity.traumaExposure = (entity.traumaExposure || 0) + exposure;
      if (entity.memory && exposure > 0.5) {
        entity.memory.rememberDanger(entity.x, entity.y, tick);
      }
      if (entity.energy <= 0) {
        entity.energy = 0;
        entity.dead = true;
      }
    }
  }

  applyDroughtPressure(entities, tick = 0) {
    const safeWidth = CONFIG.PRESSURE.FERTILE_BANK_WIDTH + 5;
    const drain = CONFIG.PRESSURE.DROUGHT_ENERGY_DRAIN * this.phase.intensity;
    for (const entity of entities) {
      if (entity.dead) continue;
      const distance = this.distanceToRiver(entity.x, entity.y, tick);
      if (distance > safeWidth) {
        const exposure = Math.min(2, distance / safeWidth);
        entity.energy -= drain * exposure;
        entity.pendingPressureReward = (entity.pendingPressureReward || 0) - 0.03 * exposure;
        entity.traumaExposure = (entity.traumaExposure || 0) + exposure * 0.35;
        if (entity.memory && exposure > 1.1) {
          entity.memory.rememberDanger(entity.x, entity.y, tick);
        }
      }
      if (entity.energy <= 0) {
        entity.energy = 0;
        entity.dead = true;
      }
    }
  }

  getSolarState(tick) {
    const length = CONFIG.PRESSURE.SOLAR_CYCLE_LENGTH;
    const phase = (tick % length) / length;
    const wave = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2 - Math.PI / 2);
    const storm = 0.5 + 0.5 * Math.sin(tick * 0.011 + Math.sin(tick * 0.0017) * 2);
    const intensity = Utils.clamp(wave * 0.82 + storm * 0.18, 0, 1);
    let label = '温和日照';
    if (intensity > 0.82) label = '烈日灼烧';
    else if (intensity > 0.62) label = '强日晒';
    else if (intensity < 0.18) label = '长夜低温';
    return { phase, intensity, label };
  }

  applySolarPressure(entities, tick) {
    const solar = this.getSolarState(tick);
    const safeIntensity = CONFIG.PRESSURE.SOLAR_SAFE_INTENSITY;
    if (solar.intensity <= safeIntensity) return;

    const excess = (solar.intensity - safeIntensity) / Math.max(0.01, 1 - safeIntensity);
    const riverSafeWidth = CONFIG.PRESSURE.FERTILE_BANK_WIDTH + 6;
    const drain = CONFIG.PRESSURE.SOLAR_HEAT_DRAIN * excess;
    for (const entity of entities) {
      if (entity.dead) continue;
      const distance = this.distanceToRiver(entity.x, entity.y, tick);
      const exposure = Utils.clamp((distance - riverSafeWidth) / riverSafeWidth, 0, 2);
      if (exposure <= 0) continue;
      entity.energy -= drain * exposure * (entity.genes.metabolism || 1);
      entity.pendingPressureReward = (entity.pendingPressureReward || 0) - 0.025 * exposure;
      entity.traumaExposure = (entity.traumaExposure || 0) + exposure * 0.18;
      if (entity.energy <= 0) {
        entity.energy = 0;
        entity.dead = true;
      }
    }
  }

  applyCrowdingPressure(entities) {
    const ratio = entities.length / CONFIG.ENTITY.MAX_COUNT;
    if (ratio < CONFIG.PRESSURE.CROWDING_START_RATIO) return;

    const bucketSize = CONFIG.PRESSURE.CROWDING_BUCKET_SIZE;
    const counts = new Map();
    for (const entity of entities) {
      if (entity.dead) continue;
      const bx = Math.floor(Utils.wrap(entity.x, CONFIG.WORLD.WIDTH) / bucketSize);
      const by = Math.floor(Utils.wrap(entity.y, CONFIG.WORLD.HEIGHT) / bucketSize);
      const key = `${bx},${by}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const globalPressure =
      (ratio - CONFIG.PRESSURE.CROWDING_START_RATIO) /
      Math.max(0.01, 1 - CONFIG.PRESSURE.CROWDING_START_RATIO);
    for (const entity of entities) {
      if (entity.dead) continue;
      const bx = Math.floor(Utils.wrap(entity.x, CONFIG.WORLD.WIDTH) / bucketSize);
      const by = Math.floor(Utils.wrap(entity.y, CONFIG.WORLD.HEIGHT) / bucketSize);
      const localCount = counts.get(`${bx},${by}`) || 0;
      if (localCount < 3 && globalPressure < 0.5) continue;
      const localPressure = Math.max(0, (localCount - 2) / 6);
      const exposure = Utils.clamp(globalPressure * 0.65 + localPressure * 0.35, 0, 1.8);
      entity.energy -= CONFIG.PRESSURE.CROWDING_DRAIN * exposure;
      entity.pendingPressureReward = (entity.pendingPressureReward || 0) - 0.015 * exposure;
      entity.traumaExposure = (entity.traumaExposure || 0) + exposure * 0.08;
      if (entity.energy <= 0) {
        entity.energy = 0;
        entity.dead = true;
      }
    }
  }

  getState(tick) {
    const phase = this.phase || this.getPhase(tick);
    const solar = this.getSolarState(tick);
    const drift = this.getRiverDrift(tick);
    return {
      phase: phase.name,
      label: phase.label,
      intensity: phase.intensity,
      startedAt: this.phaseStartedAt,
      age: tick - this.phaseStartedAt,
      solar,
      river: {
        offset: +drift.offset.toFixed(2),
        phase: +drift.phase.toFixed(2),
      },
    };
  }
}
