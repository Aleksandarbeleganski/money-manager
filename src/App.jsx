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

const SAMPLE_DATA = {
  paycheck: 2600,
  monthlyBudget: 1650,
  savingsGoal: 10000,
  currentSaved: 3200,
  monthlySavingsPlan: 500,
  expenses: [
    { id: 1, name: 'Apartment Rent', type: 'Housing & Utilities', amount: 750, dueDay: 1, paid: true },
    { id: 2, name: 'Electricity & Water', type: 'Housing & Utilities', amount: 110, dueDay: 10, paid: true },
    { id: 3, name: 'Fiber Internet & Mobile', type: 'Subscriptions & Phone', amount: 45, dueDay: 15, paid: false },
    { id: 4, name: 'Weekly Groceries', type: 'Groceries & Food', amount: 420, dueDay: 20, paid: false },
    { id: 5, name: 'Fuel & Transit', type: 'Transport & Car', amount: 140, dueDay: 25, paid: false },
  ],
};

function loadSavedState() {
  try {
    const raw = localStorage.getItem('money_manager_v1');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function App() {
  const saved = loadSavedState();

  // Income, Budget & Savings states
  const [paycheck, setPaycheck] = useState(saved?.paycheck ?? '');
  const [monthlyBudget, setMonthlyBudget] = useState(saved?.monthlyBudget ?? '');
  const [savingsGoal, setSavingsGoal] = useState(saved?.savingsGoal ?? '');
  const [currentSaved, setCurrentSaved] = useState(saved?.currentSaved ?? '');
  const [monthlySavingsPlan, setMonthlySavingsPlan] = useState(saved?.monthlySavingsPlan ?? '');

  // Monthly bills list
  const [expenses, setExpenses] = useState(saved?.expenses ?? []);

  // New bill form inputs
  const [billName, setBillName] = useState('');
  const [billType, setBillType] = useState(BILL_TYPES[0]);
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('');
  const [filterType, setFilterType] = useState('All');

  // Auto-save whenever any financial value changes
  useEffect(() => {
    const payload = {
      paycheck,
      monthlyBudget,
      savingsGoal,
      currentSaved,
      monthlySavingsPlan,
      expenses,
    };
    localStorage.setItem('money_manager_v1', JSON.stringify(payload));
  }, [paycheck, monthlyBudget, savingsGoal, currentSaved, monthlySavingsPlan, expenses]);

  // Numeric conversions for safe math
  const numPaycheck = Number(paycheck) || 0;
  const numBudget = Number(monthlyBudget) || 0;
  const numGoal = Number(savingsGoal) || 0;
  const numSaved = Number(currentSaved) || 0;
  const numMonthlySavings = Number(monthlySavingsPlan) || 0;

  // Core money management calculations
  const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
  const paidTotal = expenses.filter((item) => item.paid).reduce((sum, item) => sum + item.amount, 0);
  const unpaidTotal = totalExpenses - paidTotal;

  const budgetRemaining = numBudget - totalExpenses;
  const isOverBudget = numBudget > 0 && totalExpenses > numBudget;
  const budgetPercent = numBudget > 0 ? Math.min(100, Math.round((totalExpenses / numBudget) * 100)) : 0;

  // Cash left after paying all monthly bills AND setting aside planned savings
  const safeToSpend = numPaycheck - totalExpenses - numMonthlySavings;

  // Savings goal progress
  const savingsPercent = numGoal > 0 ? Math.min(100, Math.round((numSaved / numGoal) * 100)) : 0;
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
      paid: false,
    };

    setExpenses([newBill, ...expenses]);
    setBillName('');
    setBillAmount('');
    setBillDueDay('');
  };

  const togglePaid = (id) => {
    setExpenses(
      expenses.map((item) => (item.id === id ? { ...item, paid: !item.paid } : item))
    );
  };

  const deleteBill = (id) => {
    setExpenses(expenses.filter((item) => item.id !== id));
  };

  const handleDepositMonthlySavings = () => {
    if (numMonthlySavings <= 0) return;
    setCurrentSaved(numSaved + numMonthlySavings);
  };

  const handleLoadSample = () => {
    setPaycheck(SAMPLE_DATA.paycheck);
    setMonthlyBudget(SAMPLE_DATA.monthlyBudget);
    setSavingsGoal(SAMPLE_DATA.savingsGoal);
    setCurrentSaved(SAMPLE_DATA.currentSaved);
    setMonthlySavingsPlan(SAMPLE_DATA.monthlySavingsPlan);
    setExpenses(SAMPLE_DATA.expenses);
  };

  const handleResetAll = () => {
    setPaycheck('');
    setMonthlyBudget('');
    setSavingsGoal('');
    setCurrentSaved('');
    setMonthlySavingsPlan('');
    setExpenses([]);
    localStorage.removeItem('money_manager_v1');
  };

  const filteredExpenses =
    filterType === 'All' ? expenses : expenses.filter((item) => item.type === filterType);

  // Group totals by bill category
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
          <p>Plan your paycheck, track monthly bills, and hit your savings target.</p>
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

      {/* Step 1: Income, Budget & Savings Inputs */}
      <section className="card">
        <h2>1. Your Monthly Plan</h2>
        <div className="plan-grid">
          <label>
            <span>Monthly Paycheck (€)</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="e.g. 2500"
              value={paycheck}
              onChange={(e) => setPaycheck(e.target.value === '' ? '' : Number(e.target.value))}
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
              onChange={(e) => setMonthlyBudget(e.target.value === '' ? '' : Number(e.target.value))}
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
                setMonthlySavingsPlan(e.target.value === '' ? '' : Number(e.target.value))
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
              onChange={(e) => setSavingsGoal(e.target.value === '' ? '' : Number(e.target.value))}
            />
          </label>

          <label>
            <span>Already Saved So Far (€)</span>
            <input
              type="number"
              min="0"
              step="50"
              placeholder="e.g. 2000"
              value={currentSaved}
              onChange={(e) => setCurrentSaved(e.target.value === '' ? '' : Number(e.target.value))}
            />
          </label>
        </div>
      </section>

      {/* Step 2: Live Financial Dashboard */}
      <section className="summary-grid">
        <div className="stat-card">
          <span className="stat-label">Total Monthly Bills</span>
          <strong className="stat-value">€{totalExpenses.toFixed(2)}</strong>
          <small className="stat-sub">
            Paid: €{paidTotal.toFixed(2)} | Unpaid: €{unpaidTotal.toFixed(2)}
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
          <small className="stat-sub">Paycheck minus bills & planned savings</small>
        </div>

        <div className="stat-card">
          <span className="stat-label">Savings Goal Progress</span>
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
          <h2>2. Add a Monthly Bill or Expense</h2>
          <form className="bill-form" onSubmit={handleAddBill}>
            <label>
              <span>Bill Name</span>
              <input
                type="text"
                placeholder="e.g. Electricity, Rent, Netflix"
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
            <h2>3. Your Monthly Bills ({filteredExpenses.length})</h2>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="All">All Bill Types</option>
              {BILL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {filteredExpenses.length === 0 ? (
            <p className="empty-text">
              No bills added yet. Add your monthly expenses on the left or click{' '}
              <strong>Load Example</strong> at the top.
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
                      <strong>{item.name}</strong>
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
