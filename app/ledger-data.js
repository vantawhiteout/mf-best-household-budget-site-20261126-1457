// The Marlowe household's November 2026 books. Every page reads these figures;
// nothing on the site has a separate copy of a total or a category name.
(function () {
  const line = (d, merchant, category, amount, note) => ({ d, merchant, category, amount, note });

  window.LEDGER_DATA = {
    meta: { home: 'The Marlowe household', month: 'November 2026', code: '11/2026', day: 28, days: 30 },

    pay: [
      { d: 1, label: 'Ana · paycheck', amount: 3180.0 },
      { d: 12, label: 'Energy rebate', amount: 145.8 },
      { d: 15, label: 'Ben · paycheck', amount: 3000.0 },
    ],

    cats: [
      { id: 'rent', name: 'Rent & utilities', short: 'Rent & utils', color: '#2c6659', plan: 2150 },
      { id: 'groceries', name: 'Groceries', short: 'Groceries', color: '#bd9034', plan: 780 },
      { id: 'childcare', name: 'Childcare', short: 'Childcare', color: '#3e7189', plan: 610 },
      { id: 'transport', name: 'Transport', short: 'Transport', color: '#8c6180', plan: 420 },
      { id: 'dining', name: 'Dining & coffee', short: 'Dining & coffee', color: '#c45536', plan: 260 },
      { id: 'health', name: 'Health & pharmacy', short: 'Health', color: '#5f8b73', plan: 190 },
      { id: 'home', name: 'Home & supplies', short: 'Home & supplies', color: '#a86c3a', plan: 140 },
      { id: 'fun', name: 'Fun & subscriptions', short: 'Fun & subs', color: '#936c98', plan: 175 },
    ],

    rows: [
      line(1, 'Landlord', 'rent', 1850.0),
      line(1, 'Streaming bundle', 'fun', 28.0),
      line(1, 'Cloud storage', 'fun', 12.0),
      line(2, 'Greenfield Market', 'groceries', 112.48),
      line(2, 'Metro card', 'transport', 40.0),
      line(3, 'Bright Steps', 'childcare', 305.0),
      line(3, 'Corner Coffee', 'dining', 6.8),
      line(4, 'City Power', 'rent', 118.4),
      line(4, 'Hardware row', 'home', 41.29, 'cartridge for the printer with three names'),
      line(5, 'Corner Deli', 'groceries', 38.9),
      line(6, 'Fiberline', 'rent', 74.99),
      line(6, 'Pharmacy on 5th', 'health', 23.19),
      line(7, 'Noodle House', 'dining', 42.6),
      line(8, 'Greenfield Market', 'groceries', 126.34),
      line(8, 'Cinema tickets', 'fun', 42.0),
      line(9, 'Fuel Stop 7', 'transport', 62.18),
      line(10, 'Bike tune', 'transport', 75.0),
      line(11, 'Warehouse Foods', 'groceries', 184.22),
      line(12, 'Water dept', 'rent', 41.21),
      line(12, 'Paper goods', 'home', 36.75),
      line(13, 'Corner Coffee', 'dining', 12.4),
      line(14, 'City Bus pass', 'transport', 32.0),
      line(14, 'Streaming bundle', 'fun', 28.0),
      line(15, 'Greenfield Market', 'groceries', 97.16),
      line(16, 'Taco Stand', 'dining', 31.75),
      line(17, 'Bright Steps', 'childcare', 305.0),
      line(18, 'Gas & heat', 'rent', 50.0),
      line(18, 'Clinic copay', 'health', 45.0),
      line(19, 'Warehouse Foods', 'groceries', 146.88),
      line(20, 'Corner Coffee', 'dining', 6.8),
      line(21, 'Fuel Stop 7', 'transport', 57.42),
      line(22, 'Pizza Place', 'dining', 58.2),
      line(23, 'Greenfield Market', 'groceries', 99.0),
      line(24, 'Hardware row', 'home', 85.04),
      line(25, 'Corner Coffee', 'dining', 6.8),
      line(25, 'Pharmacy on 5th', 'health', 28.23),
      line(26, 'Metro card', 'transport', 40.0),
      line(26, 'Books', 'fun', 42.0, 'October coupon refused at the counter'),
      line(27, 'Greenfield Market', 'groceries', 87.42),
      line(28, 'Parking meter', 'transport', 12.15),
      line(28, 'Sandwich cart', 'dining', 21.8),
      line(28, 'Diner & bar', 'dining', 100.0),
      line(28, 'Spin Cycle Laundromat', 'home', 14.5, 'receipt longer than the $14.50 wash'),
    ],

    bills: [
      { name: 'Rent', due: '1 Dec', amount: 1850.0, autopay: true },
      { name: 'Electric', due: '3 Dec', amount: 118.4, autopay: true },
      { name: 'Internet', due: '6 Dec', amount: 74.99, autopay: true },
      { name: 'Phone', due: '9 Dec', amount: 96.0, autopay: false },
    ],

    jars: [
      { name: 'Emergency fund', target: 6000, saved: 4380, monthly: 300, color: '#2c6659' },
      { name: 'Property tax', target: 2400, saved: 1625, monthly: 500, color: '#3e7189' },
      { name: 'Holiday cash', target: 1200, saved: 905, monthly: 150, color: '#bd9034' },
      { name: 'Car repair', target: 1800, saved: 1240, monthly: 125, color: '#a86c3a' },
    ],
  };
})();
