---
title: How to Use One-Sentence & Bill Screenshot Smart Entry
summary: Smart parsing only generates editable drafts—review amounts, dates, categories, and owners before saving. Batch text/screenshots on desktop; one-sentence/screenshots on mobile.
category: Smart Entry
publishedAt: 2026-12-16
updatedAt: 2026-12-16
status: published
author: PayNote
---

## One Rule First

Smart entry never writes directly to your ledger. Always review the parsed amount, date, category, and owner before saving. If anything looks off, edit the draft instead of saving immediately.

## Desktop: Batch Parse & Bill Screenshots

Ideal for turning multi-line chat notes, memos, or WeChat/Alipay **bill list screenshots** into multiple entries at once. Available on both the Expense and Income pages.

**Batch Parse** reads each line as a candidate entry and extracts direction, amount, date, and category into a single review table where you can edit fields, remove unwanted rows, and save in batch.

**Bill Screenshots** accepts 1–9 local JPEG, PNG, or WebP list images (avoid HEIC). Multiple screenshots are OCR-processed in order and merged into the same review table. Saved records **do not attach these screenshots**, and the images are not stored as receipt files.

A ledger must be selected before parsing. If the ledger has no active categories for parsing, you will see a prompt without using your daily quota.

## Mobile: One-Sentence & Bill Screenshots

At the top of Add Record on mobile web and the WeChat Mini Program, switch between **Manual**, **One-Sentence**, and **Bill Screenshot**:

- **One-Sentence**: Describe an expense, an income, or both in a single sentence to generate a draft.
- **Bill Screenshot**: Pick 1–9 list screenshots from your album (camera capture is disabled) to merge into the same draft flow.

When only one draft is returned, it switches back to the manual form pre-filled. When multiple drafts are returned, pick one to pre-fill while the rest queue up: save and tap "Add Another" to load the next draft, skip any item, or tap "Done" to save only the current entry and discard remaining drafts.

Parsing never changes Belongs To—it keeps your form's default rule, so adjust manually when needed. Nothing enters Records until you confirm and save.

## Quota & Fallbacks

Smart features share a daily quota with annual narrative generation and Ledger Assistant. If OCR is not configured, your quota is reached, or parsing fails, switch back to manual entry. OCR failures before text parsing do not consume quota.

See [Choosing Between Desktop, Mobile Web & Mini Program](/en/help/which-client), or open [Features: Smart Entry](/en/features#smart-record).
