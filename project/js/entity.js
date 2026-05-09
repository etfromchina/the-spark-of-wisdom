// ===== 生命实体系统 =====
class Entity {
  static nextId = 0;

  constructor(x, y, parentGenes = null, generation = 0) {
    this.id = Entity.nextId++;
    this.x = x;
    this.y = y;
    this.energy = CONFIG.ENTITY.INITIAL_ENERGY;
    this.age = 0;
    this.generation = generation;
    this.species = null; // 由 SpeciesManager 设置
    this.dead = false;
    this.direction = Utils.randomInt(0, 7);

    this.lastReward = 0;
    this.totalReward = 0;
    this.children = 0;
    this.foodEaten = 0;
    this.cooperations = 0;
    this.attacksMade = 0;
    this.attacksReceived = 0;
    this.learningProgress = [];
    this.lastReproductionAge = -Infinity;

    // 基因
    this.genes = parentGenes
      ? { ...parentGenes }
      : Genes.createRandom();

    // 神经网络
    const hiddenSize = Math.max(
      2,
      Math.min(16, Math.round(this.genes.hiddenNeurons))
    );
    this.brain = new NeuralNetwork(
      CONFIG.NN.INPUT_SIZE,
      hiddenSize,
      CONFIG.NN.OUTPUT_SIZE
    );

    // 如果继承父代大脑（当 parentGenes 不为null时）
    // 注：实际大脑遗传在 evolution.createChild 中处理
    // 这里仅初始化，父代大脑由外部设置

    // 记忆
    const memSize = Math.max(1, Math.min(20, Math.round(this.genes.memorySize)));
    this.memory = new Memory(memSize);
  }

  update(world, allEntities) {
    if (this.dead) return;

    // 1. 代谢和年龄
    this.age++;
    this.energy -= this.genes.metabolism * 0.15;
    this.traumaExposure = Math.max(0, (this.traumaExposure || 0) * 0.996);

    // 2. 死亡检查
    if (this.energy <= 0 || this.age >= this.genes.lifespan) {
      this.dead = true;
      return;
    }

    // 3. 感知
    const inputs = Behavior.perceive(this, world, allEntities);

    // 4. 思考
    const outputs = this.brain.forward(inputs);

    // 5. 选择行动（带探索的softmax）
    const action = this.selectAction(outputs);

    // 6. 执行
    const actionReward = Behavior.execute(this, action, world, allEntities);
    const pressureReward = this.pendingPressureReward || 0;
    this.pendingPressureReward = 0;
    const reward = actionReward + pressureReward;

    // 7. 记录
    this.lastReward = reward;
    this.totalReward += reward;
    this.energy = Utils.clamp(this.energy, 0, CONFIG.ENTITY.ENERGY_MAX);
    this.memory.addExperience(inputs, action, reward, this.age);
    this.memory.markVisited(this.x, this.y);

    // 8. 学习
    if (Math.abs(reward) > 0.01) {
      this.brain.reinforce(inputs, action, reward, this.genes.learningRate);
      this.learningProgress.push(reward);
      if (this.learningProgress.length > 100) this.learningProgress.shift();
    }

    // 9. 定期遗忘
    if (this.age % 50 === 0) {
      this.memory.forgetOld(this.age, 500);
    }
  }

  selectAction(outputs) {
    // 温度参数由 curiosity 基因控制
    // 高 curiosity -> 更多探索（更均匀的分布）
    // 低 curiosity -> 更多利用（偏向最大值）
    const temperature = 0.5 + this.genes.curiosity * 2; // 0.5 ~ 2.5

    // 加权采样
    const expValues = outputs.map((v) => Math.exp(v / temperature));
    const sum = expValues.reduce((a, b) => a + b, 0);
    const probs = expValues.map((v) => v / sum);

    let r = Math.random();
    for (let i = 0; i < probs.length; i++) {
      r -= probs[i];
      if (r <= 0) return i;
    }
    return probs.length - 1;
  }

  getColor() {
    const h = Math.round(this.genes.hue);
    const s = 70;
    const l = Math.round(40 + this.genes.brightness * 40); // 40-80%
    return `hsl(${h}, ${s}%, ${l}%)`;
  }

  getStats() {
    return {
      id: this.id,
      energy: this.energy.toFixed(1),
      age: this.age,
      generation: this.generation,
      species: this.species,
      foodEaten: this.foodEaten,
      cooperations: this.cooperations,
      totalReward: this.totalReward.toFixed(2),
    };
  }
}
