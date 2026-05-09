// ===== 神经网络系统 =====
class NeuralNetwork {
  constructor(inputSize, hiddenSize, outputSize) {
    this.inputSize = inputSize;
    this.hiddenSize = hiddenSize;
    this.outputSize = outputSize;
    const initRange = CONFIG.NN.WEIGHT_INIT_RANGE;

    // 输入层 -> 隐藏层权重: inputSize × hiddenSize
    this.weightsIH = [];
    for (let i = 0; i < inputSize; i++) {
      this.weightsIH[i] = [];
      for (let h = 0; h < hiddenSize; h++) {
        this.weightsIH[i][h] = Utils.random(-initRange, initRange);
      }
    }

    // 隐藏层 -> 输出层权重: hiddenSize × outputSize
    this.weightsHO = [];
    for (let h = 0; h < hiddenSize; h++) {
      this.weightsHO[h] = [];
      for (let o = 0; o < outputSize; o++) {
        this.weightsHO[h][o] = Utils.random(-initRange, initRange);
      }
    }

    // 偏置
    this.biasH = [];
    for (let h = 0; h < hiddenSize; h++) {
      this.biasH[h] = Utils.random(-initRange, initRange);
    }

    this.biasO = [];
    for (let o = 0; o < outputSize; o++) {
      this.biasO[o] = Utils.random(-initRange, initRange);
    }
  }

  forward(inputs) {
    // 1. 隐藏层: hidden = ReLU(inputs × weightsIH + biasH)
    const hidden = [];
    for (let h = 0; h < this.hiddenSize; h++) {
      let sum = this.biasH[h];
      for (let i = 0; i < this.inputSize; i++) {
        sum += inputs[i] * this.weightsIH[i][h];
      }
      hidden[h] = Math.max(0, sum); // ReLU
    }

    // 2. 输出层: outputs = softmax(hidden × weightsHO + biasO)
    const outputs = [];
    for (let o = 0; o < this.outputSize; o++) {
      let sum = this.biasO[o];
      for (let h = 0; h < this.hiddenSize; h++) {
        sum += hidden[h] * this.weightsHO[h][o];
      }
      outputs[o] = sum;
    }

    // Softmax (数值稳定版本)
    const maxVal = Math.max(...outputs);
    const expValues = outputs.map(v => Math.exp(v - maxVal));
    const sumExp = expValues.reduce((a, b) => a + b, 0);
    return expValues.map(v => v / sumExp);
  }

  mutate(rate, strength) {
    // 变异 weightsIH
    for (let i = 0; i < this.inputSize; i++) {
      for (let h = 0; h < this.hiddenSize; h++) {
        if (Math.random() < rate) {
          this.weightsIH[i][h] += strength * Utils.gaussianRandom(0, 1);
        }
      }
    }

    // 变异 weightsHO
    for (let h = 0; h < this.hiddenSize; h++) {
      for (let o = 0; o < this.outputSize; o++) {
        if (Math.random() < rate) {
          this.weightsHO[h][o] += strength * Utils.gaussianRandom(0, 1);
        }
      }
    }

    // 变异 biasH
    for (let h = 0; h < this.hiddenSize; h++) {
      if (Math.random() < rate) {
        this.biasH[h] += strength * Utils.gaussianRandom(0, 1);
      }
    }

    // 变异 biasO
    for (let o = 0; o < this.outputSize; o++) {
      if (Math.random() < rate) {
        this.biasO[o] += strength * Utils.gaussianRandom(0, 1);
      }
    }
  }

  clone() {
    const nn = new NeuralNetwork(this.inputSize, this.hiddenSize, this.outputSize);
    nn.weightsIH = this.weightsIH.map(row => [...row]);
    nn.weightsHO = this.weightsHO.map(row => [...row]);
    nn.biasH = [...this.biasH];
    nn.biasO = [...this.biasO];
    return nn;
  }

  reinforce(inputs, action, reward, learningRate) {
    if (action < 0 || action >= this.outputSize) return;
    if (Math.abs(reward) < 0.01) return;

    // 前向传播获取隐藏层激活值
    const hidden = [];
    for (let h = 0; h < this.hiddenSize; h++) {
      let sum = this.biasH[h];
      for (let i = 0; i < this.inputSize; i++) {
        sum += inputs[i] * this.weightsIH[i][h];
      }
      hidden[h] = Math.max(0, sum); // ReLU
    }

    // 根据奖励方向调整选中 action 对应的输出权重
    const adjust = reward * learningRate * 0.1;
    for (let h = 0; h < this.hiddenSize; h++) {
      if (hidden[h] > 0) {
        this.weightsHO[h][action] += adjust * hidden[h];
      }
    }
    // 同时微调偏置
    this.biasO[action] += adjust;
  }

  getWeightStats() {
    let sum = 0;
    let count = 0;
    let max = -Infinity;
    let min = Infinity;

    const processWeight = (w) => {
      sum += w;
      count++;
      if (w > max) max = w;
      if (w < min) min = w;
    };

    for (let i = 0; i < this.inputSize; i++) {
      for (let h = 0; h < this.hiddenSize; h++) {
        processWeight(this.weightsIH[i][h]);
      }
    }

    for (let h = 0; h < this.hiddenSize; h++) {
      for (let o = 0; o < this.outputSize; o++) {
        processWeight(this.weightsHO[h][o]);
      }
    }

    for (let h = 0; h < this.hiddenSize; h++) {
      processWeight(this.biasH[h]);
    }

    for (let o = 0; o < this.outputSize; o++) {
      processWeight(this.biasO[o]);
    }

    return {
      avg: count > 0 ? sum / count : 0,
      max: count > 0 ? max : 0,
      min: count > 0 ? min : 0,
      count,
    };
  }
}
