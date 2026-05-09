// ===== 世界系统 =====
class World {
  constructor() {
    this.width = CONFIG.WORLD.WIDTH;
    this.height = CONFIG.WORLD.HEIGHT;
    this.tick = 0;

    // 网格：每个格子 { type: 'empty'|'food'|'food_high'|'danger'|'energy_field'|'obstacle', ... }
    this.grid = [];
    for (let y = 0; y < this.height; y++) {
      this.grid[y] = [];
      for (let x = 0; x < this.width; x++) {
        this.grid[y][x] = { type: 'empty' };
      }
    }

    // 持久性区域
    this.energyFields = [];
    this.dangerZones = [];
    this.obstacles = [];

    // 初始化一些环境特征
    this.initEnvironment();
  }

  initEnvironment() {
    // 3-5个能量场
    const numFields = Utils.randomInt(3, 5);
    for (let i = 0; i < numFields; i++) {
      const cx = Utils.randomInt(20, this.width - 20);
      const cy = Utils.randomInt(20, this.height - 20);
      const r = Utils.randomInt(5, 12);
      this.energyFields.push({ x: cx, y: cy, radius: r });
      this.applyCircularZone(cx, cy, r, 'energy_field');
    }

    // 2-4个危险区
    const numDanger = Utils.randomInt(2, 4);
    for (let i = 0; i < numDanger; i++) {
      const cx = Utils.randomInt(20, this.width - 20);
      const cy = Utils.randomInt(20, this.height - 20);
      const r = Utils.randomInt(4, 10);
      this.dangerZones.push({ x: cx, y: cy, radius: r });
      this.applyCircularZone(cx, cy, r, 'danger');
    }

    // 10-20个障碍物
    const numObs = Utils.randomInt(10, 20);
    for (let i = 0; i < numObs; i++) {
      const ox = Utils.randomInt(10, this.width - 10);
      const oy = Utils.randomInt(10, this.height - 10);
      const size = Utils.randomInt(2, 5);
      this.obstacles.push({ x: ox, y: oy, w: size, h: size });
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
          this.setCell(ox + dx, oy + dy, { type: 'obstacle' });
        }
      }
    }
  }

  applyCircularZone(cx, cy, r, type) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r) {
          this.setCell(cx + dx, cy + dy, {
            type,
            centerX: cx,
            centerY: cy,
            radius: r,
          });
        }
      }
    }
  }

  update(tick) {
    this.tick = tick;

    // 食物生成
    const seasonMult = this.getSeasonMultiplier(tick);
    const populationRatio =
      typeof entities !== 'undefined' && Array.isArray(entities)
        ? entities.length / CONFIG.ENTITY.MAX_COUNT
        : 0;
    const pressureCfg = CONFIG.PRESSURE || {};
    const depletionStart = pressureCfg.RESOURCE_DEPLETION_START_RATIO || 1;
    const depletion = populationRatio > depletionStart
      ? Utils.clamp(
          (populationRatio - depletionStart) / Math.max(0.01, 1 - depletionStart),
          0,
          pressureCfg.RESOURCE_DEPLETION_MAX || 0
        )
      : 0;
    const spawnRate = CONFIG.ENVIRONMENT.FOOD_SPAWN_RATE * seasonMult * (1 - depletion);
    const numSpawns = Math.floor(spawnRate * this.width * this.height);

    for (let i = 0; i < numSpawns; i++) {
      const x = Utils.randomInt(0, this.width - 1);
      const y = Utils.randomInt(0, this.height - 1);
      const cell = this.getCell(x, y);
      if (cell.type === 'empty') {
        // 5%概率高能量食物
        const isHighEnergy = Math.random() < 0.05;
        this.setCell(x, y, {
          type: isHighEnergy ? 'food_high' : 'food',
          energy: isHighEnergy
            ? CONFIG.ENVIRONMENT.FOOD_HIGH_ENERGY
            : CONFIG.ENVIRONMENT.FOOD_ENERGY,
        });
      }
    }
  }

  getSeasonMultiplier(tick) {
    const seasonProgress =
      (tick % CONFIG.ENVIRONMENT.SEASON_LENGTH) /
      CONFIG.ENVIRONMENT.SEASON_LENGTH;
    return 0.5 + 1.5 * (0.5 + 0.5 * Math.sin(seasonProgress * Math.PI * 2));
  }

  getCell(x, y) {
    const wx = Utils.wrap(x, this.width);
    const wy = Utils.wrap(y, this.height);
    return this.grid[wy][wx];
  }

  setCell(x, y, value) {
    const wx = Utils.wrap(x, this.width);
    const wy = Utils.wrap(y, this.height);
    this.grid[wy][wx] = value;
  }

  spawnFoodAt(x, y, type = 'food') {
    const cell = this.getCell(x, y);
    if (cell.type === 'empty') {
      this.setCell(x, y, {
        type,
        energy:
          type === 'food_high'
            ? CONFIG.ENVIRONMENT.FOOD_HIGH_ENERGY
            : CONFIG.ENVIRONMENT.FOOD_ENERGY,
      });
      return true;
    }
    return false;
  }

  getFoodInRange(x, y, range) {
    const results = [];
    const r = Math.ceil(range);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dy === 0) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > range) continue;
        const cell = this.getCell(x + dx, y + dy);
        if (cell && (cell.type === 'food' || cell.type === 'food_high')) {
          results.push({
            x: x + dx,
            y: y + dy,
            type: cell.type,
            energy: cell.energy,
            dist: d,
          });
        }
      }
    }
    return results;
  }

  getDangerInRange(x, y, range) {
    const results = [];
    const r = Math.ceil(range);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dy === 0) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > range) continue;
        const cell = this.getCell(x + dx, y + dy);
        if (cell && cell.type === 'danger') {
          results.push({
            x: x + dx,
            y: y + dy,
            type: cell.type,
            dist: d,
          });
        }
      }
    }
    return results;
  }

  getEntitiesInRange(x, y, range, allEntities) {
    return allEntities.filter((e) => {
      if (e.x === x && e.y === y) return false;
      const d = Utils.distance(x, y, e.x, e.y);
      return d <= range;
    });
  }
}
