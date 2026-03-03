/**
 * @typedef {Object} OpenAICompatibleOptions
 * @property {string} apiKey
 * @property {string} model
 * @property {string} [baseUrl]
 * @property {number} [timeoutMs]
 */

/**
 * @typedef {Object} CompletionInput
 * @property {string} systemPrompt
 * @property {string} userPrompt
 * @property {number} [temperature]
 */

export class OpenAICompatibleClient {
  /**
   * @param {OpenAICompatibleOptions} options
   */
  constructor(options) {
    if (!options.apiKey) throw new Error("Missing API key.");
    if (!options.model) throw new Error("Missing model.");
    this.apiKey = options.apiKey;
    this.model = options.model;
    this.baseUrl = (options.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs || 20000;
  }

  /**
   * @param {CompletionInput} input
   * @returns {Promise<string>}
   */
  async complete(input) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          temperature: input.temperature ?? 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: input.systemPrompt },
            { role: "user", content: input.userPrompt }
          ]
        }),
        signal: controller.signal
      });

      if (!res.ok) {
        const body = await safeRead(res);
        throw new Error(`LLM request failed (${res.status}): ${body}`);
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.length === 0) {
        throw new Error("LLM response missing message content.");
      }
      return content;
    } finally {
      clearTimeout(timeout);
    }
  }
}

/**
 * @param {Response} response
 */
async function safeRead(response) {
  try {
    return await response.text();
  } catch {
    return "(failed to read response body)";
  }
}
