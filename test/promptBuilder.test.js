import test from "node:test";
import assert from "node:assert/strict";
import { buildPrompt } from "../src/promptBuilder.js";
import { defaultPolicy } from "../src/policy.js";

test("buildPrompt renders policy and item details", () => {
  const policy = defaultPolicy();
  policy.keepCriteria = ["Contains agent evaluation"];
  policy.examples = [
    {
      title: "AgentEval: A benchmark",
      label: "keep"
    }
  ];

  const { systemPrompt, userPrompt } = buildPrompt(policy, {
    id: "1",
    title: "New Agent Benchmark",
    abstract: "We evaluate tool-use reliability."
  });

  assert.match(systemPrompt, /Always return valid JSON/);
  assert.match(userPrompt, /Contains agent evaluation/);
  assert.match(userPrompt, /New Agent Benchmark/);
  assert.match(userPrompt, /AgentEval: A benchmark/);
});
