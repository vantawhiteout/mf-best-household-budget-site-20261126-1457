// Pure arithmetic and two small chart fragments. This file never reads storage,
// listens for an event or writes to the page; the views call into it.
(function () {
  const K = (window.LedgerMath = window.LedgerMath || {});
  const book = () => window.LEDGER_DATA;

  K.money = function (value) {
    const n = Number(value);
    return (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    });
  };
  K.whole = function (value) {
    const n = Math.round(Number(value));
    return (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US');
  };
  K.esc = function (value) {
    return String(value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  };

  // Added entries keep their index so "remove" still targets the right row after
  // the list is sorted by date or by amount.
  K.allRows = function (edit) {
    const first = book().rows.length;
    return book().rows.concat(edit.added).map((row, i) => Object.assign({}, row, {
      key: 'r' + i,
      addedIndex: i >= first ? i - first : -1,
    }));
  };
  K.planFor = function (edit, id) {
    const cat = book().cats.find((c) => c.id === id);
    return edit.plans[id] === undefined ? cat.plan : edit.plans[id];
  };
  K.spentFor = function (edit, id) {
    return book().rows.concat(edit.added).reduce((sum, row) => (
      row.category === id ? sum + row.amount : sum
    ), 0);
  };
  K.plannedTotal = function (edit) {
    return book().cats.reduce((sum, c) => sum + K.planFor(edit, c.id), 0);
  };
  K.spentTotal = function (edit) {
    return book().cats.reduce((sum, c) => sum + K.spentFor(edit, c.id), 0);
  };
  K.payTotal = function () {
    return book().pay.reduce((sum, p) => sum + p.amount, 0);
  };
  K.jarMonthly = function () {
    return book().jars.reduce((sum, j) => sum + j.monthly, 0);
  };
  K.jarSaved = function (edit) {
    return book().jars.reduce((sum, j) => sum + j.saved + (edit.jars[j.name] || 0), 0);
  };
  K.catName = function (id) {
    const cat = book().cats.find((c) => c.id === id);
    return cat ? cat.name : id;
  };

  // Pair each over-spent envelope with one that has room. Both lists are sorted
  // so the largest overrun is closed first and no transfer exceeds either side.
  // The sum of "from" equals the sum of "to": the planned total never moves.
  K.repairSteps = function (edit) {
    const over = [];
    const room = [];
    book().cats.forEach((c) => {
      const gap = K.spentFor(edit, c.id) - K.planFor(edit, c.id);
      if (gap > 0.005) over.push({ id: c.id, free: Math.round(gap * 100) / 100 });
      else if (gap < -0.005) room.push({ id: c.id, free: Math.round(-gap * 100) / 100 });
    });
    over.sort((a, b) => b.free - a.free);
    room.sort((a, b) => b.free - a.free);
    const steps = [];
    let i = 0;
    let j = 0;
    while (i < over.length && j < room.length) {
      const amount = Math.round(Math.min(over[i].free, room[j].free) * 100) / 100;
      if (amount >= 0.01) steps.push({ from: over[i].id, to: room[j].id, amount: amount });
      over[i].free = Math.round((over[i].free - amount) * 100) / 100;
      room[j].free = Math.round((room[j].free - amount) * 100) / 100;
      if (over[i].free < 0.01) i++;
      if (room[j].free < 0.01) j++;
    }
    return steps;
  };
  K.repairTotal = function (edit) {
    return Math.round(K.repairSteps(edit).reduce((s, step) => s + step.amount, 0) * 100) / 100;
  };
  K.overTotal = function (edit) {
    const sum = book().cats.reduce((s, c) => {
      const gap = K.spentFor(edit, c.id) - K.planFor(edit, c.id);
      return s + (gap > 0.005 ? gap : 0);
    }, 0);
    return Math.round(sum * 100) / 100;
  };

  K.usageBar = function (spent, plan, color) {
    const scale = Math.max(spent, plan, 1) * 1.12;
    const fill = Math.min(100, (spent / scale) * 100);
    const tick = (plan / scale) * 100;
    return '<span class="track"><span class="fill" style="width:' + fill.toFixed(1) +
      '%;background:' + (spent > plan + 0.005 ? '#c45536' : color) + '"></span>' +
      '<span class="tick" style="left:' + tick.toFixed(1) + '%"></span></span>';
  };
  K.savingRing = function (saved, target, color) {
    const pct = Math.min(100, Math.round((saved / target) * 100));
    return '<span class="ring" style="--pct:' + pct + '%;--ink:' + color + '">' +
      '<span class="ring-hole">' + pct + '%</span></span>';
  };
})();
