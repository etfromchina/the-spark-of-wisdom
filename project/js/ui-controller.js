// ===== UI控制器 =====
class UIController {
  constructor() {
    this.paused = false;
    this.speedMultiplier = 1;
    this.selectedEntity = null;
    this.tool = 'none'; // none, spawn_food, spawn_danger, inspect, kill
    this.container = null;
  }

  init() {
    this.createUI();
    this.setupEventListeners();
  }

  createUI() {
    // 创建容器
    this.container = document.createElement('div');
    this.container.id = 'ui-container';
    this.container.innerHTML = `
      <style>
        #ui-container {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          font-family: 'Courier New', monospace;
          z-index: 100;
        }
        #ui-container > * { pointer-events: auto; }

        #bottom-controls {
          position: absolute;
          bottom: 10px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          gap: 5px;
          background: rgba(0,0,0,0.8);
          padding: 8px 15px;
          border-radius: 20px;
          align-items: center;
          border: 1px solid #333;
          backdrop-filter: blur(4px);
        }

        #bottom-controls button {
          background: #333;
          color: #fff;
          border: 1px solid #555;
          border-radius: 4px;
          padding: 5px 10px;
          cursor: pointer;
          font-size: 12px;
          transition: all 0.2s;
          font-family: 'Courier New', monospace;
        }
        #bottom-controls button:hover { background: #555; }
        #bottom-controls button.active { background: #2ecc71; color: #000; border-color: #2ecc71; }
        #bottom-controls button.tool-btn { font-size: 14px; padding: 5px 8px; }
        #bottom-controls button.tool-btn.active { background: #3498db; color: #fff; border-color: #3498db; }

        #entity-detail {
          position: absolute;
          top: 10px;
          left: 10px;
          width: 220px;
          background: rgba(0,0,0,0.9);
          border-radius: 8px;
          padding: 12px;
          color: #fff;
          font-size: 10px;
          display: none;
          max-height: 500px;
          overflow-y: auto;
          border: 1px solid #333;
          backdrop-filter: blur(4px);
        }
        #entity-detail h3 { margin: 0 0 8px; font-size: 12px; color: #2ecc71; }
        #entity-detail .stat-row { display: flex; justify-content: space-between; margin: 2px 0; }
        #entity-detail .stat-label { color: #888; }
        #entity-detail .stat-value { color: #fff; }
        #entity-detail hr { border: none; border-top: 1px solid #333; margin: 8px 0; }

        .event-notification {
          position: absolute;
          top: 20px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(192, 57, 43, 0.9);
          color: #fff;
          padding: 8px 20px;
          border-radius: 4px;
          font-size: 12px;
          animation: fadeInOut 3s ease-in-out forwards;
          display: none;
          pointer-events: none;
          z-index: 200;
        }
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
          20% { opacity: 1; transform: translateX(-50%) translateY(0); }
          80% { opacity: 1; }
          100% { opacity: 0; }
        }

        #help-panel {
          position: absolute;
          bottom: 60px;
          left: 10px;
          width: 180px;
          background: rgba(0,0,0,0.8);
          border-radius: 8px;
          padding: 10px;
          color: #888;
          font-size: 9px;
          border: 1px solid #333;
          display: none;
        }
        #help-panel.visible { display: block; }
        #help-panel h4 { margin: 0 0 5px; color: #aaa; font-size: 10px; }
        #help-panel div { margin: 2px 0; }
      </style>

      <div id="bottom-controls">
        <button id="btn-play-pause">\u23f8 \u6682\u505c</button>
        <button id="btn-speed-1" class="active">1x</button>
        <button id="btn-speed-2">2x</button>
        <button id="btn-speed-5">5x</button>
        <button id="btn-speed-10">10x</button>
        <span style="color:#555;margin:0 5px;">|</span>
        <button class="tool-btn active" data-tool="none" title="\u9009\u62e9 (Esc)">\ud83d\udc46</button>
        <button class="tool-btn" data-tool="spawn_food" title="\u98df\u7269 (F)">\ud83c\udf31</button>
        <button class="tool-btn" data-tool="spawn_danger" title="\u5371\u9669 (D)">\ud83d\udd25</button>
        <button class="tool-btn" data-tool="inspect" title="\u68c0\u67e5 (I)">\ud83d\udd0d</button>
        <button class="tool-btn" data-tool="kill" title="\u6d88\u706d (K)">\ud83d\udc80</button>
        <span style="color:#555;margin:0 5px;">|</span>
        <button id="btn-reset" title="\u91cd\u7f6e">\u21ba \u91cd\u7f6e</button>
        <button id="btn-export-log" title="\u5bfc\u51fa\u6f14\u5316\u65e5\u5fd7">\u21e9 \u65e5\u5fd7</button>
        <button id="btn-help" title="\u5e2e\u52a9">?</button>
      </div>

      <div id="entity-detail">
        <h3>\u5b9e\u4f53\u8be6\u60c5</h3>
        <div id="entity-stats"></div>
      </div>

      <div class="event-notification" id="event-notify"></div>

      <div id="help-panel">
        <h4>\u5feb\u6377\u952e</h4>
        <div>\u7a7a\u683c - \u6682\u505c/\u7ee7\u7eed</div>
        <div>1/2/5/0 - \u901f\u5ea6\u63a7\u5236</div>
        <div>F - \u98df\u7269\u5de5\u5177</div>
        <div>D - \u5371\u9669\u5de5\u5177</div>
        <div>I - \u68c0\u67e5\u5de5\u5177</div>
        <div>K - \u6d88\u706d\u5de5\u5177</div>
        <div>Esc - \u9009\u62e9\u5de5\u5177</div>
      </div>
    `;
    document.body.appendChild(this.container);
  }

  setupEventListeners() {
    // 播放/暂停
    const playPause = document.getElementById('btn-play-pause');
    if (playPause) {
      playPause.addEventListener('click', () => {
        this.paused = !this.paused;
        running = !this.paused; // 全局 running 变量
        playPause.textContent = this.paused ? '\u25b6 \u7ee7\u7eed' : '\u23f8 \u6682\u505c';
      });
    }

    // 速度控制
    [1, 2, 5, 10].forEach(s => {
      const btn = document.getElementById(`btn-speed-${s}`);
      if (btn) {
        btn.addEventListener('click', () => {
          speedMultiplier = s;
          [1, 2, 5, 10].forEach(os => {
            const ob = document.getElementById(`btn-speed-${os}`);
            if (ob) ob.classList.remove('active');
          });
          btn.classList.add('active');
        });
      }
    });

    // 工具选择
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.tool = btn.dataset.tool;
      });
    });

    // 重置
    const resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        location.reload();
      });
    }

    const exportBtn = document.getElementById('btn-export-log');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        if (typeof telemetry !== 'undefined' && telemetry && telemetry.downloadJSON) {
          telemetry.downloadJSON();
        }
      });
    }

    // 帮助面板
    const helpBtn = document.getElementById('btn-help');
    const helpPanel = document.getElementById('help-panel');
    if (helpBtn && helpPanel) {
      helpBtn.addEventListener('click', () => {
        helpPanel.classList.toggle('visible');
      });
    }

    // Canvas 交互
    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      canvas.addEventListener('click', (e) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const px = (e.clientX - rect.left) * scaleX;
        const py = (e.clientY - rect.top) * scaleY;
        const cellX = Math.floor(px / CONFIG.WORLD.CELL_SIZE);
        const cellY = Math.floor(py / CONFIG.WORLD.CELL_SIZE);

        switch (this.tool) {
          case 'none':
          case 'inspect':
            this.selectEntityAt(cellX, cellY);
            break;
          case 'spawn_food':
            if (world && world.spawnFoodAt) {
              world.spawnFoodAt(cellX, cellY, 'food');
            }
            break;
          case 'spawn_danger':
            if (world && world.setCell) {
              world.setCell(cellX, cellY, { type: 'danger' });
              if (typeof renderer !== 'undefined' && renderer.invalidateCache) {
                renderer.invalidateCache();
              }
            }
            break;
          case 'kill':
            for (const entity of entities) {
              if (!entity.dead && entity.x === cellX && entity.y === cellY) {
                entity.dead = true;
                entity.energy = 0;
              }
            }
            break;
        }
      });

      // 鼠标移动时高亮（可选）
      canvas.addEventListener('mousemove', (e) => {
        if (this.tool === 'inspect' || this.tool === 'none') {
          const rect = canvas.getBoundingClientRect();
          const scaleX = canvas.width / rect.width;
          const scaleY = canvas.height / rect.height;
          const px = (e.clientX - rect.left) * scaleX;
          const py = (e.clientY - rect.top) * scaleY;
          const cellX = Math.floor(px / CONFIG.WORLD.CELL_SIZE);
          const cellY = Math.floor(py / CONFIG.WORLD.CELL_SIZE);
          canvas.style.cursor = this.findEntityAt(cellX, cellY) ? 'pointer' : 'default';
        } else {
          canvas.style.cursor = 'crosshair';
        }
      });
    }

    // 键盘快捷键
    document.addEventListener('keydown', (e) => {
      switch (e.key) {
        case ' ':
          e.preventDefault();
          const pp = document.getElementById('btn-play-pause');
          if (pp) pp.click();
          break;
        case '1':
          const s1 = document.getElementById('btn-speed-1');
          if (s1) s1.click();
          break;
        case '2':
          const s2 = document.getElementById('btn-speed-2');
          if (s2) s2.click();
          break;
        case '5':
          const s5 = document.getElementById('btn-speed-5');
          if (s5) s5.click();
          break;
        case '0':
          const s10 = document.getElementById('btn-speed-10');
          if (s10) s10.click();
          break;
        case 'f':
        case 'F':
          this.selectTool('spawn_food');
          break;
        case 'd':
        case 'D':
          this.selectTool('spawn_danger');
          break;
        case 'i':
        case 'I':
          this.selectTool('inspect');
          break;
        case 'k':
        case 'K':
          this.selectTool('kill');
          break;
        case 'Escape':
          this.selectTool('none');
          // 同时取消实体选择
          this.selectedEntity = null;
          const panel = document.getElementById('entity-detail');
          if (panel) panel.style.display = 'none';
          break;
      }
    });
  }

  findEntityAt(x, y) {
    for (const entity of entities) {
      if (!entity.dead && entity.x === x && entity.y === y) {
        return entity;
      }
    }
    return null;
  }

  selectTool(tool) {
    this.tool = tool;
    document.querySelectorAll('.tool-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
  }

  selectEntityAt(x, y) {
    let closest = null;
    let closestDist = Infinity;
    for (const entity of entities) {
      if (entity.dead) continue;
      const d = Math.abs(entity.x - x) + Math.abs(entity.y - y); // 曼哈顿距离
      if (d < closestDist && d <= 3) {
        closestDist = d;
        closest = entity;
      }
    }
    this.selectedEntity = closest;
    if (this.tool === 'none') {
      this.tool = 'inspect';
      document.querySelectorAll('.tool-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.tool === 'inspect');
      });
    }
    this.showEntityDetail();
  }

  showEntityDetail() {
    const panel = document.getElementById('entity-detail');
    const stats = document.getElementById('entity-stats');

    if (!this.selectedEntity) {
      if (panel) panel.style.display = 'none';
      return;
    }

    const e = this.selectedEntity;
    if (panel) panel.style.display = 'block';

    // 获取物种名称
    let speciesName = '#' + (e.species || 0);
    if (typeof speciesManager !== 'undefined' && speciesManager.species) {
      const sp = speciesManager.species.get(e.species);
      if (sp) speciesName = sp.name;
    }

    // 基因行
    let geneRows = '';
    if (e.genes) {
      const keyLabels = {
        hue: '\u8272\u76f8', brightness: '\u4eae\u5ea6', sensorRange: '\u611f\u77e5\u8303\u56f4',
        sensorAngle: '\u611f\u77e5\u89d2\u5ea6', speed: '\u901f\u5ea6', turnRate: '\u8f6c\u5411\u7387',
        metabolism: '\u4ee3\u8c22\u7387', energyEfficiency: '\u80fd\u91cf\u6548\u7387',
        lifespan: '\u5bff\u547d', reproductionThreshold: '\u7e41\u6b96\u9608\u503c',
        reproductionCost: '\u7e41\u6b96\u6210\u672c', aggression: '\u653b\u51fb\u6027',
        cooperation: '\u534f\u4f5c\u6027', curiosity: '\u597d\u5947\u5fc3',
        fearResponse: '\u6050\u60e7\u54cd\u5e94', learningRate: '\u5b66\u4e60\u7387',
        memorySize: '\u8bb0\u5fc6\u5bb9\u91cf', hiddenNeurons: '\u9690\u5c42\u795e\u7ecf\u5143',
        mutationRate: '\u7a81\u53d8\u7387'
      };
      geneRows = Object.entries(e.genes).map(([k, v]) => {
        const label = keyLabels[k] || k;
        const valStr = typeof v === 'number' ? v.toFixed(3) : v;
        return `<div class="stat-row"><span class="stat-label">${label}:</span><span class="stat-value">${valStr}</span></div>`;
      }).join('');
    }

    // 大脑信息
    let brainInfo = '';
    if (e.brain) {
      const hiddenSize = e.brain.weightsIH ? e.brain.weightsIH[0].length : '?';
      brainInfo = `
        <hr>
        <div style="color:#3498db;margin-bottom:5px;">\u795e\u7ecf\u7f51\u7edc</div>
        <div class="stat-row"><span class="stat-label">\u8f93\u5165\u5c42:</span><span class="stat-value">${CONFIG.NN.INPUT_SIZE}</span></div>
        <div class="stat-row"><span class="stat-label">\u9690\u85cf\u5c42:</span><span class="stat-value">${hiddenSize}</span></div>
        <div class="stat-row"><span class="stat-label">\u8f93\u51fa\u5c42:</span><span class="stat-value">${CONFIG.NN.OUTPUT_SIZE}</span></div>
      `;
    }

    // 记忆信息
    let memoryInfo = '';
    if (e.memory) {
      const expCount = e.memory.experiences ? e.memory.experiences.length : 0;
      const foodMem = e.memory.foodLocations ? e.memory.foodLocations.length : 0;
      const dangerMem = e.memory.dangerLocations ? e.memory.dangerLocations.length : 0;
      memoryInfo = `
        <hr>
        <div style="color:#9b59b6;margin-bottom:5px;">\u8bb0\u5fc6</div>
        <div class="stat-row"><span class="stat-label">\u7ecf\u9a8c:</span><span class="stat-value">${expCount}</span></div>
        <div class="stat-row"><span class="stat-label">\u98df\u7269\u8bb0\u5fc6:</span><span class="stat-value">${foodMem}</span></div>
        <div class="stat-row"><span class="stat-label">\u5371\u9669\u8bb0\u5fc6:</span><span class="stat-value">${dangerMem}</span></div>
      `;
    }

    if (stats) {
      stats.innerHTML = `
        <div class="stat-row"><span class="stat-label">ID:</span><span class="stat-value">#${e.id}</span></div>
        <div class="stat-row"><span class="stat-label">\u4f4d\u7f6e:</span><span class="stat-value">(${e.x}, ${e.y})</span></div>
        <div class="stat-row"><span class="stat-label">\u80fd\u91cf:</span><span class="stat-value">${(e.energy || 0).toFixed(1)}</span></div>
        <div class="stat-row"><span class="stat-label">\u5e74\u9f84:</span><span class="stat-value">${e.age || 0}</span></div>
        <div class="stat-row"><span class="stat-label">\u4e16\u4ee3:</span><span class="stat-value">${e.generation || 0}</span></div>
        <div class="stat-row"><span class="stat-label">\u7269\u79cd:</span><span class="stat-value">${speciesName}</span></div>
        <div class="stat-row"><span class="stat-label">\u98df\u7269:</span><span class="stat-value">${e.foodEaten || 0}</span></div>
        <div class="stat-row"><span class="stat-label">\u534f\u4f5c:</span><span class="stat-value">${e.cooperations || 0}</span></div>
        <div class="stat-row"><span class="stat-label">\u653b\u51fb:</span><span class="stat-value">${e.attacksMade || 0}</span></div>
        <div class="stat-row"><span class="stat-label">\u603b\u5956\u52b1:</span><span class="stat-value">${(e.totalReward || 0).toFixed(2)}</span></div>
        <div class="stat-row"><span class="stat-label">\u540e\u4ee3:</span><span class="stat-value">${e.children || 0}</span></div>
        <div class="stat-row"><span class="stat-label">\u65b9\u5411:</span><span class="stat-value">${e.direction || 0}</span></div>
        <hr>
        <div style="color:#2ecc71;margin-bottom:5px;">\u57fa\u56e0</div>
        ${geneRows}
        ${brainInfo}
        ${memoryInfo}
      `;
    }
  }

  update(entities, wisdom, tick) {
    // 更新实体详情（如果选中）
    if (this.selectedEntity && this.selectedEntity.dead) {
      this.selectedEntity = null;
      const panel = document.getElementById('entity-detail');
      if (panel) panel.style.display = 'none';
    }
    if (this.selectedEntity && this.tool === 'inspect') {
      this.showEntityDetail();
    }
  }

  showNotification(text, color) {
    const notify = document.getElementById('event-notify');
    if (notify) {
      notify.textContent = text;
      if (color) notify.style.background = color;
      notify.style.display = 'block';
      // 重置动画
      notify.style.animation = 'none';
      notify.offsetHeight; // 触发重排
      notify.style.animation = 'fadeInOut 3s ease-in-out forwards';
      setTimeout(() => { notify.style.display = 'none'; }, 3000);
    }
  }
}
