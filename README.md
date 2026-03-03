# Zotero RSS LLM Filter

A working Zotero 7 plugin package plus a testable filtering core.

## Repository layout

- `plugin/`: installable Zotero plugin source (`manifest.json`, `bootstrap.js`, runtime code)
- `src/`: standalone filtering modules for testing and reuse
- `test/`: Node tests for policy, prompt builder, and decision engine
- `scripts/build-xpi.mjs`: builds `.xpi` package

## Build and test

```bash
npm test
npm run lint
npm run build:xpi
```

Build output:
- `dist/rss-llm-filter-0.1.0.xpi`

## Install in Zotero

1. In Zotero: `Tools -> Plugins`
2. Click gear icon -> `Install Plugin From File...`
3. Choose `dist/rss-llm-filter-0.1.0.xpi`
4. Restart Zotero if prompted

## How to use in Zotero

After install, open:
- `Tools -> Plugins -> RSS LLM Filter`
- Configure all settings in the plugin preference pane
- Optional quick actions:
  - `Tools -> RSS LLM Filter: Open Plugin Preferences`
  - `Tools -> RSS LLM Filter: Test API Connection`
  - `Tools -> RSS LLM Filter: Filter Selected RSS Items`

Workflow:
1. Configure API key, base URL, model, strictness, and criteria/examples in plugin preferences.
2. In an RSS feed, select one or more feed items.
3. Run `Filter Selected RSS Items`.
4. Plugin tags items as `rss/llm-keep`, `rss/llm-drop`, `rss/llm-filtered`.
5. High-confidence drops are marked as read.

## Prompt policy methods implemented

- Keep criteria: one rule per line
- Drop criteria: one rule per line
- Hard rules:
  - always keep keywords
  - always drop keywords
  - always keep sources
  - always drop sources
- Few-shot examples: JSON array with `title`, `abstract`, `label`, `note`
- Strictness: `conservative | balanced | aggressive`

## Notes

- Plugin is local-first; no backend required.
- Users provide and pay for their own API key.
- Decision logs are stored in plugin prefs (`extensions.rss-llm-filter.decisionLog`).
