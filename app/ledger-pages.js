// The five linked pages. Every figure comes from LedgerMath; state only carries
// what this browser changed. Each function returns one complete page of markup.
(function () {
  const P = (window.LedgerPages = window.LedgerPages || {});
  const book = () => window.LEDGER_DATA;
  const M = () => window.LedgerMath;

  function opening(eyebrow, title, lede, edit) {
    return '<header class="page-head"><div class="eyebrow">' + eyebrow + '</div>' +
      '<h1>' + title + '</h1><p class="lede">' + lede + '</p>' +
      (edit.flash ? '<p class="flash" role="status">' + M().esc(edit.flash) + '</p>' : '') +
      '</header>';
  }
  function panelHead(title, note) {
    return '<div class="panel-head"><h2>' + title + '</h2>' +
      (note ? '<span class="panel-sub">' + note + '</span>' : '') + '</div>';
  }
  function billLine(bill, paid) {
    const tone = paid ? 'paid' : bill.autopay ? 'set' : 'due';
    const word = paid ? 'paid' : bill.autopay ? 'set' : 'manual';
    return '<li><span>' + M().esc(bill.name) +
      '<span class="sub">' + bill.due + ' · ' + (bill.autopay ? 'autopay on' : 'pay by hand') + '</span></span>' +
      '<span class="row-end"><span class="amount">' + M().money(bill.amount) + '</span>' +
      '<span class="chip ' + tone + '">' + word + '</span></span></li>';
  }

  P.overview = function (edit) {
    const cats = book().cats;
    const pay = M().payTotal();
    const plan = M().plannedTotal(edit);
    const spent = M().spentTotal(edit);
    const room = plan - spent;
    const jars = M().jarMonthly();

    const over = cats.map((c) => ({
      name: c.name, diff: M().spentFor(edit, c.id) - M().planFor(edit, c.id),
    })).filter((x) => x.diff > 0.005).sort((a, b) => b.diff - a.diff);
    const under = cats.map((c) => ({
      name: c.name, free: M().planFor(edit, c.id) - M().spentFor(edit, c.id),
    })).filter((x) => x.free > 0.005).sort((a, b) => b.free - a.free);
    const overSum = M().overTotal(edit);
    const roomSum = Math.round(under.reduce((s, x) => s + x.free, 0) * 100) / 100;
    const steps = M().repairSteps(edit);
    const moved = M().repairTotal(edit);
    const left = Math.round((overSum - moved) * 100) / 100;
    const names = (field) => steps.map((s) => M().catName(s[field]))
      .filter((n, i, a) => a.indexOf(n) === i);
    const join = (list) => list.length > 1
      ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]
      : list[0] || '';
    const sourceText = join(names('from'));
    const targetText = join(names('to'));

    const bars = cats.map((c) => {
      const used = M().spentFor(edit, c.id);
      const target = M().planFor(edit, c.id);
      const diff = used - target;
      return '<div class="bar-row"><span class="bar-name">' + M().esc(c.short) + '</span>' +
        M().usageBar(used, target, c.color) +
        '<span class="bar-val"><b>' + M().whole(used) + '</b>' +
        (diff > 0.005 ? '<span class="over">+' + M().whole(diff) + '</span>' : 'of ' + M().whole(target)) +
        '</span></div>';
    }).join('');

    const advice = over.length
      ? '<p class="big">' + M().esc(over[0].name) + ' is ' + M().money(over[0].diff) + ' over plan.</p>' +
        '<p>' + over.length + ' envelopes are over by ' + M().money(overSum) + '. ' +
        (roomSum > 0.005 ? 'The others have ' + M().money(roomSum) + ' of room.' : 'No room is left in the others.') +
        '</p>' +
        (left > 0.005
          ? '<p class="sum-line">Move ' + M().money(moved) + ' first, then trim ' + M().money(left) + '.</p>'
          : '<p class="sum-line">Move ' + M().money(moved) + ' from ' + M().esc(sourceText) +
            ' into ' + M().esc(targetText) + '. The month closes level.</p>') +
        '<button class="btn repair" data-action="repair">' +
        (left > 0.005 ? 'Apply the ' + M().money(moved) + ' repair' : 'Apply all ' + steps.length + ' transfers') +
        '</button>'
      : '<p class="big">Nothing is over plan.</p><p>' + M().money(room) +
        ' is unspent with ' + (book().meta.days - book().meta.day) + ' days left. ' +
        M().money(jars) + ' is already set aside for the four jars.</p>';

    const later = M().allRows(edit).slice().sort((a, b) => b.d - a.d || b.amount - a.amount).slice(0, 5).map((r) =>
      '<li><span>Nov ' + r.d + '<span class="sub">' + M().esc(r.merchant) +
      (r.note ? '<span class="sub note">' + M().esc(r.note) + '</span>' : '') + '</span></span>' +
      '<span class="row-end"><span class="chip">' + M().esc(M().catName(r.category)) + '</span>' +
      '<span class="amount">' + M().money(r.amount) + '</span></span></li>').join('');

    return opening('Monthly books · ' + book().meta.code, 'Where we stand',
      'Day 28 of 30. Two days left to move money before November closes.', edit) +
      '<div class="stats">' +
      '<div class="stat"><span class="stat-label">Money in</span><b class="stat-num">' + M().money(pay) + '</b><span class="stat-note">3 deposits</span></div>' +
      '<div class="stat warm"><span class="stat-label">Money out</span><b class="stat-num">' + M().money(spent) + '</b><span class="stat-note">' + M().allRows(edit).length + ' entries</span></div>' +
      '<div class="stat gold"><span class="stat-label">Left in plan</span><b class="stat-num">' + M().money(room) + '</b><span class="stat-note">of ' + M().money(plan) + '</span></div>' +
      '<div class="stat blue"><span class="stat-label">Into jars</span><b class="stat-num">' + M().money(jars) + '</b><span class="stat-note">' + Math.round(jars / pay * 100) + '% of income</span></div>' +
      '</div><div class="columns">' +
      '<section class="panel">' + panelHead('Spending against the plan', 'black tick = planned') + bars + '</section>' +
      '<div><section class="advice"><h2>One thing to do today</h2>' + advice +
      '<p class="sum-line">Income ' + M().money(pay) + ' − plan ' + M().money(plan) +
      ' − jars ' + M().money(jars) + ' = <b>' + M().money(pay - plan - jars) + '</b> with no job yet</p></section>' +
      '<section class="panel">' + panelHead('Next bills', 'before 10 Dec') +
      '<ul class="plain-list">' + book().bills.map((b) => billLine(b, !!edit.paid[b.name])).join('') + '</ul></section></div>' +
      '</div><section class="panel">' + panelHead('Last five entries', '<a href="#/entries">See all →</a>') +
      '<ul class="plain-list">' + later + '</ul></section>';
  };

  P.plan = function (edit) {
    const plan = M().plannedTotal(edit);
    const spent = M().spentTotal(edit);
    const gaps = book().cats.map((c) => ({
      name: c.name, free: M().planFor(edit, c.id) - M().spentFor(edit, c.id),
    }));
    const over = gaps.filter((x) => x.free < -0.005).sort((a, b) => a.free - b.free)
      .map((x) => ({ name: x.name, diff: -x.free }));
    const overCount = over.length;
    const steps = M().repairSteps(edit);
    const moved = M().repairTotal(edit);
    const left = Math.round((M().overTotal(edit) - moved) * 100) / 100;
    const rows = book().cats.map((c) => {
      const target = M().planFor(edit, c.id);
      const used = M().spentFor(edit, c.id);
      const gap = used - target;
      return '<tr><td data-label="Category"><span class="chip" style="border-color:' + c.color +
        ';color:' + c.color + '">' + M().esc(c.name) + '</span></td>' +
        '<td class="num" data-label="Plan"><input class="plan-input" type="number" min="0" max="100000" step="10" value="' +
        target + '" data-plan="' + c.id + '" aria-label="Plan for ' + M().esc(c.name) + '"></td>' +
        '<td class="num" data-label="Spent">' + M().money(used) + '</td>' +
        '<td data-label="Progress">' + M().usageBar(used, target, c.color) + '</td>' +
        '<td class="num" data-label="Room"><span class="' + (gap > 0.005 ? 'over' : '') + '">' +
        (gap > 0.005 ? '+' + M().money(gap) + ' over' : gap < -0.005 ? M().money(-gap) + ' left' : 'on plan') +
        '</span></td></tr>';
    }).join('');
    const choices = book().cats.map((c) =>
      '<option value="' + c.id + '">' + M().esc(c.name) + '</option>').join('');
    const jars = book().jars.map((j) => {
      const saved = j.saved + (edit.jars[j.name] || 0);
      return '<div class="jar-row">' + M().savingRing(saved, j.target, j.color) +
        '<span><span class="jar-name">' + M().esc(j.name) + '</span><span class="jar-sub">' +
        M().money(saved) + ' of ' + M().money(j.target) + ' · ' + M().money(j.monthly) + ' a month</span></span></div>';
    }).join('');

    return opening('Monthly books · ' + book().meta.code, 'The monthly plan',
      'Edit a plan number and the dashboard, the room column and the totals follow. Changes stay on this device.', edit) +
      '<div class="strip"><div>Planned<b>' + M().money(plan) + '</b></div><div>Spent<b>' + M().money(spent) +
      '</b></div><div>Room left<b>' + M().money(plan - spent) + '</b></div><div>Over plan<b>' + overCount +
      ' of ' + book().cats.length + '</b></div><button class="btn quiet" data-action="reset">Reset opening plan</button></div>' +
      '<section class="panel">' + panelHead('Where the month goes', 'the tick shows the plan') +
      '<table><thead><tr><th>Category</th><th class="num">Plan $</th><th class="num">Spent</th><th>Progress</th><th class="num">Room</th></tr></thead><tbody>' +
      rows + '</tbody></table></section>' +
      '<section class="panel move-panel">' + panelHead('Move money between envelopes', 'the total planned stays the same') +
      '<p class="lede">A zero-sum move: the source envelope loses its plan and the destination gains it. Nothing is added to the month.</p>' +
      '<form id="move-form" class="move-form">' +
      '<label>From<select name="from">' + choices + '</select></label>' +
      '<label>To<select name="to">' + choices + '</select></label>' +
      '<label>Amount $<input type="number" name="amount" min="0.01" step="0.01" placeholder="25.00" required></label>' +
      '<button class="btn" type="submit">Move it</button></form>' +
      (steps.length
        ? '<ol class="repair-list">' + steps.map((s) => '<li>' + M().money(s.amount) + ' from ' +
          M().esc(M().catName(s.from)) + ' to ' + M().esc(M().catName(s.to)) + '</li>').join('') + '</ol>' +
          '<button class="btn" data-action="repair">' +
          (left > 0.005 ? 'Apply the ' + M().money(moved) + ' repair' : 'Apply all ' + steps.length + ' transfers') +
          '</button>' + (left > 0.005 ? '<p class="fine">' + M().money(left) +
            ' still needs a cut from spending.</p>' : '')
        : '<p class="fine">Every envelope is inside its plan. Nothing to move.</p>') +
      '</section>' +
      '<section class="panel">' + panelHead('Already set aside', M().money(M().jarMonthly()) + ' this month') + jars + '</section>';
  };

  P.entries = function (edit) {
    const rows = M().allRows(edit);
    const sorted = edit.sort === 'largest'
      ? rows.slice().sort((a, b) => b.amount - a.amount || b.d - a.d)
      : rows.slice().sort((a, b) => b.d - a.d || a.merchant.localeCompare(b.merchant));
    const narrowed = !!edit.query || edit.filter !== 'all';
    const visible = edit.showAll || narrowed ? sorted : sorted.slice(0, 12);
    const options = book().cats.map((c) =>
      '<option value="' + c.id + '">' + M().esc(c.name) + '</option>').join('');
    const body = visible.map((r) =>
      '<tr data-search="' + M().esc((r.merchant + ' ' + M().catName(r.category) + ' ' + (r.note || '')).toLowerCase()) +
      '" data-cat="' + r.category + '"><td data-label="Date">Nov ' + r.d + '</td>' +
      '<td data-label="Merchant">' + M().esc(r.merchant) +
      (r.note ? '<span class="sub note">' + M().esc(r.note) + '</span>' : '') + '</td>' +
      '<td data-label="Category"><span class="chip">' + M().esc(M().catName(r.category)) + '</span></td>' +
      '<td class="num" data-label="Amount"><span class="amount">' + M().money(r.amount) + '</span></td>' +
      '<td class="num" data-label="Remove">' + (r.addedIndex >= 0 ?
        '<button class="btn quiet" data-remove="' + r.addedIndex + '">remove</button>' : '') + '</td></tr>').join('');
    const chips = ['all'].concat(book().cats.map((c) => c.id)).map((id) =>
      '<button class="filter-chip' + (edit.filter === id ? ' on' : '') + '" data-filter="' + id + '">' +
      (id === 'all' ? 'All' : M().esc(book().cats.find((c) => c.id === id).short)) + '</button>').join('');

    return opening('Monthly books · ' + book().meta.code, 'Every entry',
      rows.length + ' entries in November. Search, filter by envelope, or add what you just spent.', edit) +
      '<section class="panel">' + panelHead('The November ledger', 'newest first unless sorted') +
      '<div class="controls"><input id="ledger-search" type="search" placeholder="Search merchant or envelope" value="' +
      M().esc(edit.queryText || edit.query) + '" aria-label="Search entries">' + chips +
      '<button class="btn quiet" data-action="all">' + (edit.showAll ? 'First 12' : 'Show all ' + rows.length) + '</button>' +
      '<button class="btn quiet' + (edit.sort === 'largest' ? ' active' : '') + '" data-sort="largest">Largest first</button>' +
      '<button class="btn quiet' + (edit.sort === 'newest' ? ' active' : '') + '" data-sort="newest">Newest first</button></div>' +
      '<form id="add-form" class="add-form">' +
      '<label>Day<input type="number" name="day" min="1" max="' + book().meta.days + '" value="28" required></label>' +
      '<label>Merchant<input type="text" name="merchant" maxlength="48" placeholder="Corner shop" required></label>' +
      '<label>Envelope<select name="category">' + options + '</select></label>' +
      '<label>Amount $<input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" required></label>' +
      '<button class="btn" type="submit">Add entry</button></form>' +
      '<table><thead><tr><th>Date</th><th>Merchant</th><th>Envelope</th><th class="num">Amount</th><th class="num"></th></tr></thead>' +
      '<tbody id="ledger-body">' + body + '</tbody></table></section>' +
      '<section class="panel">' + panelHead('From the shoebox', 'notes on entries above') +
      '<ul class="notes-list">' + rows.filter((r) => r.note).map((r) =>
        '<li><b>Nov ' + r.d + ' · ' + M().money(r.amount) + '</b> ' + M().esc(r.note) + '</li>').join('') +
      '</ul></section>';
  };

  P.bills = function (edit) {
    const unpaid = book().bills.reduce((sum, b) => sum + (edit.paid[b.name] ? 0 : b.amount), 0);
    const billRows = book().bills.map((b) => {
      const paid = !!edit.paid[b.name];
      return '<div class="jar-row"><span class="chip ' + (paid ? 'paid' : b.autopay ? 'set' : 'due') + '">' + b.due + '</span>' +
        '<span><span class="jar-name">' + M().esc(b.name) + '</span><span class="jar-sub">' +
        (b.autopay ? 'autopay is on' : 'needs a manual payment') + '</span></span>' +
        '<span class="jar-side"><span class="amount">' + M().money(b.amount) + '</span>' +
        '<button class="btn quiet" data-pay="' + M().esc(b.name) + '">' + (paid ? 'Undo paid' : 'Mark paid') + '</button></span></div>';
    }).join('');
    const jarRows = book().jars.map((j) => {
      const saved = j.saved + (edit.jars[j.name] || 0);
      return '<div class="jar-row">' + M().savingRing(saved, j.target, j.color) +
        '<span><span class="jar-name">' + M().esc(j.name) + '</span><span class="jar-sub">' +
        M().money(saved) + ' of ' + M().money(j.target) + ' · ' + M().money(j.monthly) + ' a month</span></span>' +
        '<span class="jar-side"><button class="btn quiet" data-topup="' + M().esc(j.name) + '">Add $25</button></span></div>';
    }).join('');
    const tax = book().jars[1];
    const emergency = book().jars[0];

    return opening('Monthly books · ' + book().meta.code, 'Bills & jars',
      'What leaves in the first ten days of December, and what is already put away.', edit) +
      '<div class="columns"><section class="panel">' + panelHead('Due next', M().money(unpaid) + ' still to pay') +
      billRows + '</section><section class="panel">' + panelHead('Savings jars', M().money(M().jarSaved(edit)) + ' put away') +
      jarRows + '</section></div><section class="panel">' + panelHead('When the jars fill') +
      '<p class="lede">' + M().esc(tax.name) + ' is the one that catches people out: ' + M().money(2400) +
      ' a year, set aside in advance. At ' + M().money(tax.monthly) + ' a month this jar is ahead of the curve. ' +
      M().esc(emergency.name) + ' still needs ' +
      M().money(emergency.target - emergency.saved - (edit.jars[emergency.name] || 0)) + ' to reach ' +
      M().money(emergency.target) + '.</p></section>';
  };

  P.routine = function (edit) {
    const pay = M().payTotal();
    const first = book().pay[0];
    const second = book().pay[1];
    const groceriesPlan = M().planFor(edit, 'groceries');
    const groceriesOver = Math.max(0, M().spentFor(edit, 'groceries') - groceriesPlan);
    const healthRoom = Math.max(0, M().planFor(edit, 'health') - M().spentFor(edit, 'health'));
    const rentPlan = M().planFor(edit, 'rent');
    const childcarePlan = M().planFor(edit, 'childcare');
    return opening('How this household works', 'The routine',
      'Three moments in the month, written down so nobody has to remember them.', edit) +
      '<div class="steps">' +
      '<section class="panel"><span class="step-no">01 / THE 1ST</span><h2>Payday, before spending</h2>' +
      '<p>' + M().esc(first.label) + ', ' + M().money(first.amount) + ', lands on the 1st. Rent, ' +
      M().money(book().bills[0].amount) + ', leaves first. The jars take ' + M().money(M().jarMonthly()) +
      ' across the two paychecks.</p>' +
      '<ul><li>Rent &amp; utilities · ' + M().money(rentPlan) + '</li><li>Childcare · ' +
      M().money(childcarePlan) + '</li><li>Jars · ' + M().money(M().jarMonthly()) + '</li></ul></section>' +
      '<section class="panel"><span class="step-no">02 / THE 15TH</span><h2>Halfway check</h2>' +
      '<p>' + M().esc(second.label) + ', ' + M().money(second.amount) +
      ', lands on the 15th. Open <a href="#/plan">the plan</a> and read the room column, ' +
      'not the bank balance: a fat balance with a thin room column is money already promised.</p>' +
      '<ul><li>Groceries had ' + M().money(groceriesPlan) + (groceriesOver > 0.005
        ? ' and ran over by ' + M().money(groceriesOver) + '.' : ' and stayed inside it.') + '</li>' +
      '<li>Health has ' + M().money(healthRoom) + ' of room; that is where an overrun gets paid from.</li></ul></section>' +
      '<section class="panel"><span class="step-no">03 / THE 28TH</span><h2>Before the books close</h2>' +
      '<p>Add every receipt in <a href="#/entries">the ledger</a>. Check the four December bills in ' +
      '<a href="#/bills">Bills &amp; jars</a>. Whatever is left in an envelope stays there; it is not permission ' +
      'to spend on the last day.</p><ul><li>Mark bills paid as they leave.</li>' +
      '<li>Write next month\'s plan from what happened, not what was hoped for.</li>' +
      '<li>' + M().money(pay) + ' came in this month; account for all of it.</li></ul></section></div>';
  };
})();
