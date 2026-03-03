# Zotero Integration Notes (v1)

This repository provides a filtering core. Hook it into your Zotero plugin with these adapters:

## 1) `itemGateway`

Implement methods using Zotero APIs:
- `listUnprocessedItems()`: fetch RSS items not yet labeled by this plugin.
- `markKeep(itemId, reason)`: add tag `rss/keep`, optionally note reason.
- `markDrop(itemId, reason)`: add tag `rss/drop` and either move/hide item.
- `markError(itemId, reason)`: add tag `rss/error`.

## 2) `policyProvider`

Load user policy from plugin preferences or a local JSON file.

Recommended persisted fields:
- keepCriteria
- dropCriteria
- hardRules
- examples
- strictness
- model/baseUrl/provider
- minConfidenceToDrop

## 3) `decisionLogger`

Persist decision records for:
- user review and undo,
- prompt tuning,
- debugging malformed outputs.

## 4) Suggested default behavior

- First launch: run in safe mode (tag-only, no hide/move).
- Enable hide/move only after user confirms quality.
- Keep `failOpen=true` by default to prevent accidental loss.
