// Router and the handful of controls. Edits live in localStorage so the ledger keeps
// them between visits; the shipped figures in data.js never change.
(function () {
  const K = window.Kitchen;
  const H = () => window.Household;
  const key = 'kitchen-table-' + H().meta.stamp.replace('/', '-');
  const routes = {
    overview: K.viewOverview,
    budget: K.viewBudget,
    transactions: K.viewTransactions,
    bills: K.viewBills,
    routine: K.viewRoutine,
  };

  const state = {
    added: [],
    plans: {},
    paidBills: {},
    jars: {},
    filter: 'all',
    query: '',
    queryText: '',
    showAll: false,
    flash: '',
  };

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      const cats = H().categories;
      if (Array.isArray(saved.added)) {
        state.added = saved.added
          .filter((e) => e && Number(e.d) >= 1 && Number(e.d) <= H().meta.days && Number(e.amount) > 0 && typeof e.merchant === 'string')
          .map((e) => ({
            d: Math.round(Number(e.d)),
            merchant: e.merchant.slice(0, 48),
            category: cats.some((c) => c.id === e.category) ? e.category : 'home',
            amount: Math.round(Number(e.amount) * 100) / 100,
          }));
      }
      if (saved.plans && typeof saved.plans === 'object') {
        cats.forEach((c) => {
          const amount = Number(saved.plans[c.id]);
          if (Number.isFinite(amount) && amount >= 0) state.plans[c.id] = Math.round(amount * 100) / 100;
        });
      }
      if (saved.paidBills && typeof saved.paidBills === 'object') {
        H().bills.forEach((b) => { if (saved.paidBills[b.name] === true) state.paidBills[b.name] = true; });
      }
      if (saved.jars && typeof saved.jars === 'object') {
        H().jars.forEach((j) => {
          const amount = Number(saved.jars[j.name]);
          if (Number.isFinite(amount) && amount >= 0) state.jars[j.name] = Math.round(amount * 100) / 100;
        });
      }
    } catch (_) {
      // Private windows can refuse storage; the ledger still works for this visit.
    }
  }

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({
        added: state.added, plans: state.plans, paidBills: state.paidBills, jars: state.jars,
      }));
    } catch (_) {
      // Nothing to do: the current page still shows the edit.
    }
  }

  function route() {
    const name = (location.hash || '').replace(/^#\/?/, '').split(/[?&]/)[0];
    return routes[name] ? name : 'overview';
  }

  function filterLedger() {
    const body = document.getElementById('ledger-body');
    if (!body) return;
    Array.prototype.forEach.call(body.rows, (row) => {
      const matchesCat = state.filter === 'all' || row.getAttribute('data-cat') === state.filter;
      const matchesText = !state.query || (row.getAttribute('data-search') || '').indexOf(state.query) > -1;
      row.classList.toggle('hide', !(matchesCat && matchesText));
    });
  }

  let shownRoute = null;

  function render() {
    const name = route();
    const newPage = name !== shownRoute;
    shownRoute = name;
    const app = document.getElementById('app');
    app.innerHTML = routes[name](state);
    state.flash = '';
    Array.prototype.forEach.call(document.querySelectorAll('nav a'), (link) => {
      link.classList.toggle('active', link.getAttribute('href') === '#/' + name);
    });
    const planned = K.total(state, (c) => K.plan(state, c.id));
    const spent = K.total(state, (c) => K.spent(state, c.id));
    const rail = document.getElementById('rail-figure');
    if (rail) rail.textContent = K.money(planned - spent) + ' still in the plan';
    filterLedger();
    // Only a page change starts at the top; an edit keeps the reader's place.
    if (newPage) window.scrollTo(0, 0);
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('button, a');
    if (!target) return;

    if (target.hasAttribute('data-filter')) {
      state.filter = target.getAttribute('data-filter');
      Array.prototype.forEach.call(document.querySelectorAll('.filter-chip'), (chip) => {
        chip.classList.toggle('on', chip === target);
      });
      filterLedger();
      return;
    }
    if (target.hasAttribute('data-action')) {
      const action = target.getAttribute('data-action');
      if (action === 'toggle-all') state.showAll = !state.showAll;
      if (action === 'reset-plan') {
        state.plans = {};
        state.flash = 'Opening plan restored.';
        save();
      }
      render();
      return;
    }
    if (target.hasAttribute('data-pay')) {
      const bill = target.getAttribute('data-pay');
      state.paidBills[bill] = !state.paidBills[bill];
      state.flash = state.paidBills[bill] ? bill + ' marked paid.' : bill + ' is due again.';
      save();
      render();
      return;
    }
    if (target.hasAttribute('data-topup')) {
      const jar = target.getAttribute('data-topup');
      state.jars[jar] = (state.jars[jar] || 0) + 25;
      state.flash = '$25 added to ' + jar + '.';
      save();
      render();
      return;
    }
    if (target.hasAttribute('data-remove')) {
      const index = Number(target.getAttribute('data-remove'));
      if (state.added[index]) {
        state.flash = state.added[index].merchant + ' removed.';
        state.added.splice(index, 1);
        save();
      }
      render();
    }
  });

  document.addEventListener('change', (event) => {
    const input = event.target;
    if (!input.hasAttribute || !input.hasAttribute('data-plan')) return;
    const id = input.getAttribute('data-plan');
    const amount = Number(input.value);
    if (!Number.isFinite(amount) || amount < 0) {
      render();
      return;
    }
    state.plans[id] = Math.round(amount * 100) / 100;
    const name = H().categories.find((c) => c.id === id).name;
    state.flash = name + ' plan set to ' + K.money(state.plans[id]) + '.';
    save();
    render();
  });

  document.addEventListener('input', (event) => {
    if (!event.target.id || event.target.id !== 'ledger-search') return;
    state.queryText = event.target.value;
    state.query = state.queryText.trim().toLowerCase();
    render();
    // Re-rendering widens the search to the whole month; put the caret back.
    const field = document.getElementById('ledger-search');
    if (field) {
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
  });

  document.addEventListener('submit', (event) => {
    if (!event.target.id || event.target.id !== 'add-form') return;
    event.preventDefault();
    const form = event.target;
    const day = Math.round(Number(form.elements.day.value));
    const merchant = form.elements.merchant.value.trim();
    const category = form.elements.category.value;
    const amount = Math.round(Number(form.elements.amount.value) * 100) / 100;
    if (!(day >= 1 && day <= H().meta.days) || !merchant || !(amount > 0)) {
      state.flash = 'Check the day, merchant and amount.';
      render();
      return;
    }
    state.added.push({ d: day, merchant: merchant.slice(0, 48), category: category, amount: amount });
    state.flash = merchant + ' added for ' + K.money(amount) + '.';
    save();
    render();
  });

  window.addEventListener('hashchange', render);
  load();
  render();
})();
