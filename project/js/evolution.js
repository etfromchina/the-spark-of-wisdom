// ===== 进化系统 =====
class Evolution {
  constructor() {
    this.reproductionQueue = [];
    this.totalBirths = 0;
    this.totalDeaths = 0;
    this.maxGeneration = 0;
    this.averageGeneration = 0;
    this.birthHistory = [];
    this.deathHistory = [];
  }

  update(entities, world) {
    // 处理繁殖队列
    // 打乱顺序避免偏置
    for (let i = this.reproductionQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.reproductionQueue[i], this.reproductionQueue[j]] = [this.reproductionQueue[j], this.reproductionQueue[i]];
    }

    for (const request of this.reproductionQueue) {
      const parent = request.entity;
      if (!parent || parent.dead || !entities.includes(parent)) continue;
      if (entities.length >= CONFIG.ENTITY.MAX_COUNT) break;

      const child = this.createChild(parent, entities, world);
      if (child) {
        entities.push(child);
        this.totalBirths++;
        if (child.generation > this.maxGeneration) {
          this.maxGeneration = child.generation;
        }
      }
    }
    this.reproductionQueue = [];

    // 更新平均世代
    if (entities.length > 0) {
      this.averageGeneration = entities.reduce((s, e) => s + e.generation, 0) / entities.length;
    }

    // 记录历史（每10 tick）
    if (tick % 10 === 0) {
      this.birthHistory.push(this.totalBirths);
      this.deathHistory.push(this.totalDeaths);
      if (this.birthHistory.length > 200) this.birthHistory.shift();
      if (this.deathHistory.length > 200) this.deathHistory.shift();
    }
  }

  tryReproduce(entity, entities, world) {
    // 检查条件
    if (entity.dead) return -0.2;
    const traumaStress = Math.max(
      0,
      (entity.traumaExposure || 0) -
      (CONFIG.PRESSURE.REPRODUCTION_STRESS_THRESHOLD || 0)
    );
    const stressFactor = traumaStress > 0
      ? 1 + Math.min(1.8, traumaStress / 90)
      : 1;
    const cooldown = Math.max(
      20,
      Math.round(
        (entity.genes.reproductionCost || 25) *
        1.5 *
        (1 + (stressFactor - 1) * (CONFIG.PRESSURE.REPRODUCTION_STRESS_COOLDOWN || 1))
      )
    );
    if (entity.age - entity.lastReproductionAge < cooldown) return -0.05;
    if (entity.energy < (entity.genes.reproductionThreshold || 60)) return -0.2;
    if (entities.length >= CONFIG.ENTITY.MAX_COUNT) return -0.1;

    // 加入队列
    this.reproductionQueue.push({ entity });
    entity.energy -=
      (entity.genes.reproductionCost || 25) *
      (1 + (stressFactor - 1) * (CONFIG.PRESSURE.REPRODUCTION_STRESS_COST || 0));
    entity.lastReproductionAge = entity.age;
    entity.children = (entity.children || 0) + 1;
    entity.traumaExposure = Math.max(0, (entity.traumaExposure || 0) * 0.82);
    return CONFIG.REWARDS.REPRODUCE;
  }

  createChild(parent, entities, world) {
    // 在父代周围找空位（3x3优先，5x5备用）
    const positions = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        positions.push({ x: parent.x + dx, y: parent.y + dy, dist: 1 });
      }
    }
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) continue;
        positions.push({ x: parent.x + dx, y: parent.y + dy, dist: 2 });
      }
    }

    // 打乱位置顺序
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }

    const occupied = new Set(
      entities.filter(e => !e.dead).map(e =>
        `${Utils.wrap(e.x, CONFIG.WORLD.WIDTH)},${Utils.wrap(e.y, CONFIG.WORLD.HEIGHT)}`
      )
    );

    for (const pos of positions) {
      const wx = Utils.wrap(pos.x, CONFIG.WORLD.WIDTH);
      const wy = Utils.wrap(pos.y, CONFIG.WORLD.HEIGHT);
      const key = `${wx},${wy}`;

      if (!occupied.has(key)) {
        const cell = world.getCell(wx, wy);
        if (cell && cell.type !== 'obstacle') {
          // 创建后代基因（从父代变异）
          const childGenes = Genes.createFromParent(parent.genes);

          // 创建后代实体
          const child = new Entity(wx, wy, childGenes, parent.generation + 1);
          child.energy = Math.min(
            CONFIG.ENTITY.ENERGY_MAX,
            Math.max(5, parent.genes.reproductionCost || CONFIG.ENTITY.INITIAL_ENERGY * 0.5)
          );

          // 遗传大脑
          if (parent.brain && parent.brain.clone) {
            child.brain = parent.brain.clone();
            child.brain.mutate(child.genes.mutationRate || 0.05, 0.1);
          }

          // 遗传记忆系统的基础（可选）
          if (child.memory && parent.memory) {
            // 后代不直接继承记忆，但可以从父母学习倾向中受益
            child.memory.foodLocations = parent.memory.foodLocations.slice(0, 2).map(f => ({
              ...f,
              x: Utils.wrap(f.x + Utils.randomInt(-3, 3), CONFIG.WORLD.WIDTH),
              y: Utils.wrap(f.y + Utils.randomInt(-3, 3), CONFIG.WORLD.HEIGHT),
            }));
          }

          return child;
        }
      }
    }

    return null; // 没有空位
  }

  getStats() {
    return {
      totalBirths: this.totalBirths,
      totalDeaths: this.totalDeaths,
      maxGeneration: this.maxGeneration,
      averageGeneration: this.averageGeneration.toFixed(1),
    };
  }
}
