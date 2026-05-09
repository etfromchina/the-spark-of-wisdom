# 《智慧进化》(Wisdom Evolution) - 游戏规格文档

## 1. 项目概述

一个基于 HTML5 Canvas 的像素生命模拟游戏，模拟智慧从简单生命到复杂智能的完整进化过程。极简视觉风格，深层机制设计。这是一个"无限游戏"——生命不息，进化不止。

## 2. 核心哲学

- **极简表象，深度内核**：每个生命只是一个彩色像素点，但背后有完整的神经网络大脑
- **进化即玩法**：玩家观察、干预、学习，见证智慧从无到有的奇迹
- **无限循环**：死亡不是终点，而是下一代更智慧生命的起点
- **涌现性**：复杂群体行为从简单个体规则中涌现

## 3. 技术栈

- **渲染**: HTML5 Canvas 2D
- **架构**: 实体-组件-系统 (ECS)
- **AI**: 自定义简化的多层感知机神经网络
- **进化**: 遗传算法（基因编码 + 变异 + 选择）
- **构建**: 纯前端，单HTML文件输出（便于部署）

## 4. 游戏世界

### 4.1 世界参数
- **尺寸**: 200x200 逻辑网格（每个生命占据1格）
- **渲染**: 每个逻辑格渲染为 4x4 实际像素（Canvas 尺寸 800x800）
- **边界**: 环形（toroidal）边界，超出一边从对边出现
- **时间**: 离散时间步（tick），默认30 ticks/秒

### 4.2 环境元素
| 元素 | 颜色 | 说明 |
|------|------|------|
| 空地 | #0a0a0a | 深空黑 |
| 普通食物 | #2d5016 | 绿色能量源，+20能量 |
| 高能量食物 | #f1c40f | 金色能量源，+50能量 |
| 危险区 | #c0392b | 红色区域，持续扣能量 |
| 能量场 | #3498db | 蓝色光环，加速学习 |
| 障碍物 | #555555 | 灰色石块，不可通过 |

### 4.3 环境动态
- **食物再生**: 每tick有2%概率在空地生成普通食物
- **季节变化**: 每1000ticks为一个"季节"，食物生成率波动（0.5x ~ 2x）
- **随机事件**: 灾难（清除30%生命）、丰饶期（食物爆发）、瘟疫（传播性减益）

## 5. 生命实体系统

### 5.1 生命基本属性
```typescript
interface Entity {
  id: number;                    // 唯一ID
  x: number;                     // 位置X (0-199)
  y: number;                     // 位置Y (0-199)
  energy: number;                // 能量值 (0-100, 初始50)
  age: number;                   // 年龄（ticks）
  generation: number;            // 世代数
  species: number;               // 物种ID（基于基因相似度聚类）
  
  // 基因（可遗传，决定神经网络结构和行为倾向）
  genes: Genes;
  
  // 神经网络（大脑）
  brain: NeuralNetwork;
  
  // 状态
  state: EntityState;
  
  // 记忆
  memory: Memory;
}
```

### 5.2 基因系统 (Genes)
```typescript
interface Genes {
  // 感知基因
  sensorRange: number;      // 感知范围 (1-10, 默认3)
  sensorAngle: number;      // 感知角度 (45-360, 默认180)
  
  // 移动基因
  speed: number;            // 移动速度 (0-3, 默认1)
  turnRate: number;         // 转向速率 (0-1, 默认0.3)
  
  // 代谢基因
  metabolism: number;       // 代谢率 (0.1-2, 默认1) - 每tick消耗
  energyEfficiency: number; // 能量效率 (0.5-2, 默认1)
  lifespan: number;         // 寿命上限 (100-1000, 默认500)
  
  // 行为基因
  reproductionThreshold: number; // 繁殖能量阈值 (30-80, 默认60)
  reproductionCost: number;      // 繁殖消耗 (10-40, 默认25)
  aggression: number;       // 攻击性 (0-1, 默认0.1)
  cooperation: number;      // 协作性 (0-1, 默认0.1)
  curiosity: number;        // 好奇心/探索欲 (0-1, 默认0.5)
  fearResponse: number;     // 恐惧反应强度 (0-1, 默认0.5)
  
  // 神经基因
  learningRate: number;     // 学习率 (0.001-0.1, 默认0.01)
  memorySize: number;       // 记忆容量 (1-20, 默认5)
  hiddenNeurons: number;    // 隐藏层神经元数 (2-16, 默认6)
  
  // 突变基因
  mutationRate: number;     // 自身基因的突变率 (0.01-0.3, 默认0.05)
  
  // 外观基因（纯视觉）
  hue: number;              // 色相 (0-360)
  brightness: number;       // 亮度 (0.3-1)
}
```

### 5.3 神经网络 (NeuralNetwork)
简化的多层感知机：

```typescript
class NeuralNetwork {
  // 输入层 (14个输入):
  // [0] 前方是否有食物 (0-1)
  // [1] 左方是否有食物 (0-1)
  // [2] 右方是否有食物 (0-1)
  // [3] 前方是否有危险 (0-1)
  // [4] 左方是否有危险 (0-1)
  // [5] 右方是否有危险 (0-1)
  // [6] 前方是否有同类 (0-1)
  // [7] 附近同类密度 (0-1)
  // [8] 当前能量水平 (0-1)
  // [9] 当前年龄比例 (0-1)
  // [10] 上次行动奖励 (-1~1)
  // [11] 历史平均奖励 (-1~1)
  // [12] 随机噪声 (0-1) - 促进探索
  // [13] 时间正弦波 (-1~1) - 内置节律
  
  // 隐藏层: genes.hiddenNeurons 个神经元，ReLU激活
  // 权重矩阵: inputSize × hiddenSize
  
  // 输出层 (6个输出，softmax选择):
  // [0] 向前移动
  // [1] 向左转
  // [2] 向右转
  // [3] 原地停留（休息/观察）
  // [4] 繁殖
  // [5] 互动（攻击或协作取决于context）
  
  weightsIH: number[][];  // 输入→隐藏权重
  weightsHO: number[][];  // 隐藏→输出权重
  
  forward(inputs: number[]): number[];
  mutate(rate: number, strength: number): void;
}
```

### 5.4 记忆系统 (Memory)
```typescript
interface Memory {
  // 短期记忆 - 最近N步的经验
  recentExperiences: Experience[];  // 长度 = genes.memorySize
  
  // 长期记忆 - 关键位置
  foodLocations: {x, y, timestamp}[];  // 记住的食物位置
  dangerLocations: {x, y, timestamp}[];  // 记住的危险位置
  
  // 社会记忆
  knownEntities: Map<id, {lastX, lastY, relationship}>;  // 关系: friendly/hostile/neutral
}

interface Experience {
  state: number[];      // 当时的感知输入
  action: number;       // 采取的行动
  reward: number;       // 获得的奖励
  timestamp: number;    // 时间戳
}
```

### 5.5 行动与奖励机制

**行动效果:**
- 移动: 消耗 1 * metabolism 能量，可能遇到食物/危险/其他生命
- 休息: 消耗 0.3 * metabolism 能量，小幅恢复（如果站在能量场）
- 繁殖: 消耗 reproductionCost 能量，产生后代（需要能量 > reproductionThreshold）
- 互动: 对附近生命进行攻击或协作

**奖励信号 (用于神经网络的强化学习):**
- +1.0: 吃到食物
- +0.5: 成功繁殖
- +0.2: 与同类协作
- -1.0: 遇到危险/死亡
- -0.5: 被攻击
- -0.1: 每tick基础消耗（生存压力）
- +0.1: 探索新区域（好奇心奖励）

## 6. 进化系统

### 6.1 遗传机制
```typescript
function reproduce(parent: Entity): Entity {
  const child: Entity = {
    ...parent,
    id: nextId++,
    energy: parent.genes.reproductionCost,
    age: 0,
    generation: parent.generation + 1,
    // 位置在附近
    x: (parent.x + random(-2, 2)) % WORLD_SIZE,
    y: (parent.y + random(-2, 2)) % WORLD_SIZE,
  };
  
  // 基因复制 + 变异
  child.genes = mutateGenes(parent.genes);
  
  // 继承父代神经网络（略微变异）
  child.brain = parent.brain.clone();
  child.brain.mutate(child.genes.mutationRate, 0.1);
  
  return child;
}
```

### 6.2 变异算法
```typescript
function mutateGenes(genes: Genes): Genes {
  const childGenes = {...genes};
  const mutationRate = genes.mutationRate;
  
  for (const key in childGenes) {
    if (Math.random() < mutationRate) {
      // 高斯变异
      const variance = (GENE_RANGES[key].max - GENE_RANGES[key].min) * 0.1;
      childGenes[key] += gaussianRandom(0, variance);
      // 裁剪到有效范围
      childGenes[key] = clamp(childGenes[key], GENE_RANGES[key]);
    }
  }
  
  return childGenes;
}
```

### 6.3 物种分类
- 基于基因相似度（欧氏距离）自动聚类
- 相似度 < 阈值（基因空间的5%）归为同一物种
- 自动分配物种名称和颜色
- 追踪物种数量、平均寿命、平均智慧

## 7. 智慧度量系统

### 7.1 个体智慧指数 (IW - Individual Wisdom)
```
IW = (
  0.25 * 生存效率（实际寿命/预期寿命） +
  0.20 * 学习效率（奖励预测的准确度提升） +
  0.20 * 适应能力（环境变化后的存活率） +
  0.15 * 社会能力（成功协作次数） +
  0.10 * 探索指数（访问过的独特格子数） +
  0.10 * 问题解决（找到食物的路径效率）
) * 100
```

### 7.2 群体智慧指数 (CW - Collective Wisdom)
```
CW = (
  0.30 * 平均个体智慧 +
  0.25 * 协作网络密度（社会关系图连通性） +
  0.20 * 知识传递效率（代际经验保留度） +
  0.15 * 生态位多样性（物种数/生态位利用率） +
  0.10 * 创新率（新行为模式出现频率）
)
```

### 7.3 智慧阶段
根据群体智慧指数，生命进化分为阶段：

| 阶段 | CW范围 | 特征 | 颜色主题 |
|------|--------|------|----------|
| 本能期 | 0-20 | 随机游走，基础觅食 | 灰白色 |
| 反应期 | 20-40 | 条件反射，避害趋利 | 蓝色调 |
| 学习期 | 40-60 | 经验积累，路径优化 | 绿色调 |
| 协作期 | 60-75 | 群体行为，社会结构 | 金色调 |
| 智慧期 | 75-90 | 抽象推理，创新策略 | 紫色调 |
| 觉醒期 | 90+ | 复杂文化，生态主宰 | 彩虹渐变 |

## 8. 渲染系统

### 8.1 主画布
- 游戏世界渲染（800x800）
- 每个生命根据其色相和亮度渲染为4x4像素
- 食物渲染为2x2或3x3像素的绿色/金色点

### 8.2 信息面板（右侧）
- **实时统计**: 当前生命数、世代数、物种数、平均能量、平均寿命
- **智慧曲线**: CW随时间变化折线图
- **物种分布**: 饼图或条形图
- **阶段指示**: 当前进化阶段名称和进度
- **神经网络可视化**: 选中生命的大脑结构（简化为连接图）
- **谱系树**: 最近50代的演化关系（简化显示）

### 8.3 交互控制（底部）
- 播放/暂停
- 速度控制 (1x, 2x, 5x, 10x)
- 点击生命查看详情
- 刷食物/危险工具
- 重置世界

## 9. 模块划分

### Module A: Core Engine (核心引擎)
- `main.js` - 入口，游戏主循环，初始化
- `world.js` - 世界管理（网格、食物生成、环境事件）
- `renderer.js` - Canvas渲染（世界、UI、图表）
- `config.js` - 常量配置

### Module B: Entity System (生命系统)
- `entity.js` - Entity类定义
- `genes.js` - 基因系统（编码、解码、变异、范围）
- `neural-network.js` - 神经网络（前向传播、变异、可视化）
- `memory.js` - 记忆系统
- `behavior.js` - 行为系统（感知、决策、行动、奖励计算）

### Module C: Evolution System (进化系统)
- `evolution.js` - 繁殖、遗传、自然选择
- `species.js` - 物种聚类、命名、追踪
- `selection-pressure.js` - 选择压力系统

### Module D: Wisdom & Environment (智慧与环境)
- `wisdom.js` - 智慧指数计算、阶段判定
- `environment.js` - 环境动态（季节、事件、地形）
- `ecology.js` - 生态位、食物链
- `ui-controller.js` - 用户交互、面板更新

## 10. 接口契约

### 10.1 主循环
```typescript
function gameLoop() {
  // 1. 环境更新
  world.update();
  
  // 2. 对每个生命（并行思考）
  for (const entity of entities) {
    // 2a. 感知
    const inputs = entity.perceive(world);
    // 2b. 思考
    const outputs = entity.brain.forward(inputs);
    // 2c. 行动
    const action = selectAction(outputs);
    const reward = entity.execute(action, world);
    // 2d. 学习
    entity.learn(inputs, action, reward);
  }
  
  // 3. 进化
  evolution.update(entities);
  
  // 4. 统计与渲染
  wisdom.calculateMetrics(entities);
  renderer.render(world, entities, wisdom);
}
```

### 10.2 文件依赖图
```
main.js
├── config.js
├── world.js
│   └── environment.js
├── renderer.js
├── entity.js
│   ├── genes.js
│   ├── neural-network.js
│   ├── memory.js
│   └── behavior.js
├── evolution.js
│   ├── species.js
│   └── selection-pressure.js
├── wisdom.js
└── ui-controller.js
    └── ecology.js
```

## 11. 性能目标
- 支持同时 500+ 生命体
- 稳定 30 ticks/秒
- 内存使用 < 200MB
- 渲染 60fps

## 12. 输出格式
最终打包为单个 HTML 文件（内联所有JS和CSS），便于直接部署。
