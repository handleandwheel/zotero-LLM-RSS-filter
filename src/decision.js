/**
 * @typedef {Object} FilterDecision
 * @property {"keep" | "drop"} action
 * @property {number} confidence
 * @property {string} reason
 * @property {string[]} matchedRules
 * @property {string[]} riskFlags
 */

/**
 * @param {unknown} response
 * @returns {{ ok: true, value: FilterDecision } | { ok: false, error: string }}
 */
export function validateDecision(response) {
  if (!response || typeof response !== "object") {
    return { ok: false, error: "Decision must be an object." };
  }
  const d = /** @type {Record<string, unknown>} */ (response);
  if (d.action !== "keep" && d.action !== "drop") {
    return { ok: false, error: "action must be keep or drop." };
  }
  if (typeof d.confidence !== "number" || Number.isNaN(d.confidence) || d.confidence < 0 || d.confidence > 1) {
    return { ok: false, error: "confidence must be a number between 0 and 1." };
  }
  if (typeof d.reason !== "string" || d.reason.length === 0) {
    return { ok: false, error: "reason must be a non-empty string." };
  }
  if (!Array.isArray(d.matchedRules) || d.matchedRules.some((x) => typeof x !== "string")) {
    return { ok: false, error: "matchedRules must be an array of strings." };
  }
  if (!Array.isArray(d.riskFlags) || d.riskFlags.some((x) => typeof x !== "string")) {
    return { ok: false, error: "riskFlags must be an array of strings." };
  }
  return { ok: true, value: /** @type {FilterDecision} */ (d) };
}

/**
 * @param {string} text
 * @returns {{ ok: true, value: FilterDecision } | { ok: false, error: string }}
 */
export function parseDecisionText(text) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return { ok: false, error: "Model output is not valid JSON." };
  }
  return validateDecision(payload);
}
