// ===== 记忆系统 =====
class Memory {
  constructor(capacity) {
    this.capacity = capacity;
    this.experiences = []; // { state: number[], action: number, reward: number, tick: number }
    this.foodLocations = []; // { x, y, tick }
    this.dangerLocations = []; // { x, y, tick }
    this.socialMemory = new Map(); // entityId -> { x, y, relationship, lastSeen }
    this.visitedCells = new Set(); // "x,y"
  }

  addExperience(state, action, reward, tick) {
    this.experiences.push({
      state: [...state],
      action,
      reward,
      tick,
    });
    // 环形缓冲，超出容量时移除最旧的
    if (this.experiences.length > this.capacity) {
      this.experiences.shift();
    }
  }

  getRecentAverageReward(window = 10) {
    const len = this.experiences.length;
    if (len === 0) return 0;
    const start = Math.max(0, len - window);
    let sum = 0;
    let count = 0;
    for (let i = start; i < len; i++) {
      sum += this.experiences[i].reward;
      count++;
    }
    return count > 0 ? sum / count : 0;
  }

  rememberFood(x, y, tick) {
    this.foodLocations.push({ x, y, tick });
    if (this.foodLocations.length > 20) {
      this.foodLocations.shift();
    }
  }

  rememberDanger(x, y, tick) {
    this.dangerLocations.push({ x, y, tick });
    if (this.dangerLocations.length > 20) {
      this.dangerLocations.shift();
    }
  }

  rememberEntity(id, x, y, relationship, tick) {
    this.socialMemory.set(id, { x, y, relationship, lastSeen: tick });
  }

  markVisited(x, y) {
    this.visitedCells.add(`${Math.round(x)},${Math.round(y)}`);
  }

  getExplorationScore() {
    return Math.log(1 + this.visitedCells.size) / 10;
  }

  getFoodMemoryNear(x, y, range) {
    const results = [];
    for (let i = this.foodLocations.length - 1; i >= 0; i--) {
      const m = this.foodLocations[i];
      const d = Utils.distance(x, y, m.x, m.y);
      if (d <= range) {
        results.push(m);
      }
      if (results.length >= 3) break;
    }
    return results;
  }

  forgetOld(currentTick, maxAge) {
    this.foodLocations = this.foodLocations.filter(
      m => currentTick - m.tick < maxAge
    );
    this.dangerLocations = this.dangerLocations.filter(
      m => currentTick - m.tick < maxAge
    );
    // 清理过期的社交记忆
    for (const [id, mem] of this.socialMemory) {
      if (currentTick - mem.lastSeen > maxAge) {
        this.socialMemory.delete(id);
      }
    }
  }
}
