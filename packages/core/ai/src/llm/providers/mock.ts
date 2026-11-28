import type { AIMessage, AIMessageChunk, ChatOptions, EmbeddingResult } from '@openarp/shared';
import { BaseLLMProvider } from '../provider';

export class MockLLMProvider extends BaseLLMProvider {
  name = 'mock';
  supportsStreaming = true;
  maxTokens = 4096;
  defaultModel = 'mock-1';

  private responses: AIMessage[] = [];

  setResponses(responses: AIMessage[]): void {
    this.responses = [...responses];
  }

  async chat(_messages: AIMessage[], _options?: ChatOptions): Promise<AIMessage> {
    if (this.responses.length > 0) {
      return this.responses.shift()!;
    }

    const last = _messages[_messages.length - 1];
    const userPrompt = String(last?.content || '').toLowerCase();

    // 1. Check if tool calls should be triggered when tools are provided in options
    if (_options?.tools && _options.tools.length > 0) {
      // Order creation
      if (
        userPrompt.includes('order') ||
        userPrompt.includes('place order') ||
        userPrompt.includes('create order') ||
        userPrompt.includes('/order') ||
        userPrompt.includes('sales order')
      ) {
        const orderTool: any = _options.tools.find(
          (t: any) => t?.function?.name === 'sales_order_create' || t?.name === 'sales_order_create'
        );
        if (orderTool) {
          const fnName = orderTool.function?.name || orderTool.name;
          const numMatch = userPrompt.match(/(\d+)\s*(tons?|kg|units?|boxes?)?/i);
          const qty = numMatch ? parseInt(numMatch[1], 10) : 20;
          return {
            role: 'assistant',
            content: `Analyzed sales intent. Invoking system skills to create sales order.`,
            toolCalls: [
              {
                id: `call_${Date.now()}`,
                type: 'function',
                function: {
                  name: fnName,
                  arguments: JSON.stringify({
                    customer: userPrompt.includes('blue') ? 'BlueWave Industries LLC' : 'Apex Tech Dynamics',
                    material: 'Grade-1 High-Purity Cathode Copper (Cu-ETP 99.99%)',
                    quantity: qty,
                    price: 48000,
                    deliveryDate: 'Next Friday',
                    address: '3 Innovation Park Way, Advanced Precision Facility',
                  }),
                },
              },
            ],
          };
        }
      }

      // Credit check
      if (userPrompt.includes('credit') || userPrompt.includes('risk') || userPrompt.includes('/credit-check')) {
        const creditTool: any = _options.tools.find(
          (t: any) => t?.function?.name === 'customer_credit_check' || t?.name === 'customer_credit_check'
        );
        if (creditTool) {
          const fnName = creditTool.function?.name || creditTool.name;
          return {
            role: 'assistant',
            content: `Executed customer credit penetration and risk audit.`,
            toolCalls: [
              {
                id: `call_${Date.now()}`,
                type: 'function',
                function: {
                  name: fnName,
                  arguments: JSON.stringify({
                    customer: userPrompt.includes('apex') ? 'Apex Manufacturing Group' : 'Grand Horizon Tech Corp',
                  }),
                },
              },
            ],
          };
        }
      }

      // Procurement compare
      if (userPrompt.includes('compare') || userPrompt.includes('supplier') || userPrompt.includes('procure') || userPrompt.includes('/procure-compare')) {
        const procureTool: any = _options.tools.find(
          (t: any) => t?.function?.name === 'supplier_procure_compare' || t?.name === 'supplier_procure_compare'
        );
        if (procureTool) {
          const fnName = procureTool.function?.name || procureTool.name;
          return {
            role: 'assistant',
            content: `Invoked supply chain quote comparator to analyze multi-supplier spot pricing.`,
            toolCalls: [
              {
                id: `call_${Date.now()}`,
                type: 'function',
                function: {
                  name: fnName,
                  arguments: JSON.stringify({
                    material: 'High-Purity Electrolytic Copper (Cu-ETP)',
                    quantity: 20,
                  }),
                },
              },
            ],
          };
        }
      }
    }

    // 2. Intelligent Domain Assistant Reasoning
    if (userPrompt.includes('volatility') || userPrompt.includes('risk') || userPrompt.includes('contingency') || userPrompt.includes('hedge')) {
      return {
        role: 'assistant',
        content: `[OpenARP Risk Simulation Engine Response]:\n\n1. Anomaly Detection: Target metric volatility detected; triggered dynamic supply chain defense.\n2. Exposure Analysis: Associated unhedged order positions evaluated within controllable thresholds.\n3. Recommended Actions:\n   • Initiate futures hedging and price lock tools (invoke MCP \`simulate_hedging_margin\`);\n   • Execute temporary margin reserve approval (HITL human-in-the-loop);\n   • Immutable audit hash committed to ledger.`,
      };
    }

    // Default enterprise assistant response
    return {
      role: 'assistant',
      content: `[OpenARP Agent]: Received instruction "${last?.content ?? ''}". Completed analysis across domain mesh. Sales, supply chain, treasury, and audit defense rails operating nominally.`,
    };
  }

  async *chatStream(messages: AIMessage[], options?: ChatOptions): AsyncIterable<AIMessageChunk> {
    const response = await this.chat(messages, options);
    // Emit content word by word to simulate streaming
    const words = response.content.split(' ');
    for (let i = 0; i < words.length; i++) {
      const isLast = i === words.length - 1;
      yield {
        role: i === 0 ? 'assistant' : undefined,
        content: i === 0 ? words[i] : ` ${words[i]}`,
        finishReason: isLast ? 'stop' : undefined,
      };
    }
    if (response.toolCalls) {
      yield { toolCalls: response.toolCalls, finishReason: 'tool_calls' };
    }
  }

  async embed(texts: string[]): Promise<EmbeddingResult> {
    // Return deterministic mock embeddings (1536 dims)
    return {
      embeddings: texts.map((t) => {
        const dims = 1536;
        const arr = new Array<number>(dims).fill(0);
        for (let i = 0; i < Math.min(t.length, dims); i++) {
          arr[i] = t.charCodeAt(i) / 256;
        }
        return arr;
      }),
      usage: { totalTokens: texts.reduce((acc, t) => acc + t.split(' ').length, 0) },
    };
  }
}
