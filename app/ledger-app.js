// Router and controls. Edits are kept in localStorage under a month-keyed name;
// the shipped numbers in ledger-data.js never change. Every handler ends in draw().
(function () {
  const D = window.LEDGER_DATA;
  const M = window.LedgerMath;
  const P = window.LedgerPages;
  const storeKey = 'kitchen-table-' + D.meta.code.replace('/', '-');
  const routes = {
    overview: P.overview, plan: P.plan, entries: P.entries,
    bills: P.bills, routine: P.routine,
  };
  const edit = {
    added: [], plans: {}, paid: {}, jars: {}, filter: 'all',
    query: '', queryText: '', showAll: false, sort: 'newest', flash: '',
  };
  const cents = (n) => Math.round(Number(n) * 100) / 100;
  const knownCat = (id) => D.cats.some((c) => c.id === id);

  function restore() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storeKey) || '{}');
    } catch (_) {
      return; // A private window may refuse storage; the open visit still works.
    }
    if (!saved || typeof saved !== 'object') return;
    if (Array.isArray(saved.added)) {
      edit.added = saved.added.filter((r) => r && Number(r.d) >= 1 && Number(r.d) <= D.meta.days &&
        Number(r.amount) >= 0.01 && Number(r.amount) <= 100000 && typeof r.merchant === 'string')
        .map((r) => ({
          d: Math.floor(Number(r.d)),
          merchant: r.merchant.trim().slice(0, 48),
          category: knownCat(r.category) ? r.category : D.cats[0].id,
          amount: cents(r.amount),
        }));
    }
    if (saved.plans && typeof saved.plans === 'object') {
      D.cats.forEach((c) => {
        const n = Number(saved.plans[c.id]);
        if (Number.isFinite(n) && n >= 0 && n <= 100000) edit.plans[c.id] = cents(n);
      });
    }
    if (saved.paid && typeof saved.paid === 'object') {
      D.bills.forEach((b) => { if (saved.paid[b.name] === true) edit.paid[b.name] = true; });
    }
    if (saved.jars && typeof saved.jars === 'object') {
      D.jars.forEach((j) => {
        const n = Number(saved.jars[j.name]);
        if (Number.isFinite(n) && n >= 0 && n <= 100000) edit.jars[j.name] = cents(n);
      });
    }
  }

  function persist() {
    try {
      localStorage.setItem(storeKey, JSON.stringify({
        added: edit.added, plans: edit.plans, paid: edit.paid, jars: edit.jars,
      }));
    } catch (_) {
      // The current page still shows the edit even when storage is unavailable.
    }
  }

  function pageName() {
    const raw = (location.hash || '').replace(/^#\/?/, '').split(/[?&]/)[0];
    return routes[raw] ? raw : 'overview';
  }

  function applyFilter() {
    const body = document.getElementById('ledger-body');
    if (!body) return;
    Array.prototype.forEach.call(body.rows, (row) => {
      const byCat = edit.filter === 'all' || row.getAttribute('data-cat') === edit.filter;
      const text = row.getAttribute('data-search') || '';
      const byText = !edit.query || text.indexOf(edit.query) > -1;
      row.classList.toggle('hide', !(byCat && byText));
    });
  }

  let shown = null;

  function draw() {
    const name = pageName();
    const firstVisit = name !== shown;
    shown = name;
    document.getElementById('app').innerHTML = routes[name](edit);
    edit.flash = '';
    Array.prototype.forEach.call(document.querySelectorAll('nav a'), (link) => {
      link.classList.toggle('active', link.getAttribute('href') === '#/' + name);
    });
    const rail = document.getElementById('rail-figure');
    if (rail) {
      rail.textContent = M.money(M.plannedTotal(edit) - M.spentTotal(edit)) + ' left in the plan';
    }
    applyFilter();
    if (firstVisit) window.scrollTo(0, 0);
  }

  // A zero-sum envelope move changes the plan, never the spending or the total.
  function shiftPlan(form) {
    const from = form.elements.from.value;
    const to = form.elements.to.value;
    const amount = cents(form.elements.amount.value);
    if (!knownCat(from) || !knownCat(to) || from === to) {
      edit.flash = 'Choose two different envelopes.';
    } else if (!(amount > 0) || amount > 100000) {
      edit.flash = 'Enter an amount between $0.01 and $100,000.';
    } else {
      const spare = M.planFor(edit, from) - M.spentFor(edit, from);
      if (amount > spare + 0.005) {
        edit.flash = 'That envelope only has ' + M.money(Math.max(0, spare)) + ' left.';
      } else {
        edit.plans[from] = cents(M.planFor(edit, from) - amount);
        edit.plans[to] = cents(M.planFor(edit, to) + amount);
        edit.flash = M.money(amount) + ' moved from ' + M.catName(from) + ' to ' + M.catName(to) + '.';
        persist();
      }
    }
    draw();
  }

  document.addEventListener('click', (event) => {
    const hit = event.target.closest('button, a');
    if (!hit) return;
    if (hit.hasAttribute('data-filter')) {
      edit.filter = hit.getAttribute('data-filter');
      Array.prototype.forEach.call(document.querySelectorAll('.filter-chip'), (chip) => {
        chip.classList.toggle('on', chip === hit);
      });
      applyFilter();
      return;
    }
    if (hit.hasAttribute('data-sort')) {
      edit.sort = hit.getAttribute('data-sort');
      edit.flash = edit.sort === 'largest' ? 'Sorted by largest amount.' : 'Sorted by newest date.';
      draw();
      return;
    }
    const action = hit.getAttribute('data-action');
    if (action === 'all') {
      edit.showAll = !edit.showAll;
      draw();
    } else if (action === 'reset') {
      edit.plans = {};
      edit.flash = 'Opening plan restored.';
      persist();
      draw();
    } else if (action === 'repair') {
      const steps = M.repairSteps(edit);
      let overBefore = 0;
      D.cats.forEach((c) => {
        const gap = M.spentFor(edit, c.id) - M.planFor(edit, c.id);
        if (gap > 0.005) overBefore += gap;
      });
      if (!steps.length) {
        edit.flash = 'Nothing to move. Every envelope is inside its plan.';
      } else {
        const moved = steps.reduce((sum, s) => sum + s.amount, 0);
        steps.forEach((s) => {
          edit.plans[s.from] = cents(M.planFor(edit, s.from) + s.amount);
          edit.plans[s.to] = cents(M.planFor(edit, s.to) - s.amount);
        });
        const left = Math.round((overBefore - moved) * 100) / 100;
        edit.flash = steps.length + ' transfers moved ' + M.money(moved) + '.' +
          (left > 0.005 ? ' ' + M.money(left) + ' still needs a cut from spending.' : ' The month closes level.');
        persist();
      }
      draw();
    } else if (hit.hasAttribute('data-pay')) {
      const bill = hit.getAttribute('data-pay');
      edit.paid[bill] = !edit.paid[bill];
      edit.flash = bill + (edit.paid[bill] ? ' marked paid.' : ' is due again.');
      persist();
      draw();
    } else if (hit.hasAttribute('data-topup')) {
      const jar = hit.getAttribute('data-topup');
      edit.jars[jar] = cents((edit.jars[jar] || 0) + 25);
      edit.flash = '$25 added to ' + jar + '.';
      persist();
      draw();
    } else if (hit.hasAttribute('data-remove')) {
      const index = Number(hit.getAttribute('data-remove'));
      if (edit.added[index]) {
        edit.flash = edit.added[index].merchant + ' removed.';
        edit.added.splice(index, 1);
        persist();
      }
      draw();
    }
  });

  document.addEventListener('change', (event) => {
    const input = event.target;
    if (!input.hasAttribute || !input.hasAttribute('data-plan')) return;
    const id = input.getAttribute('data-plan');
    const amount = Number(input.value);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000) {
      draw();
      return;
    }
    edit.plans[id] = cents(amount);
    edit.flash = M.catName(id) + ' plan set to ' + M.money(edit.plans[id]) + '.';
    persist();
    draw();
  });

  document.addEventListener('input', (event) => {
    if (!event.target.id || event.target.id !== 'ledger-search') return;
    edit.queryText = event.target.value;
    edit.query = edit.queryText.trim().toLowerCase();
    draw();
    const field = document.getElementById('ledger-search');
    if (field) {
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
  });

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.id === 'move-form') {
      event.preventDefault();
      shiftPlan(form);
    } else if (form.id === 'add-form') {
      event.preventDefault();
      const day = Math.floor(Number(form.elements.day.value));
      const merchant = form.elements.merchant.value.trim();
      const category = form.elements.category.value;
      const amount = cents(form.elements.amount.value);
      if (!(day >= 1 && day <= D.meta.days) || !merchant || !(amount > 0) || !knownCat(category)) {
        edit.flash = 'Check the day, merchant and amount.';
        draw();
        return;
      }
      edit.added.push({ d: day, merchant: merchant.slice(0, 48), category: category, amount: amount });
      edit.flash = merchant + ' added for ' + M.money(amount) + '.';
      persist();
      draw();
    }
  });

  window.addEventListener('hashchange', draw);
  restore();
  draw();
})();
