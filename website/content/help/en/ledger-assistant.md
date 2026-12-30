---
title: What Ledger Assistant Can and Cannot Do
summary: Query spending, records, budgets, annual totals, settlement, assets, and plans in plain language on desktop and mobile web. Strictly read-only.
category: Ledger Assistant
publishedAt: 2026-12-16
updatedAt: 2026-12-29
status: published
author: PayNote
---

## Where to Open It

Once inside a ledger:

- **Desktop web**: Click the floating **"Ask"** button at the bottom-right to open the assistant panel for the current ledger.
- **Mobile web (H5)**: Tap **"Assistant"** in the top-right header of the 5 main tabs (Records, Overview, Budgets, Plans, Family Assets) to open the full-screen assistant. If a reply is still generating in the background, a small indicator dot appears on the button.

Ledger list, Add Record, Mine, and Login pages do not show the assistant entry. The WeChat Mini Program does not support Ledger Assistant yet. Queries always stay scoped to the active ledger, and desktop and mobile web share the same conversation history and preferences for that ledger.

## What You Can and Cannot Ask

Use Ledger Assistant to check summaries, records, budgets, annual figures, settlement suggestions, family assets, and plans—for example, how much you spent on dining this month, who owes whom, what your net worth is, or which plans remain open. Empty conversations offer quick sample prompts on both desktop and mobile.

The assistant **cannot** add, edit, or delete records or budgets. Out-of-scope or write requests are politely declined. Numbers come directly from your ledger APIs; always verify against the page figures as the source of truth. Breakdown charts use the same color palette as Overview and Budgets.

## Tips for Smooth Use

- Responses show a querying state and then stream incrementally. You can stop generation anytime while keeping what has already appeared.
- Start a new conversation while another is still replying without blocking either one; on mobile web, navigating back to check records lets the answer finish in the background.
- View past threads grouped by Today, Yesterday, Last 7 Days, and Last 30 Days (left sidebar on desktop, top "History" drawer on mobile web; long-press a row on mobile to delete with confirmation).
- Customize response style (Concise vs. Detailed), metric focus (Total Spending vs. Total Expense), and notes per ledger in Preferences.

Your remaining daily smart-feature quota is visible inside the assistant. Valid questions count toward the shared daily quota (alongside batch parsing, smart entry, and annual narrative); checking quota or managing history and preferences does not.

You can ask about "last month", "last year", "recent months" (defaults to the last 3 calendar months including the current month), or "this week" (calculated as the last 7 days, stated clearly in the reply). Category and Four Money Bucket queries render pie charts beside the text; recent monthly totals and member net balances render bar charts.

For a full calendar-year breakdown and insights, use [Annual Review](/en/help/yearly-review) on desktop, or check [Features: Ledger Assistant](/en/features#assistant).
