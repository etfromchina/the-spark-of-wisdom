// ===== 渲染系统 =====
class Renderer {
  constructor() {
    // 获取或创建 canvas
    this.canvas = document.getElementById('game-canvas');
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.id = 'game-canvas';
      this.canvas.width = CONFIG.WORLD.WIDTH * CONFIG.WORLD.CELL_SIZE;
      this.canvas.height = CONFIG.WORLD.HEIGHT * CONFIG.WORLD.CELL_SIZE;
      this.canvas.style.display = 'block';
      this.canvas.style.margin = '0 auto';
      this.canvas.style.background = '#0a0a0a';
      document.body.appendChild(this.canvas);
    }
    this.ctx = this.canvas.getContext('2d');
    this.cellSize = CONFIG.WORLD.CELL_SIZE;
    this.width = CONFIG.WORLD.WIDTH;
    this.height = CONFIG.WORLD.HEIGHT;

    // 离屏 canvas 用于缓存静态环境
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.width * this.cellSize;
    this.offscreen.height = this.height * this.cellSize;
    this.offCtx = this.offscreen.getContext('2d');
    this.environmentCached = false;
  }

  render(world, entities, wisdom) {
    // 1. 清空
    this.ctx.fillStyle = '#0a0a0a';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // 2. 渲染环境（使用离屏缓存 + 动态食物）
    this.renderWorld(world);

    // 3. 渲染实体
    this.renderEntities(entities);

    // 4. 渲染 UI 面板
    this.renderUI(wisdom, entities, world);
  }

  renderWorld(world) {
    // 如果环境未缓存，先绘制到离屏 canvas
    if (!this.environmentCached) {
      this.cacheEnvironment(world);
    }
    // 将离屏 canvas 绘制到主 canvas
    this.ctx.drawImage(this.offscreen, 0, 0);

    // 动态食物需要每帧重绘（因为会被吃掉）
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const cell = world.grid[y][x];
        const px = x * this.cellSize;
        const py = y * this.cellSize;
        if (cell.type === 'food' || cell.type === 'food_high') {
          if (cell.type === 'food') {
            this.ctx.fillStyle = '#2d5016';
            this.ctx.fillRect(px, py, 2, 2);
          } else {
            this.ctx.fillStyle = '#f1c40f';
            this.ctx.fillRect(px - 0.5, py - 0.5, 3, 3);
          }
        } else if (cell.type === 'danger') {
          const alpha = cell.source === 'pressure' ? 0.5 : 0.28;
          this.ctx.fillStyle = `rgba(192, 57, 43, ${alpha})`;
          this.ctx.fillRect(px, py, this.cellSize, this.cellSize);
        }
      }
    }
  }

  cacheEnvironment(world) {
    // 清空离屏 canvas
    this.offCtx.fillStyle = '#0a0a0a';
    this.offCtx.fillRect(0, 0, this.offscreen.width, this.offscreen.height);

    // 能量场：非常淡的蓝色光晕
    if (world.energyFields) {
      for (const ef of world.energyFields) {
        const cx = ef.x * this.cellSize;
        const cy = ef.y * this.cellSize;
        const r = ef.radius * this.cellSize;
        const gradient = this.offCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
        gradient.addColorStop(0, 'rgba(52, 152, 219, 0.15)');
        gradient.addColorStop(1, 'rgba(52, 152, 219, 0)');
        this.offCtx.fillStyle = gradient;
        this.offCtx.fillRect(
          Math.max(0, ef.x - ef.radius) * this.cellSize,
          Math.max(0, ef.y - ef.radius) * this.cellSize,
          ef.radius * 2 * this.cellSize,
          ef.radius * 2 * this.cellSize
        );
      }
    }

    // 危险区：淡红色覆盖
    if (world.dangerZones) {
      for (const dz of world.dangerZones) {
        const cx = dz.x * this.cellSize;
        const cy = dz.y * this.cellSize;
        const r = dz.radius * this.cellSize;
        const gradient = this.offCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
        gradient.addColorStop(0, 'rgba(192, 57, 43, 0.2)');
        gradient.addColorStop(1, 'rgba(192, 57, 43, 0)');
        this.offCtx.fillStyle = gradient;
        this.offCtx.fillRect(
          Math.max(0, dz.x - dz.radius) * this.cellSize,
          Math.max(0, dz.y - dz.radius) * this.cellSize,
          dz.radius * 2 * this.cellSize,
          dz.radius * 2 * this.cellSize
        );
      }
    }

    // 障碍物：灰色方块
    if (world.obstacles) {
      for (const obs of world.obstacles) {
        this.offCtx.fillStyle = '#555555';
        this.offCtx.fillRect(
          obs.x * this.cellSize,
          obs.y * this.cellSize,
          obs.w * this.cellSize,
          obs.h * this.cellSize
        );
      }
    }

    if (typeof adaptivePressure !== 'undefined' && adaptivePressure) {
      this.offCtx.strokeStyle = 'rgba(52, 152, 219, 0.35)';
      this.offCtx.lineWidth = Math.max(1, this.cellSize);
      this.offCtx.beginPath();
      for (let x = 0; x < this.width; x++) {
        const y = adaptivePressure.riverYAt(x);
        const px = x * this.cellSize + this.cellSize / 2;
        const py = y * this.cellSize + this.cellSize / 2;
        if (x === 0) this.offCtx.moveTo(px, py);
        else this.offCtx.lineTo(px, py);
      }
      this.offCtx.stroke();
    }

    this.environmentCached = true;
  }

  renderEntities(entities) {
    // 方向偏移表 (8个方向)
    const dx = [0, 1, 1, 1, 0, -1, -1, -1];
    const dy = [-1, -1, 0, 1, 1, 1, 0, -1];

    for (const e of entities) {
      if (e.dead) continue;
      const px = e.x * this.cellSize;
      const py = e.y * this.cellSize;

      // 4x4 像素块
      this.ctx.fillStyle = e.getColor ? e.getColor() : `hsl(${e.genes.hue || 0}, 70%, 60%)`;
      this.ctx.fillRect(px, py, 4, 4);

      // 朝向指示（1像素高光）
      const dir = ((e.direction || 0) % 8 + 8) % 8;
      this.ctx.fillStyle = 'rgba(255,255,255,0.6)';
      this.ctx.fillRect(px + 1 + dx[dir], py + 1 + dy[dir], 1, 1);
    }
  }

  renderUI(wisdom, entities, world) {
    // 右侧面板（叠加在 canvas 右侧）
    const panelX = this.width * this.cellSize - 180;
    const panelW = 180;
    const panelH = this.height * this.cellSize;

    // 半透明背景
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    this.ctx.fillRect(panelX, 0, panelW, panelH);

    // 标题
    this.ctx.fillStyle = '#fff';
    this.ctx.font = 'bold 12px monospace';
    this.ctx.fillText('智慧进化', panelX + 10, 20);

    // 基础统计
    this.ctx.font = '10px monospace';
    this.ctx.fillStyle = '#aaa';
    let y = 40;
    this.ctx.fillText(`Tick: ${tick}`, panelX + 10, y); y += 15;
    this.ctx.fillText(`生命: ${entities.length}`, panelX + 10, y); y += 15;
    this.ctx.fillText(`阶段: ${wisdom.currentStage ? wisdom.currentStage.name : '\u672c\u80fd\u671f'}`, panelX + 10, y); y += 15;

    const cw = (wisdom.currentCW !== undefined ? wisdom.currentCW : 0).toFixed(1);
    this.ctx.fillText(`智慧: ${cw}`, panelX + 10, y); y += 15;

    // 平均世代
    const liveEntities = entities.filter(e => !e.dead);
    const avgGen = liveEntities.length > 0
      ? (liveEntities.reduce((s, e) => s + (e.generation || 0), 0) / liveEntities.length).toFixed(1)
      : '0';
    this.ctx.fillText(`平均世代: ${avgGen}`, panelX + 10, y); y += 15;

    // 季节
    const seasonNames = ['春', '夏', '秋', '冬'];
    const seasonIdx = Math.floor(((tick % CONFIG.ENVIRONMENT.SEASON_LENGTH) / CONFIG.ENVIRONMENT.SEASON_LENGTH) * 4) % 4;
    const foodMult = world.getSeasonMultiplier ? world.getSeasonMultiplier(tick).toFixed(2) : '1.00';
    this.ctx.fillText(`季节: ${seasonNames[seasonIdx]} (x${foodMult})`, panelX + 10, y); y += 20;

    if (world.pressureState) {
      const intensity = Math.round((world.pressureState.intensity || 0) * 100);
      this.ctx.fillStyle = '#8bd3ff';
      this.ctx.fillText(`压力: ${world.pressureState.label} ${intensity}%`, panelX + 10, y);
      y += 15;
      if (world.pressureState.solar) {
        const sun = Math.round((world.pressureState.solar.intensity || 0) * 100);
        this.ctx.fillStyle = sun >= 70 ? '#f1c40f' : '#888';
        this.ctx.fillText(`日照: ${world.pressureState.solar.label} ${sun}%`, panelX + 10, y);
        y += 15;
      }
    }

    if (typeof telemetry !== 'undefined' && telemetry && telemetry.getLatest()) {
      const latest = telemetry.getLatest();
      this.ctx.fillStyle = latest.healthScore >= 60 ? '#2ecc71' : '#f1c40f';
      this.ctx.fillText(`健康: ${latest.healthScore} ${latest.healthLabel}`, panelX + 10, y);
      y += 15;
      this.ctx.fillStyle = '#888';
      this.ctx.fillText(`物种: ${latest.livingSpecies} 峰代: ${latest.maxGeneration}`, panelX + 10, y);
      y += 15;
      if (latest.trauma) {
        this.ctx.fillStyle = latest.trauma.score >= 35 ? '#e74c3c' : '#888';
        this.ctx.fillText(`创伤: ${latest.trauma.score} ${latest.trauma.state}`, panelX + 10, y);
        y += 15;
      }
    }

    // 智慧曲线（简化版）
    y = this.renderWisdomGraph(wisdom, panelX, y, panelW);

    // 阶段指示
    y = this.renderStageIndicator(wisdom, panelX, y, panelW);

    // 迷你统计
    if (liveEntities.length > 0) {
      y += 10;
      this.ctx.fillStyle = '#888';
      this.ctx.font = '9px monospace';
      const avgEnergy = (liveEntities.reduce((s, e) => s + (e.energy || 0), 0) / liveEntities.length).toFixed(1);
      const avgAge = (liveEntities.reduce((s, e) => s + (e.age || 0), 0) / liveEntities.length).toFixed(0);
      this.ctx.fillText(`均能量: ${avgEnergy} 均龄: ${avgAge}`, panelX + 10, y);
    }
  }

  renderWisdomGraph(wisdom, x, y, w) {
    const h = 60;
    const history = wisdom.getHistory ? wisdom.getHistory() : [];
    if (history.length < 2) {
      // 画一个空的占位框
      this.ctx.fillStyle = 'rgba(255,255,255,0.05)';
      this.ctx.fillRect(x + 5, y, w - 10, h);
      this.ctx.fillStyle = '#888';
      this.ctx.font = '8px monospace';
      this.ctx.fillText('CW趋势', x + 5, y - 2);
      return y + h + 10;
    }

    // 背景
    this.ctx.fillStyle = 'rgba(255,255,255,0.05)';
    this.ctx.fillRect(x + 5, y, w - 10, h);

    // 绘制折线
    this.ctx.strokeStyle = wisdom.currentStage ? (wisdom.currentStage.color !== 'rainbow' ? wisdom.currentStage.color : '#aaa') : '#aaa';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();

    const maxPoints = Math.min(history.length, Math.floor((w - 10) / 2));
    const startIdx = history.length - maxPoints;
    const maxCW = Math.max(...history, 100);

    for (let i = 0; i < maxPoints; i++) {
      const px = x + 5 + i * 2;
      const py = y + h - (history[startIdx + i] / maxCW) * h;
      if (i === 0) this.ctx.moveTo(px, py);
      else this.ctx.lineTo(px, py);
    }
    this.ctx.stroke();

    // 标签
    this.ctx.fillStyle = '#888';
    this.ctx.font = '8px monospace';
    this.ctx.fillText('CW趋势', x + 5, y - 2);

    // 当前值标记
    this.ctx.fillStyle = wisdom.currentStage ? (wisdom.currentStage.color !== 'rainbow' ? wisdom.currentStage.color : '#aaa') : '#aaa';
    this.ctx.fillRect(x + 5 + (maxPoints - 1) * 2, y + h - (history[history.length - 1] / maxCW) * h - 2, 2, 4);

    return y + h + 10;
  }

  renderStageIndicator(wisdom, x, y, w) {
    const stages = CONFIG.WISDOM.STAGES;
    const h = 40;
    const barW = w - 20;

    // 背景条
    this.ctx.fillStyle = 'rgba(255,255,255,0.1)';
    this.ctx.fillRect(x + 10, y, barW, 6);

    // 当前位置指示
    const cw = wisdom.currentCW || 0;
    const pos = Math.min(barW, (cw / 100) * barW);
    const stageColor = wisdom.currentStage && wisdom.currentStage.color !== 'rainbow' ? wisdom.currentStage.color : '#aaa';
    this.ctx.fillStyle = stageColor;
    this.ctx.fillRect(x + 10, y, Math.max(0, pos), 6);

    // 阶段标记
    for (const stage of stages) {
      const sx = x + 10 + (stage.range[0] / 100) * barW;
      this.ctx.fillStyle = '#555';
      this.ctx.fillRect(sx, y - 2, 1, 10);
    }

    // 当前阶段名
    this.ctx.fillStyle = stageColor;
    this.ctx.font = 'bold 10px monospace';
    this.ctx.fillText(wisdom.currentStage ? wisdom.currentStage.name : '\u672c\u80fd\u671f', x + 10, y + 20);

    return y + h;
  }

  invalidateCache() {
    this.environmentCached = false;
  }
}
