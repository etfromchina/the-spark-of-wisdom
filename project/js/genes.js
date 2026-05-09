// ===== 基因系统 =====
class Genes {
  static createRandom() {
    const genes = {};
    const ranges = CONFIG.ENTITY.GENE_RANGES;
    for (const key in ranges) {
      const range = ranges[key];
      if (key === 'hue') {
        genes[key] = Utils.random(range.min, range.max);
        continue;
      }
      const base = range.default !== undefined
        ? range.default
        : (range.min + range.max) / 2;
      const spread = (range.max - range.min) * 0.15;
      genes[key] = Utils.clamp(
        base + Utils.gaussianRandom(0, spread),
        range.min,
        range.max
      );
    }
    return genes;
  }

  static createFromParent(parentGenes) {
    const genes = {};
    for (const key in parentGenes) {
      genes[key] = parentGenes[key];
    }
    return Genes.mutate(genes);
  }

  static mutate(genes) {
    const ranges = CONFIG.ENTITY.GENE_RANGES;
    const mutationRate = genes.mutationRate;
    const result = {};
    for (const key in genes) {
      result[key] = genes[key];
    }

    for (const key in result) {
      if (Math.random() < mutationRate) {
        const range = ranges[key];
        const variance = (range.max - range.min) * 0.1;
        result[key] += Utils.gaussianRandom(0, variance);
        result[key] = Utils.clamp(result[key], range.min, range.max);
      }
    }

    return result;
  }

  static crossover(genes1, genes2) {
    const childGenes = {};
    for (const key in genes1) {
      childGenes[key] = Math.random() < 0.5 ? genes1[key] : genes2[key];
    }
    return childGenes;
  }

  static calculateSimilarity(genes1, genes2) {
    const ranges = CONFIG.ENTITY.GENE_RANGES;
    let sumSq = 0;
    let totalWeight = 0;
    const weights = {
      hue: 0.15,
      brightness: 0.25,
      hiddenNeurons: 0.6,
    };

    for (const key in genes1) {
      const range = ranges[key];
      if (!range) continue;
      const rangeWidth = range.max - range.min;
      if (rangeWidth === 0) continue;
      let diff = genes1[key] - genes2[key];
      if (key === 'hue') {
        diff = Math.abs(diff) % 360;
        diff = Math.min(diff, 360 - diff);
      }
      const normalizedDiff = diff / rangeWidth;
      const weight = weights[key] || 1;
      sumSq += normalizedDiff * normalizedDiff * weight;
      totalWeight += weight;
    }

    const distance = Math.sqrt(sumSq / Math.max(totalWeight, 1));
    return 1 / (1 + distance);
  }

  static toArray(genes) {
    const ranges = CONFIG.ENTITY.GENE_RANGES;
    const array = [];
    for (const key in genes) {
      const range = ranges[key];
      if (!range) continue;
      const normalized = (genes[key] - range.min) / (range.max - range.min);
      array.push(normalized);
    }
    return array;
  }
}
