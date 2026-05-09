// ===== 环境系统 =====
class Environment {
  constructor() {
    this.events = [];
    this.eventHistory = [];
    this.seasonNames = ['\u6625', '\u590f', '\u79cb', '\u51ac'];
  }

  update(world, tick, entities) {
    // 检查随机事件
    if (Math.random() < (CONFIG.ENVIRONMENT.DISASTER_CHANCE || 0.001)) {
      this.triggerDisaster(entities, world);
    }
    if (Math.random() < (CONFIG.ENVIRONMENT.ABUNDANCE_CHANCE || 0.002)) {
      this.triggerAbundance(world);
    }
    if (Math.random() < (CONFIG.ENVIRONMENT.PLAGUE_CHANCE || 0.0005)) {
      this.triggerPlague(entities);
    }

    // 更新活跃事件
    for (let i = this.events.length - 1; i >= 0; i--) {
      const event = this.events[i];
      event.duration--;
      if (event.type === 'plague') {
        // 瘟疫传播：附近实体能量流失
        for (const e of entities) {
          if (!e.dead) {
            const dx = Math.abs(e.x - event.x);
            const dy = Math.abs(e.y - event.y);
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < event.radius) {
              e.energy -= 0.5 * (1 - dist / event.radius);
              if (e.energy <= 0) {
                e.energy = 0;
                e.dead = true;
              }
            }
          }
        }
      }
      if (event.duration <= 0) {
        // 清理临时危险区（如果是灾难产生的）
        if (event.type === 'disaster') {
          for (let dy = -10; dy <= 10; dy++) {
            for (let dx = -10; dx <= 10; dx++) {
              if (dx * dx + dy * dy <= 100) {
                const cx = event.x + dx;
                const cy = event.y + dy;
                if (cx >= 0 && cx < CONFIG.WORLD.WIDTH && cy >= 0 && cy < CONFIG.WORLD.HEIGHT) {
                  const cell = world.getCell(cx, cy);
                  if (cell && cell.type === 'danger') {
                    world.setCell(cx, cy, { type: 'empty' });
                  }
                }
              }
            }
          }
          // 标记 renderer 缓存失效
          if (typeof renderer !== 'undefined' && renderer.invalidateCache) {
            renderer.invalidateCache();
          }
        }
        this.events.splice(i, 1);
      }
    }
  }

  getSeasonPhase(tick) {
    return (tick % CONFIG.ENVIRONMENT.SEASON_LENGTH) / CONFIG.ENVIRONMENT.SEASON_LENGTH;
  }

  getFoodMultiplier(tick) {
    const phase = this.getSeasonPhase(tick);
    // 正弦波：春(上升)、夏(高峰)、秋(下降)、冬(低谷)
    return 0.5 + 1.5 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2));
  }

  getCurrentSeason(tick) {
    const phase = this.getSeasonPhase(tick);
    return this.seasonNames[Math.floor(phase * 4) % 4];
  }

  triggerDisaster(entities, world) {
    // 清除一定比例的生命
    const victims = entities.filter(e => !e.dead);
    const killRatio = CONFIG.ENVIRONMENT.DISASTER_KILL_RATIO || 0.3;
    const numVictims = Math.floor(victims.length * killRatio);
    const shuffled = victims.sort(() => Math.random() - 0.5);
    for (let i = 0; i < numVictims && i < shuffled.length; i++) {
      shuffled[i].dead = true;
      shuffled[i].energy = 0;
    }

    // 创建临时危险区
    const cx = Utils.randomInt(20, CONFIG.WORLD.WIDTH - 20);
    const cy = Utils.randomInt(20, CONFIG.WORLD.HEIGHT - 20);
    for (let dy = -10; dy <= 10; dy++) {
      for (let dx = -10; dx <= 10; dx++) {
        if (dx * dx + dy * dy <= 100) {
          const wx = cx + dx;
          const wy = cy + dy;
          if (wx >= 0 && wx < CONFIG.WORLD.WIDTH && wy >= 0 && wy < CONFIG.WORLD.HEIGHT) {
            world.setCell(wx, wy, { type: 'danger' });
          }
        }
      }
    }

    // 标记 renderer 缓存失效
    if (typeof renderer !== 'undefined' && renderer.invalidateCache) {
      renderer.invalidateCache();
    }

    this.events.push({ type: 'disaster', x: cx, y: cy, radius: 10, duration: 100, tick });
    this.eventHistory.push({ type: 'disaster', tick });

    // 通知 UI
    if (typeof uiController !== 'undefined' && uiController.showNotification) {
      uiController.showNotification('\u707e\u96be\u964d\u4e34\uff01' + numVictims + '\u4e2a\u751f\u547d\u6d88\u4ea1');
    }
  }

  triggerAbundance(world) {
    // 大量食物
    const numFood = Utils.randomInt(80, 200);
    let spawned = 0;
    for (let i = 0; i < numFood; i++) {
      const x = Utils.randomInt(0, CONFIG.WORLD.WIDTH - 1);
      const y = Utils.randomInt(0, CONFIG.WORLD.HEIGHT - 1);
      const cell = world.getCell(x, y);
      if (cell && cell.type === 'empty') {
        world.spawnFoodAt(x, y, Math.random() < 0.1 ? 'food_high' : 'food');
        spawned++;
      }
    }

    this.events.push({ type: 'abundance', duration: 200, tick });
    this.eventHistory.push({ type: 'abundance', tick });

    // 通知 UI
    if (typeof uiController !== 'undefined' && uiController.showNotification) {
      uiController.showNotification('\u4e30\u9976\u671f\u6765\u4e34\uff01+' + spawned + '\u98df\u7269', 'rgba(46, 204, 113, 0.9)');
    }
  }

  triggerPlague(entities) {
    // 随机源头
    const liveEntities = entities.filter(e => !e.dead);
    if (liveEntities.length === 0) return;
    const source = liveEntities[Math.floor(Math.random() * liveEntities.length)];
    this.events.push({
      type: 'plague',
      x: source.x,
      y: source.y,
      radius: 8,
      duration: 300,
      tick
    });
    this.eventHistory.push({ type: 'plague', tick });

    // 通知 UI
    if (typeof uiController !== 'undefined' && uiController.showNotification) {
      uiController.showNotification('\u761f\u75ab\u7206\u53d1\uff01', 'rgba(155, 89, 182, 0.9)');
    }
  }

  getActiveEvents() {
    return this.events;
  }

  getEnvironmentStatus(tick) {
    return {
      season: this.getCurrentSeason(tick),
      seasonMultiplier: this.getFoodMultiplier(tick).toFixed(2),
      activeEvents: this.events.map(e => e.type),
    };
  }
}
