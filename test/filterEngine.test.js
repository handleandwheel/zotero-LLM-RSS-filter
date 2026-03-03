import test from "node:test";
import assert from "node:assert/strict";
import { FilterEngine } from "../src/filterEngine.js";
import { defaultPolicy } from "../src/policy.js";

test("FilterEngine converts low-confidence drop into keep", async () => {
  const llmClient = {
    async complete() {
      return JSON.stringify({
        action: "drop",
        confidence: 0.2,
        reason: "Weakly relevant",
        matchedRules: ["dropCriteria: unrelated domain"],
        riskFlags: []
      });
    }
  };

  const engine = new FilterEngine(llmClient, { minConfidenceToDrop: 0.65 });
  const result = await engine.classify(
    { id: "x1", title: "Some paper" },
    defaultPolicy()
  );
  assert.equal(result.action, "keep");
  assert.equal(result.status, "ok");
});

test("FilterEngine fail-open on malformed model output", async () => {
  const llmClient = {
    async complete() {
      return "not json";
    }
  };
  const engine = new FilterEngine(llmClient, { failOpen: true });
  const result = await engine.classify(
    { id: "x2", title: "Some paper" },
    defaultPolicy()
  );
  assert.equal(result.action, "keep");
  assert.equal(result.status, "fallback");
});
