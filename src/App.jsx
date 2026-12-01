import { useState, useEffect, useMemo } from 'react';
import './App.css';

const DEFAULT_CATEGORIES = [
  { id: 'housing', name: 'Housing & Utilities', color: '#2563eb', icon: '🏠', bucket: 'needs' },
  { id: 'groceries', name: 'Groceries & Food', color: '#16a34a', icon: '🛒', bucket: 'needs' },
  { id: 'transport', name: 'Transport & Car', color: '#0891b2', icon: '🚗', bucket: 'needs' },
  { id: 'subs', name: 'Subscriptions & Phone', color: '#7c3aed', icon: '📱', bucket: 'wants' },
  { id: 'health', name: 'Insurance & Health', color: '#db2777', icon: '🩺', bucket: 'needs' },
  { id: 'debt', name: 'Debt & Loans', color: '#dc2626', icon: '🏦', bucket: 'needs' },
  { id: 'fun', name: 'Entertainment & Dining', color: '#ea580c', icon: '🎬', bucket: 'wants' },
  { id: 'other', name: 'Other Expenses', color: '#475569', icon: '📦', bucket: 'wants' },
];

const ACCENT_PRESETS = [
  { name: 'Royal Blue', hex: '#2563eb' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Cyber Purple', hex: '#7c3aed' },
  { name: 'Sunset Rose', hex: '#e11d48' },
  { name: 'Amber Gold', hex: '#d97706' },
  { name: 'Ocean Teal', hex: '#0d9488' },
];

const CURRENCIES = ['€', 'лв.', '$', '£', 'CHF'];

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getTodayInfo() {
  const now = new Date();
  return {
    monthKey: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    day: now.getDate(),
  };
}

function shiftMonth(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatShortMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short' });
}

function getDaysInMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

// Monday = 0 ... Sunday = 6
function getFirstWeekdayMondayStart(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const jsDay = new Date(year, month - 1, 1).getDay();
  return (jsDay + 6) % 7;
}

function mapLegacyCategoryName(typeName, categories) {
  if (!typeName) return categories[0].id;
  const exact = categories.find(
    (c) => c.id === typeName || c.name.toLowerCase() === typeName.toLowerCase()
  );
  if (exact) return exact.id;
  const partial = categories.find((c) =>
    c.name.toLowerCase().includes(typeName.split(' ')[0].toLowerCase())
  );
  return partial ? partial.id : 'other';
}

const DEFAULT_SETTINGS = {
  currency: '€',
  themeMode: 'light',
  accentColor: '#2563eb',
  payday: 1,
  categories: DEFAULT_CATEGORIES,
};

function loadInitialState() {
  const currentMonth = getCurrentMonthKey();

  try {
    const rawV3 = localStorage.getItem('money_manager_v3');
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      if (parsed && parsed.monthsData) {
        return {
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          savingsGoal: parsed.savingsGoal ?? '',
          currentSaved: parsed.currentSaved ?? '',
          monthsData: parsed.monthsData,
        };
      }
    }

    const rawV2 = localStorage.getItem('money_manager_v2');
    if (rawV2) {
      const v2 = JSON.parse(rawV2);
      const migratedMonths = {};
      Object.entries(v2.monthsData || {}).forEach(([mKey, mVal]) => {
        migratedMonths[mKey] = {
          paycheck: mVal.paycheck ?? '',
          monthlyBudget: mVal.monthlyBudget ?? '',
          monthlySavingsPlan: mVal.monthlySavingsPlan ?? '',
          payday: 1,
          expenses: (mVal.expenses || []).map((exp) => ({
            id: exp.id || Date.now() + Math.random(),
            name: exp.name,
            categoryId: mapLegacyCategoryName(exp.type, DEFAULT_CATEGORIES),
            amount: Number(exp.amount) || 0,
            dueDay: exp.dueDay ? Number(exp.dueDay) : 1,
            paid: Boolean(exp.paid),
            recurring: true,
            note: '',
          })),
        };
      });
      return {
        settings: DEFAULT_SETTINGS,
        savingsGoal: v2.savingsGoal ?? '',
        currentSaved: v2.currentSaved ?? '',
        monthsData: Object.keys(migratedMonths).length
          ? migratedMonths
          : {
              [currentMonth]: {
                paycheck: '',
                monthlyBudget: '',
                monthlySavingsPlan: '',
                payday: 1,
                expenses: [],
              },
            },
      };
    }

    const rawV1 = localStorage.getItem('money_manager_v1');
    if (rawV1) {
      const v1 = JSON.parse(rawV1);
      return {
        settings: DEFAULT_SETTINGS,
        savingsGoal: v1.savingsGoal ?? '',
        currentSaved: v1.currentSaved ?? '',
        monthsData: {
          [currentMonth]: {
            paycheck: v1.paycheck ?? '',
            monthlyBudget: v1.monthlyBudget ?? '',
            monthlySavingsPlan: v1.monthlySavingsPlan ?? '',
            payday: 1,
            expenses: (v1.expenses || []).map((exp) => ({
              id: exp.id || Date.now() + Math.random(),
              name: exp.name,
              categoryId: mapLegacyCategoryName(exp.type, DEFAULT_CATEGORIES),
              amount: Number(exp.amount) || 0,
              dueDay: exp.dueDay ? Number(exp.dueDay) : 1,
              paid: Boolean(exp.paid),
              recurring: true,
              note: '',
            })),
          },
        },
      };
    }
  } catch {
    // Fallback to clean state
  }

  return {
    settings: DEFAULT_SETTINGS,
    savingsGoal: '',
    currentSaved: '',
    monthsData: {
      [currentMonth]: {
        paycheck: '',
        monthlyBudget: '',
        monthlySavingsPlan: '',
        payday: 1,
        expenses: [],
      },
    },
  };
}

function App() {
  const initial = loadInitialState();
  const todayInfo = getTodayInfo();

  const [settings, setSettings] = useState(initial.settings);
  const [selectedMonth, setSelectedMonth] = useState(todayInfo.monthKey);
  const [monthsData, setMonthsData] = useState(initial.monthsData);
  const [savingsGoal, setSavingsGoal] = useState(initial.savingsGoal);
  const [currentSaved, setCurrentSaved] = useState(initial.currentSaved);

  // UI Navigation, Panels & Safe Two-Click Resets
  const [activeTab, setActiveTab] = useState('split'); // 'split' | 'calendar' | 'analytics'
  const [selectedDay, setSelectedDay] = useState(todayInfo.day);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmClearMonth, setConfirmClearMonth] = useState(false);

  // Add Bill Form States
  const [billName, setBillName] = useState('');
  const [billCategoryId, setBillCategoryId] = useState(
    initial.settings.categories[0]?.id || 'housing'
  );
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState(String(todayInfo.day));
  const [billAlreadyPaid, setBillAlreadyPaid] = useState(false);
  const [billRecurring, setBillRecurring] = useState(true);
  const [billNote, setBillNote] = useState('');

  // Inline Edit Bill State
  const [editingBill, setEditingBill] = useState(null);

  // Custom Category Creator States
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('✨');
  const [newCatColor, setNewCatColor] = useState('#10b981');
  const [newCatBucket, setNewCatBucket] = useState('needs');

  // Filter & Sort States
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [sortBy, setSortBy] = useState('dueDay');

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(
      'money_manager_v3',
      JSON.stringify({
        settings,
        savingsGoal,
        currentSaved,
        monthsData,
      })
    );
  }, [settings, savingsGoal, currentSaved, monthsData]);

  // Apply Dark/Light theme and dynamic Accent Color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.themeMode);
    document.documentElement.style.setProperty('--accent', settings.accentColor);
  }, [settings.themeMode, settings.accentColor]);

  // Auto-cancel unconfirmed reset buttons after 4 seconds
  useEffect(() => {
    if (!confirmResetAll) return;
    const t = setTimeout(() => setConfirmResetAll(false), 4000);
    return () => clearTimeout(t);
  }, [confirmResetAll]);

  useEffect(() => {
    if (!confirmClearMonth) return;
    const t = setTimeout(() => setConfirmClearMonth(false), 4000);
    return () => clearTimeout(t);
  }, [confirmClearMonth]);

  const triggerCelebration = (msg) => {
    setCelebrationMsg(msg);
    setTimeout(() => setCelebrationMsg(''), 3200);
  };

  // Active month data
  const prevMonthKey = shiftMonth(selectedMonth, -1);
  const prevMonthData = monthsData[prevMonthKey];
  const currentMonthData = monthsData[selectedMonth] || {
    paycheck: prevMonthData?.paycheck ?? '',
    monthlyBudget: prevMonthData?.monthlyBudget ?? '',
    monthlySavingsPlan: prevMonthData?.monthlySavingsPlan ?? '',
    payday: prevMonthData?.payday ?? settings.payday ?? 1,
    expenses: [],
  };

  const { paycheck, monthlyBudget, monthlySavingsPlan, expenses } = currentMonthData;
  const daysInSelectedMonth = getDaysInMonth(selectedMonth);

  const rawPayday =
    currentMonthData.payday !== undefined
      ? currentMonthData.payday
      : prevMonthData?.payday ?? settings.payday ?? 1;

  const effectivePayday = Math.min(
    daysInSelectedMonth,
    Math.max(1, Number(rawPayday) || 1)
  );

  const updateCurrentMonth = (patch) => {
    setMonthsData((prev) => {
      const existing = prev[selectedMonth] || {
        paycheck: prevMonthData?.paycheck ?? '',
        monthlyBudget: prevMonthData?.monthlyBudget ?? '',
        monthlySavingsPlan: prevMonthData?.monthlySavingsPlan ?? '',
        payday: prevMonthData?.payday ?? settings.payday ?? 1,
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

  const updateSettings = (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handlePaydayInputChange = (val) => {
    if (val === '') {
      updateCurrentMonth({ payday: '' });
      return;
    }
    const clamped = Math.min(31, Math.max(1, Number(val)));
    updateCurrentMonth({ payday: clamped });
    updateSettings({ payday: clamped });
  };

  const handleSetCalendarDayAsPayday = (day) => {
    updateCurrentMonth({ payday: day });
    updateSettings({ payday: day });
    triggerCelebration(`💰 Payday moved to Day ${day}!`);
  };

  const getCategoryById = (catId) =>
    settings.categories.find((c) => c.id === catId) ||
    settings.categories[0] || {
      id: 'other',
      name: 'Other',
      color: '#64748b',
      icon: '📦',
      bucket: 'wants',
    };

  const cur = settings.currency;
  const formatMoney = (val) => `${cur}${Number(val || 0).toFixed(2)}`;
  const formatMoneyShort = (val) => `${cur}${Math.round(Number(val || 0))}`;

  // Core Financial Math
  const numPaycheck = Number(paycheck) || 0;
  const numBudget = Number(monthlyBudget) || 0;
  const numMonthlySavings = Number(monthlySavingsPlan) || 0;
  const numGoal = Number(savingsGoal) || 0;
  const numSaved = Number(currentSaved) || 0;

  const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
  const paidExpenses = expenses.filter((item) => item.paid);
  const unpaidExpenses = expenses.filter((item) => !item.paid);

  const paidTotal = paidExpenses.reduce((sum, item) => sum + item.amount, 0);
  const unpaidTotal = unpaidExpenses.reduce((sum, item) => sum + item.amount, 0);

  const isPastMonth = selectedMonth < todayInfo.monthKey;
  const isCurrentMonth = selectedMonth === todayInfo.monthKey;

  const isBillOverdue = (bill) => {
    if (bill.paid) return false;
    if (isPastMonth) return true;
    if (isCurrentMonth && bill.dueDay && bill.dueDay < todayInfo.day) return true;
    return false;
  };

  const overdueExpenses = expenses.filter(isBillOverdue);
  const overdueTotal = overdueExpenses.reduce((sum, b) => sum + b.amount, 0);

  const budgetRemaining = numBudget - totalExpenses;
  const isOverBudget = numBudget > 0 && totalExpenses > numBudget;
  const budgetPercent =
    numBudget > 0 ? Math.min(100, Math.round((totalExpenses / numBudget) * 100)) : 0;

  const safeToSpend = numPaycheck - totalExpenses - numMonthlySavings;

  // Payday countdown helper
  const paydayStatusText = useMemo(() => {
    if (!isCurrentMonth) {
      return `Payday: ${formatShortMonth(selectedMonth)} ${effectivePayday}`;
    }
    if (todayInfo.day === effectivePayday) {
      return '🎉 Today is Payday!';
    }
    if (todayInfo.day < effectivePayday) {
      const diff = effectivePayday - todayInfo.day;
      return `Payday: Day ${effectivePayday} (in ${diff} day${diff === 1 ? '' : 's'})`;
    }
    const nextMonthKey = shiftMonth(selectedMonth, 1);
    const nextPayday = Math.min(getDaysInMonth(nextMonthKey), effectivePayday);
    const daysLeftThisMonth = daysInSelectedMonth - todayInfo.day;
    const totalWait = daysLeftThisMonth + nextPayday;
    return `Next Payday: ${formatShortMonth(nextMonthKey)} ${nextPayday} (in ${totalWait}d)`;
  }, [isCurrentMonth, selectedMonth, effectivePayday, todayInfo.day, daysInSelectedMonth]);

  // Savings Goal Math
  const savingsPercent =
    numGoal > 0 ? Math.min(100, Math.round((numSaved / numGoal) * 100)) : 0;
  const remainingForGoal = Math.max(0, numGoal - numSaved);
  const monthsToGoal =
    remainingForGoal === 0
      ? 0
      : numMonthlySavings > 0
      ? Math.ceil(remainingForGoal / numMonthlySavings)
      : null;

  // Financial Health Score (0 - 100)
  const healthScore = useMemo(() => {
    let score = 50;
    if (numPaycheck > 0) {
      const savingsRate = numMonthlySavings / numPaycheck;
      if (savingsRate >= 0.2) score += 20;
      else if (savingsRate >= 0.1) score += 10;
      if (safeToSpend >= 0) score += 15;
      else score -= 15;
    }
    if (numBudget > 0) {
      if (!isOverBudget) score += 15;
      else score -= 15;
    }
    if (overdueExpenses.length === 0 && expenses.length > 0) score += 10;
    else score -= overdueExpenses.length * 5;
    return Math.max(0, Math.min(100, score));
  }, [
    numPaycheck,
    numMonthlySavings,
    safeToSpend,
    numBudget,
    isOverBudget,
    overdueExpenses.length,
    expenses.length,
  ]);

  // 50 / 30 / 20 Rule Breakdown
  const needsTotal = expenses
    .filter((b) => getCategoryById(b.categoryId).bucket === 'needs')
    .reduce((s, b) => s + b.amount, 0);
  const wantsTotal = expenses
    .filter((b) => getCategoryById(b.categoryId).bucket === 'wants')
    .reduce((s, b) => s + b.amount, 0);

  // Calendar Grid Cells
  const calendarCells = useMemo(() => {
    const totalDays = getDaysInMonth(selectedMonth);
    const leadingBlanks = getFirstWeekdayMondayStart(selectedMonth);
    const cells = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ type: 'blank', key: `blank-${i}` });
    }
    for (let day = 1; day <= totalDays; day++) {
      const dayBills = expenses.filter((b) => (b.dueDay || 1) === day);
      cells.push({
        type: 'day',
        key: `day-${day}`,
        day,
        bills: dayBills,
        isToday: isCurrentMonth && day === todayInfo.day,
        isPayday: effectivePayday === day,
      });
    }
    return cells;
  }, [selectedMonth, expenses, isCurrentMonth, todayInfo.day, effectivePayday]);

  const selectedDayBills = expenses.filter((b) => (b.dueDay || 1) === selectedDay);

  // Category Breakdown for Donut Chart
  const categoryBreakdown = useMemo(() => {
    return settings.categories
      .map((cat) => {
        const sum = expenses
          .filter((item) => item.categoryId === cat.id)
          .reduce((acc, item) => acc + item.amount, 0);
        return { ...cat, sum };
      })
      .filter((cat) => cat.sum > 0)
      .sort((a, b) => b.sum - a.sum);
  }, [settings.categories, expenses]);

  // 6-Month Trend Data
  const sixMonthTrend = useMemo(() => {
    const keys = [];
    for (let i = -5; i <= 0; i++) {
      keys.push(shiftMonth(selectedMonth, i));
    }
    return keys.map((mKey) => {
      const mData = monthsData[mKey];
      const mExpenses = mData?.expenses || [];
      const total = mExpenses.reduce((s, b) => s + b.amount, 0);
      const paid = mExpenses.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0);
      return {
        monthKey: mKey,
        label: formatShortMonth(mKey),
        total,
        paid,
        unpaid: total - paid,
        paycheck: Number(mData?.paycheck) || 0,
      };
    });
  }, [selectedMonth, monthsData]);

  // Handlers
  const handleSelectCalendarDay = (day) => {
    setSelectedDay(day);
    setBillDueDay(String(day));
  };

  const handleAddBill = (e) => {
    e.preventDefault();
    const cleanName = billName.trim();
    const numericAmount = Number(billAmount);
    if (!cleanName || numericAmount <= 0) return;

    const clampedDay = Math.min(daysInSelectedMonth, Math.max(1, Number(billDueDay) || 1));

    const newBill = {
      id: Date.now(),
      name: cleanName,
      categoryId: billCategoryId,
      amount: numericAmount,
      dueDay: clampedDay,
      paid: billAlreadyPaid,
      recurring: billRecurring,
      note: billNote.trim(),
    };

    updateCurrentMonth({ expenses: [newBill, ...expenses] });
    setSelectedDay(clampedDay);
    setBillName('');
    setBillAmount('');
    setBillNote('');
    setBillAlreadyPaid(false);
    triggerCelebration(
      billAlreadyPaid
        ? `Added & marked "${cleanName}" as Paid!`
        : `Scheduled "${cleanName}" for Day ${clampedDay}`
    );
  };

  const togglePaid = (id) => {
    const target = expenses.find((item) => item.id === id);
    const becomingPaid = target && !target.paid;
    updateCurrentMonth({
      expenses: expenses.map((item) =>
        item.id === id ? { ...item, paid: !item.paid } : item
      ),
    });
    if (becomingPaid) {
      triggerCelebration(`Paid: ${target.name} (${formatMoney(target.amount)})`);
    }
  };

  const handleSaveEditedBill = (e) => {
    e.preventDefault();
    if (!editingBill || !editingBill.name.trim() || Number(editingBill.amount) <= 0) return;
    updateCurrentMonth({
      expenses: expenses.map((item) =>
        item.id === editingBill.id
          ? {
              ...editingBill,
              name: editingBill.name.trim(),
              amount: Number(editingBill.amount),
              dueDay: Math.min(
                daysInSelectedMonth,
                Math.max(1, Number(editingBill.dueDay) || 1)
              ),
            }
          : item
      ),
    });
    setEditingBill(null);
    triggerCelebration('Bill updated!');
  };

  const deleteBill = (id) => {
    updateCurrentMonth({
      expenses: expenses.filter((item) => item.id !== id),
    });
  };

  const handleMarkDueBillsPaid = () => {
    updateCurrentMonth({
      expenses: expenses.map((item) =>
        isBillOverdue(item) || (isCurrentMonth && item.dueDay === todayInfo.day)
          ? { ...item, paid: true }
          : item
      ),
    });
    triggerCelebration('All due & overdue bills marked Paid!');
  };

  const handleCopyRecurringFromPrevMonth = () => {
    if (!prevMonthData || prevMonthData.expenses.length === 0) return;
    const recurringBills = prevMonthData.expenses.filter((b) => b.recurring !== false);
    const sourceList = recurringBills.length > 0 ? recurringBills : prevMonthData.expenses;

    const copied = sourceList.map((item, idx) => ({
      ...item,
      id: Date.now() + idx,
      paid: false,
    }));

    updateCurrentMonth({
      paycheck: paycheck || prevMonthData.paycheck,
      monthlyBudget: monthlyBudget || prevMonthData.monthlyBudget,
      monthlySavingsPlan: monthlySavingsPlan || prevMonthData.monthlySavingsPlan,
      payday: prevMonthData.payday ?? effectivePayday,
      expenses: [...copied, ...expenses],
    });
    triggerCelebration(`Imported ${copied.length} bills from ${formatMonthLabel(prevMonthKey)}`);
  };

  const handleRolloverToNextMonth = () => {
    const nextMonthKey = shiftMonth(selectedMonth, 1);
    const existingNext = monthsData[nextMonthKey];

    if (!existingNext || existingNext.expenses.length === 0) {
      const recurringBills = expenses.filter((b) => b.recurring !== false);
      const sourceList = recurringBills.length > 0 ? recurringBills : expenses;
      const rolledOver = sourceList.map((item, idx) => ({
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
          payday: effectivePayday,
          expenses: rolledOver,
        },
      }));
    }
    setSelectedMonth(nextMonthKey);
    setSelectedDay(1);
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const newCat = {
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      icon: newCatIcon || '🏷️',
      color: newCatColor,
      bucket: newCatBucket,
    };
    updateSettings({ categories: [...settings.categories, newCat] });
    setBillCategoryId(newCat.id);
    setNewCatName('');
    triggerCelebration(`Added category "${newCat.name}"`);
  };

  const handleDeleteCategory = (catId) => {
    if (settings.categories.length <= 1) return;
    const remaining = settings.categories.filter((c) => c.id !== catId);
    updateSettings({ categories: remaining });
    if (billCategoryId === catId) setBillCategoryId(remaining[0].id);
  };

  const handleDepositMonthlySavings = () => {
    if (numMonthlySavings <= 0) return;
    const updated = numSaved + numMonthlySavings;
    setCurrentSaved(updated);
    if (numGoal > 0 && updated >= numGoal) {
      triggerCelebration('🎉 Congratulations! You reached 100% of your Savings Goal!');
    } else {
      triggerCelebration(`Added ${formatMoney(numMonthlySavings)} to your Savings!`);
    }
  };

  // Export & Import Backups
  const handleExportJSON = () => {
    const blob = new Blob(
      [JSON.stringify({ settings, savingsGoal, currentSaved, monthsData }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `money-manager-backup-${selectedMonth}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (parsed.monthsData) {
          setSettings({ ...DEFAULT_SETTINGS, ...(parsed.settings || {}) });
          setSavingsGoal(parsed.savingsGoal ?? '');
          setCurrentSaved(parsed.currentSaved ?? '');
          setMonthsData(parsed.monthsData);
          triggerCelebration('Backup restored successfully!');
        }
      } catch {
        triggerCelebration('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleExportCSV = () => {
    const headers = [
      'Month',
      'Due Day',
      'Bill Name',
      'Category',
      'Amount',
      'Status',
      'Recurring',
      'Note',
    ];
    const rows = expenses.map((b) => [
      selectedMonth,
      b.dueDay || 1,
      `"${b.name.replace(/"/g, '""')}"`,
      `"${getCategoryById(b.categoryId).name}"`,
      b.amount.toFixed(2),
      b.paid ? 'Paid' : 'Unpaid',
      b.recurring !== false ? 'Yes' : 'No',
      `"${(b.note || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bills-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadRichDemo = () => {
    const lastMonth = shiftMonth(todayInfo.monthKey, -1);
    setSelectedMonth(todayInfo.monthKey);
    setSavingsGoal(12000);
    setCurrentSaved(4850);
    setConfirmResetAll(false);
    setMonthsData((prev) => ({
      ...prev,
      [lastMonth]: {
        paycheck: 2800,
        monthlyBudget: 1750,
        monthlySavingsPlan: 600,
        payday: effectivePayday,
        expenses: [
          { id: 101, name: 'Apartment Rent', categoryId: 'housing', amount: 750, dueDay: 1, paid: true, recurring: true, note: 'Bank transfer' },
          { id: 102, name: 'Electricity & Heating', categoryId: 'housing', amount: 135, dueDay: 8, paid: true, recurring: true, note: '' },
          { id: 103, name: 'Fiber Internet & Mobile', categoryId: 'subs', amount: 42, dueDay: 12, paid: true, recurring: true, note: 'Auto-debit' },
          { id: 104, name: 'Supermarket Groceries', categoryId: 'groceries', amount: 440, dueDay: 18, paid: true, recurring: true, note: '' },
          { id: 105, name: 'Fuel & Car Insurance', categoryId: 'transport', amount: 190, dueDay: 24, paid: true, recurring: true, note: '' },
        ],
      },
      [todayInfo.monthKey]: {
        paycheck: 2800,
        monthlyBudget: 1750,
        monthlySavingsPlan: 600,
        payday: effectivePayday,
        expenses: [
          { id: 201, name: 'Apartment Rent', categoryId: 'housing', amount: 750, dueDay: 1, paid: true, recurring: true, note: 'Paid on the 1st' },
          { id: 202, name: 'Electricity & Water', categoryId: 'housing', amount: 118, dueDay: 6, paid: true, recurring: true, note: '' },
          { id: 203, name: 'Fiber Internet & Mobile', categoryId: 'subs', amount: 42, dueDay: 12, paid: false, recurring: true, note: 'Auto-debit' },
          { id: 204, name: 'Gym & Sports Pass', categoryId: 'health', amount: 55, dueDay: 15, paid: false, recurring: true, note: '' },
          { id: 205, name: 'Weekly Groceries Budget', categoryId: 'groceries', amount: 420, dueDay: 20, paid: false, recurring: true, note: '' },
          { id: 206, name: 'Fuel & Transit', categoryId: 'transport', amount: 145, dueDay: 24, paid: false, recurring: true, note: '' },
          { id: 207, name: 'Concert & Weekend Out', categoryId: 'fun', amount: 120, dueDay: 28, paid: false, recurring: false, note: 'One-time event' },
        ],
      },
    }));
    triggerCelebration('Loaded 2-Month Demo! Click "Clear All Data" anytime to wipe it.');
  };

  // Safe two-step wipe of current month only
  const handleClearCurrentMonth = () => {
    if (!confirmClearMonth) {
      setConfirmClearMonth(true);
      return;
    }
    setMonthsData((prev) => ({
      ...prev,
      [selectedMonth]: {
        paycheck: '',
        monthlyBudget: '',
        monthlySavingsPlan: '',
        payday: effectivePayday,
        expenses: [],
      },
    }));
    setConfirmClearMonth(false);
    triggerCelebration(`Cleared all bills & plan for ${formatMonthLabel(selectedMonth)}.`);
  };

  // Safe two-step wipe of ALL months & demo data
  const handleResetAll = () => {
    if (!confirmResetAll) {
      setConfirmResetAll(true);
      return;
    }
    const curMonth = getCurrentMonthKey();
    setSelectedMonth(curMonth);
    setSelectedDay(todayInfo.day);
    setMonthsData({
      [curMonth]: {
        paycheck: '',
        monthlyBudget: '',
        monthlySavingsPlan: '',
        payday: effectivePayday,
        expenses: [],
      },
    });
    setSavingsGoal('');
    setCurrentSaved('');
    setConfirmResetAll(false);
    localStorage.removeItem('money_manager_v1');
    localStorage.removeItem('money_manager_v2');
    localStorage.removeItem('money_manager_v3');
    triggerCelebration('All data cleared! You have a completely clean slate.');
  };

  // Filtered & Sorted Bills
  const visibleExpenses = useMemo(() => {
    return expenses
      .filter((item) => {
        const matchesCat = filterCategory === 'All' || item.categoryId === filterCategory;
        const matchesStatus =
          filterStatus === 'All' ||
          (filterStatus === 'Paid' && item.paid) ||
          (filterStatus === 'Unpaid' && !item.paid) ||
          (filterStatus === 'Overdue' && isBillOverdue(item));
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          item.name.toLowerCase().includes(q) ||
          (item.note && item.note.toLowerCase().includes(q));
        return matchesCat && matchesStatus && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'amountDesc') return b.amount - a.amount;
        if (sortBy === 'status') return Number(a.paid) - Number(b.paid);
        return (a.dueDay || 1) - (b.dueDay || 1);
      });
  }, [expenses, filterCategory, filterStatus, searchQuery, sortBy]);

  // SVG Donut Chart Segments
  const donutSegments = useMemo(() => {
    if (totalExpenses <= 0) return [];
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let cumulativeOffset = 0;

    return categoryBreakdown.map((cat) => {
      const fraction = cat.sum / totalExpenses;
      const strokeLength = fraction * circumference;
      const segment = {
        ...cat,
        percent: Math.round(fraction * 100),
        dashArray: `${strokeLength} ${circumference - strokeLength}`,
        dashOffset: -cumulativeOffset,
      };
      cumulativeOffset += strokeLength;
      return segment;
    });
  }, [categoryBreakdown, totalExpenses]);

  return (
    <div className="app-container">
      {celebrationMsg && <div className="toast-banner">{celebrationMsg}</div>}

      {/* Top Navigation & Theme Controls */}
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-logo">💎</div>
          <div>
            <h1>Wealth & Bill Calendar Studio</h1>
            <p>Visual calendar tracking, custom categories, cash-flow analytics & savings goals.</p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn-icon"
            onClick={() =>
              updateSettings({ themeMode: settings.themeMode === 'light' ? 'dark' : 'light' })
            }
            title="Toggle Dark / Light Mode"
          >
            {settings.themeMode === 'light' ? '🌙 Dark' : '☀️ Light'}
          </button>

          <button
            type="button"
            className={`btn-customize ${showCustomizer ? 'active' : ''}`}
            onClick={() => setShowCustomizer(!showCustomizer)}
          >
            🎨 Customize & Backup
          </button>

          <button type="button" className="btn-secondary" onClick={handleLoadRichDemo}>
            ✨ Load 2-Month Demo
          </button>

          <button
            type="button"
            className={confirmResetAll ? 'btn-danger-solid' : 'btn-danger-outline'}
            onClick={handleResetAll}
          >
            {confirmResetAll ? '⚠️ Confirm Clear All' : '🗑 Clear All Data'}
          </button>
        </div>
      </header>

      {/* Collapsible Customization & Backup Studio */}
      {showCustomizer && (
        <section className="customizer-panel card">
          <div className="customizer-grid">
            <div className="customizer-box">
              <h3>🎨 Colors & Currency</h3>
              <label>
                <span>Accent Color</span>
                <div className="swatch-row">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      className={`swatch ${settings.accentColor === preset.hex ? 'selected' : ''}`}
                      style={{ backgroundColor: preset.hex }}
                      onClick={() => updateSettings({ accentColor: preset.hex })}
                      title={preset.name}
                    />
                  ))}
                  <input
                    type="color"
                    value={settings.accentColor}
                    onChange={(e) => updateSettings({ accentColor: e.target.value })}
                    title="Pick custom color"
                  />
                </div>
              </label>

              <div className="form-row" style={{ marginTop: '12px' }}>
                <label>
                  <span>Currency Symbol</span>
                  <select
                    value={settings.currency}
                    onChange={(e) => updateSettings({ currency: e.target.value })}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Default Payday (1–31)</span>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={rawPayday}
                    onChange={(e) => handlePaydayInputChange(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="customizer-box">
              <h3>🏷️ Custom Bill Categories</h3>
              <form className="cat-creator" onSubmit={handleAddCustomCategory}>
                <input
                  type="text"
                  className="icon-input"
                  maxLength="2"
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  placeholder="✨"
                />
                <input
                  type="text"
                  placeholder="New category name..."
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                />
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                />
                <select value={newCatBucket} onChange={(e) => setNewCatBucket(e.target.value)}>
                  <option value="needs">Need (50%)</option>
                  <option value="wants">Want (30%)</option>
                </select>
                <button type="submit" className="btn-primary">
                  Add
                </button>
              </form>

              <div className="cat-chips">
                {settings.categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="cat-chip"
                    style={{ borderColor: cat.color, color: cat.color }}
                  >
                    {cat.icon} {cat.name}
                    {settings.categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        title="Remove category"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div className="customizer-box">
              <h3>💾 Data Backup & Export</h3>
              <p className="muted-sm">
                Export your calendar and bills to transfer between Mac and iPhone, or download a CSV for Excel/Numbers.
              </p>
              <div className="backup-buttons">
                <button type="button" className="btn-secondary" onClick={handleExportJSON}>
                  ⬇ Export Backup (.json)
                </button>
                <label className="btn-secondary file-label">
                  ⬆ Import Backup (.json)
                  <input type="file" accept=".json" onChange={handleImportJSON} hidden />
                </label>
                <button type="button" className="btn-secondary" onClick={handleExportCSV}>
                  📊 Export Month CSV
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Month Switcher & View Tabs */}
      <section className="month-toolbar">
        <div className="month-switcher">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setSelectedMonth(shiftMonth(selectedMonth, -1));
              setSelectedDay(1);
              setConfirmClearMonth(false);
            }}
          >
            ◀ Last Month
          </button>

          <div className="month-display">
            <strong>{formatMonthLabel(selectedMonth)}</strong>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedMonth(e.target.value);
                  setConfirmClearMonth(false);
                }
              }}
            />
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setSelectedMonth(shiftMonth(selectedMonth, 1));
              setSelectedDay(1);
              setConfirmClearMonth(false);
            }}
          >
            Next Month ▶
          </button>

          {selectedMonth !== todayInfo.monthKey && (
            <button
              type="button"
              className="btn-outline-accent"
              onClick={() => {
                setSelectedMonth(todayInfo.monthKey);
                setSelectedDay(todayInfo.day);
              }}
            >
              Jump to Today
            </button>
          )}

          <button
            type="button"
            className={confirmClearMonth ? 'btn-danger-solid' : 'btn-secondary'}
            onClick={handleClearCurrentMonth}
            title="Clear only this month's bills and plan"
          >
            {confirmClearMonth
              ? `⚠️ Confirm Clear ${formatShortMonth(selectedMonth)}`
              : `🧹 Clear ${formatShortMonth(selectedMonth)}`}
          </button>
        </div>

        <div className="view-tabs">
          <button
            type="button"
            className={activeTab === 'split' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => setActiveTab('split')}
          >
            📅 Calendar + Bills
          </button>
          <button
            type="button"
            className={activeTab === 'calendar' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => setActiveTab('calendar')}
          >
            🗓 Full Calendar
          </button>
          <button
            type="button"
            className={activeTab === 'analytics' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => setActiveTab('analytics')}
          >
            📈 Charts & 50/30/20
          </button>
        </div>
      </section>

      {/* Top Financial KPIs + Health Score */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Paid vs. Remaining ({formatShortMonth(selectedMonth)})</span>
          <div className="kpi-main">
            <span className="text-success">{formatMoney(paidTotal)}</span>
            <span className="kpi-divider">/</span>
            <span>{formatMoney(totalExpenses)}</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill fill-success"
              style={{
                width: `${totalExpenses > 0 ? Math.round((paidTotal / totalExpenses) * 100) : 0}%`,
              }}
            />
          </div>
          <small className="kpi-sub">
            Unpaid: <strong>{formatMoney(unpaidTotal)}</strong>
            {overdueTotal > 0 && (
              <span className="text-danger"> • Overdue: {formatMoney(overdueTotal)}</span>
            )}
          </small>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Monthly Budget</span>
          <div className={`kpi-main ${isOverBudget ? 'text-danger' : 'text-accent'}`}>
            {numBudget > 0
              ? isOverBudget
                ? `-${formatMoney(Math.abs(budgetRemaining))} over`
                : `${formatMoney(budgetRemaining)} left`
              : 'Set budget below'}
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${isOverBudget ? 'fill-danger' : 'fill-accent'}`}
              style={{ width: `${budgetPercent}%` }}
            />
          </div>
          <small className="kpi-sub">
            {budgetPercent}% of {formatMoneyShort(numBudget)} budget used
          </small>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Safe-to-Spend & Payday</span>
          <div className={`kpi-main ${safeToSpend < 0 ? 'text-danger' : 'text-success'}`}>
            {formatMoney(safeToSpend)}
          </div>
          <small className="kpi-sub">
            <strong>{paydayStatusText}</strong>
          </small>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Savings Goal ({savingsPercent}%)</span>
          <div className="kpi-main">
            {formatMoneyShort(numSaved)} / {formatMoneyShort(numGoal)}
          </div>
          <div className="progress-track">
            <div className="progress-fill fill-success" style={{ width: `${savingsPercent}%` }} />
          </div>
          <div className="kpi-footer-row">
            <small className="kpi-sub">
              {monthsToGoal === 0
                ? '🎉 Goal Reached!'
                : monthsToGoal
                ? `~${monthsToGoal} mo left`
                : 'Set monthly target'}
            </small>
            {numMonthlySavings > 0 && (
              <button type="button" className="btn-mini" onClick={handleDepositMonthlySavings}>
                +{formatMoneyShort(numMonthlySavings)}
              </button>
            )}
          </div>
        </div>

        <div className="kpi-card health-card">
          <span className="kpi-label">Money Health Score</span>
          <div className="health-row">
            <strong
              className={`health-score ${
                healthScore >= 75 ? 'text-success' : healthScore >= 45 ? 'text-amber' : 'text-danger'
              }`}
            >
              {healthScore}/100
            </strong>
            <span className="health-tag">
              {healthScore >= 75 ? 'Thriving' : healthScore >= 45 ? 'Balanced' : 'Needs Attention'}
            </span>
          </div>
          <small className="kpi-sub">
            {overdueExpenses.length > 0
              ? `${overdueExpenses.length} overdue bill(s) need attention`
              : 'Zero overdue bills this month!'}
          </small>
        </div>
      </section>

      {/* Monthly Plan Bar with Changeable Payday */}
      <section className="card plan-bar-card">
        <div className="plan-bar-header">
          <h2>1. {formatMonthLabel(selectedMonth)} Income, Payday & Savings Plan</h2>
          <div className="plan-quick-actions">
            {overdueExpenses.length > 0 && (
              <button type="button" className="btn-warning" onClick={handleMarkDueBillsPaid}>
                ✓ Mark {overdueExpenses.length} Overdue Paid
              </button>
            )}
            {expenses.length > 0 && (
              <button
                type="button"
                className="btn-outline-accent"
                onClick={handleRolloverToNextMonth}
              >
                Rollover Recurring to {formatShortMonth(shiftMonth(selectedMonth, 1))} →
              </button>
            )}
          </div>
        </div>

        <div className="plan-grid">
          <label>
            <span>Paycheck ({cur})</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="2800"
              value={paycheck}
              onChange={(e) =>
                updateCurrentMonth({
                  paycheck: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            <span>💰 Payday (Day 1–31)</span>
            <input
              type="number"
              min="1"
              max="31"
              placeholder="1"
              value={rawPayday}
              onChange={(e) => handlePaydayInputChange(e.target.value)}
            />
          </label>

          <label>
            <span>Spending Budget ({cur})</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="1750"
              value={monthlyBudget}
              onChange={(e) =>
                updateCurrentMonth({
                  monthlyBudget: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            <span>Monthly Savings ({cur})</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="600"
              value={monthlySavingsPlan}
              onChange={(e) =>
                updateCurrentMonth({
                  monthlySavingsPlan: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            <span>Total Savings Goal ({cur})</span>
            <input
              type="number"
              min="0"
              step="50"
              placeholder="12000"
              value={savingsGoal}
              onChange={(e) =>
                setSavingsGoal(e.target.value === '' ? '' : Number(e.target.value))
              }
            />
          </label>

          <label>
            <span>Already Saved ({cur})</span>
            <input
              type="number"
              min="0"
              step="50"
              placeholder="4850"
              value={currentSaved}
              onChange={(e) =>
                setCurrentSaved(e.target.value === '' ? '' : Number(e.target.value))
              }
            />
          </label>
        </div>
      </section>

      {/* VISUAL CALENDAR SECTION */}
      {(activeTab === 'split' || activeTab === 'calendar') && (
        <section className="calendar-layout">
          <div className="card calendar-card">
            <div className="calendar-header">
              <div>
                <h2>🗓 {formatMonthLabel(selectedMonth)} Visual Bill Calendar</h2>
                <p className="muted-sm">
                  Click any day to inspect bills, schedule new ones, or move your Payday.
                </p>
              </div>
              <div className="calendar-legend">
                <span className="legend-item">
                  <i className="dot-paid" /> Paid
                </span>
                <span className="legend-item">
                  <i className="dot-unpaid" /> Upcoming
                </span>
                <span className="legend-item">
                  <i className="dot-overdue" /> Overdue
                </span>
                <span className="legend-item">
                  <i className="dot-payday" /> Payday (Day {effectivePayday})
                </span>
              </div>
            </div>

            <div className="weekday-row">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
                <div key={wd} className="weekday-label">
                  {wd}
                </div>
              ))}
            </div>

            <div className="calendar-grid">
              {calendarCells.map((cell) => {
                if (cell.type === 'blank') {
                  return <div key={cell.key} className="cal-cell blank" />;
                }
                const isSelected = selectedDay === cell.day;
                const dayTotal = cell.bills.reduce((s, b) => s + b.amount, 0);

                return (
                  <div
                    key={cell.key}
                    onClick={() => handleSelectCalendarDay(cell.day)}
                    className={`cal-cell ${isSelected ? 'selected' : ''} ${
                      cell.isToday ? 'today' : ''
                    } ${cell.isPayday ? 'payday-cell' : ''}`}
                  >
                    <div className="cal-cell-top">
                      <span className="cal-day-num">{cell.day}</span>
                      {cell.isPayday && <span className="payday-pill">💰 Payday</span>}
                      {dayTotal > 0 && (
                        <span className="cal-day-sum">{formatMoneyShort(dayTotal)}</span>
                      )}
                    </div>

                    <div className="cal-pills">
                      {cell.bills.slice(0, 3).map((b) => {
                        const cat = getCategoryById(b.categoryId);
                        const overdue = isBillOverdue(b);
                        return (
                          <div
                            key={b.id}
                            className={`cal-bill-pill ${
                              b.paid ? 'pill-paid' : overdue ? 'pill-overdue' : 'pill-unpaid'
                            }`}
                            style={
                              !b.paid && !overdue ? { borderLeftColor: cat.color } : undefined
                            }
                            title={`${b.name} - ${formatMoney(b.amount)} (${
                              b.paid ? 'Paid' : overdue ? 'Overdue' : 'Unpaid'
                            })`}
                          >
                            <span>{b.paid ? '✓' : overdue ? '!' : cat.icon}</span>
                            <span className="cal-bill-name">{b.name}</span>
                          </div>
                        );
                      })}
                      {cell.bills.length > 3 && (
                        <div className="cal-more">+{cell.bills.length - 3} more</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Day Inspector + Quick Add Bill */}
          <div className="day-sidebar">
            <div className="card">
              <div className="day-inspector-header">
                <h3>
                  📌 {formatShortMonth(selectedMonth)} {selectedDay} Details
                </h3>
                {effectivePayday === selectedDay ? (
                  <span className="payday-pill">💰 Payday</span>
                ) : (
                  <button
                    type="button"
                    className="btn-payday-set"
                    onClick={() => handleSetCalendarDayAsPayday(selectedDay)}
                  >
                    💰 Set Day {selectedDay} as Payday
                  </button>
                )}
              </div>

              {selectedDayBills.length === 0 ? (
                <p className="muted-sm">No bills scheduled on Day {selectedDay}.</p>
              ) : (
                <ul className="mini-bill-list">
                  {selectedDayBills.map((b) => {
                    const cat = getCategoryById(b.categoryId);
                    return (
                      <li key={b.id} className={b.paid ? 'mini-bill paid' : 'mini-bill'}>
                        <label className="mini-bill-check">
                          <input
                            type="checkbox"
                            checked={b.paid}
                            onChange={() => togglePaid(b.id)}
                          />
                          <div>
                            <strong>
                              {cat.icon} {b.name}
                            </strong>
                            <small>{formatMoney(b.amount)}</small>
                          </div>
                        </label>
                        <button
                          type="button"
                          className="btn-icon-sm"
                          onClick={() => setEditingBill({ ...b })}
                          title="Edit bill"
                        >
                          ✎
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Add New Bill Form */}
            <div className="card">
              <h3>➕ Add Bill (Day {billDueDay || selectedDay})</h3>
              <form className="bill-form" onSubmit={handleAddBill}>
                <label>
                  <span>Bill Name</span>
                  <input
                    type="text"
                    placeholder="e.g. Rent, Electricity, Gym"
                    value={billName}
                    onChange={(e) => setBillName(e.target.value)}
                    required
                  />
                </label>

                <label>
                  <span>Category</span>
                  <select
                    value={billCategoryId}
                    onChange={(e) => setBillCategoryId(e.target.value)}
                  >
                    {settings.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon} {cat.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="form-row">
                  <label>
                    <span>Amount ({cur})</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="95.00"
                      value={billAmount}
                      onChange={(e) => setBillAmount(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>Due Day</span>
                    <input
                      type="number"
                      min="1"
                      max={daysInSelectedMonth}
                      value={billDueDay}
                      onChange={(e) => setBillDueDay(e.target.value)}
                    />
                  </label>
                </div>

                <label>
                  <span>Optional Note</span>
                  <input
                    type="text"
                    placeholder="e.g. Auto-debit, IBAN..."
                    value={billNote}
                    onChange={(e) => setBillNote(e.target.value)}
                  />
                </label>

                <div className="checkbox-stack">
                  <label className="check-pill paid-check">
                    <input
                      type="checkbox"
                      checked={billAlreadyPaid}
                      onChange={(e) => setBillAlreadyPaid(e.target.checked)}
                    />
                    <span>Already paid in {formatShortMonth(selectedMonth)}</span>
                  </label>

                  <label className="check-pill">
                    <input
                      type="checkbox"
                      checked={billRecurring}
                      onChange={(e) => setBillRecurring(e.target.checked)}
                    />
                    <span>🔁 Recurring every month</span>
                  </label>
                </div>

                <button type="submit" className="btn-primary">
                  + Add to Calendar & List
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* ANALYTICS & CHARTS SECTION */}
      {(activeTab === 'split' || activeTab === 'analytics') && (
        <section className="analytics-grid">
          <div className="card">
            <h2>🍩 Category Spending Breakdown</h2>
            {donutSegments.length === 0 ? (
              <p className="muted-sm">Add bills to see your color-coded category donut chart.</p>
            ) : (
              <div className="donut-wrapper">
                <svg viewBox="0 0 160 160" className="donut-svg">
                  <circle
                    cx="80"
                    cy="80"
                    r="58"
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="22"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.id}
                      cx="80"
                      cy="80"
                      r="58"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="22"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      transform="rotate(-90 80 80)"
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        setFilterCategory((prev) => (prev === seg.id ? 'All' : seg.id))
                      }
                    />
                  ))}
                  <text x="80" y="76" textAnchor="middle" className="donut-center-label">
                    Total
                  </text>
                  <text x="80" y="96" textAnchor="middle" className="donut-center-val">
                    {formatMoneyShort(totalExpenses)}
                  </text>
                </svg>

                <div className="donut-legend">
                  {donutSegments.map((seg) => (
                    <div
                      key={seg.id}
                      className={`donut-legend-row ${filterCategory === seg.id ? 'active' : ''}`}
                      onClick={() =>
                        setFilterCategory((prev) => (prev === seg.id ? 'All' : seg.id))
                      }
                    >
                      <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                      <span className="legend-name">
                        {seg.icon} {seg.name}
                      </span>
                      <strong>
                        {formatMoney(seg.sum)} ({seg.percent}%)
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h2>⚖️ 50 / 30 / 20 Rule Check</h2>
            <p className="muted-sm">
              Ideal benchmark: 50% Needs, 30% Wants, 20% Savings of your {formatMoney(numPaycheck)}{' '}
              paycheck.
            </p>
            {numPaycheck <= 0 ? (
              <p className="muted-sm">
                Enter your monthly paycheck above to unlock 50/30/20 analysis.
              </p>
            ) : (
              <div className="rule-bars">
                {[
                  { label: 'Needs (Target ≤ 50%)', val: needsTotal, color: '#2563eb' },
                  { label: 'Wants (Target ≤ 30%)', val: wantsTotal, color: '#7c3aed' },
                  { label: 'Savings (Target ≥ 20%)', val: numMonthlySavings, color: '#16a34a' },
                ].map((row) => {
                  const pct = Math.round((row.val / numPaycheck) * 100);
                  return (
                    <div key={row.label} className="rule-row">
                      <div className="rule-header">
                        <span>{row.label}</span>
                        <strong>
                          {formatMoney(row.val)} ({pct}%)
                        </strong>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <h2>📊 6-Month Paid vs. Unpaid Trend</h2>
            <p className="muted-sm">
              Click any month bar to jump directly to that month's calendar.
            </p>
            <div className="trend-chart">
              {(() => {
                const maxVal = Math.max(
                  100,
                  ...sixMonthTrend.map((m) => Math.max(m.total, m.paycheck))
                );
                return sixMonthTrend.map((m) => {
                  const paidHeight = Math.round((m.paid / maxVal) * 110);
                  const unpaidHeight = Math.round((m.unpaid / maxVal) * 110);
                  return (
                    <div
                      key={m.monthKey}
                      className={`trend-col ${m.monthKey === selectedMonth ? 'current' : ''}`}
                      onClick={() => setSelectedMonth(m.monthKey)}
                    >
                      <span className="trend-val">
                        {m.total > 0 ? formatMoneyShort(m.total) : '-'}
                      </span>
                      <div className="trend-bar-stack">
                        {unpaidHeight > 0 && (
                          <div
                            className="trend-seg unpaid"
                            style={{ height: `${unpaidHeight}px` }}
                            title={`Unpaid: ${formatMoney(m.unpaid)}`}
                          />
                        )}
                        {paidHeight > 0 && (
                          <div
                            className="trend-seg paid"
                            style={{ height: `${paidHeight}px` }}
                            title={`Paid: ${formatMoney(m.paid)}`}
                          />
                        )}
                      </div>
                      <span className="trend-label">{m.label}</span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </section>
      )}

      {/* FULL MASTER BILLS LEDGER */}
      {activeTab === 'split' && (
        <section className="card">
          <div className="ledger-header">
            <h2>
              📋 {formatMonthLabel(selectedMonth)} Complete Bill Ledger ({visibleExpenses.length})
            </h2>

            <div className="ledger-controls">
              <input
                type="text"
                placeholder="🔍 Search bill or note..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />

              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="All">All Status ({expenses.length})</option>
                <option value="Paid">✓ Already Paid ({paidExpenses.length})</option>
                <option value="Unpaid">⏳ Unpaid ({unpaidExpenses.length})</option>
                <option value="Overdue">⚠️ Overdue ({overdueExpenses.length})</option>
              </select>

              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                <option value="All">All Categories</option>
                {settings.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.name}
                  </option>
                ))}
              </select>

              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="dueDay">Sort: Due Date</option>
                <option value="amountDesc">Sort: Highest Amount</option>
                <option value="status">Sort: Unpaid First</option>
              </select>
            </div>
          </div>

          {expenses.length === 0 && prevMonthData && prevMonthData.expenses.length > 0 && (
            <div className="rollover-banner">
              <span>
                No bills entered for <strong>{formatMonthLabel(selectedMonth)}</strong> yet.
              </span>
              <button
                type="button"
                className="btn-primary"
                onClick={handleCopyRecurringFromPrevMonth}
              >
                Import Bills from {formatMonthLabel(prevMonthKey)} (as Unpaid)
              </button>
            </div>
          )}

          {visibleExpenses.length === 0 ? (
            <p className="empty-text">
              No bills match this view. Click any day on the calendar above to add one!
            </p>
          ) : (
            <ul className="bill-list">
              {visibleExpenses.map((item) => {
                const cat = getCategoryById(item.categoryId);
                const overdue = isBillOverdue(item);
                return (
                  <li
                    key={item.id}
                    className={`bill-item ${item.paid ? 'paid' : overdue ? 'overdue' : ''}`}
                    style={{ borderLeftColor: cat.color }}
                  >
                    <label className="bill-check">
                      <input
                        type="checkbox"
                        checked={item.paid}
                        onChange={() => togglePaid(item.id)}
                      />
                      <div>
                        <div className="bill-title-row">
                          <strong>{item.name}</strong>
                          <span
                            className={`status-badge ${
                              item.paid ? 'paid' : overdue ? 'overdue' : 'unpaid'
                            }`}
                          >
                            {item.paid ? '✓ Paid' : overdue ? '! Overdue' : 'Unpaid'}
                          </span>
                          {item.recurring !== false && (
                            <span className="recurring-tag">🔁 Monthly</span>
                          )}
                        </div>
                        <div className="bill-meta">
                          <span
                            className="pill"
                            style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                          >
                            {cat.icon} {cat.name}
                          </span>
                          <span>Due: Day {item.dueDay || 1}</span>
                          {item.note && <span className="note-text">• {item.note}</span>}
                        </div>
                      </div>
                    </label>

                    <div className="bill-right">
                      <span className="bill-amount">{formatMoney(item.amount)}</span>
                      <button
                        type="button"
                        className="btn-icon-sm"
                        onClick={() => setEditingBill({ ...item })}
                        title="Edit bill"
                      >
                        ✎
                      </button>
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
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* INLINE EDIT MODAL */}
      {editingBill && (
        <div className="modal-backdrop" onClick={() => setEditingBill(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>✎ Edit Bill</h3>
            <form className="bill-form" onSubmit={handleSaveEditedBill}>
              <label>
                <span>Bill Name</span>
                <input
                  type="text"
                  value={editingBill.name}
                  onChange={(e) => setEditingBill({ ...editingBill, name: e.target.value })}
                  required
                />
              </label>

              <label>
                <span>Category</span>
                <select
                  value={editingBill.categoryId}
                  onChange={(e) => setEditingBill({ ...editingBill, categoryId: e.target.value })}
                >
                  {settings.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.icon} {cat.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="form-row">
                <label>
                  <span>Amount ({cur})</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={editingBill.amount}
                    onChange={(e) => setEditingBill({ ...editingBill, amount: e.target.value })}
                    required
                  />
                </label>

                <label>
                  <span>Due Day</span>
                  <input
                    type="number"
                    min="1"
                    max={daysInSelectedMonth}
                    value={editingBill.dueDay || 1}
                    onChange={(e) => setEditingBill({ ...editingBill, dueDay: e.target.value })}
                  />
                </label>
              </div>

              <label>
                <span>Note</span>
                <input
                  type="text"
                  value={editingBill.note || ''}
                  onChange={(e) => setEditingBill({ ...editingBill, note: e.target.value })}
                />
              </label>

              <div className="checkbox-stack">
                <label className="check-pill paid-check">
                  <input
                    type="checkbox"
                    checked={editingBill.paid}
                    onChange={(e) => setEditingBill({ ...editingBill, paid: e.target.checked })}
                  />
                  <span>Paid</span>
                </label>
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={editingBill.recurring !== false}
                    onChange={(e) =>
                      setEditingBill({ ...editingBill, recurring: e.target.checked })
                    }
                  />
                  <span>🔁 Recurring every month</span>
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setEditingBill(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
