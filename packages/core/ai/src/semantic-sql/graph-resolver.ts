import { MdlRelationship, MdlSchema } from './types';

/**
 * MdlGraphResolver
 * Analyzes MDL relationships, resolves entity dependency graphs,
 * and calculates deterministic JOIN paths between models without LLM hallucination.
 */
export class MdlGraphResolver {
  private adjacencyList = new Map<string, Array<{ target: string; relationship: MdlRelationship }>>();

  constructor(private schema: MdlSchema) {
    this.buildGraph();
  }

  private buildGraph() {
    this.adjacencyList.clear();

    for (const model of this.schema.models) {
      if (!this.adjacencyList.has(model.name)) {
        this.adjacencyList.set(model.name, []);
      }
    }

    for (const rel of this.schema.relationships) {
      const [m1, m2] = rel.models;
      if (!this.adjacencyList.has(m1)) this.adjacencyList.set(m1, []);
      if (!this.adjacencyList.has(m2)) this.adjacencyList.set(m2, []);

      this.adjacencyList.get(m1)!.push({ target: m2, relationship: rel });
      this.adjacencyList.get(m2)!.push({ target: m1, relationship: rel });
    }
  }

  /**
   * Find shortest path of joins between two models using BFS
   */
  findJoinPath(startModel: string, endModel: string): MdlRelationship[] {
    if (startModel === endModel) return [];

    const queue: Array<{ current: string; path: MdlRelationship[] }> = [{ current: startModel, path: [] }];
    const visited = new Set<string>([startModel]);

    while (queue.length > 0) {
      const { current, path } = queue.shift()!;

      const neighbors = this.adjacencyList.get(current) || [];
      for (const { target, relationship } of neighbors) {
        if (target === endModel) {
          return [...path, relationship];
        }
        if (!visited.has(target)) {
          visited.add(target);
          queue.push({ current: target, path: [...path, relationship] });
        }
      }
    }

    return [];
  }

  /**
   * For a set of selected models, compute all necessary joins to connect them to the primary model
   */
  resolveAllJoins(primaryModel: string, otherModels: string[]): MdlRelationship[] {
    const uniqueRels = new Map<string, MdlRelationship>();

    for (const target of otherModels) {
      if (target === primaryModel) continue;
      const path = this.findJoinPath(primaryModel, target);
      for (const rel of path) {
        uniqueRels.set(rel.name, rel);
      }
    }

    return Array.from(uniqueRels.values());
  }
}
