/**
 * @typedef {"conservative" | "balanced" | "aggressive"} Strictness
 */

/**
 * @typedef {Object} PolicyExample
 * @property {string} title
 * @property {string} [abstract]
 * @property {"keep" | "drop"} label
 * @property {string} [note]
 */

/**
 * @typedef {Object} PromptPolicy
 * @property {string[]} keepCriteria
 * @property {string[]} dropCriteria
 * @property {Object} hardRules
 * @property {string[]} [hardRules.alwaysKeepKeywords]
 * @property {string[]} [hardRules.alwaysDropKeywords]
 * @property {string[]} [hardRules.alwaysKeepSources]
 * @property {string[]} [hardRules.alwaysDropSources]
 * @property {PolicyExample[]} examples
 * @property {Strictness} strictness
 */

const STRICTNESS_LEVELS = /** @type {const} */ ([
  "conservative",
  "balanced",
  "aggressive"
]);

/**
 * @param {unknown} policy
 * @returns {{ ok: true, value: PromptPolicy } | { ok: false, errors: string[] }}
 */
export function validatePolicy(policy) {
  /** @type {string[]} */
  const errors = [];
  if (!policy || typeof policy !== "object") {
    return { ok: false, errors: ["Policy must be an object."] };
  }

  const p = /** @type {Record<string, unknown>} */ (policy);
  if (!Array.isArray(p.keepCriteria) || p.keepCriteria.some((x) => typeof x !== "string")) {
    errors.push("keepCriteria must be an array of strings.");
  }
  if (!Array.isArray(p.dropCriteria) || p.dropCriteria.some((x) => typeof x !== "string")) {
    errors.push("dropCriteria must be an array of strings.");
  }
  if (!p.hardRules || typeof p.hardRules !== "object") {
    errors.push("hardRules must be an object.");
  } else {
    const h = /** @type {Record<string, unknown>} */ (p.hardRules);
    for (const key of [
      "alwaysKeepKeywords",
      "alwaysDropKeywords",
      "alwaysKeepSources",
      "alwaysDropSources"
    ]) {
      if (h[key] !== undefined && (!Array.isArray(h[key]) || h[key].some((x) => typeof x !== "string"))) {
        errors.push(`${key} must be an array of strings if provided.`);
      }
    }
  }

  if (!Array.isArray(p.examples)) {
    errors.push("examples must be an array.");
  } else {
    p.examples.forEach((ex, i) => {
      if (!ex || typeof ex !== "object") {
        errors.push(`examples[${i}] must be an object.`);
        return;
      }
      const e = /** @type {Record<string, unknown>} */ (ex);
      if (typeof e.title !== "string") errors.push(`examples[${i}].title must be a string.`);
      if (e.abstract !== undefined && typeof e.abstract !== "string") {
        errors.push(`examples[${i}].abstract must be a string if provided.`);
      }
      if (e.label !== "keep" && e.label !== "drop") {
        errors.push(`examples[${i}].label must be keep or drop.`);
      }
      if (e.note !== undefined && typeof e.note !== "string") {
        errors.push(`examples[${i}].note must be a string if provided.`);
      }
    });
  }

  if (!STRICTNESS_LEVELS.includes(/** @type {Strictness} */ (p.strictness))) {
    errors.push("strictness must be conservative, balanced, or aggressive.");
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: /** @type {PromptPolicy} */ (policy) };
}

/**
 * @returns {PromptPolicy}
 */
export function defaultPolicy() {
  return {
    keepCriteria: [],
    dropCriteria: [],
    hardRules: {
      alwaysKeepKeywords: [],
      alwaysDropKeywords: [],
      alwaysKeepSources: [],
      alwaysDropSources: []
    },
    examples: [],
    strictness: "balanced"
  };
}
