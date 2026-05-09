// ===== 生态位系统 =====
class Ecology {
  constructor() {
    this.nicheHistory = [];
  }

  calculateNiches(entities) {
    const niches = new Map();
    for (const e of entities) {
      const niche = this.classifyNiche(e);
      niches.set(niche, (niches.get(niche) || 0) + 1);
    }
    return niches;
  }

  classifyNiche(entity) {
    const g = entity.genes;
    const s = g.speed || 1;
    const a = g.aggression || 0;
    const c = g.cooperation || 0;
    const m = g.metabolism || 1;
    const lr = g.learningRate || 0.01;
    const curiosity = g.curiosity || 0.5;

    if (a > 0.5 && s > 1.5) return '\u6355\u98df\u8005';
    if (c > 0.4 && s > 0.5) return '\u534f\u4f5c\u578b';
    if (curiosity > 0.6 && s > 0.5) return '\u63a2\u7d22\u578b';
    if (m < 0.5) return '\u8282\u80fd\u578b';
    if (lr > 0.05) return '\u9002\u5e94\u578b';
    return '\u901a\u7528\u578b';
  }

  calculateShannonDiversity(entities) {
    if (entities.length < 5) return 0;
    const niches = this.calculateNiches(entities);
    let shannon = 0;
    const total = entities.length;
    for (const count of niches.values()) {
      const p = count / total;
      if (p > 0) shannon -= p * Math.log(p);
    }
    const maxH = Math.log(Math.max(2, niches.size));
    return maxH > 0 ? shannon / maxH : 0;
  }

  calculateSimpsonDiversity(entities) {
    if (entities.length < 5) return 0;
    const niches = this.calculateNiches(entities);
    let simpson = 0;
    const total = entities.length;
    for (const count of niches.values()) {
      const p = count / total;
      simpson += p * p;
    }
    return 1 - simpson;
  }

  getNicheStats(entities) {
    if (entities.length === 0) return [];
    const niches = this.calculateNiches(entities);
    const stats = [];
    for (const [niche, count] of niches) {
      stats.push({
        niche,
        count,
        percentage: (count / entities.length * 100).toFixed(1)
      });
    }
    return stats.sort((a, b) => b.count - a.count);
  }

  getTrophicLevels(entities) {
    const levels = [
      { name: '\u751f\u4ea7\u8005', count: 0 },
      { name: '\u521d\u7ea7\u6d88\u8d39\u8005', count: 0 },
      { name: '\u4e2d\u7ea7\u6d88\u8d39\u8005', count: 0 },
      { name: '\u9ad8\u7ea7\u6d88\u8d39\u8005', count: 0 },
    ];

    for (const e of entities) {
      const a = e.genes.aggression || 0;
      if (a < 0.15) levels[0].count++;
      else if (a < 0.35) levels[1].count++;
      else if (a < 0.6) levels[2].count++;
      else levels[3].count++;
    }

    return levels;
  }

  getCompetitionIndex(entities) {
    // 计算竞争强度：实体密度 x 攻击性平均水平
    if (entities.length < 2) return 0;
    const area = CONFIG.WORLD.WIDTH * CONFIG.WORLD.HEIGHT;
    const density = entities.length / area;
    const avgAggression = entities.reduce((s, e) => s + (e.genes.aggression || 0), 0) / entities.length;
    return density * avgAggression * 1000; // 放大以便观察
  }

  getSymbiosisIndex(entities) {
    // 计算共生指数：协作行为的频率
    if (entities.length < 2) return 0;
    const avgCooperation = entities.reduce((s, e) => s + (e.genes.cooperation || 0), 0) / entities.length;
    const coopEvents = entities.reduce((s, e) => s + (e.cooperations || 0), 0);
    return avgCooperation * 50 + coopEvents / Math.max(1, entities.length);
  }

  updateHistory(entities) {
    if (typeof tick !== 'undefined' && tick % 50 === 0) {
      const niches = this.calculateNiches(entities);
      const snapshot = {};
      for (const [niche, count] of niches) {
        snapshot[niche] = count;
      }
      this.nicheHistory.push({
        tick: tick,
        niches: snapshot,
        shannon: this.calculateShannonDiversity(entities),
        simpson: this.calculateSimpsonDiversity(entities),
      });
      if (this.nicheHistory.length > 100) {
        this.nicheHistory.shift();
      }
    }
  }
}
