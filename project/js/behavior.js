// ===== 行为系统 =====
class Behavior {
  // 8方向向量: 0=北,1=东北,2=东,3=东南,4=南,5=西南,6=西,7=西北
  static DX = [0, 1, 1, 1, 0, -1, -1, -1];
  static DY = [-1, -1, 0, 1, 1, 1, 0, -1];

  static buildSpatialIndex(entities, bucketSize = 10) {
    const cols = Math.ceil(CONFIG.WORLD.WIDTH / bucketSize);
    const rows = Math.ceil(CONFIG.WORLD.HEIGHT / bucketSize);
    const buckets = new Map();

    for (const entity of entities) {
      if (entity.dead) continue;
      const bx = Math.floor(Utils.wrap(entity.x, CONFIG.WORLD.WIDTH) / bucketSize);
      const by = Math.floor(Utils.wrap(entity.y, CONFIG.WORLD.HEIGHT) / bucketSize);
      const key = `${bx},${by}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(entity);
    }

    entities.spatialIndex = { bucketSize, cols, rows, buckets };
  }

  static getNearbyEntities(entity, allEntities, range) {
    const index = allEntities.spatialIndex;
    if (!index) return allEntities;

    const { bucketSize, cols, rows, buckets } = index;
    const bucketRadius = Math.ceil(range / bucketSize) + 1;
    const baseBx = Math.floor(Utils.wrap(entity.x, CONFIG.WORLD.WIDTH) / bucketSize);
    const baseBy = Math.floor(Utils.wrap(entity.y, CONFIG.WORLD.HEIGHT) / bucketSize);
    const nearby = [];
    const seen = new Set();

    for (let dy = -bucketRadius; dy <= bucketRadius; dy++) {
      for (let dx = -bucketRadius; dx <= bucketRadius; dx++) {
        const bx = Utils.wrap(baseBx + dx, cols);
        const by = Utils.wrap(baseBy + dy, rows);
        const bucket = buckets.get(`${bx},${by}`);
        if (!bucket) continue;
        for (const other of bucket) {
          if (seen.has(other.id)) continue;
          seen.add(other.id);
          nearby.push(other);
        }
      }
    }

    return nearby;
  }

  // ===== 感知 =====
  static perceive(entity, world, allEntities) {
    const inputs = new Array(14).fill(0);
    const range = Math.round(entity.genes.sensorRange);
    const dir = entity.direction;

    // 扇区检测统计
    let frontFood = 0, leftFood = 0, rightFood = 0;
    let frontDanger = 0, leftDanger = 0, rightDanger = 0;
    let frontAlly = 0, nearbyDensity = 0;

    // 扫描网格中的环境元素
    const scanRange = Math.min(range, 10);
    for (let dy = -scanRange; dy <= scanRange; dy++) {
      for (let dx = -scanRange; dx <= scanRange; dx++) {
        if (dx === 0 && dy === 0) continue;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > scanRange) continue;

        const gx = entity.x + dx;
        const gy = entity.y + dy;
        const cell = world.getCell(gx, gy);
        if (!cell || cell.type === 'empty') continue;

        // 计算相对方向 (0-7)
        const relDir = this._getRelativeDirection(0, 0, dx, dy);
        const sector = this._classifySector(dir, relDir);
        const intensity = 1 / (1 + dist * 0.5);

        if (cell.type === 'food' || cell.type === 'food_high') {
          if (sector === 'front') frontFood += intensity;
          else if (sector === 'left') leftFood += intensity;
          else if (sector === 'right') rightFood += intensity;
        } else if (cell.type === 'danger') {
          if (sector === 'front') frontDanger += intensity;
          else if (sector === 'left') leftDanger += intensity;
          else if (sector === 'right') rightDanger += intensity;
        }
      }
    }

    // 扫描其他实体
    for (const other of this.getNearbyEntities(entity, allEntities, scanRange)) {
      if (other.id === entity.id || other.dead) continue;
      const d = Utils.distance(entity.x, entity.y, other.x, other.y);
      if (d > scanRange) continue;

      const intensity = 1 / (1 + d * 0.5);
      nearbyDensity += intensity;

      const relDir = this._getRelativeDirection(
        entity.x, entity.y, other.x, other.y
      );
      const sector = this._classifySector(dir, relDir);

      if (sector === 'front') {
        frontAlly += intensity;
      }
    }

    // 归一化到 0-1
    const normalize = (v) => Math.min(1, v);
    inputs[0] = normalize(frontFood);
    inputs[1] = normalize(leftFood);
    inputs[2] = normalize(rightFood);
    inputs[3] = normalize(frontDanger);
    inputs[4] = normalize(leftDanger);
    inputs[5] = normalize(rightDanger);
    inputs[6] = normalize(frontAlly);
    inputs[7] = normalize(nearbyDensity);

    // 内部状态
    inputs[8] = entity.energy / CONFIG.ENTITY.ENERGY_MAX;
    inputs[9] = entity.age / entity.genes.lifespan;
    inputs[10] = entity.lastReward;
    inputs[11] = entity.memory.getRecentAverageReward();
    inputs[12] = Math.random(); // 随机噪声
    inputs[13] = Math.sin(entity.age / 100); // 时间节律

    return inputs;
  }

  // 从 (x1,y1) 到 (x2,y2) 的相对方向 (0-7)
  static _getRelativeDirection(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    // atan2 返回弧度，转换为8方向索引
    let angle = Math.atan2(dy, dx); // -PI ~ PI
    angle = angle + Math.PI; // 0 ~ 2PI
    // 0方向是北(-y)，所以需要旋转
    angle = angle - Math.PI / 2; // 旋转使0朝上
    if (angle < 0) angle += Math.PI * 2;
    const dir = Math.round((angle / (Math.PI * 2)) * 8) % 8;
    return dir;
  }

  // 将相对方向分类到前/左/右扇区
  static _classifySector(entityDir, relDir) {
    const diff = (relDir - entityDir + 8) % 8;
    if (diff === 0 || diff === 1 || diff === 7) return 'front';
    if (diff === 2 || diff === 3) return 'right';
    if (diff === 5 || diff === 6) return 'left';
    return 'back'; // diff === 4
  }

  // ===== 执行行动 =====
  static execute(entity, action, world, allEntities) {
    switch (action) {
      case 0:
        return Behavior.moveForward(entity, world);
      case 1:
        return Behavior.turnLeft(entity);
      case 2:
        return Behavior.turnRight(entity);
      case 3:
        return Behavior.idle(entity, world);
      case 4:
        return Behavior.reproduce(entity, allEntities, world);
      case 5:
        return Behavior.interact(entity, allEntities);
      default:
        return 0;
    }
  }

  // ===== 各行动实现 =====
  static moveForward(entity, world) {
    const dx = Behavior.DX[entity.direction];
    const dy = Behavior.DY[entity.direction];
    const speed = Math.max(1, Math.round(entity.genes.speed));

    let reward = 0;
    let moved = false;

    for (let step = 0; step < speed; step++) {
      const newX = Utils.wrap(entity.x + dx, CONFIG.WORLD.WIDTH);
      const newY = Utils.wrap(entity.y + dy, CONFIG.WORLD.HEIGHT);

      // 检查障碍物
      const cell = world.getCell(newX, newY);
      if (cell && cell.type === 'obstacle') {
        break; // 无法通过
      }

      entity.x = newX;
      entity.y = newY;
      moved = true;

      // 检查到达格子的内容
      if (cell) {
        if (cell.type === 'food' || cell.type === 'food_high') {
          // 吃食物
          const energyGain =
            (cell.energy || CONFIG.ENVIRONMENT.FOOD_ENERGY) *
            entity.genes.energyEfficiency;
          entity.energy = Math.min(
            CONFIG.ENTITY.ENERGY_MAX,
            entity.energy + energyGain
          );
          entity.foodEaten++;
          entity.memory.rememberFood(newX, newY, entity.age);
          world.setCell(newX, newY, { type: 'empty' });
          reward +=
            cell.type === 'food_high'
              ? CONFIG.REWARDS.FOOD_HIGH
              : CONFIG.REWARDS.FOOD;
        } else if (cell.type === 'danger') {
          // 遇到危险
          entity.energy -= 10 * entity.genes.fearResponse;
          entity.memory.rememberDanger(newX, newY, entity.age);
          reward += CONFIG.REWARDS.DANGER;
        }
      }
    }

    // 移动消耗能量
    entity.energy -= 0.5 * entity.genes.metabolism;

    // 探索奖励（访问新格子）
    const cellKey = `${Math.round(entity.x)},${Math.round(entity.y)}`;
    if (!entity.memory.visitedCells.has(cellKey)) {
      reward += CONFIG.REWARDS.EXPLORE;
    }

    return reward;
  }

  static turnLeft(entity) {
    entity.direction = (entity.direction + 7) % 8;
    entity.energy -= 0.1 * entity.genes.metabolism;
    return 0;
  }

  static turnRight(entity) {
    entity.direction = (entity.direction + 1) % 8;
    entity.energy -= 0.1 * entity.genes.metabolism;
    return 0;
  }

  static idle(entity, world) {
    entity.energy -= 0.2 * entity.genes.metabolism;

    // 如果在能量场上，恢复少量能量
    const cell = world.getCell(entity.x, entity.y);
    if (cell && cell.type === 'energy_field') {
      entity.energy = Math.min(
        CONFIG.ENTITY.ENERGY_MAX,
        entity.energy + 1
      );
      return CONFIG.REWARDS.IDLE_ENERGY_FIELD;
    }
    return -0.01; // 略微负面，避免永远休息
  }

  static reproduce(entity, allEntities, world) {
    if (typeof evolution !== 'undefined' && evolution) {
      return evolution.tryReproduce(entity, allEntities, world);
    }
    return 0;
  }

  static interact(entity, allEntities) {
    // 找到最近的同类
    let nearest = null;
    let nearestDist = Infinity;
    const interactRange = 3;

    for (const other of Behavior.getNearbyEntities(entity, allEntities, interactRange)) {
      if (other.id === entity.id || other.dead) continue;
      const d = Utils.distance(entity.x, entity.y, other.x, other.y);
      if (d < nearestDist && d <= interactRange) {
        nearestDist = d;
        nearest = other;
      }
    }

    if (!nearest) return 0;

    // 更新社交记忆
    const relationship =
      entity.genes.cooperation > 0.5 && nearest.genes.cooperation > 0.5
        ? 'friendly'
        : entity.genes.aggression > 0.5 && nearest.genes.aggression < 0.3
          ? 'hostile'
          : 'neutral';

    entity.memory.rememberEntity(nearest.id, nearest.x, nearest.y, relationship, entity.age);
    nearest.memory.rememberEntity(entity.id, entity.x, entity.y, relationship, nearest.age);

    // 协作：双方 cooperation > 0.5
    if (entity.genes.cooperation > 0.5 && nearest.genes.cooperation > 0.5) {
      const energyShare = 3;
      entity.energy = Math.min(CONFIG.ENTITY.ENERGY_MAX, entity.energy + energyShare);
      nearest.energy = Math.min(CONFIG.ENTITY.ENERGY_MAX, nearest.energy + energyShare);
      entity.cooperations++;
      nearest.cooperations++;
      return CONFIG.REWARDS.COOPERATE;
    }

    // 攻击：entity.aggression > 0.5 且目标 aggression < 0.3
    if (entity.genes.aggression > 0.5 && nearest.genes.aggression < 0.3) {
      const stealAmount = 5;
      nearest.energy -= stealAmount;
      entity.energy = Math.min(CONFIG.ENTITY.ENERGY_MAX, entity.energy + stealAmount * 0.5);
      entity.attacksMade++;
      nearest.attacksReceived++;
      return CONFIG.REWARDS.ATTACKED; // 对攻击者来说也是负面体验
    }

    // 中性互动
    return 0;
  }
}
