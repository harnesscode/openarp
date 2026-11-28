import type { AIMessage, ChatOptions, TokenUsage } from '@openarp/shared';
import type { LLMManager } from './manager';

export const CREDIT_USD_VALUE = 0.01;
export const DEFAULT_MONTHLY_CREDIT_CAP = 80_000;

const DEFAULT_MODEL_PRICING_PER_1K_USD: Record<string, number> = {
  'gpt-4o': 0.015,
  'gpt-4.1': 0.015,
  'gpt-4o-mini': 0.0006,
  'claude-sonnet-4-20250514': 0.015,
  'claude-3-5-haiku': 0.001,
  'qwen-max': 0.012,
  'qwen-plus': 0.002,
  'qwen-turbo': 0.0004,
  'mock-1': 0.0001,
  openai: 0.015,
  anthropic: 0.015,
  qwen: 0.002,
  mock: 0.0001,
};

export interface ModelRouteConfig {
  provider: string;
  model?: string;
}

export type GatewayTier = 'light' | 'frontier' | 'downgraded' | 'confidential';

export interface EnterpriseModelGatewayConfig {
  /** Monthly ARP Credits budget cap (default: 80,000; 1 Credit = $0.01 USD) */
  monthlyCreditCap?: number;
  /** Initial used credits counter (default: 0) */
  usedCredits?: number;
  /** Pricing in USD per 1,000 tokens keyed by model name or provider name */
  modelPricingPer1kTokens?: Record<string, number>;
  /** Preferred route for simple tasks and budget-downgrade fallback */
  lightModelRoute?: ModelRouteConfig;
  /** Preferred route for complex reasoning tasks */
  frontierModelRoute?: ModelRouteConfig;
  /** Optional route for confidential workloads (e.g., private/on-prem VPC endpoint) */
  confidentialModelRoute?: ModelRouteConfig;
}

export interface GatewayRoutingRequest {
  messages: AIMessage[];
  taskComplexity: 'simple' | 'complex';
  sensitivity: 'public' | 'confidential';
  providerName?: string;
  model?: string;
  chatOptions?: Omit<ChatOptions, 'provider' | 'model'>;
}

export interface GatewayExecutionResult {
  message: AIMessage;
  provider: string;
  model: string;
  tier: GatewayTier;
  downgraded: boolean;
  usage: TokenUsage & { estimated: boolean };
  creditsConsumed: number;
  remainingCredits: number;
}

export interface ModelUsageStats {
  requests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  creditsConsumed: number;
  costUsd: number;
}

export interface GatewayStatus {
  usedCredits: number;
  totalCredits: number;
  remainingCredits: number;
  downgraded: boolean;
  activeTier: GatewayTier;
  byModel: Record<string, ModelUsageStats>;
}

function roundCredits(val: number): number {
  return Math.round(val * 10_000) / 10_000;
}

/**
 * Estimates token count from text characters for mixed English/CJK content.
 */
function estimateTextTokens(text: string): number {
  if (!text) return 0;
  let asciiCount = 0;
  let nonAsciiCount = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) <= 0x7f) {
      asciiCount++;
    } else {
      nonAsciiCount++;
    }
  }
  return Math.max(1, Math.ceil(asciiCount / 4 + nonAsciiCount / 1.5));
}

function estimateMessagesTokens(messages: AIMessage[]): number {
  let total = 0;
  for (const msg of messages) {
    total += 4; // per-message framing overhead
    total += estimateTextTokens(msg.content || '');
    if (msg.toolCalls && msg.toolCalls.length > 0) {
      total += estimateTextTokens(JSON.stringify(msg.toolCalls));
    }
  }
  return total;
}

/**
 * EnterpriseModelGateway
 *
 * Wraps LLMManager with complexity/sensitivity-aware routing, real/estimated
 * token accounting in ARP Credits (1 Credit = $0.01 USD), and automatic
 * non-blocking downgrade ("降级不断服") when monthlyCreditCap is reached.
 */
export class EnterpriseModelGateway {
  private monthlyCreditCap: number;
  private usedCredits: number;
  private modelPricingPer1kTokens: Record<string, number>;
  private lightModelRoute?: ModelRouteConfig;
  private frontierModelRoute?: ModelRouteConfig;
  private confidentialModelRoute?: ModelRouteConfig;
  private activeTier: GatewayTier = 'light';
  private byModel: Record<string, ModelUsageStats> = {};

  constructor(
    private llmManager: LLMManager,
    config: EnterpriseModelGatewayConfig = {},
  ) {
    this.monthlyCreditCap = config.monthlyCreditCap ?? DEFAULT_MONTHLY_CREDIT_CAP;
    this.usedCredits = config.usedCredits ?? 0;
    this.modelPricingPer1kTokens = {
      ...DEFAULT_MODEL_PRICING_PER_1K_USD,
      ...(config.modelPricingPer1kTokens ?? {}),
    };
    this.lightModelRoute = config.lightModelRoute;
    this.frontierModelRoute = config.frontierModelRoute;
    this.confidentialModelRoute = config.confidentialModelRoute;
  }

  getLLMManager(): LLMManager {
    return this.llmManager;
  }

  /**
   * Executes an LLM chat request with dynamic routing and ARP Credit accounting.
   * When usedCredits >= monthlyCreditCap, automatically downgrades to the lowest-cost
   * available model without throwing or blocking workflows.
   */
  async executeWithRouting(request: GatewayRoutingRequest): Promise<GatewayExecutionResult> {
    const route = this.resolveRoute(request);
    this.activeTier = route.tier;

    const provider = this.llmManager.getProvider(route.provider);
    const modelName = route.model || provider.defaultModel;

    const response = await provider.chat(request.messages, {
      ...request.chatOptions,
      provider: route.provider,
      model: modelName,
    });

    const usage = this.extractOrEstimateUsage(request.messages, response);
    const pricePer1kUsd = this.getPricePer1kTokens(modelName, route.provider);
    const costUsd = (usage.totalTokens / 1000) * pricePer1kUsd;
    const creditsConsumed = roundCredits(costUsd / CREDIT_USD_VALUE);

    this.usedCredits = roundCredits(this.usedCredits + creditsConsumed);

    if (!this.byModel[modelName]) {
      this.byModel[modelName] = {
        requests: 0,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        creditsConsumed: 0,
        costUsd: 0,
      };
    }
    const stats = this.byModel[modelName];
    stats.requests += 1;
    stats.promptTokens += usage.promptTokens;
    stats.completionTokens += usage.completionTokens;
    stats.totalTokens += usage.totalTokens;
    stats.creditsConsumed = roundCredits(stats.creditsConsumed + creditsConsumed);
    stats.costUsd = roundCredits(stats.costUsd + costUsd);

    const remainingCredits = Math.max(0, roundCredits(this.monthlyCreditCap - this.usedCredits));

    return {
      message: response,
      provider: route.provider,
      model: modelName,
      tier: route.tier,
      downgraded: route.downgraded,
      usage,
      creditsConsumed,
      remainingCredits,
    };
  }

  /**
   * Returns current credit consumption, budget status, active tier, and per-model breakdown.
   */
  getStatus(): GatewayStatus {
    const downgraded = this.usedCredits >= this.monthlyCreditCap;
    return {
      usedCredits: this.usedCredits,
      totalCredits: this.monthlyCreditCap,
      remainingCredits: Math.max(0, roundCredits(this.monthlyCreditCap - this.usedCredits)),
      downgraded,
      activeTier: downgraded ? 'downgraded' : this.activeTier,
      byModel: { ...this.byModel },
    };
  }

  /**
   * Resets monthly credit usage and per-model counters.
   */
  resetMonthlyUsage(): void {
    this.usedCredits = 0;
    this.byModel = {};
    this.activeTier = 'light';
  }

  private resolveRoute(request: GatewayRoutingRequest): {
    provider: string;
    model?: string;
    tier: GatewayTier;
    downgraded: boolean;
  } {
    const registered = this.llmManager.listProviders();
    if (registered.length === 0) {
      throw new Error('No LLM provider registered');
    }

    const isBudgetExhausted = this.usedCredits >= this.monthlyCreditCap;
    if (isBudgetExhausted) {
      const lowest = this.findLowestCostRoute(registered);
      return {
        provider: lowest.provider,
        model: lowest.model,
        tier: 'downgraded',
        downgraded: true,
      };
    }

    // Explicit provider override when within budget
    if (request.providerName && registered.includes(request.providerName)) {
      return {
        provider: request.providerName,
        model: request.model,
        tier:
          request.sensitivity === 'confidential'
            ? 'confidential'
            : request.taskComplexity === 'complex'
              ? 'frontier'
              : 'light',
        downgraded: false,
      };
    }

    // Confidential workload route
    if (
      request.sensitivity === 'confidential' &&
      this.confidentialModelRoute &&
      registered.includes(this.confidentialModelRoute.provider)
    ) {
      return {
        provider: this.confidentialModelRoute.provider,
        model: this.confidentialModelRoute.model,
        tier: 'confidential',
        downgraded: false,
      };
    }

    // Complex task -> frontier route
    if (request.taskComplexity === 'complex') {
      if (this.frontierModelRoute && registered.includes(this.frontierModelRoute.provider)) {
        return {
          provider: this.frontierModelRoute.provider,
          model: this.frontierModelRoute.model,
          tier: 'frontier',
          downgraded: false,
        };
      }
      const defaultProvider = this.llmManager.getProvider();
      return {
        provider: defaultProvider.name,
        model: request.model ?? defaultProvider.defaultModel,
        tier: 'frontier',
        downgraded: false,
      };
    }

    // Simple task -> light route
    if (this.lightModelRoute && registered.includes(this.lightModelRoute.provider)) {
      return {
        provider: this.lightModelRoute.provider,
        model: this.lightModelRoute.model,
        tier: 'light',
        downgraded: false,
      };
    }

    const lowest = this.findLowestCostRoute(registered);
    return {
      provider: lowest.provider,
      model: request.model ?? lowest.model,
      tier: 'light',
      downgraded: false,
    };
  }

  private findLowestCostRoute(registeredProviders: string[]): ModelRouteConfig {
    let bestProvider = registeredProviders[0];
    let bestModel: string | undefined;
    let lowestPrice = Number.POSITIVE_INFINITY;

    for (const providerName of registeredProviders) {
      const provider = this.llmManager.getProvider(providerName);
      const candidateModel =
        this.lightModelRoute?.provider === providerName && this.lightModelRoute.model
          ? this.lightModelRoute.model
          : provider.defaultModel;
      const price = this.getPricePer1kTokens(candidateModel, providerName);

      if (
        price < lowestPrice ||
        (price === lowestPrice && this.lightModelRoute?.provider === providerName)
      ) {
        lowestPrice = price;
        bestProvider = providerName;
        bestModel = candidateModel;
      }
    }

    return { provider: bestProvider, model: bestModel };
  }

  private getPricePer1kTokens(modelName: string, providerName: string): number {
    if (typeof this.modelPricingPer1kTokens[modelName] === 'number') {
      return this.modelPricingPer1kTokens[modelName];
    }
    if (typeof this.modelPricingPer1kTokens[providerName] === 'number') {
      return this.modelPricingPer1kTokens[providerName];
    }
    return 0.002;
  }

  private extractOrEstimateUsage(
    messages: AIMessage[],
    response: AIMessage,
  ): TokenUsage & { estimated: boolean } {
    const rawUsage = (response as AIMessage & { usage?: Partial<TokenUsage> }).usage;
    if (rawUsage && typeof rawUsage.totalTokens === 'number' && rawUsage.totalTokens >= 0) {
      const promptTokens =
        typeof rawUsage.promptTokens === 'number'
          ? rawUsage.promptTokens
          : estimateMessagesTokens(messages);
      const completionTokens =
        typeof rawUsage.completionTokens === 'number'
          ? rawUsage.completionTokens
          : Math.max(0, rawUsage.totalTokens - promptTokens);
      return {
        promptTokens,
        completionTokens,
        totalTokens: rawUsage.totalTokens,
        estimated: false,
      };
    }

    if (
      rawUsage &&
      (typeof rawUsage.promptTokens === 'number' || typeof rawUsage.completionTokens === 'number')
    ) {
      const promptTokens = rawUsage.promptTokens ?? estimateMessagesTokens(messages);
      const completionTokens =
        rawUsage.completionTokens ??
        estimateTextTokens(response.content || '') +
          (response.toolCalls ? estimateTextTokens(JSON.stringify(response.toolCalls)) : 0);
      return {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimated: false,
      };
    }

    const promptTokens = estimateMessagesTokens(messages);
    const completionTokens =
      estimateTextTokens(response.content || '') +
      (response.toolCalls ? estimateTextTokens(JSON.stringify(response.toolCalls)) : 0);

    return {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      estimated: true,
    };
  }
}
