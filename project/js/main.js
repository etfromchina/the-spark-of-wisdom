// ===== 主入口 =====
// 等待所有模块加载后初始化
let world, renderer, evolution, wisdom, uiController;
let environment, ecology, adaptivePressure, telemetry;
let entities = [];
let tick = 0;
let running = true;
let speedMultiplier = 1;
let animationId;
let lastTimestamp = 0;

function init() {
  console.log('=== 智慧进化 初始化 ===');

  // 1. 创建核心系统
  world = new World();
  renderer = new Renderer();
  evolution = new Evolution();
  wisdom = new Wisdom();
  speciesManager = new SpeciesManager();
  environment = new Environment();
  ecology = new Ecology();
  adaptivePressure = new AdaptivePressure();
  telemetry = new Telemetry();
  uiController = new UIController();

  // 2. 创建初始生命
  for (let i = 0; i < CONFIG.ENTITY.INITIAL_COUNT; i++) {
    const entity = new Entity(
      Utils.randomInt(0, CONFIG.WORLD.WIDTH - 1),
      Utils.randomInt(0, CONFIG.WORLD.HEIGHT - 1)
    );
    entities.push(entity);
    speciesManager.classifyEntity(entity);
  }

  // 3. 初始化 UI
  uiController.init();

  // 4. 首次渲染
  renderer.render(world, entities, wisdom);

  // 5. 启动游戏循环
  lastTimestamp = performance.now();
  animationId = requestAnimationFrame(gameLoop);

  console.log('初始化完成，生命数:', entities.length);
}

function gameLoop(timestamp) {
  // 暂停时仍然渲染（但不更新逻辑）
  if (!running) {
    renderer.render(world, entities, wisdom);
    animationId = requestAnimationFrame(gameLoop);
    return;
  }

  // 速度控制
  const delta = timestamp - lastTimestamp;
  const interval = 1000 / CONFIG.WORLD.TICK_RATE / speedMultiplier;

  if (delta < interval) {
    animationId = requestAnimationFrame(gameLoop);
    return;
  }
  lastTimestamp = timestamp;

  // ===== 游戏逻辑更新 =====
  const logicStart = performance.now();

  // 1. 环境更新（世界 + 事件）
  world.update(tick);
  environment.update(world, tick, entities);
  adaptivePressure.update(world, tick, entities);
  Behavior.buildSpatialIndex(entities);

  // 2. 实体更新（感知 -> 思考 -> 行动 -> 学习）
  const shuffled = [...entities].sort(() => Math.random() - 0.5);
  for (const entity of shuffled) {
    if (entity.dead) continue;

    // 记录死亡前的物种
    const prevSpecies = entity.species;

    entity.update(world, entities);

    // 如果实体死亡，更新物种管理器
    if (entity.dead) {
      speciesManager.onEntityDeath(entity);
    }
  }

  // 3. 清理死亡实体
  const prevCount = entities.length;
  for (const entity of entities) {
    if (entity.dead) {
      speciesManager.onEntityDeath(entity);
    }
  }
  entities = entities.filter(e => !e.dead);
  if (entities.length < prevCount) {
    evolution.totalDeaths += (prevCount - entities.length);
  }

  // 4. 进化系统（处理繁殖队列）
  evolution.update(entities, world);

  // 新出生的实体需要分类
  for (const entity of entities) {
    if (entity.species == null && entity.age === 0) {
      speciesManager.classifyEntity(entity);
    }
  }

  // 5. 智慧统计
  wisdom.update(entities, tick);
  const tickCostMs = performance.now() - logicStart;
  telemetry.record({
    tick,
    world,
    entities,
    evolution,
    wisdom,
    tickCostMs,
    pressure: adaptivePressure,
  });

  // 6. 渲染
  renderer.render(world, entities, wisdom);
  uiController.update(entities, wisdom, tick);

  // 7. Tick 计数
  tick++;

  // 8. 补充生命（如果太少）
  if (entities.length < 5 && tick % 60 === 0) {
    const newEntity = new Entity(
      Utils.randomInt(0, CONFIG.WORLD.WIDTH - 1),
      Utils.randomInt(0, CONFIG.WORLD.HEIGHT - 1)
    );
    entities.push(newEntity);
    speciesManager.classifyEntity(newEntity);
  }

  // 9. 人口上限控制
  if (entities.length > CONFIG.ENTITY.MAX_COUNT) {
    const survivalScore = (e) => {
      const agePressure = (e.age || 0) / Math.max(1, e.genes.lifespan || 500);
      return (
        (e.energy || 0) +
        (e.foodEaten || 0) * 2 +
        (e.children || 0) * 3 +
        (e.cooperations || 0) -
        (e.attacksReceived || 0) * 0.5 +
        (e.totalReward || 0) * 4 -
        agePressure * 10
      );
    };
    entities.sort((a, b) => survivalScore(a) - survivalScore(b));
    const toRemove = entities.length - CONFIG.ENTITY.MAX_COUNT;
    for (let i = 0; i < toRemove; i++) {
      speciesManager.onEntityDeath(entities[i]);
      entities[i].dead = true;
    }
    evolution.totalDeaths += toRemove;
    entities = entities.filter(e => !e.dead);
  }

  // 10. 定期更新生态统计（每50 ticks）
  if (tick % 50 === 0) {
    ecology.calculateNiches(entities);
  }

  animationId = requestAnimationFrame(gameLoop);
}

// 启动游戏
window.addEventListener('load', init);
