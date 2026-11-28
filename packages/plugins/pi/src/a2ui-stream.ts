import {
  A2UIComponentNode,
  A2UIDocumentStreamChunk,
  DynamicA2UIOptions,
  PerceptionCockpitState,
  synthesizeA2UITreeFromAIEngine,
  autonomousPerceptionEngine,
} from '@openarp/shared';

export { synthesizeA2UITreeFromAIEngine };
export type { DynamicA2UIOptions };

/**
 * Pi Token Stream Generator for A2UI Chunks
 * Triggered purely by the AI Perception & Deduction Engine, dispatching streaming component nodes to the frontend in batches.
 */
export async function* streamA2UIComponentTree(
  scenario: 'COPPER_SURGE' | 'SUPPLIER_DELAY' | 'STOCK_RUNOUT',
  options?: DynamicA2UIOptions
): AsyncGenerator<A2UIDocumentStreamChunk, void, unknown> {
  // 1. Invoke AI engine to complete event ingestion and cognitive reasoning
  const engineState = autonomousPerceptionEngine.injectSimulatedScenario(scenario);

  // 2. Dynamically assemble AI reasoning results into A2UI syntax tree
  const fullTree = synthesizeA2UITreeFromAIEngine(engineState, options);

  // 3. Initial skeleton chunk (< 30ms ultra-low latency response)
  yield {
    type: 'chunk',
    timestamp: Date.now(),
    nodeId: fullTree.id,
    patch: {
      id: fullTree.id,
      type: fullTree.type,
      props: fullTree.props,
      semanticMeta: fullTree.semanticMeta,
      children: [],
    },
  };

  // 4. Stream child nodes as AI reasoning stages unfold
  if (fullTree.children) {
    for (const child of fullTree.children) {
      yield {
        type: 'chunk',
        timestamp: Date.now(),
        nodeId: child.id,
        patch: child,
      };
    }
  }

  // 5. Complete streaming and dispatch fully hydrated tree
  yield {
    type: 'complete',
    timestamp: Date.now(),
    fullTree,
  };
}
