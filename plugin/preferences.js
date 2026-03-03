var RSSLlmFilter_Preferences = {
  PREFS: {
    examples: "extensions.rss-llm-filter.examples",
    decisionLog: "extensions.rss-llm-filter.decisionLog"
  },

  init() {
    this.bind("rss-llm-filter-pref-validateExamples", () => this.validateExamples());
    this.bind("rss-llm-filter-pref-resetExamples", () => this.resetExamplesTemplate());
    this.bind("rss-llm-filter-pref-clearDecisionLog", () => this.clearDecisionLog());
    this.bind("rss-llm-filter-pref-testConnection", () => this.invokeMenuCommand("rss-llm-filter-test"));
    this.bind("rss-llm-filter-pref-runSelection", () => this.invokeMenuCommand("rss-llm-filter-run"));
  },

  bind(id, fn) {
    const elem = document.getElementById(id);
    if (!elem) return;
    elem.addEventListener("command", fn);
  },

  validateExamples() {
    const raw = Zotero.Prefs.get(this.PREFS.examples, true) || "[]";
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error("Examples must be a JSON array.");
      }
      for (let i = 0; i < parsed.length; i += 1) {
        const row = parsed[i];
        if (!row || typeof row !== "object") {
          throw new Error(`examples[${i}] must be an object.`);
        }
        if (typeof row.title !== "string" || !row.title.trim()) {
          throw new Error(`examples[${i}].title must be a non-empty string.`);
        }
        if (row.abstract !== undefined && typeof row.abstract !== "string") {
          throw new Error(`examples[${i}].abstract must be a string if provided.`);
        }
        if (row.label !== "keep" && row.label !== "drop") {
          throw new Error(`examples[${i}].label must be 'keep' or 'drop'.`);
        }
      }
      Services.prompt.alert(window, "RSS LLM Filter", `Examples JSON is valid (${parsed.length} rows).`);
    }
    catch (err) {
      Services.prompt.alert(window, "RSS LLM Filter", "Invalid examples JSON: " + err.message);
    }
  },

  resetExamplesTemplate() {
    const template = [
      {
        title: "Robust Tool-Use Evaluation for Autonomous Agents",
        abstract: "Benchmark-based evaluation of agent tool-use reliability.",
        label: "keep",
        note: "Directly aligned with practical LLM systems interests."
      },
      {
        title: "Conference Call for Papers: Medical Imaging 2026",
        abstract: "Submission dates and venue details.",
        label: "drop",
        note: "Not research content, only announcement."
      }
    ];
    Zotero.Prefs.set(this.PREFS.examples, JSON.stringify(template, null, 2), true);
    Services.prompt.alert(window, "RSS LLM Filter", "Example template has been reset.");
  },

  clearDecisionLog() {
    Zotero.Prefs.set(this.PREFS.decisionLog, "[]", true);
    Services.prompt.alert(window, "RSS LLM Filter", "Decision log cleared.");
  },

  invokeMenuCommand(menuItemID) {
    const mainWindow = Zotero.getMainWindows().find((win) => !!win.ZoteroPane);
    const menuItem = mainWindow?.document?.getElementById(menuItemID);
    if (!menuItem) {
      Services.prompt.alert(
        window,
        "RSS LLM Filter",
        "Command is unavailable in current window. Open the Zotero Library window and try again."
      );
      return;
    }
    menuItem.doCommand();
  }
};
