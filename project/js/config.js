// ===== 智慧进化 - 全局配置 =====
const CONFIG = {
  // 世界
  WORLD: {
    WIDTH: 200,
    HEIGHT: 200,
    CELL_SIZE: 4, // 每个逻辑格渲染为4x4像素
    TICK_RATE: 30, // ticks/秒
    TOROIDAL: true, // 环形边界
  },
  
  // 实体
  ENTITY: {
    INITIAL_COUNT: 80,
    MAX_COUNT: 600,
    INITIAL_ENERGY: 50,
    ENERGY_MAX: 100,
    
    // 基因范围
    GENE_RANGES: {
      sensorRange: { min: 1, max: 10, default: 3 },
      sensorAngle: { min: 45, max: 360, default: 180 },
      speed: { min: 0, max: 3, default: 1 },
      turnRate: { min: 0, max: 1, default: 0.3 },
      metabolism: { min: 0.1, max: 2, default: 1 },
      energyEfficiency: { min: 0.5, max: 2, default: 1 },
      lifespan: { min: 100, max: 1000, default: 500 },
      reproductionThreshold: { min: 30, max: 80, default: 60 },
      reproductionCost: { min: 10, max: 40, default: 25 },
      aggression: { min: 0, max: 1, default: 0.1 },
      cooperation: { min: 0, max: 1, default: 0.1 },
      curiosity: { min: 0, max: 1, default: 0.5 },
      fearResponse: { min: 0, max: 1, default: 0.5 },
      learningRate: { min: 0.001, max: 0.1, default: 0.01 },
      memorySize: { min: 1, max: 20, default: 5 },
      hiddenNeurons: { min: 2, max: 16, default: 6 },
      mutationRate: { min: 0.01, max: 0.3, default: 0.05 },
      hue: { min: 0, max: 360, default: 0 },
      brightness: { min: 0.3, max: 1, default: 0.7 },
    },
  },
  
  // 神经网络
  NN: {
    INPUT_SIZE: 14,
    OUTPUT_SIZE: 6,
    WEIGHT_INIT_RANGE: 2,
  },
  
  // 环境
  ENVIRONMENT: {
    FOOD_SPAWN_RATE: 0.00025, // 每tick每格的概率
    FOOD_ENERGY: 20,
    FOOD_HIGH_ENERGY: 50,
    SEASON_LENGTH: 1000,
    DISASTER_CHANCE: 0.001,
    DISASTER_KILL_RATIO: 0.3,
    ABUNDANCE_CHANCE: 0.002,
    PLAGUE_CHANCE: 0.0005,
  },

  // 韧性压力：像河流文明一样，在丰饶、泛滥、淤积、干旱之间循环
  PRESSURE: {
    ENABLED: true,
    CYCLE_LENGTH: 1200,
    RIVER_AMPLITUDE: 32,
    RIVER_DRIFT_RATE: 0.006,
    RIVER_DRIFT_AMPLITUDE: 18,
    RIVER_RENDER_REFRESH: 90,
    FERTILE_BANK_WIDTH: 8,
    FLOOD_CORE_WIDTH: 3,
    FLOOD_BANK_WIDTH: 7,
    FLOOD_REFRESH_INTERVAL: 80,
    FLOOD_FOOD_EROSION_CHANCE: 0.82,
    FLOOD_ENERGY_DRAIN: 0.18,
    DROUGHT_ENERGY_DRAIN: 0.025,
    SOLAR_CYCLE_LENGTH: 900,
    SOLAR_SAFE_INTENSITY: 0.62,
    SOLAR_HEAT_DRAIN: 0.032,
    CROWDING_START_RATIO: 0.78,
    CROWDING_DRAIN: 0.018,
    CROWDING_BUCKET_SIZE: 7,
    RESOURCE_DEPLETION_START_RATIO: 0.58,
    RESOURCE_DEPLETION_MAX: 0.55,
    REPRODUCTION_STRESS_THRESHOLD: 24,
    REPRODUCTION_STRESS_COOLDOWN: 1.1,
    REPRODUCTION_STRESS_COST: 0.55,
    FOOD_PER_BURST: 8,
  },

  // 演化观测系统
  TELEMETRY: {
    SAMPLE_INTERVAL: 50,
    LOG_INTERVAL: 500,
    MAX_SAMPLES: 2000,
  },
  
  // 智慧计算
  WISDOM: {
    STAGES: [
      { name: '本能期', range: [0, 20], color: '#aaaaaa' },
      { name: '反应期', range: [20, 40], color: '#3498db' },
      { name: '学习期', range: [40, 60], color: '#2ecc71' },
      { name: '协作期', range: [60, 75], color: '#f1c40f' },
      { name: '智慧期', range: [75, 90], color: '#9b59b6' },
      { name: '觉醒期', range: [90, 1000], color: 'rainbow' },
    ],
  },
  
  // 奖励系数
  REWARDS: {
    FOOD: 1.0,
    FOOD_HIGH: 1.5,
    REPRODUCE: 0.5,
    COOPERATE: 0.2,
    DANGER: -1.0,
    ATTACKED: -0.5,
    TICK_COST: -0.05,
    EXPLORE: 0.1,
    IDLE_ENERGY_FIELD: 0.05,
  },
  
  // 物种
  SPECIES: {
    SIMILARITY_THRESHOLD: 0.86, // 基因相似度达到86%视为同种
    MERGE_THRESHOLD: 0.94, // 代表基因高度接近时合并物种
  },
};

// 工具函数
const Utils = {
  clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
  random: (min, max) => min + Math.random() * (max - min),
  randomInt: (min, max) => Math.floor(min + Math.random() * (max - min + 1)),
  gaussianRandom: (mean = 0, stdDev = 1) => {
    const u = 1 - Math.random();
    const v = Math.random();
    const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    return mean + z * stdDev;
  },
  distance: (x1, y1, x2, y2) => {
    const dx = Math.abs(x1 - x2);
    const dy = Math.abs(y1 - y2);
    return Math.sqrt(Math.min(dx, CONFIG.WORLD.WIDTH - dx) ** 2 + Math.min(dy, CONFIG.WORLD.HEIGHT - dy) ** 2);
  },
  distanceSquared: (x1, y1, x2, y2) => {
    const dx = Math.abs(x1 - x2);
    const dy = Math.abs(y1 - y2);
    return Math.min(dx, CONFIG.WORLD.WIDTH - dx) ** 2 + Math.min(dy, CONFIG.WORLD.HEIGHT - dy) ** 2;
  },
  wrap: (v, max) => (v + max) % max,
  lerp: (a, b, t) => a + (b - a) * t,
};
