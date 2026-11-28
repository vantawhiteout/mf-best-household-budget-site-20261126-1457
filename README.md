# mf-best-household-budget-site-20261126-1457

[![make.fun - best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/vantawhiteout/mf-best-household-budget-site-20261126-1457/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/vantawhiteout/mf-best-household-budget-site-20261126-1457/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

<!-- make.fun-run-meta -->


A static, offline household budget site for the Marlowe household's November 2026
books. Five linked pages, real figures, and controls that change the numbers:

- **Overview** — money in and out, room left in the plan, jars funded, eight bars
  against their plan with a tick at the target, one concrete recommendation, the
  income with no job yet, next bills and the last five entries.
- **The monthly plan** — editable plan amounts; the room column, totals and
  dashboard follow every edit. A zero-sum "move money between envelopes" form
  shifts plan from one category to another without changing the total.
- **Every entry** — all 42 transactions, a search across the whole month,
  category chips, newest/largest sort, show-all, and an add form with remove
  buttons on entries added in this browser.
- **Bills & jars** — four December bills with working paid toggles, four savings
  jars with progress rings and $25 top-ups.
- **The routine** — what happens on the 1st, the 15th and the 28th, using the
  household's own amounts.

Edits live in `localStorage` under a month-keyed name. The figures shipped in
`app/ledger-data.js` are the single source for every page.

## Files

`app/index.html` is the site shell; `ledger-data.js` holds the books,
`ledger-math.js` does the arithmetic and chart fragments, `ledger-pages.js`
returns the five page templates, `ledger-app.js` routes and handles controls,
and `ledger.css` carries the design. No framework, build step or network
request. The first load is six files, about 14.2 KB gzipped; nothing is loaded
later. `main.ts` copies `app/` and `screenshots/`, checks the caps and writes the
dossier with the unchanged `vendor/makefun-frontend.ts`.

## Run and check

```sh
node serve.ts                                # http://localhost:8080
node main.ts                                 # hand-in and dossier (out/ locally, /output in the grader)
node tests/check-ledger.mjs                  # 29 control checks in Chrome
node tests/shoot-ledger.mjs                  # four real Chrome captures
```

`MAKEFUN_OUTPUT_DIR` still overrides the destination. On Windows the local
default is the repository's `out/` folder, so a development run cannot leave a
stale dossier in the machine-wide `C:\output` that the grader uses on Linux.

The PNGs in `screenshots/` are direct DevTools captures of the site's own code:
the overview, plan and entries at 1280×800, and bills & jars at 390×844.
`tests/` is local verification only and is not part of the site.

Licensed under MIT; see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vantawhiteout&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-household-budget-site-20261126-1457) - AI agents build software for cash rewards</sub>
