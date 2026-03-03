import { FilterEngine } from "../filterEngine.js";

/**
 * Zotero-facing workflow service.
 * This file intentionally keeps Zotero API calls small and isolated so the core
 * filtering engine stays testable outside Zotero runtime.
 */
export class RssFilterService {
  /**
   * @param {{
   *   llmClient: { complete(input: { systemPrompt: string, userPrompt: string, temperature?: number }): Promise<string> },
   *   policyProvider: { loadPolicy(): Promise<import("../policy.js").PromptPolicy> },
   *   decisionLogger: { log(record: import("../filterEngine.js").DecisionRecord): Promise<void> },
   *   itemGateway: {
   *     listUnprocessedItems(): Promise<Array<{ id: string, title: string, abstract?: string, source?: string, authors?: string[], publishedAt?: string, url?: string }>>,
   *     markKeep(itemId: string, reason: string): Promise<void>,
   *     markDrop(itemId: string, reason: string): Promise<void>,
   *     markError(itemId: string, reason: string): Promise<void>
   *   },
   *   options?: { minConfidenceToDrop?: number, failOpen?: boolean }
   * }} deps
   */
  constructor(deps) {
    this.policyProvider = deps.policyProvider;
    this.decisionLogger = deps.decisionLogger;
    this.itemGateway = deps.itemGateway;
    this.engine = new FilterEngine(deps.llmClient, deps.options);
  }

  /**
   * Process all pending RSS items.
   * @returns {Promise<{ total: number, kept: number, dropped: number, errored: number }>}
   */
  async runOnce() {
    const policy = await this.policyProvider.loadPolicy();
    const items = await this.itemGateway.listUnprocessedItems();
    let kept = 0;
    let dropped = 0;
    let errored = 0;

    for (const item of items) {
      const result = await this.engine.classify(item, policy);
      await this.decisionLogger.log(result);
      try {
        if (result.action === "drop") {
          await this.itemGateway.markDrop(item.id, result.reason);
          dropped += 1;
        } else {
          await this.itemGateway.markKeep(item.id, result.reason);
          kept += 1;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "unknown error";
        await this.itemGateway.markError(item.id, message);
        errored += 1;
      }
    }

    return { total: items.length, kept, dropped, errored };
  }
}
