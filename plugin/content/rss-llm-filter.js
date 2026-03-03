RSSLlmFilter = {
  id: null,
  version: null,
  rootURI: null,
  initialized: false,
  addedElementIDs: [],

  PREFS: {
    apiKey: "extensions.rss-llm-filter.apiKey",
    baseUrl: "extensions.rss-llm-filter.baseUrl",
    model: "extensions.rss-llm-filter.model",
    strictness: "extensions.rss-llm-filter.strictness",
    minConfidenceDrop: "extensions.rss-llm-filter.minConfidenceDrop",
    keepCriteria: "extensions.rss-llm-filter.keepCriteria",
    dropCriteria: "extensions.rss-llm-filter.dropCriteria",
    alwaysKeepKeywords: "extensions.rss-llm-filter.alwaysKeepKeywords",
    alwaysDropKeywords: "extensions.rss-llm-filter.alwaysDropKeywords",
    alwaysKeepSources: "extensions.rss-llm-filter.alwaysKeepSources",
    alwaysDropSources: "extensions.rss-llm-filter.alwaysDropSources",
    examples: "extensions.rss-llm-filter.examples",
    decisionLog: "extensions.rss-llm-filter.decisionLog"
  },

  init({ id, version, rootURI }) {
    if (this.initialized) return;
    this.id = id;
    this.version = version;
    this.rootURI = rootURI;
    this.initialized = true;
  },

  async main() {
    this.log(`Initialized v${this.version}`);
  },

  log(msg) {
    Zotero.debug("RSS LLM Filter: " + msg);
  },

  addToAllWindows() {
    const windows = Zotero.getMainWindows();
    for (const win of windows) {
      if (!win.ZoteroPane) continue;
      this.addToWindow(win);
    }
  },

  removeFromAllWindows() {
    const windows = Zotero.getMainWindows();
    for (const win of windows) {
      if (!win.ZoteroPane) continue;
      this.removeFromWindow(win);
    }
  },

  addToWindow(window) {
    const doc = window.document;
    if (doc.getElementById("rss-llm-filter-configure")) {
      return;
    }

    const targetMenu = doc.getElementById("menu_ToolsPopup") || doc.getElementById("menu_viewPopup");
    if (!targetMenu) {
      this.log("Unable to find Tools/View menu in main window.");
      return;
    }

    const sep = doc.createXULElement("menuseparator");
    sep.id = "rss-llm-filter-separator";
    targetMenu.appendChild(sep);
    this.storeAddedElement(sep.id);

    const configureItem = doc.createXULElement("menuitem");
    configureItem.id = "rss-llm-filter-configure";
    configureItem.setAttribute("label", "RSS LLM Filter: Open Plugin Preferences");
    configureItem.addEventListener("command", () => {
      this.openPluginPreferences(window);
    });
    targetMenu.appendChild(configureItem);
    this.storeAddedElement(configureItem.id);

    const testItem = doc.createXULElement("menuitem");
    testItem.id = "rss-llm-filter-test";
    testItem.setAttribute("label", "RSS LLM Filter: Test API Connection");
    testItem.addEventListener("command", () => {
      this.testConnection(window);
    });
    targetMenu.appendChild(testItem);
    this.storeAddedElement(testItem.id);

    const runItem = doc.createXULElement("menuitem");
    runItem.id = "rss-llm-filter-run";
    runItem.setAttribute("label", "RSS LLM Filter: Filter Selected RSS Items");
    runItem.addEventListener("command", () => {
      this.runOnSelection(window);
    });
    targetMenu.appendChild(runItem);
    this.storeAddedElement(runItem.id);
  },

  removeFromWindow(window) {
    const doc = window.document;
    for (const id of this.addedElementIDs) {
      doc.getElementById(id)?.remove();
    }
  },

  storeAddedElement(id) {
    if (!this.addedElementIDs.includes(id)) {
      this.addedElementIDs.push(id);
    }
  },

  getConfig() {
    const getPref = (key, fallback = "") => {
      const v = Zotero.Prefs.get(key, true);
      return v === undefined || v === null ? fallback : String(v);
    };

    const examplesRaw = getPref(this.PREFS.examples, "[]");
    let examples = [];
    try {
      const parsed = JSON.parse(examplesRaw);
      examples = Array.isArray(parsed) ? parsed : [];
    }
    catch (_err) {
      examples = [];
    }

    return {
      apiKey: getPref(this.PREFS.apiKey, ""),
      baseUrl: getPref(this.PREFS.baseUrl, "https://api.openai.com/v1").replace(/\/+$/, ""),
      model: getPref(this.PREFS.model, "gpt-4.1-mini"),
      strictness: getPref(this.PREFS.strictness, "balanced"),
      minConfidenceDrop: this.toNumber(getPref(this.PREFS.minConfidenceDrop, "0.65"), 0.65),
      keepCriteria: this.lines(getPref(this.PREFS.keepCriteria, "")),
      dropCriteria: this.lines(getPref(this.PREFS.dropCriteria, "")),
      alwaysKeepKeywords: this.lines(getPref(this.PREFS.alwaysKeepKeywords, "")),
      alwaysDropKeywords: this.lines(getPref(this.PREFS.alwaysDropKeywords, "")),
      alwaysKeepSources: this.lines(getPref(this.PREFS.alwaysKeepSources, "")),
      alwaysDropSources: this.lines(getPref(this.PREFS.alwaysDropSources, "")),
      examples
    };
  },

  openPluginPreferences(window) {
    const menuAddons = window?.document?.getElementById("menu_addons");
    if (menuAddons) {
      menuAddons.doCommand();
      return;
    }
    Services.prompt.alert(
      window,
      "RSS LLM Filter",
      "Open Tools -> Plugins, then choose RSS LLM Filter to edit settings."
    );
  },

  configure(window) {
    this.openPluginPreferences(window);
  },

  async testConnection(window) {
    const config = this.getConfig();
    if (!config.apiKey) {
      Services.prompt.alert(window, "RSS LLM Filter", "Missing API key. Set it in the plugin preference pane.");
      return;
    }

    try {
      const content = await this.callLLM(config, {
        systemPrompt: "Reply with valid JSON only.",
        userPrompt: 'Return {"ok":true,"message":"ready"}'
      });
      Services.prompt.alert(
        window,
        "RSS LLM Filter",
        "API request succeeded. Response preview:\n" + content.slice(0, 500)
      );
    }
    catch (err) {
      Services.prompt.alert(window, "RSS LLM Filter", "Connection failed: " + err.message);
    }
  },

  async runOnSelection(window) {
    const pane = Zotero.getActiveZoteroPane();
    if (!pane) {
      Services.prompt.alert(window, "RSS LLM Filter", "No active Zotero pane.");
      return;
    }

    const selectedItems = pane.getSelectedItems() || [];
    const items = selectedItems.filter((item) => item && item.isFeedItem);
    if (!items.length) {
      Services.prompt.alert(
        window,
        "RSS LLM Filter",
        "No RSS feed items selected. Select one or more feed items first."
      );
      return;
    }

    const config = this.getConfig();
    if (!config.apiKey) {
      Services.prompt.alert(window, "RSS LLM Filter", "Missing API key. Set it in the plugin preference pane.");
      return;
    }

    let kept = 0;
    let dropped = 0;
    let fallback = 0;
    let failed = 0;

    for (const item of items) {
      try {
        const decision = await this.classifyItem(item, config);
        await this.applyDecision(item, decision, config);
        await this.appendDecisionLog(item, decision);

        if (decision.status === "fallback") fallback += 1;
        if (decision.action === "drop") dropped += 1;
        else kept += 1;
      }
      catch (err) {
        failed += 1;
        this.log(`Failed on item ${item.id}: ${err.message}`);
      }
    }

    Services.prompt.alert(
      window,
      "RSS LLM Filter",
      [
        `Processed: ${items.length}`,
        `Kept: ${kept}`,
        `Dropped: ${dropped}`,
        `Fallback decisions: ${fallback}`,
        `Hard failures: ${failed}`
      ].join("\n")
    );
  },

  async classifyItem(item, config) {
    const feedItem = this.extractFeedItem(item);
    const prompt = this.buildPrompt(config, feedItem);

    try {
      const raw = await this.callLLM(config, prompt);
      const decision = this.parseDecision(raw);

      if (decision.action === "drop" && decision.confidence < config.minConfidenceDrop) {
        return {
          action: "keep",
          confidence: decision.confidence,
          reason: "Low-confidence drop converted to keep: " + decision.reason,
          matchedRules: decision.matchedRules,
          riskFlags: (decision.riskFlags || []).concat(["low_confidence_drop"]),
          status: "ok",
          raw
        };
      }

      return {
        ...decision,
        status: "ok",
        raw
      };
    }
    catch (err) {
      return {
        action: "keep",
        confidence: 0,
        reason: "LLM fallback: " + err.message,
        matchedRules: [],
        riskFlags: ["engine_error", "fail_open"],
        status: "fallback",
        raw: ""
      };
    }
  },

  extractFeedItem(item) {
    const sourceFromLibrary = Zotero.Libraries.get(item.libraryID)?.name || "";
    const creators = typeof item.getCreators === "function" ? item.getCreators() : [];

    return {
      id: String(item.id),
      title: this.safeField(item, "title"),
      abstract: this.safeField(item, "abstractNote"),
      source: this.safeField(item, "publicationTitle") || sourceFromLibrary,
      authors: creators.map((c) => [c.firstName, c.lastName].filter(Boolean).join(" ")).filter(Boolean),
      publishedAt: this.safeField(item, "date"),
      url: this.safeField(item, "url")
    };
  },

  buildPrompt(config, item) {
    const strictnessInstruction =
      config.strictness === "conservative"
        ? "Strictness mode: conservative. Prefer keep on ambiguity."
        : config.strictness === "aggressive"
          ? "Strictness mode: aggressive. Prefer drop on weak relevance signals."
          : "Strictness mode: balanced. Keep only sufficiently relevant items.";

    const responseSchema = {
      action: "keep | drop",
      confidence: "number between 0 and 1",
      reason: "short reason",
      matchedRules: "array of strings",
      riskFlags: "array of strings"
    };

    const systemPrompt = [
      "You are an RSS paper relevance classifier for Zotero users.",
      "Always return valid JSON and nothing else.",
      "Follow hard rules first, then keep/drop criteria.",
      strictnessInstruction,
      "If uncertain, lower confidence and include risk flag 'uncertain'.",
      "Output schema: " + JSON.stringify(responseSchema)
    ].join("\n");

    const policy = {
      keepCriteria: config.keepCriteria,
      dropCriteria: config.dropCriteria,
      hardRules: {
        alwaysKeepKeywords: config.alwaysKeepKeywords,
        alwaysDropKeywords: config.alwaysDropKeywords,
        alwaysKeepSources: config.alwaysKeepSources,
        alwaysDropSources: config.alwaysDropSources
      },
      examples: config.examples
    };

    const userPrompt = [
      "## User Policy",
      JSON.stringify(policy, null, 2),
      "## Candidate RSS Item",
      JSON.stringify(item, null, 2),
      "Classify this item now."
    ].join("\n\n");

    return { systemPrompt, userPrompt };
  },

  async callLLM(config, { systemPrompt, userPrompt }) {
    const endpoint = config.baseUrl.replace(/\/+$/, "") + "/chat/completions";
    const payload = {
      model: config.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    };

    const req = await Zotero.HTTP.request("POST", endpoint, {
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + config.apiKey
      },
      body: JSON.stringify(payload),
      timeout: 20000,
      responseType: "json",
      errorDelayMax: 0
    });

    let data = req.response;
    if (!data && req.responseText) {
      data = JSON.parse(req.responseText);
    }

    const content = data?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      throw new Error("Model response missing message content.");
    }

    return content;
  },

  parseDecision(raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    }
    catch (_err) {
      throw new Error("Model output is not valid JSON.");
    }

    if (!parsed || typeof parsed !== "object") {
      throw new Error("Decision must be an object.");
    }

    if (parsed.action !== "keep" && parsed.action !== "drop") {
      throw new Error("Decision.action must be keep or drop.");
    }

    if (typeof parsed.confidence !== "number" || parsed.confidence < 0 || parsed.confidence > 1) {
      throw new Error("Decision.confidence must be between 0 and 1.");
    }

    if (typeof parsed.reason !== "string" || !parsed.reason) {
      throw new Error("Decision.reason must be a non-empty string.");
    }

    if (!Array.isArray(parsed.matchedRules)) {
      parsed.matchedRules = [];
    }

    if (!Array.isArray(parsed.riskFlags)) {
      parsed.riskFlags = [];
    }

    return {
      action: parsed.action,
      confidence: parsed.confidence,
      reason: parsed.reason,
      matchedRules: parsed.matchedRules.map(String),
      riskFlags: parsed.riskFlags.map(String)
    };
  },

  async applyDecision(item, decision, config) {
    item.addTag("rss/llm-filtered");
    if (decision.action === "drop") {
      item.addTag("rss/llm-drop");
      item.removeTag("rss/llm-keep");
      await item.saveTx();
      if (decision.confidence >= config.minConfidenceDrop && typeof item.toggleRead === "function") {
        await item.toggleRead(true);
      }
    }
    else {
      item.addTag("rss/llm-keep");
      item.removeTag("rss/llm-drop");
      await item.saveTx();
    }

    if (decision.status === "fallback") {
      item.addTag("rss/llm-error");
      await item.saveTx();
    }
    else {
      item.removeTag("rss/llm-error");
      await item.saveTx();
    }
  },

  async appendDecisionLog(item, decision) {
    let log = [];
    try {
      const current = Zotero.Prefs.get(this.PREFS.decisionLog, true) || "[]";
      const parsed = JSON.parse(current);
      log = Array.isArray(parsed) ? parsed : [];
    }
    catch (_err) {
      log = [];
    }

    log.push({
      timestamp: new Date().toISOString(),
      itemID: item.id,
      title: this.safeField(item, "title"),
      action: decision.action,
      confidence: decision.confidence,
      reason: decision.reason,
      status: decision.status
    });

    if (log.length > 300) {
      log = log.slice(log.length - 300);
    }

    Zotero.Prefs.set(this.PREFS.decisionLog, JSON.stringify(log), true);
  },

  safeField(item, field) {
    try {
      return item.getField(field) || "";
    }
    catch (_err) {
      return "";
    }
  },

  lines(value) {
    return String(value)
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
  },

  toNumber(value, fallback) {
    const n = Number(value);
    if (Number.isFinite(n)) {
      if (n < 0) return 0;
      if (n > 1) return 1;
      return n;
    }
    return fallback;
  }
};
