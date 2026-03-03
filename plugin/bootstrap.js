var RSSLlmFilter;

function log(msg) {
  Zotero.debug("RSS LLM Filter: " + msg);
}

function install() {
  log("Installed");
}

async function startup({ id, version, rootURI }) {
  log("Starting");
  Zotero.PreferencePanes.register({
    pluginID: id,
    id: "rss-llm-filter-preferences",
    src: rootURI + "preferences.xhtml",
    scripts: [rootURI + "preferences.js"]
  });
  Services.scriptloader.loadSubScript(rootURI + "content/rss-llm-filter.js");
  RSSLlmFilter.init({ id, version, rootURI });
  RSSLlmFilter.addToAllWindows();
  await RSSLlmFilter.main();
}

function onMainWindowLoad({ window }) {
  RSSLlmFilter.addToWindow(window);
}

function onMainWindowUnload({ window }) {
  RSSLlmFilter.removeFromWindow(window);
}

function shutdown() {
  log("Shutting down");
  RSSLlmFilter.removeFromAllWindows();
  RSSLlmFilter = undefined;
}

function uninstall() {
  log("Uninstalled");
}
