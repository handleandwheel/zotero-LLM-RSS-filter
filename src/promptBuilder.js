import { validatePolicy } from "./policy.js";

/**
 * @typedef {Object} FeedItem
 * @property {string} id
 * @property {string} title
 * @property {string} [abstract]
 * @property {string} [source]
 * @property {string[]} [authors]
 * @property {string} [publishedAt]
 * @property {string} [url]
 */

const RESPONSE_SCHEMA = {
  action: "keep | drop",
  confidence: "number between 0 and 1",
  reason: "short plain-text reason (max 200 chars)",
  matchedRules: "array of rule strings that influenced this decision",
  riskFlags: "array of optional flags like: uncertain, sparse_metadata, borderline"
};

/**
 * @param {import("./policy.js").PromptPolicy} policy
 * @param {FeedItem} item
 * @returns {{ systemPrompt: string, userPrompt: string }}
 */
export function buildPrompt(policy, item) {
  const valid = validatePolicy(policy);
  if (!valid.ok) {
    throw new Error(`Invalid policy: ${valid.errors.join(" ")}`);
  }

  const p = valid.value;
  const strictnessHint = strictnessInstruction(p.strictness);
  const hardRules = formatHardRules(p.hardRules);
  const examples = formatExamples(p.examples);

  const systemPrompt = [
    "You are an RSS paper relevance classifier for Zotero users.",
    "Always return valid JSON and nothing else.",
    "Use the policy strictly. Prioritize hard rules over soft criteria.",
    strictnessHint,
    "If uncertain, lower confidence and include risk flag 'uncertain'.",
    `Output schema: ${JSON.stringify(RESPONSE_SCHEMA)}`
  ].join("\n");

  const userPrompt = [
    "## User Policy",
    `Keep criteria:\n${asBullets(p.keepCriteria)}`,
    `Drop criteria:\n${asBullets(p.dropCriteria)}`,
    `Hard rules:\n${hardRules}`,
    "## Examples",
    examples || "- (none provided)",
    "## Candidate RSS Item",
    JSON.stringify(
      {
        id: item.id,
        title: item.title,
        abstract: item.abstract || "",
        source: item.source || "",
        authors: item.authors || [],
        publishedAt: item.publishedAt || "",
        url: item.url || ""
      },
      null,
      2
    ),
    "Now classify this candidate item."
  ].join("\n\n");

  return { systemPrompt, userPrompt };
}

/**
 * @param {import("./policy.js").Strictness} strictness
 * @returns {string}
 */
function strictnessInstruction(strictness) {
  switch (strictness) {
    case "conservative":
      return "Strictness mode: conservative. Prefer keep on ambiguity.";
    case "aggressive":
      return "Strictness mode: aggressive. Prefer drop on weak relevance signals.";
    case "balanced":
    default:
      return "Strictness mode: balanced. Keep only sufficiently relevant items.";
  }
}

/**
 * @param {import("./policy.js").PromptPolicy["hardRules"]} hardRules
 * @returns {string}
 */
function formatHardRules(hardRules) {
  return [
    `Always keep keywords: ${comma(hardRules.alwaysKeepKeywords)}`,
    `Always drop keywords: ${comma(hardRules.alwaysDropKeywords)}`,
    `Always keep sources: ${comma(hardRules.alwaysKeepSources)}`,
    `Always drop sources: ${comma(hardRules.alwaysDropSources)}`
  ].join("\n");
}

/**
 * @param {import("./policy.js").PolicyExample[]} examples
 * @returns {string}
 */
function formatExamples(examples) {
  if (examples.length === 0) return "";
  return examples
    .map((ex, idx) => {
      const payload = {
        title: ex.title,
        abstract: ex.abstract || "",
        label: ex.label,
        note: ex.note || ""
      };
      return `${idx + 1}. ${JSON.stringify(payload)}`;
    })
    .join("\n");
}

/**
 * @param {string[] | undefined} values
 * @returns {string}
 */
function comma(values) {
  if (!values || values.length === 0) return "(none)";
  return values.join(", ");
}

/**
 * @param {string[]} rules
 * @returns {string}
 */
function asBullets(rules) {
  if (rules.length === 0) return "- (none)";
  return rules.map((r) => `- ${r}`).join("\n");
}
