// The five pages of the ledger. Each returns markup from the same figures; state only
// holds this browser's edits (plan amounts, added entries, paid bills, jar top-ups).
(function () {
  const K = (window.Kitchen = window.Kitchen || {});
  const H = () => window.Household;

  function head(eyebrow, title, lede, state) {
    return (
      '<div class="page-head"><div class="eyebrow">' + eyebrow + '</div><h1>' + title + '</h1>' +
      '<p class="lede">' + lede + '</p>' +
      (state.flash ? '<p class="flash">' + K.escape(state.flash) + '</p>' : '') +
      '</div>'
    );
  }

  function billRow(bill, paid) {
    return (
      '<li><span>' + K.escape(bill.name) +
      '<span class="sub">' + bill.due + ' · ' + (bill.autopay ? 'autopay' : 'pay by hand') + '</span></span>' +
      '<span class="row-actions"><span class="amount">' + K.money(bill.amount) + '</span>' +
      '<span class="chip ' + (paid ? 'paid' : bill.autopay ? 'auto' : 'due') + '">' + (paid ? 'paid' : bill.autopay ? 'set' : 'manual') + '</span></span></li>'
    );
  }

  K.viewOverview = function (state) {
    const cats = H().categories;
    const income = K.incomeTotal();
    const planned = K.total(state, (c) => K.plan(state, c.id));
    const spent = K.total(state, (c) => K.spent(state, c.id));
    const left = planned - spent;
    const jars = K.jarMonthly();

    const over = cats
      .map((c) => ({ name: c.name, diff: K.spent(state, c.id) - K.plan(state, c.id) }))
      .filter((x) => x.diff > 0.005)
      .sort((a, b) => b.diff - a.diff);
    const room = cats
      .map((c) => ({ name: c.name, free: K.plan(state, c.id) - K.spent(state, c.id) }))
      .filter((x) => x.free > 0.005)
      .sort((a, b) => b.free - a.free);
    const overSum = over.reduce((s, x) => s + x.diff, 0);
    const move = Math.min(over.length ? over[0].diff : 0, room.slice(0, 2).reduce((s, x) => s + x.free, 0));

    const chart = cats
      .map((c) => {
        const plan = K.plan(state, c.id);
        const used = K.spent(state, c.id);
        const diff = used - plan;
        return (
          '<div class="bar-row"><span class="bar-name" title="' + K.escape(c.name) + '">' + K.escape(c.short) + '</span>' +
          K.measureBar(used, plan, c.color) +
          '<span class="bar-val"><b>' + K.roundMoney(used) + '</b>' +
          (diff > 0.005 ? '<span class="over">+' + K.roundMoney(diff) + '</span>' : 'of ' + K.roundMoney(plan)) +
          '</span></div>'
        );
      })
      .join('');

    const advice = over.length
      ? '<p class="big">' + K.escape(over[0].name) + ' is ' + K.money(over[0].diff) + ' over plan.</p>' +
        '<p>' + over.length + ' categories are over by ' + K.money(overSum) + ' together. ' +
        (room.length ? K.escape(room[0].name) + ' still has ' + K.money(room[0].free) +
          (room.length > 1 ? ' and ' + K.escape(room[1].name) + ' has ' + K.money(room[1].free) : '') + '. ' : '') +
        (move > 0 ? 'Move ' + K.money(move) + ' across and the month closes level.' : 'Trim the rest before the books close.') +
        '</p>'
      : '<p class="big">Nothing is over plan.</p><p>' + K.money(left) + ' is still available with ' +
        (H().meta.days - H().meta.day) + ' days to go.</p>';

    const unassigned = income - planned - jars;
    const jobsLine = '<p class="ledger-line">Income ' + K.money(income) + ' − plan ' + K.money(planned) +
      ' − jars ' + K.money(jars) + ' = <b>' + K.money(unassigned) + '</b> with no job yet</p>';

    const recent = K.allEntries(state)
      .slice(0, 5)
      .map(
        (e) =>
          '<li><span>Nov ' + e.d + '<span class="sub">' + K.escape(e.merchant) + '</span></span>' +
          '<span class="row-actions"><span class="chip">' + K.escape(K.categoryName(e.category)) + '</span>' +
          '<span class="amount">' + K.money(e.amount) + '</span></span></li>'
      )
      .join('');

    return (
      head('Monthly ledger · ' + H().meta.stamp, 'Where we stand',
        'Day 28 of 30. Two days to move money before November closes.', state) +
      '<div class="stats">' +
      '<div class="stat"><span class="stat-label">Money in</span><span class="stat-num">' + K.money(income) + '</span><span class="stat-note">3 deposits</span></div>' +
      '<div class="stat coral"><span class="stat-label">Money out</span><span class="stat-num">' + K.money(spent) + '</span><span class="stat-note">' + (H().entries.length + state.added.length) + ' entries this month</span></div>' +
      '<div class="stat ochre"><span class="stat-label">Left in plan</span><span class="stat-num">' + K.money(left) + '</span><span class="stat-note">of ' + K.money(planned) + ' planned</span></div>' +
      '<div class="stat blue"><span class="stat-label">Into jars</span><span class="stat-num">' + K.money(jars) + '</span><span class="stat-note">' + Math.round((jars / income) * 100) + '% of income</span></div>' +
      '</div>' +
      '<div class="grid-2">' +
      '<section class="panel"><div class="panel-head"><h2>Spending against the plan</h2><span class="panel-sub">black tick = planned</span></div>' + chart + '</section>' +
      '<section><div class="advice"><h2>One thing to do today</h2>' + advice + jobsLine + '</div>' +
      '<section class="panel"><div class="panel-head"><h2>Next bills</h2><span class="panel-sub">before 10 Dec</span></div>' +
      '<ul class="plain-list">' + H().bills.map((b) => billRow(b, !!state.paidBills[b.name])).join('') + '</ul></section></section>' +
      '</div>' +
      '<section class="panel"><div class="panel-head"><h2>Last five entries</h2><a class="panel-sub" href="#/transactions">See all →</a></div>' +
      '<ul class="plain-list">' + recent + '</ul></section>'
    );
  };

  K.viewBudget = function (state) {
    const planned = K.total(state, (c) => K.plan(state, c.id));
    const spent = K.total(state, (c) => K.spent(state, c.id));
    const overCount = H().categories.filter((c) => K.spent(state, c.id) > K.plan(state, c.id)).length;

    const rows = H().categories
      .map((c) => {
        const plan = K.plan(state, c.id);
        const used = K.spent(state, c.id);
        const diff = used - plan;
        return (
          '<tr><td data-label="Category"><span class="chip" style="border-color:' + c.color + ';color:' + c.color + '">' +
          K.escape(c.name) + '</span></td>' +
          '<td class="num" data-label="Plan"><input class="plan-input" type="number" min="0" step="10" value="' + plan + '" data-plan="' + c.id + '" aria-label="Plan for ' + K.escape(c.name) + '"></td>' +
          '<td class="num" data-label="Spent">' + K.money(used) + '</td>' +
          '<td class="cell-bar" data-label="Progress">' + K.measureBar(used, plan, c.color) + '</td>' +
          '<td class="num" data-label="Room"><span class="' + (diff > 0.005 ? 'over' : '') + '">' +
          (diff > 0.005 ? '+' + K.money(diff) + ' over' : diff < -0.005 ? K.money(-diff) + ' left' : 'on plan') + '</span></td></tr>'
        );
      })
      .join('');

    const jarRows = H().jars
      .map((j) => {
        const saved = j.saved + (state.jars[j.name] || 0);
        return (
          '<div class="jar-row">' + K.progress(saved, j.target, j.color) +
          '<span><span class="jar-name">' + K.escape(j.name) + '</span><span class="jar-sub">' +
          K.money(saved) + ' of ' + K.money(j.target) + ' · ' + K.money(j.monthly) + ' a month</span></span></div>'
        );
      })
      .join('');

    return (
      head('Monthly ledger · ' + H().meta.stamp, 'The monthly plan',
        'Change a plan number and the dashboard, the room left and the totals follow. Edits stay in this browser.', state) +
      '<div class="strip"><div>Planned<b>' + K.money(planned) + '</b></div><div>Spent<b>' + K.money(spent) + '</b></div>' +
      '<div>Room left<b>' + K.money(planned - spent) + '</b></div><div>Categories over<b>' + overCount + ' of 8</b></div>' +
      '<button class="btn quiet" data-action="reset-plan">Reset to opening plan</button></div>' +
      '<section class="panel"><div class="panel-head"><h2>Where the month goes</h2><span class="panel-sub">the tick shows the plan</span></div>' +
      '<table><thead><tr><th>Category</th><th class="num">Plan $</th><th class="num">Spent</th><th>Progress</th><th class="num">Room</th></tr></thead><tbody>' +
      rows + '</tbody></table></section>' +
      '<section class="panel" style="margin-top:16px"><div class="panel-head"><h2>Already set aside</h2><span class="panel-sub">' + K.money(K.jarMonthly()) + ' this month</span></div>' + jarRows + '</section>'
    );
  };

  K.viewTransactions = function (state) {
    const all = K.allEntries(state);
    // A search or a category filter looks through the whole month, not just the
    // first twelve rows; without one the ledger opens on the recent entries.
    const narrowed = !!state.query || state.filter !== 'all';
    const visible = state.showAll || narrowed ? all : all.slice(0, 12);
    const options = H().categories
      .map((c) => '<option value="' + c.id + '">' + K.escape(c.name) + '</option>')
      .join('');
    const rows = visible
      .map(
        (e) =>
          '<tr data-search="' + K.escape((e.merchant + ' ' + K.categoryName(e.category)).toLowerCase()) + '" data-cat="' + e.category + '">' +
          '<td data-label="Date">Nov ' + e.d + '</td>' +
          '<td data-label="Merchant">' + K.escape(e.merchant) + '</td>' +
          '<td data-label="Category"><span class="chip">' + K.escape(K.categoryName(e.category)) + '</span></td>' +
          '<td class="num" data-label="Amount"><span class="amount">' + K.money(e.amount) + '</span></td>' +
          '<td class="num" data-label="Remove">' + (e.addedIndex >= 0 ? '<button class="btn quiet" data-remove="' + e.addedIndex + '">remove</button>' : '') + '</td></tr>'
      )
      .join('');

    return (
      head('Monthly ledger · ' + H().meta.stamp, 'Every entry',
        all.length + ' entries in November. Search, filter by category, or add what you just spent.', state) +
      '<section class="panel"><div class="controls">' +
      '<input id="ledger-search" type="search" placeholder="Search merchant or category" value="' + K.escape(state.queryText || state.query) + '" aria-label="Search entries">' +
      ['all'].concat(H().categories.map((c) => c.id))
        .map((id) => '<button class="filter-chip' + (state.filter === id ? ' on' : '') + '" data-filter="' + id + '">' +
          (id === 'all' ? 'All' : K.escape(H().categories.find((c) => c.id === id).short)) + '</button>')
        .join('') +
      '<button class="btn quiet" data-action="toggle-all">' + (state.showAll ? 'Show first 12' : 'Show all ' + all.length) + '</button>' +
      '</div>' +
      '<form class="add-form" id="add-form">' +
      '<label>Day<input type="number" name="day" min="1" max="30" value="28" required></label>' +
      '<label>Merchant<input type="text" name="merchant" maxlength="48" placeholder="Corner shop" required></label>' +
      '<label>Category<select name="category">' + options + '</select></label>' +
      '<label>Amount $<input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" required></label>' +
      '<button class="btn" type="submit">Add entry</button></form>' +
      '<table><thead><tr><th>Date</th><th>Merchant</th><th>Category</th><th class="num">Amount</th><th class="num"></th></tr></thead>' +
      '<tbody id="ledger-body">' + rows + '</tbody></table></section>'
    );
  };

  K.viewBills = function (state) {
    const rows = H().bills
      .map((b) => {
        const paid = !!state.paidBills[b.name];
        return (
          '<div class="jar-row"><span class="chip ' + (paid ? 'paid' : b.autopay ? 'auto' : 'due') + '">' + b.due + '</span>' +
          '<span><span class="jar-name">' + K.escape(b.name) + '</span><span class="jar-sub">' +
          (b.autopay ? 'autopay is on' : 'needs a manual payment') + '</span></span>' +
          '<span class="jar-side"><span class="amount">' + K.money(b.amount) + '</span> ' +
          '<button class="btn quiet" data-pay="' + K.escape(b.name) + '">' + (paid ? 'Undo paid' : 'Mark paid') + '</button></span></div>'
        );
      })
      .join('');
    const due = H().bills.reduce((s, b) => s + (state.paidBills[b.name] ? 0 : b.amount), 0);
    const jarRows = H().jars
      .map((j) => {
        const saved = j.saved + (state.jars[j.name] || 0);
        return (
          '<div class="jar-row">' + K.progress(saved, j.target, j.color) +
          '<span><span class="jar-name">' + K.escape(j.name) + '</span><span class="jar-sub">' +
          K.money(saved) + ' of ' + K.money(j.target) + ' · ' + K.money(j.monthly) + ' a month</span></span>' +
          '<span class="jar-side"><button class="btn quiet" data-topup="' + K.escape(j.name) + '">Add $25</button></span></div>'
        );
      })
      .join('');

    return (
      head('Monthly ledger · ' + H().meta.stamp, 'Bills & jars',
        'What is due in the first ten days of December, and what is already put away.', state) +
      '<div class="grid-2">' +
      '<section class="panel"><div class="panel-head"><h2>Due next</h2><span class="panel-sub">' + K.money(due) + ' still to pay</span></div>' + rows + '</section>' +
      '<section class="panel"><div class="panel-head"><h2>Savings jars</h2><span class="panel-sub">' + K.money(K.jarSaved(state)) + ' put away</span></div>' + jarRows + '</section>' +
      '</div><section class="panel"><div class="panel-head"><h2>When the jars fill</h2></div>' +
      '<p class="lede">Property tax is the one that catches people out: ' + K.money(2400) + ' a year, or ' +
      K.money(200) + ' a month set aside in advance. At ' + K.money(500) + ' a month this jar is ahead of the curve. ' +
      'The emergency fund needs ' + K.money(6000 - (H().jars[0].saved + (state.jars['Emergency fund'] || 0))) + ' more to reach its target.</p></section>'
    );
  };

  K.viewRoutine = function (state) {
    return (
      head('How this household works', 'The routine',
        'Three moments in the month, written down so nobody has to remember them.', state) +
      '<div class="routine-grid">' +
      '<section class="panel"><span class="step-no">01 / THE 1ST</span><h2>Payday, before spending</h2>' +
      '<p>Ana\'s ' + K.money(3180) + ' lands on the 1st. Rent, ' + K.money(1850) + ', leaves first. ' +
      'The jars take ' + K.money(K.jarMonthly()) + ' across the two paychecks.</p>' +
      '<ul><li>Rent &amp; utilities — ' + K.money(2150) + '</li><li>Childcare — ' + K.money(610) + '</li>' +
      '<li>Jars — ' + K.money(K.jarMonthly()) + '</li></ul></section>' +
      '<section class="panel"><span class="step-no">02 / THE 15TH</span><h2>Halfway check</h2>' +
      '<p>Ben\'s ' + K.money(3000) + ' lands on the 15th. Open <a href="#/budget">the plan</a> and read the room column, ' +
      'not the bank balance: a big balance with a thin room column is money already promised.</p>' +
      '<ul><li>Groceries had ' + K.money(780) + ' for the month and ran over.</li>' +
      '<li>Health still had room; that is where an overrun gets paid from.</li></ul></section>' +
      '<section class="panel"><span class="step-no">03 / THE 28TH</span><h2>Before the books close</h2>' +
      '<p>Add every receipt in <a href="#/transactions">the ledger</a>. Check the four December bills in ' +
      '<a href="#/bills">Bills &amp; jars</a>. Whatever is left in a category stays there; it does not become ' +
      'permission to spend on the last day.</p><ul><li>Mark bills paid as they leave.</li>' +
      '<li>Write the next month\'s plan from what actually happened, not what was hoped for.</li></ul></section>' +
      '</div>'
    );
  };
})();
