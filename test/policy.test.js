import test from "node:test";
import assert from "node:assert/strict";
import { defaultPolicy, validatePolicy } from "../src/policy.js";

test("default policy validates", () => {
  const policy = defaultPolicy();
  const result = validatePolicy(policy);
  assert.equal(result.ok, true);
});

test("invalid policy fails", () => {
  const result = validatePolicy({
    keepCriteria: "wrong",
    dropCriteria: [],
    hardRules: {},
    examples: [],
    strictness: "balanced"
  });
  assert.equal(result.ok, false);
});
