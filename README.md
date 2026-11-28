<!-- make.fun-run-meta -->
# The Kitchen Table — household ledger

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/vantawhiteout/mf-best-household-budget-site-20261126-1457/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/vantawhiteout/mf-best-household-budget-site-20261126-1457/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

A static household budget site for the Marlowe household's November 2026 books. Five
linked pages, all working from local files with no network requests:

- **Overview** — money in, money out, room left in the plan, amounts set aside, spending
  bars against the plan, one concrete recommendation, bills due and the last five entries.
- **The monthly plan** — editable plan amounts for eight categories; every change
  recalculates the dashboard and the room column.
- **Every entry** — 42 November transactions, search and category filters, an add-entry
  form and a control to show the whole month.
- **Bills & jars** — December bills with a paid toggle, four savings jars with progress
  rings and a $25 top-up each.
- **The routine** — what happens on the 1st, the 15th and the 28th, with the household's
  actual amounts.

Edits are kept in `localStorage` under a key containing the month; the shipped figures in
`app/data.js` are the same source for every page.

## Run it

```sh
node serve.ts          # http://localhost:8080 — preview only
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts   # copies app/ + screenshots/, writes dossier.json
```

`app/index.html` is the site: plain HTML, CSS and classic scripts with no build step.
`main.ts` only hands it in. `vendor/makefun-frontend.ts` is the kit's unchanged library.

The four PNGs in `screenshots/` are real Chrome renders of the site at 1280×800 and
390×844. Sizes and image caps were checked before the hand-in.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vantawhiteout&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
