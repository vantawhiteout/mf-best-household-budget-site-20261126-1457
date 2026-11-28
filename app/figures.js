// Arithmetic and the small chart builders. Nothing here reads the network or writes
// the page; it turns Household figures into HTML fragments for the views.
(function () {
  const K = (window.Kitchen = window.Kitchen || {});
  const H = () => window.Household;

  K.money = function (n) {
    const value = Number(n);
    return (value < 0 ? '-' : '') + '$' + Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  K.roundMoney = function (n) {
    const value = Math.round(Number(n));
    return (value < 0 ? '-' : '') + '$' + Math.abs(value).toLocaleString('en-US');
  };
  K.escape = function (text) {
    return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };

  K.allEntries = function (state) {
    const baseCount = H().entries.length;
    return H()
      .entries.concat(state.added)
      .map((e, i) => Object.assign({ key: 'e' + i, addedIndex: i >= baseCount ? i - baseCount : -1 }, e))
      .sort((a, b) => b.d - a.d);
  };
  K.plan = function (state, id) {
    const cat = H().categories.find((c) => c.id === id);
    const override = state.plans[id];
    return override === undefined ? cat.plan : override;
  };
  K.spent = function (state, id) {
    return H()
      .entries.concat(state.added)
      .reduce((sum, e) => sum + (e.category === id ? e.amount : 0), 0);
  };
  K.total = function (state, fn) {
    return H().categories.reduce((sum, c) => sum + fn(c), 0);
  };
  K.incomeTotal = function () {
    return H().income.reduce((sum, e) => sum + e.amount, 0);
  };
  K.jarMonthly = function () {
    return H().jars.reduce((sum, j) => sum + j.monthly, 0);
  };
  K.jarSaved = function (state) {
    return H().jars.reduce((sum, j) => sum + j.saved + (state.jars[j.name] || 0), 0);
  };

  K.measureBar = function (spent, plan, color) {
    const scale = Math.max(spent, plan, 1) * 1.12;
    const fill = Math.min(100, (spent / scale) * 100);
    const tick = (plan / scale) * 100;
    const over = spent > plan;
    return (
      '<div class="track"><span class="fill" style="width:' + fill.toFixed(1) + '%;background:' + (over ? '#d05f42' : color) + '"></span>' +
      '<span class="tick" style="left:' + tick.toFixed(1) + '%"></span></div>'
    );
  };

  K.progress = function (saved, target, color) {
    const pct = Math.min(100, Math.round((saved / target) * 100));
    return (
      '<div class="ring" style="--ring:' + pct + '%;--ring-color:' + color + '">' +
      '<div class="ring-hole">' + pct + '%</div></div>'
    );
  };

  K.categoryName = function (id) {
    const cat = H().categories.find((c) => c.id === id);
    return cat ? cat.name : id;
  };
})();
