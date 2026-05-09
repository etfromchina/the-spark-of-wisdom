// ===== 智慧系统 =====
class Wisdom {
  constructor() {
    this.collectiveWisdomHistory = [];
    this.individualWisdomHistory = [];
    this.populationHistory = [];
    this.cooperationIndexHistory = [];
    this.speciesDiversityHistory = [];
    this.currentCW = 0;
    this.currentStage = CONFIG.WISDOM.STAGES[0]; // 本能期
    this.tickCounter = 0;
  }

  update(entities, tick) {
    this.tickCounter = tick;

    // 计算群体智慧
    this.currentCW = this.calculateCollectiveWisdom(entities);
    this.currentStage = this.determineStage(this.currentCW);

    // 每 10 tick 记录历史
    if (tick % 10 === 0) {
      this.collectiveWisdomHistory.push(this.currentCW);
      this.populationHistory.push(entities.length);

      const avgIW = entities.length > 0
        ? entities.reduce((s, e) => s + this.calculateIndividualWisdom(e), 0) / entities.length
        : 0;
      this.individualWisdomHistory.push(avgIW);

      const coopIdx = this.calculateCooperationDensity(entities);
      this.cooperationIndexHistory.push(coopIdx);

      const diversity = this.calculateNicheDiversity(entities);
      this.speciesDiversityHistory.push(diversity);

      // 限制历史长度
      const maxLen = 500;
      if (this.collectiveWisdomHistory.length > maxLen) this.collectiveWisdomHistory.shift();
      if (this.populationHistory.length > maxLen) this.populationHistory.shift();
      if (this.individualWisdomHistory.length > maxLen) this.individualWisdomHistory.shift();
      if (this.cooperationIndexHistory.length > maxLen) this.cooperationIndexHistory.shift();
      if (this.speciesDiversityHistory.length > maxLen) this.speciesDiversityHistory.shift();
    }

    // 每 100 tick 重新分类物种
    if (tick % 100 === 0 && typeof speciesManager !== 'undefined' && speciesManager) {
      speciesManager.reclassifyAll(entities);
      speciesManager.mergeSimilarSpecies();
    }
  }

  calculateIndividualWisdom(entity) {
    const clamp01 = (v) => Utils.clamp(v, 0, 1);
    const maxAge = entity.genes.lifespan || 500;
    const entityAge = entity.age || 0;
    const survivalEff = clamp01(entityAge / (maxAge * 0.5)); // 活到 50% 寿命 = 满分

    // 学习进度：用正向奖励占比衡量，避免把反复受罚误判为智慧
    let learningEff = 0;
    if (entity.learningProgress && entity.learningProgress.length > 0) {
      const avgReward =
        entity.learningProgress.reduce((s, r) => s + r, 0) /
        entity.learningProgress.length;
      learningEff = clamp01((avgReward + 0.2) / 1.2);
    } else {
      learningEff = clamp01((entity.totalReward || 0) / Math.max(1, entityAge) * 2 + 0.3);
    }

    const adaptability = clamp01((entity.foodEaten || 0) / Math.max(1, entityAge) * 5); // 食物获取效率

    const socialAbility = clamp01((entity.cooperations || 0) / Math.max(1, entityAge) * 20);

    // 探索指数
    let explorationIdx = 0;
    if (entity.memory) {
      if (entity.memory.getExplorationScore) {
        explorationIdx = entity.memory.getExplorationScore();
      } else if (entity.memory.visitedCells) {
        explorationIdx = clamp01(entity.memory.visitedCells.size / 500);
      }
    }
    explorationIdx = clamp01(explorationIdx);

    const problemSolving = clamp01((survivalEff + learningEff + adaptability) / 3);

    return (
      survivalEff * 0.25 +
      learningEff * 0.20 +
      adaptability * 0.20 +
      socialAbility * 0.15 +
      explorationIdx * 0.10 +
      problemSolving * 0.10
    ) * 100;
  }

  calculateCollectiveWisdom(entities) {
    if (entities.length === 0) return 0;

    const avgIW = entities.reduce((s, e) => s + this.calculateIndividualWisdom(e), 0) / entities.length;

    const coopDensity = this.calculateCooperationDensity(entities);

    // 知识传递效率（简化：后代存活率）
    const knowledgeTransfer = entities.length > 0
      ? entities.filter(e => (e.generation || 0) > 0).length / entities.length
      : 0;

    // 生态位多样性
    const nicheDiversity = this.calculateNicheDiversity(entities);

    // 创新率（简化：物种分化程度）
    let innovationRate = 0;
    if (typeof speciesManager !== 'undefined' && speciesManager) {
      const livingSpecies = speciesManager.getLivingSpeciesCount
        ? speciesManager.getLivingSpeciesCount(entities)
        : speciesManager.getSpeciesCount();
      innovationRate = Math.min(1, livingSpecies / 20);
    }

    return Utils.clamp(
      avgIW * 0.30 +
      coopDensity * 25 + // 0-1 -> 0-25
      knowledgeTransfer * 20 +
      nicheDiversity * 15 +
      innovationRate * 10,
      0,
      100
    );
  }

  calculateCooperationDensity(entities) {
    if (entities.length < 2) return 0;
    const cooperators = entities.filter(e => (e.cooperations || 0) > 0);
    const avgCoop = entities.reduce((s, e) => s + (e.cooperations || 0), 0) / entities.length;
    return Math.min(1, cooperators.length / entities.length * 0.5 + avgCoop * 0.1);
  }

  calculateNicheDiversity(entities) {
    if (entities.length < 5) return 0;

    // 基于关键基因分桶计算 Shannon 多样性
    const buckets = new Map();
    for (const e of entities) {
      // 基于 speed + aggression + cooperation 分生态位
      const niche = this.classifyNiche(e);
      buckets.set(niche, (buckets.get(niche) || 0) + 1);
    }

    let shannon = 0;
    const total = entities.length;
    for (const count of buckets.values()) {
      const p = count / total;
      shannon -= p * Math.log(p);
    }

    const maxShannon = Math.log(Math.max(2, buckets.size));
    return maxShannon > 0 ? Math.min(1, shannon / maxShannon) : 0;
  }

  classifyNiche(entity) {
    const g = entity.genes;
    const s = g.speed || 1;
    const a = g.aggression || 0;
    const c = g.cooperation || 0;
    const curiosity = g.curiosity || 0.5;
    const metabolism = g.metabolism || 1;
    const learningRate = g.learningRate || 0.01;

    if (a > 0.5 && s > 1) return '\u6355\u98df\u8005';
    if (c > 0.4) return '\u534f\u4f5c\u578b';
    if (curiosity > 0.6) return '\u63a2\u7d22\u578b';
    if (metabolism < 0.5) return '\u8282\u80fd\u578b';
    if (learningRate > 0.05) return '\u9002\u5e94\u578b';
    return '\u901a\u7528\u578b';
  }

  determineStage(cw) {
    for (const stage of CONFIG.WISDOM.STAGES) {
      if (cw >= stage.range[0] && cw < stage.range[1]) {
        return stage;
      }
    }
    return CONFIG.WISDOM.STAGES[CONFIG.WISDOM.STAGES.length - 1];
  }

  getHistory() {
    return this.collectiveWisdomHistory;
  }

  getStats() {
    return {
      cw: this.currentCW,
      stage: this.currentStage,
      avgIndividualWisdom: this.individualWisdomHistory.length > 0
        ? this.individualWisdomHistory[this.individualWisdomHistory.length - 1]
        : 0,
    };
  }

  getSpeciesStats() {
    if (typeof speciesManager !== 'undefined' && speciesManager) {
      return speciesManager.getSpeciesStats();
    }
    return [];
  }
}
