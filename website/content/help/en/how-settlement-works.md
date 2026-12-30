---
title: "How Settlement Suggestions Work: Income-Based Splitting Explained"
summary: Shared family expenses are split by effective income. Walk through clear examples of "All", paying on behalf of someone, and partial-member splits.
category: Settlement
publishedAt: 2026-12-01
updatedAt: 2026-12-19
status: published
author: PayNote
---

## Reading the Settlement Lines

The settlement suggestion at the bottom of Overview refreshes whenever you click Search:

- **No split needed**: Only one member with no transfer balance.
- **Settled—no transfer needed**: All members are balanced under current rules.
- **Member A → Member B: ¥N**: Member A transfers ¥N to Member B. With three or more members, each required transfer is listed on its own line.

Reimbursement status does not change whether an expense participates in settlement—it always uses the recorded amount.

## How the Split Is Calculated

1. **Effective Income**: Each member's income minus active rule deductions (floored at 0). If everyone's effective income is 0, shared costs split equally across current members.
2. **"All" expenses**: Summed and distributed proportionally by effective income.
3. **Single-member expenses**: Charged 100% to that owner regardless of who paid.
4. **Multi-member expenses**: Split only among the checked members (multiple entries for the same subset are summed before splitting).

Two rule types can be configured by the owner on desktop: **Quantity × Unit Price** (e.g., travel days × daily rate) or **Category Deduction** (e.g., deducting social security from income). Without rules and with equal incomes, two members split 1:1.

## Short Examples

Members A and B with equal effective income:

- A pays ¥200 for dinner (Belongs To: **All**) → each owes ¥100 → `B → A: ¥100.00`.
- A buys ¥300 of clothes for B (Belongs To: **B**) → full ¥300 counts toward B.

Members A, B, and C with equal effective income:

- A pays ¥300 (Belongs To: **All**) → each owes ¥100 → `B → A: ¥100.00` and `C → A: ¥100.00`.
- A and B have a ¥200 meal paid by A (Belongs To: **A, B**) → C pays nothing → `B → A: ¥100.00`.

Rule example: B earns ¥10,000 with a rule deducting ¥1,000 of social security, so B's effective income is ¥9,000. If A has a 10-day × ¥200 deduction rule, A's effective income drops by ¥2,000, shifting a larger share of shared costs to B.

## Troubleshooting Unexpected Numbers

Verify that you selected the right date range and clicked Search, check whether any shared entry was assigned to an individual instead of "All", and confirm that quantity-rule numbers are entered for the right year. You can also temporarily disable rules to verify equal splitting on a single shared entry.

Multi-year ranges calculate each calendar year with its own income and rules, then sum net balances per person. Former members who still have non-"All" expenses in the selected period remain visible in settlement.

On desktop Overview, the stacked Ownership Breakdown chart shows how entries were originally tagged ("All", A, B, or subsets)—not post-split shares. Always rely on the settlement lines for final transfers.

Return to [Features: Overview & Settlement](/en/features#overview), or read [Couple Expense Tracking](/en/help/couple-budget).
