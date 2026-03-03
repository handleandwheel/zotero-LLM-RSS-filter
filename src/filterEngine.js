import { parseDecisionText } from "./decision.js";
import { buildPrompt } from "./promptBuilder.js";

/**
 * @typedef {import("./promptBuilder.js").FeedItem} FeedItem
 * @typedef {import("./policy.js").PromptPolicy} PromptPolicy
 * @typedef {import("./decision.js").FilterDecision} FilterDecision
 */

/**
 * @typedef {Object} DecisionRecord
 * @property {string} itemId
 * @property {"keep" | "drop"} action
 * @property {number} confidence
 * @property {string} reason
 * @property {string[]} matchedRules
 * @property {string[]} riskFlags
 * @property {string} modelRaw
 * @property {string} processedAt
 * @property {"ok" | "fallback"} status
 */

export class FilterEngine {
  /**
   * @param {{ complete(input: { systemPrompt: string, userPrompt: string, temperature?: number }): Promise<string> }} llmClient
   * @param {{ minConfidenceToDrop?: number, failOpen?: boolean }} [options]
   */
  constructor(llmClient, options = {}) {
    this.llmClient = llmClient;
    this.minConfidenceToDrop = options.minConfidenceToDrop ?? 0.65;
    this.failOpen = options.failOpen ?? true;
  }

  /**
   * @param {FeedItem} item
   * @param {PromptPolicy} policy
   * @returns {Promise<DecisionRecord>}
   */
  async classify(item, policy) {
    const { systemPrompt, userPrompt } = buildPrompt(policy, item);
    try {
      const raw = await this.llmClient.complete({
        systemPrompt,
        userPrompt,
        temperature: 0
      });
      const parsed = parseDecisionText(raw);
      if (!parsed.ok) {
        return this.fallbackRecord(item.id, `Invalid model output: ${parsed.error}`, raw);
      }
      const normalized = this.normalizeDecision(parsed.value);
      return {
        itemId: item.id,
        ...normalized,
        modelRaw: raw,
        processedAt: new Date().toISOString(),
        status: "ok"
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "unknown error";
      return this.fallbackRecord(item.id, `LLM call failed: ${message}`);
    }
  }

  /**
   * @param {FilterDecision} decision
   * @returns {Omit<DecisionRecord, "itemId" | "modelRaw" | "processedAt" | "status">}
   */
  normalizeDecision(decision) {
    if (decision.action === "drop" && decision.confidence < this.minConfidenceToDrop) {
      return {
        action: "keep",
        confidence: decision.confidence,
        reason: `Low-confidence drop converted to keep: ${decision.reason}`,
        matchedRules: decision.matchedRules,
        riskFlags: [...decision.riskFlags, "low_confidence_drop"]
      };
    }
    return {
      action: decision.action,
      confidence: decision.confidence,
      reason: decision.reason,
      matchedRules: decision.matchedRules,
      riskFlags: decision.riskFlags
    };
  }

  /**
   * @param {string} itemId
   * @param {string} reason
   * @param {string} [modelRaw]
   * @returns {DecisionRecord}
   */
  fallbackRecord(itemId, reason, modelRaw = "") {
    if (!this.failOpen) {
      return {
        itemId,
        action: "drop",
        confidence: 0,
        reason,
        matchedRules: [],
        riskFlags: ["engine_error"],
        modelRaw,
        processedAt: new Date().toISOString(),
        status: "fallback"
      };
    }
    return {
      itemId,
      action: "keep",
      confidence: 0,
      reason,
      matchedRules: [],
      riskFlags: ["engine_error", "fail_open"],
      modelRaw,
      processedAt: new Date().toISOString(),
      status: "fallback"
    };
  }
}
