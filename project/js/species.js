// ===== 物种系统 =====
class Species {
  static NAMES = [
    '\u5149\u70b9\u65cf', '\u6e38\u7075\u79cd', '\u805a\u751f\u4f53', '\u6df1\u6f5c\u8005', '\u661f\u5c18\u7c7b',
    '\u7f16\u7ec7\u8005', '\u56de\u54cd\u79cd', '\u8424\u86fe\u7fa4', '\u6676\u7c07\u4f53', '\u96fe\u9690\u8005',
    '\u6d41\u5149\u7c7b', '\u5f71\u821e\u8005', '\u8109\u52a8\u7fa4', '\u9759\u9ed8\u8005', '\u71b5\u51cf\u4f53',
    '\u87ba\u65cb\u65cf', '\u6d6e\u6e38\u79cd', '\u951a\u5b9a\u8005', '\u77ac\u73b0\u4f53', '\u5b88\u671b\u7fa4',
    '\u884d\u5316\u79cd', '\u5171\u9e23\u4f53', '\u5fae\u7c92\u65cf', '\u8dc3\u8fc1\u8005', '\u51dd\u601d\u7fa4',
    '\u539f\u521d\u4f53', '\u5206\u5316\u79cd', '\u878d\u5408\u7fa4', '\u89c9\u9192\u8005', '\u5b88\u671b\u4f53',
    '\u661f\u4e91\u65cf', '\u6ce2\u7eb9\u79cd', '\u51dd\u805a\u4f53', '\u79bb\u6563\u7fa4', '\u5faa\u73af\u8005',
    '\u5149\u5408\u79cd', '\u88c2\u89e3\u4f53', '\u91cd\u7ec4\u7fa4', '\u50ac\u5316\u8005', '\u5e73\u8861\u4f53',
    '\u7a81\u53d8\u7fa4', '\u7a33\u5b9a\u79cd', '\u75be\u884c\u8005', '\u7f13\u8fdb\u4f53', '\u96c6\u7fa4\u667a',
    '\u5b64\u72fc\u65cf', '\u793e\u4ea4\u7f51\u7edc', '\u4f20\u627f\u79cd', '\u5148\u9a71\u4f53', '\u7ec8\u6781\u8005'
  ];

  constructor(id, representativeGenes) {
    this.id = id;
    this.name = Species.NAMES[id % Species.NAMES.length] + (id >= Species.NAMES.length ? `-${Math.floor(id / Species.NAMES.length) + 1}` : '');
    this.color = `hsl(${(id * 137.5) % 360}, 70%, 60%)`; // 金色角度分布
    this.createdAt = typeof tick !== 'undefined' ? tick : 0;
    this.representativeGenes = { ...representativeGenes };
    this.memberIds = new Set();
    this.totalEver = 0;
    this.extinctionTick = null;
    this.parentSpeciesId = null;
    this.childrenSpeciesIds = [];
  }

  updateStats(entities) {
    const members = entities.filter(e => this.memberIds.has(e.id));
    this.memberCount = members.length;
    if (members.length > 0) {
      // 更新代表基因为成员平均
      const geneKeys = Object.keys(this.representativeGenes);
      for (const key of geneKeys) {
        const avg = members.reduce((s, e) => s + (e.genes[key] || 0), 0) / members.length;
        this.representativeGenes[key] = avg;
      }
    }
  }

  isExtinct() {
    return this.extinctionTick !== null;
  }

  getGeneticDiversity(entities) {
    const members = entities.filter(e => this.memberIds.has(e.id));
    if (members.length < 2) return 0;
    let totalDist = 0;
    let count = 0;
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        totalDist += 1 - Genes.calculateSimilarity(members[i].genes, members[j].genes);
        count++;
      }
    }
    return count > 0 ? totalDist / count : 0;
  }
}

class SpeciesManager {
  constructor() {
    this.species = new Map();
    this.entityToSpecies = new Map();
    this.nextSpeciesId = 0;
  }

  classifyEntity(entity) {
    // 与现有物种比较
    let bestMatch = null;
    let bestSimilarity = -1;

    for (const [id, species] of this.species) {
      if (species.isExtinct()) continue;
      const sim = Genes.calculateSimilarity(entity.genes, species.representativeGenes);
      if (sim > bestSimilarity) {
        bestSimilarity = sim;
        bestMatch = species;
      }
    }

    if (bestMatch && bestSimilarity >= CONFIG.SPECIES.SIMILARITY_THRESHOLD) {
      bestMatch.memberIds.add(entity.id);
      bestMatch.totalEver++;
      this.entityToSpecies.set(entity.id, bestMatch.id);
      entity.species = bestMatch.id;
    } else {
      // 创建新物种
      const newSpecies = new Species(this.nextSpeciesId++, entity.genes);
      if (bestMatch) {
        newSpecies.parentSpeciesId = bestMatch.id;
        bestMatch.childrenSpeciesIds.push(newSpecies.id);
      }
      newSpecies.memberIds.add(entity.id);
      newSpecies.totalEver++;
      this.species.set(newSpecies.id, newSpecies);
      this.entityToSpecies.set(entity.id, newSpecies.id);
      entity.species = newSpecies.id;
    }
  }

  reclassifyAll(entities) {
    // 清除旧映射
    for (const species of this.species.values()) {
      species.memberIds.clear();
    }
    this.entityToSpecies.clear();

    // 重新分类所有实体
    for (const entity of entities) {
      if (!entity.dead) {
        // 找到最佳匹配的现存物种
        let bestMatch = null;
        let bestSimilarity = -1;

        for (const [id, species] of this.species) {
          if (species.isExtinct()) continue;
          const sim = Genes.calculateSimilarity(entity.genes, species.representativeGenes);
          if (sim > bestSimilarity) {
            bestSimilarity = sim;
            bestMatch = species;
          }
        }

        if (bestMatch && bestSimilarity >= CONFIG.SPECIES.SIMILARITY_THRESHOLD) {
          bestMatch.memberIds.add(entity.id);
          this.entityToSpecies.set(entity.id, bestMatch.id);
          entity.species = bestMatch.id;
        } else {
          // 创建新物种
          const newSpecies = new Species(this.nextSpeciesId++, entity.genes);
          if (bestMatch) {
            newSpecies.parentSpeciesId = bestMatch.id;
            bestMatch.childrenSpeciesIds.push(newSpecies.id);
          }
          newSpecies.memberIds.add(entity.id);
          newSpecies.totalEver++;
          this.species.set(newSpecies.id, newSpecies);
          this.entityToSpecies.set(entity.id, newSpecies.id);
          entity.species = newSpecies.id;
        }
      }
    }

    // 标记灭绝物种
    for (const species of this.species.values()) {
      species.updateStats(entities);
      if (species.memberIds.size === 0 && !species.isExtinct()) {
        species.extinctionTick = typeof tick !== 'undefined' ? tick : 0;
      }
    }
  }

  mergeSimilarSpecies() {
    // 合并代表基因过于接近的物种
    const speciesList = [...this.species.values()].filter(s => !s.isExtinct());
    const merged = new Set();

    for (let i = 0; i < speciesList.length; i++) {
      if (merged.has(speciesList[i].id)) continue;
      for (let j = i + 1; j < speciesList.length; j++) {
        if (merged.has(speciesList[j].id)) continue;
        const sim = Genes.calculateSimilarity(speciesList[i].representativeGenes, speciesList[j].representativeGenes);
        const mergeThreshold =
          CONFIG.SPECIES.MERGE_THRESHOLD || CONFIG.SPECIES.SIMILARITY_THRESHOLD;
        if (sim >= mergeThreshold) {
          // 合并 j 到 i
          for (const mid of speciesList[j].memberIds) {
            speciesList[i].memberIds.add(mid);
            this.entityToSpecies.set(mid, speciesList[i].id);
            // 更新实体上的物种标记
            const entity = entities.find(e => e.id === mid);
            if (entity) entity.species = speciesList[i].id;
          }
          speciesList[j].extinctionTick = typeof tick !== 'undefined' ? tick : 0;
          merged.add(speciesList[j].id);
        }
      }
    }
  }

  onEntityDeath(entity) {
    const sid = this.entityToSpecies.get(entity.id);
    if (sid !== undefined) {
      const species = this.species.get(sid);
      if (species) {
        species.memberIds.delete(entity.id);
      }
    }
  }

  getSpeciesCount() {
    return this.species.size;
  }

  getLivingSpeciesCount(entities) {
    return [...this.species.values()].filter(s => {
      const members = entities.filter(e => s.memberIds.has(e.id) && !e.dead);
      return members.length > 0;
    }).length;
  }

  getSpeciesStats() {
    const stats = [];
    for (const [id, species] of this.species) {
      const members = [...species.memberIds].map(mid => entities.find(e => e.id === mid)).filter(e => e && !e.dead);
      if (members.length > 0) {
        stats.push({
          name: species.name,
          count: members.length,
          color: species.color,
          avgWisdom: members.reduce((s, e) => s + ((e.totalReward || 0) / Math.max(1, e.age || 1) * 100), 0) / members.length,
        });
      }
    }
    return stats;
  }

  getDominantSpecies(entities) {
    let maxCount = 0;
    let dominant = null;
    for (const species of this.species.values()) {
      const count = entities.filter(e => species.memberIds.has(e.id) && !e.dead).length;
      if (count > maxCount) {
        maxCount = count;
        dominant = species;
      }
    }
    return dominant;
  }
}

// 全局物种管理器实例
let speciesManager;
