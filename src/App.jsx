import { useState, useEffect } from 'react';
import './App.css';

const BILL_TYPES = [
  'Housing & Utilities',
  'Groceries & Food',
  'Transport & Car',
  'Subscriptions & Phone',
  'Insurance & Health',
  'Debt & Loans',
  'Entertainment & Other',
];

function getCurrentMonthKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function shiftMonth(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  const nextYear = date.getFullYear();
  const nextMonth = String(date.getMonth() + 1).padStart(2, '0');
  return `${nextYear}-${nextMonth}`;
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

const EMPTY_MONTH = {
  paycheck: '',
  monthlyBudget: '',
  monthlySavingsPlan: '',
  expenses: [],
};

function loadInitialState() {
  const currentMonth = getCurrentMonthKey();

  try {
    // 1. Check for v2 monthly storage first
    const rawV2 = localStorage.getItem('money_manager_v2');
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (parsed && parsed.monthsData) {
        return parsed;
      }
    }

    // 2. Automatically migrate any existing v1 data into the current month
    const rawV1 = localStorage.getItem('money_manager_v1');
    if (rawV1) {
      const v1 = JSON.parse(rawV1);
      return {
        savingsGoal: v1.savingsGoal ?? '',
        currentSaved: v1.currentSaved ?? '',
        monthsData: {
          [currentMonth]: {
            paycheck: v1.paycheck ?? '',
            monthlyBudget: v1.monthlyBudget ?? '',
            monthlySavingsPlan: v1.monthlySavingsPlan ?? '',
            expenses: Array.isArray(v1.expenses) ? v1.expenses : [],
          },
        },
      };
    }
  } catch {
    // Fall through to clean state if storage is unreadable
  }

  return {
    savingsGoal: '',
    currentSaved: '',
    monthsData: {
      [currentMonth]: { ...EMPTY_MONTH },
    },
  };
}

function App() {
  const initial = loadInitialState();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [monthsData, setMonthsData] = useState(initial.monthsData);
  const [savingsGoal, setSavingsGoal] = useState(initial.savingsGoal);
  const [currentSaved, setCurrentSaved] = useState(initial.currentSaved);

  // Add-bill form states
  const [billName, setBillName] = useState('');
  const [billType, setBillType] = useState(BILL_TYPES[0]);
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('');
  const [billAlreadyPaid, setBillAlreadyPaid] = useState(false);

  // Filter states
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All'); // 'All' | 'Paid' | 'Unpaid'

  // Save everything to localStorage automatically
  useEffect(() => {
    localStorage.setItem(
      'money_manager_v2',
      JSON.stringify({
        savingsGoal,
        currentSaved,
        monthsData,
      })
    );
  }, [savingsGoal, currentSaved, monthsData]);

  // Active month data (falls back to previous month's income/budget defaults if new)
  const prevMonthKey = shiftMonth(selectedMonth, -1);
  const prevMonthData = monthsData[prevMonthKey];
  const currentMonthData = monthsData[selectedMonth] || {
    paycheck: prevMonthData?.paycheck ?? '',
    monthlyBudget: prevMonthData?.monthlyBudget ?? '',
    monthlySavingsPlan: prevMonthData?.monthlySavingsPlan ?? '',
    expenses: [],
  };

  const { paycheck, monthlyBudget, monthlySavingsPlan, expenses } = currentMonthData;

  const updateCurrentMonth = (patch) => {
    setMonthsData((prev) => {
      const existing = prev[selectedMonth] || {
        paycheck: prevMonthData?.paycheck ?? '',
        monthlyBudget: prevMonthData?.monthlyBudget ?? '',
        monthlySavingsPlan: prevMonthData?.monthlySavingsPlan ?? '',
        expenses: [],
      };
      return {
        ...prev,
        [selectedMonth]: {
          ...existing,
          ...patch,
        },
      };
    });
  };

  // Safe numeric conversions
  const numPaycheck = Number(paycheck) || 0;
  const numBudget = Number(monthlyBudget) || 0;
  const numMonthlySavings = Number(monthlySavingsPlan) || 0;
  const numGoal = Number(savingsGoal) || 0;
  const numSaved = Number(currentSaved) || 0;

  // Monthly calculations
  const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
  const paidExpenses = expenses.filter((item) => item.paid);
  const unpaidExpenses = expenses.filter((item) => !item.paid);

  const paidTotal = paidExpenses.reduce((sum, item) => sum + item.amount, 0);
  const unpaidTotal = unpaidExpenses.reduce((sum, item) => sum + item.amount, 0);

  const budgetRemaining = numBudget - totalExpenses;
  const isOverBudget = numBudget > 0 && totalExpenses > numBudget;
  const budgetPercent =
    numBudget > 0 ? Math.min(100, Math.round((totalExpenses / numBudget) * 100)) : 0;

  const safeToSpend = numPaycheck - totalExpenses - numMonthlySavings;

  // Overall savings goal calculations
  const savingsPercent =
    numGoal > 0 ? Math.min(100, Math.round((numSaved / numGoal) * 100)) : 0;
  const remainingForGoal = Math.max(0, numGoal - numSaved);
  const monthsToGoal =
    remainingForGoal === 0
      ? 0
      : numMonthlySavings > 0
      ? Math.ceil(remainingForGoal / numMonthlySavings)
      : null;

  const handleAddBill = (e) => {
    e.preventDefault();
    const cleanName = billName.trim();
    const numericAmount = Number(billAmount);
    if (!cleanName || numericAmount <= 0) return;

    const newBill = {
      id: Date.now(),
      name: cleanName,
      type: billType,
      amount: numericAmount,
      dueDay: billDueDay ? Number(billDueDay) : null,
      paid: billAlreadyPaid,
    };

    updateCurrentMonth({ expenses: [newBill, ...expenses] });
    setBillName('');
    setBillAmount('');
    setBillDueDay('');
    setBillAlreadyPaid(false);
  };

  const togglePaid = (id) => {
    updateCurrentMonth({
      expenses: expenses.map((item) =>
        item.id === id ? { ...item, paid: !item.paid } : item
      ),
    });
  };

  const deleteBill = (id) => {
    updateCurrentMonth({
      expenses: expenses.filter((item) => item.id !== id),
    });
  };

  // Copy bills from previous month into current month (resetting them to Unpaid)
  const handleCopyFromPreviousMonth = () => {
    if (!prevMonthData || prevMonthData.expenses.length === 0) return;

    const copiedBills = prevMonthData.expenses.map((item, idx) => ({
      ...item,
      id: Date.now() + idx,
      paid: false,
    }));

    updateCurrentMonth({
      paycheck: paycheck || prevMonthData.paycheck,
      monthlyBudget: monthlyBudget || prevMonthData.monthlyBudget,
      monthlySavingsPlan: monthlySavingsPlan || prevMonthData.monthlySavingsPlan,
      expenses: [...copiedBills, ...expenses],
    });
  };

  // Roll over current month's bills into next month as Unpaid and switch to it
  const handleStartNextMonth = () => {
    const nextMonthKey = shiftMonth(selectedMonth, 1);
    const existingNext = monthsData[nextMonthKey];

    if (!existingNext || existingNext.expenses.length === 0) {
      const rolledOverBills = expenses.map((item, idx) => ({
        ...item,
        id: Date.now() + idx,
        paid: false,
      }));

      setMonthsData((prev) => ({
        ...prev,
        [nextMonthKey]: {
          paycheck,
          monthlyBudget,
          monthlySavingsPlan,
          expenses: rolledOverBills,
        },
      }));
    }

    setSelectedMonth(nextMonthKey);
  };

  const handleDepositMonthlySavings = () => {
    if (numMonthlySavings <= 0) return;
    setCurrentSaved(numSaved + numMonthlySavings);
  };

  const handleLoadSample = () => {
    setSavingsGoal(10000);
    setCurrentSaved(3200);
    updateCurrentMonth({
      paycheck: 2600,
      monthlyBudget: 1650,
      monthlySavingsPlan: 500,
      expenses: [
        { id: 1, name: 'Apartment Rent', type: 'Housing & Utilities', amount: 750, dueDay: 1, paid: true },
        { id: 2, name: 'Electricity & Water', type: 'Housing & Utilities', amount: 110, dueDay: 10, paid: true },
        { id: 3, name: 'Fiber Internet & Mobile', type: 'Subscriptions & Phone', amount: 45, dueDay: 15, paid: false },
        { id: 4, name: 'Weekly Groceries', type: 'Groceries & Food', amount: 420, dueDay: 20, paid: false },
        { id: 5, name: 'Fuel & Transit', type: 'Transport & Car', amount: 140, dueDay: 25, paid: false },
      ],
    });
  };

  const handleResetAll = () => {
    const currentMonth = getCurrentMonthKey();
    setSelectedMonth(currentMonth);
    setMonthsData({ [currentMonth]: { ...EMPTY_MONTH } });
    setSavingsGoal('');
    setCurrentSaved('');
    localStorage.removeItem('money_manager_v1');
    localStorage.removeItem('money_manager_v2');
  };

  // Apply both Bill Type and Paid/Unpaid filters
  const filteredExpenses = expenses.filter((item) => {
    const matchesType = filterType === 'All' || item.type === filterType;
    const matchesStatus =
      filterStatus === 'All' ||
      (filterStatus === 'Paid' && item.paid) ||
      (filterStatus === 'Unpaid' && !item.paid);
    return matchesType && matchesStatus;
  });

  const categoryBreakdown = BILL_TYPES.map((type) => {
    const sum = expenses
      .filter((item) => item.type === type)
      .reduce((acc, item) => acc + item.amount, 0);
    return { type, sum };
  }).filter((cat) => cat.sum > 0);

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <h1>Personal Money & Budget Manager</h1>
          <p>Track monthly bills, mark what is already paid, and plan ahead.</p>
        </div>
        <div className="topbar-actions">
          <button type="button" className="btn-secondary" onClick={handleLoadSample}>
            Load Example
          </button>
          <button type="button" className="btn-danger-outline" onClick={handleResetAll}>
            Reset All
          </button>
        </div>
      </header>

      {/* Month Switcher Bar */}
      <section className="month-bar">
        <div className="month-nav">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
            title="Previous Month"
          >
            ◀ Prev
          </button>

          <div className="month-current">
            <span className="month-title">{formatMonthLabel(selectedMonth)}</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              aria-label="Select month"
            />
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
            title="Next Month"
          >
            Next ▶
          </button>
        </div>

        <div className="month-actions">
          {expenses.length > 0 && (
            <button type="button" className="btn-outline-primary" onClick={handleStartNextMonth}>
              Copy Bills to {formatMonthLabel(shiftMonth(selectedMonth, 1))} →
            </button>
          )}
        </div>
      </section>

      {/* Step 1: Income, Budget & Savings Inputs */}
      <section className="card">
        <h2>1. Plan for {formatMonthLabel(selectedMonth)} & Savings Goal</h2>
        <div className="plan-grid">
          <label>
            <span>Monthly Paycheck (€)</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="e.g. 2500"
              value={paycheck}
              onChange={(e) =>
                updateCurrentMonth({
                  paycheck: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            <span>Monthly Spending Budget (€)</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="e.g. 1600"
              value={monthlyBudget}
              onChange={(e) =>
                updateCurrentMonth({
                  monthlyBudget: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            <span>Monthly Savings Target (€)</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="e.g. 400"
              value={monthlySavingsPlan}
              onChange={(e) =>
                updateCurrentMonth({
                  monthlySavingsPlan: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            <span>Total Savings Goal (€)</span>
            <input
              type="number"
              min="0"
              step="50"
              placeholder="e.g. 10000"
              value={savingsGoal}
              onChange={(e) =>
                setSavingsGoal(e.target.value === '' ? '' : Number(e.target.value))
              }
            />
          </label>

          <label>
            <span>Already Saved Total (€)</span>
            <input
              type="number"
              min="0"
              step="50"
              placeholder="e.g. 2000"
              value={currentSaved}
              onChange={(e) =>
                setCurrentSaved(e.target.value === '' ? '' : Number(e.target.value))
              }
            />
          </label>
        </div>
      </section>

      {/* Step 2: Live Financial Dashboard */}
      <section className="summary-grid">
        <div className="stat-card">
          <span className="stat-label">{formatMonthLabel(selectedMonth)} Bills</span>
          <strong className="stat-value">€{totalExpenses.toFixed(2)}</strong>
          <small className="stat-sub">
            <span className="text-success">Already Paid: €{paidTotal.toFixed(2)}</span> •{' '}
            <span className="text-amber">Still to Pay: €{unpaidTotal.toFixed(2)}</span>
          </small>
        </div>

        <div className="stat-card">
          <span className="stat-label">Monthly Budget Status</span>
          <strong className={`stat-value ${isOverBudget ? 'text-danger' : 'text-success'}`}>
            {numBudget > 0
              ? isOverBudget
                ? `-€${Math.abs(budgetRemaining).toFixed(2)} over`
                : `€${budgetRemaining.toFixed(2)} left`
              : 'Set a budget'}
          </strong>
          <div className="progress-track">
            <div
              className={`progress-fill ${isOverBudget ? 'fill-danger' : 'fill-primary'}`}
              style={{ width: `${budgetPercent}%` }}
            />
          </div>
          <small className="stat-sub">{budgetPercent}% of monthly budget used</small>
        </div>

        <div className="stat-card">
          <span className="stat-label">Safe-to-Spend Cash</span>
          <strong className={`stat-value ${safeToSpend < 0 ? 'text-danger' : 'text-success'}`}>
            €{safeToSpend.toFixed(2)}
          </strong>
          <small className="stat-sub">Paycheck minus all bills & planned savings</small>
        </div>

        <div className="stat-card">
          <span className="stat-label">Overall Savings Goal</span>
          <strong className="stat-value">
            €{numSaved.toFixed(0)} / €{numGoal.toFixed(0)}
          </strong>
          <div className="progress-track">
            <div className="progress-fill fill-success" style={{ width: `${savingsPercent}%` }} />
          </div>
          <small className="stat-sub">
            {savingsPercent}% complete
            {monthsToGoal === 0
              ? ' — Goal reached!'
              : monthsToGoal
              ? ` • ~${monthsToGoal} mo left`
              : ''}
          </small>
          {numMonthlySavings > 0 && (
            <button type="button" className="btn-mini" onClick={handleDepositMonthlySavings}>
              + Add €{numMonthlySavings} Saved
            </button>
          )}
        </div>
      </section>

      {/* Step 3: Add Expense & View Breakdown */}
      <div className="main-columns">
        <section className="card">
          <h2>2. Add a Bill for {formatMonthLabel(selectedMonth)}</h2>
          <form className="bill-form" onSubmit={handleAddBill}>
            <label>
              <span>Bill Name</span>
              <input
                type="text"
                placeholder="e.g. Electricity, Rent, Internet"
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                required
              />
            </label>

            <label>
              <span>Bill Type</span>
              <select value={billType} onChange={(e) => setBillType(e.target.value)}>
                {BILL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <div className="form-row">
              <label>
                <span>Amount (€)</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="85.00"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>Due Day (1–31)</span>
                <input
                  type="number"
                  min="1"
                  max="31"
                  placeholder="15"
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                />
              </label>
            </div>

            <label className="already-paid-box">
              <input
                type="checkbox"
                checked={billAlreadyPaid}
                onChange={(e) => setBillAlreadyPaid(e.target.checked)}
              />
              <span>Already paid for {formatMonthLabel(selectedMonth)}</span>
            </label>

            <button type="submit" className="btn-primary">
              + Add Expense
            </button>
          </form>

          {categoryBreakdown.length > 0 && (
            <div className="breakdown">
              <h3>Spending by Bill Type</h3>
              {categoryBreakdown.map((cat) => {
                const pct = totalExpenses > 0 ? Math.round((cat.sum / totalExpenses) * 100) : 0;
                return (
                  <div key={cat.type} className="breakdown-row">
                    <div className="breakdown-header">
                      <span>{cat.type}</span>
                      <strong>
                        €{cat.sum.toFixed(2)} ({pct}%)
                      </strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill fill-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 4: Monthly Expenses List */}
        <section className="card">
          <div className="list-header">
            <h2>
              3. {formatMonthLabel(selectedMonth)} Bills ({filteredExpenses.length})
            </h2>

            <div className="filter-group">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                aria-label="Filter by payment status"
              >
                <option value="All">All ({expenses.length})</option>
                <option value="Unpaid">Unpaid ({unpaidExpenses.length})</option>
                <option value="Paid">Already Paid ({paidExpenses.length})</option>
              </select>

              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                aria-label="Filter by bill type"
              >
                <option value="All">All Types</option>
                {BILL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {expenses.length === 0 && prevMonthData && prevMonthData.expenses.length > 0 && (
            <div className="rollover-banner">
              <p>
                No bills entered for <strong>{formatMonthLabel(selectedMonth)}</strong> yet.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={handleCopyFromPreviousMonth}
              >
                Import {prevMonthData.expenses.length} Bills from {formatMonthLabel(prevMonthKey)} (as Unpaid)
              </button>
            </div>
          )}

          {filteredExpenses.length === 0 ? (
            <p className="empty-text">
              {expenses.length === 0
                ? 'No bills added for this month yet. Add one on the left (check "Already paid" if you already paid it!).'
                : 'No bills match the selected filter.'}
            </p>
          ) : (
            <ul className="bill-list">
              {filteredExpenses.map((item) => (
                <li key={item.id} className={item.paid ? 'bill-item paid' : 'bill-item'}>
                  <label className="bill-check">
                    <input
                      type="checkbox"
                      checked={item.paid}
                      onChange={() => togglePaid(item.id)}
                    />
                    <div>
                      <div className="bill-title-row">
                        <strong>{item.name}</strong>
                        <span className={item.paid ? 'status-badge paid' : 'status-badge unpaid'}>
                          {item.paid ? '✓ Paid' : 'Unpaid'}
                        </span>
                      </div>
                      <div className="bill-meta">
                        <span className="pill">{item.type}</span>
                        {item.dueDay && <span>Due: Day {item.dueDay}</span>}
                      </div>
                    </div>
                  </label>

                  <div className="bill-right">
                    <span className="bill-amount">€{item.amount.toFixed(2)}</span>
                    <button
                      type="button"
                      className="btn-delete"
                      onClick={() => deleteBill(item.id)}
                      title="Delete bill"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default App;
