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

function monthDiff(fromKey, toKey) {
  const [y1, m1] = fromKey.split('-').map(Number);
  const [y2, m2] = toKey.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatShortMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

function formatMonthOnly(monthKey) {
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

// Expand a Future Plan into monthly scheduled payment occurrences
function expandPlanOccurrences(plan) {
  const count =
    plan.planType === 'installment'
      ? Math.max(2, Number(plan.installmentsCount) || 2)
      : 1;
  const total = Number(plan.totalAmount) || 0;
  const baseInstallment = Number((total / count).toFixed(2));
  const paidList = Array.isArray(plan.paidInstallments) ? plan.paidInstallments : [];
  const occurrences = [];

  for (let i = 0; i < count; i++) {
    const mKey = shiftMonth(plan.startMonth, i);
    const maxDay = getDaysInMonth(mKey);
    const clampedDay = Math.min(maxDay, Math.max(1, Number(plan.dueDay) || 1));
    const amount =
      i === count - 1
        ? Number((total - baseInstallment * (count - 1)).toFixed(2))
        : baseInstallment;

    occurrences.push({
      uid: `${plan.id}-${i}`,
      planId: plan.id,
      occIndex: i,
      totalCount: count,
      planType: plan.planType,
      title: count > 1 ? `${plan.title} (${i + 1}/${count})` : plan.title,
      rawTitle: plan.title,
      categoryId: plan.categoryId,
      monthKey: mKey,
      dueDay: clampedDay,
      amount,
      paid: paidList.includes(i),
      priority: plan.priority || 'essential',
      note: plan.note || '',
    });
  }

  return occurrences;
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
    // 1. Check v4 storage
    const rawV4 = localStorage.getItem('money_manager_v4');
    if (rawV4) {
      const parsed = JSON.parse(rawV4);
      if (parsed && parsed.monthsData) {
        return {
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          savingsGoal: parsed.savingsGoal ?? '',
          currentSaved: parsed.currentSaved ?? '',
          monthsData: parsed.monthsData,
          futurePlans: Array.isArray(parsed.futurePlans) ? parsed.futurePlans : [],
        };
      }
    }

    // 2. Migrate v3 storage seamlessly
    const rawV3 = localStorage.getItem('money_manager_v3');
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      if (parsed && parsed.monthsData) {
        return {
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          savingsGoal: parsed.savingsGoal ?? '',
          currentSaved: parsed.currentSaved ?? '',
          monthsData: parsed.monthsData,
          futurePlans: [],
        };
      }
    }

    // 3. Migrate v2 storage seamlessly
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
        futurePlans: [],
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
    futurePlans: [],
  };
}

function App() {
  const initial = loadInitialState();
  const todayInfo = getTodayInfo();

  const [settings, setSettings] = useState(initial.settings);
  const [selectedMonth, setSelectedMonth] = useState(todayInfo.monthKey);
  const [monthsData, setMonthsData] = useState(initial.monthsData);
  const [futurePlans, setFuturePlans] = useState(initial.futurePlans);
  const [savingsGoal, setSavingsGoal] = useState(initial.savingsGoal);
  const [currentSaved, setCurrentSaved] = useState(initial.currentSaved);

  // UI Navigation, Panels & Safe Two-Click Resets
  const [activeTab, setActiveTab] = useState('split'); // 'split' | 'future' | 'calendar' | 'analytics'
  const [selectedDay, setSelectedDay] = useState(todayInfo.day);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmClearMonth, setConfirmClearMonth] = useState(false);

  // Add Regular Monthly Bill Form States
  const [billName, setBillName] = useState('');
  const [billCategoryId, setBillCategoryId] = useState(
    initial.settings.categories[0]?.id || 'housing'
  );
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState(String(todayInfo.day));
  const [billAlreadyPaid, setBillAlreadyPaid] = useState(false);
  const [billRecurring, setBillRecurring] = useState(true);
  const [billNote, setBillNote] = useState('');

  // Add Future Plan Form States
  const [planTitle, setPlanTitle] = useState('');
  const [planType, setPlanType] = useState('one-time'); // 'one-time' | 'installment' | 'sinking'
  const [planCategoryId, setPlanCategoryId] = useState(
    initial.settings.categories[0]?.id || 'housing'
  );
  const [planAmount, setPlanAmount] = useState('');
  const [planStartMonth, setPlanStartMonth] = useState(shiftMonth(todayInfo.monthKey, 1));
  const [planDueDay, setPlanDueDay] = useState('15');
  const [planInstallments, setPlanInstallments] = useState('3');
  const [planPriority, setPlanPriority] = useState('essential'); // 'essential' | 'flexible'
  const [planNote, setPlanNote] = useState('');

  // Inline Edit Regular Bill State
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

  // Persist to localStorage
  useEffect(() => {
    localStorage.setItem(
      'money_manager_v4',
      JSON.stringify({
        settings,
        savingsGoal,
        currentSaved,
        monthsData,
        futurePlans,
      })
    );
  }, [settings, savingsGoal, currentSaved, monthsData, futurePlans]);

  // Apply Dark/Light theme and dynamic Accent Color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.themeMode);
    document.documentElement.style.setProperty('--accent', settings.accentColor);
  }, [settings.themeMode, settings.accentColor]);

  // Auto-cancel unconfirmed reset buttons after 4s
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

  // Expand all future payment plans into monthly occurrences
  const allFutureOccurrences = useMemo(() => {
    return futurePlans.flatMap((plan) => expandPlanOccurrences(plan));
  }, [futurePlans]);

  // Future plan occurrences landing in the currently selected month
  const selectedMonthPlanned = useMemo(() => {
    return allFutureOccurrences.filter((occ) => occ.monthKey === selectedMonth);
  }, [allFutureOccurrences, selectedMonth]);

  // Upcoming unpaid future payments from today onward (sorted chronologically)
  const upcomingFutureRadar = useMemo(() => {
    return allFutureOccurrences
      .filter((occ) => {
        if (occ.paid) return false;
        if (occ.monthKey > todayInfo.monthKey) return true;
        if (occ.monthKey === todayInfo.monthKey && occ.dueDay >= todayInfo.day) return true;
        return false;
      })
      .sort((a, b) =>
        a.monthKey !== b.monthKey
          ? a.monthKey.localeCompare(b.monthKey)
          : a.dueDay - b.dueDay
      );
  }, [allFutureOccurrences, todayInfo.monthKey, todayInfo.day]);

  const totalFutureUnpaidCommitment = useMemo(() => {
    return allFutureOccurrences
      .filter((occ) => !occ.paid)
      .reduce((sum, occ) => sum + occ.amount, 0);
  }, [allFutureOccurrences]);

  // Core Financial Math for Selected Month (includes both regular bills & scheduled future items)
  const numPaycheck = Number(paycheck) || 0;
  const numBudget = Number(monthlyBudget) || 0;
  const numMonthlySavings = Number(monthlySavingsPlan) || 0;
  const numGoal = Number(savingsGoal) || 0;
  const numSaved = Number(currentSaved) || 0;

  const regularBillsTotal = expenses.reduce((sum, item) => sum + item.amount, 0);
  const plannedMonthTotal = selectedMonthPlanned.reduce((sum, occ) => sum + occ.amount, 0);
  const totalExpenses = regularBillsTotal + plannedMonthTotal;

  const paidRegularTotal = expenses
    .filter((item) => item.paid)
    .reduce((sum, item) => sum + item.amount, 0);
  const paidPlannedTotal = selectedMonthPlanned
    .filter((occ) => occ.paid)
    .reduce((sum, occ) => sum + occ.amount, 0);

  const paidTotal = paidRegularTotal + paidPlannedTotal;
  const unpaidTotal = totalExpenses - paidTotal;

  const paidExpenses = expenses.filter((item) => item.paid);
  const unpaidExpenses = expenses.filter((item) => !item.paid);

  const isPastMonth = selectedMonth < todayInfo.monthKey;
  const isCurrentMonth = selectedMonth === todayInfo.monthKey;

  const isBillOverdue = (bill) => {
    if (bill.paid) return false;
    if (isPastMonth) return true;
    if (isCurrentMonth && bill.dueDay && bill.dueDay < todayInfo.day) return true;
    return false;
  };

  const overdueExpenses = expenses.filter(isBillOverdue);
  const overduePlanned = selectedMonthPlanned.filter((occ) => isBillOverdue(occ));
  const overdueTotal =
    overdueExpenses.reduce((sum, b) => sum + b.amount, 0) +
    overduePlanned.reduce((sum, o) => sum + o.amount, 0);

  const budgetRemaining = numBudget - totalExpenses;
  const isOverBudget = numBudget > 0 && totalExpenses > numBudget;
  const budgetPercent =
    numBudget > 0 ? Math.min(100, Math.round((totalExpenses / numBudget) * 100)) : 0;

  const safeToSpend = numPaycheck - totalExpenses - numMonthlySavings;

  // Payday countdown helper
  const paydayStatusText = useMemo(() => {
    if (!isCurrentMonth) {
      return `Payday: ${formatMonthOnly(selectedMonth)} ${effectivePayday}`;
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
    return `Next Payday: ${formatMonthOnly(nextMonthKey)} ${nextPayday} (in ${totalWait}d)`;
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
    const totalOverdueCount = overdueExpenses.length + overduePlanned.length;
    if (totalOverdueCount === 0 && totalExpenses > 0) score += 10;
    else score -= totalOverdueCount * 5;
    return Math.max(0, Math.min(100, score));
  }, [
    numPaycheck,
    numMonthlySavings,
    safeToSpend,
    numBudget,
    isOverBudget,
    overdueExpenses.length,
    overduePlanned.length,
    totalExpenses,
  ]);

  // 50 / 30 / 20 Rule Breakdown (includes regular bills + planned future payments)
  const needsTotal =
    expenses
      .filter((b) => getCategoryById(b.categoryId).bucket === 'needs')
      .reduce((s, b) => s + b.amount, 0) +
    selectedMonthPlanned
      .filter((o) => getCategoryById(o.categoryId).bucket === 'needs')
      .reduce((s, o) => s + o.amount, 0);

  const wantsTotal =
    expenses
      .filter((b) => getCategoryById(b.categoryId).bucket === 'wants')
      .reduce((s, b) => s + b.amount, 0) +
    selectedMonthPlanned
      .filter((o) => getCategoryById(o.categoryId).bucket === 'wants')
      .reduce((s, o) => s + o.amount, 0);

  // Calendar Grid Cells (combines Regular Bills + Future Planned Payments on each date)
  const calendarCells = useMemo(() => {
    const totalDays = getDaysInMonth(selectedMonth);
    const leadingBlanks = getFirstWeekdayMondayStart(selectedMonth);
    const cells = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ type: 'blank', key: `blank-${i}` });
    }
    for (let day = 1; day <= totalDays; day++) {
      const dayRegularBills = expenses
        .filter((b) => (b.dueDay || 1) === day)
        .map((b) => ({ ...b, isPlannedFuture: false }));
      const dayPlannedItems = selectedMonthPlanned
        .filter((occ) => occ.dueDay === day)
        .map((occ) => ({
          id: occ.uid,
          planId: occ.planId,
          occIndex: occ.occIndex,
          name: occ.title,
          categoryId: occ.categoryId,
          amount: occ.amount,
          dueDay: occ.dueDay,
          paid: occ.paid,
          isPlannedFuture: true,
        }));

      const combined = [...dayRegularBills, ...dayPlannedItems];
      cells.push({
        type: 'day',
        key: `day-${day}`,
        day,
        bills: combined,
        isToday: isCurrentMonth && day === todayInfo.day,
        isPayday: effectivePayday === day,
      });
    }
    return cells;
  }, [selectedMonth, expenses, selectedMonthPlanned, isCurrentMonth, todayInfo.day, effectivePayday]);

  const selectedDayRegularBills = expenses.filter((b) => (b.dueDay || 1) === selectedDay);
  const selectedDayPlannedItems = selectedMonthPlanned.filter((occ) => occ.dueDay === selectedDay);

  // Category Breakdown for Donut Chart
  const categoryBreakdown = useMemo(() => {
    return settings.categories
      .map((cat) => {
        const regSum = expenses
          .filter((item) => item.categoryId === cat.id)
          .reduce((acc, item) => acc + item.amount, 0);
        const planSum = selectedMonthPlanned
          .filter((occ) => occ.categoryId === cat.id)
          .reduce((acc, occ) => acc + occ.amount, 0);
        return { ...cat, sum: regSum + planSum };
      })
      .filter((cat) => cat.sum > 0)
      .sort((a, b) => b.sum - a.sum);
  }, [settings.categories, expenses, selectedMonthPlanned]);

  // 6-Month Past Trend Data
  const sixMonthTrend = useMemo(() => {
    const keys = [];
    for (let i = -5; i <= 0; i++) {
      keys.push(shiftMonth(selectedMonth, i));
    }
    return keys.map((mKey) => {
      const mData = monthsData[mKey];
      const mExpenses = mData?.expenses || [];
      const mPlanned = allFutureOccurrences.filter((occ) => occ.monthKey === mKey);

      const total =
        mExpenses.reduce((s, b) => s + b.amount, 0) +
        mPlanned.reduce((s, o) => s + o.amount, 0);
      const paid =
        mExpenses.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0) +
        mPlanned.filter((o) => o.paid).reduce((s, o) => s + o.amount, 0);

      return {
        monthKey: mKey,
        label: formatMonthOnly(mKey),
        total,
        paid,
        unpaid: total - paid,
        paycheck: Number(mData?.paycheck) || 0,
      };
    });
  }, [selectedMonth, monthsData, allFutureOccurrences]);

  // 6-Month Forward Cash-Flow Forecast (Starting from Selected Month)
  const forwardForecast = useMemo(() => {
    const baselinePaycheck = numPaycheck;
    const baselineSavings = numMonthlySavings;
    const baselineRecurring = expenses
      .filter((b) => b.recurring !== false)
      .reduce((s, b) => s + b.amount, 0);

    const rows = [];
    for (let i = 0; i < 6; i++) {
      const mKey = shiftMonth(selectedMonth, i);
      const storedMonth = monthsData[mKey];

      const projPaycheck =
        storedMonth && storedMonth.paycheck !== ''
          ? Number(storedMonth.paycheck) || 0
          : baselinePaycheck;

      const projSavings =
        storedMonth && storedMonth.monthlySavingsPlan !== ''
          ? Number(storedMonth.monthlySavingsPlan) || 0
          : baselineSavings;

      const projBills =
        storedMonth && storedMonth.expenses && storedMonth.expenses.length > 0
          ? storedMonth.expenses.reduce((s, b) => s + b.amount, 0)
          : baselineRecurring;

      const monthPlannedItems = allFutureOccurrences.filter((occ) => occ.monthKey === mKey);
      const projFutureExpenses = monthPlannedItems.reduce((s, o) => s + o.amount, 0);

      const projectedLeftover = projPaycheck - projBills - projFutureExpenses - projSavings;

      rows.push({
        monthKey: mKey,
        label: formatMonthLabel(mKey),
        shortLabel: formatShortMonth(mKey),
        projPaycheck,
        projBills,
        projFutureExpenses,
        projSavings,
        projectedLeftover,
        plannedItems: monthPlannedItems,
        isEstimated: !storedMonth || storedMonth.expenses.length === 0,
      });
    }
    return rows;
  }, [selectedMonth, monthsData, numPaycheck, numMonthlySavings, expenses, allFutureOccurrences]);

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

  const handleAddFuturePlan = (e) => {
    e.preventDefault();
    const cleanTitle = planTitle.trim();
    const numericTotal = Number(planAmount);
    if (!cleanTitle || numericTotal <= 0 || !planStartMonth) return;

    const newPlan = {
      id: Date.now(),
      title: cleanTitle,
      planType,
      categoryId: planCategoryId,
      totalAmount: numericTotal,
      startMonth: planStartMonth,
      dueDay: Math.min(31, Math.max(1, Number(planDueDay) || 1)),
      installmentsCount: planType === 'installment' ? Math.max(2, Number(planInstallments) || 2) : 1,
      paidInstallments: [],
      priority: planPriority,
      note: planNote.trim(),
    };

    setFuturePlans([newPlan, ...futurePlans]);
    setPlanTitle('');
    setPlanAmount('');
    setPlanNote('');
    triggerCelebration(
      planType === 'installment'
        ? `Scheduled ${newPlan.installmentsCount}x installments for "${cleanTitle}"!`
        : `Added future expense "${cleanTitle}" for ${formatMonthLabel(planStartMonth)}!`
    );
  };

  const toggleFutureOccurrencePaid = (planId, occIndex) => {
    setFuturePlans((prev) =>
      prev.map((plan) => {
        if (plan.id !== planId) return plan;
        const paidList = Array.isArray(plan.paidInstallments) ? plan.paidInstallments : [];
        const exists = paidList.includes(occIndex);
        const updatedPaid = exists
          ? paidList.filter((idx) => idx !== occIndex)
          : [...paidList, occIndex];
        return { ...plan, paidInstallments: updatedPaid };
      })
    );
    triggerCelebration('Updated future payment status!');
  };

  const deleteFuturePlan = (planId) => {
    setFuturePlans((prev) => prev.filter((p) => p.id !== planId));
    triggerCelebration('Removed future plan.');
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
    setPlanCategoryId(newCat.id);
    setNewCatName('');
    triggerCelebration(`Added category "${newCat.name}"`);
  };

  const handleDeleteCategory = (catId) => {
    if (settings.categories.length <= 1) return;
    const remaining = settings.categories.filter((c) => c.id !== catId);
    updateSettings({ categories: remaining });
    if (billCategoryId === catId) setBillCategoryId(remaining[0].id);
    if (planCategoryId === catId) setPlanCategoryId(remaining[0].id);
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
      [JSON.stringify({ settings, savingsGoal, currentSaved, monthsData, futurePlans }, null, 2)],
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
          setFuturePlans(Array.isArray(parsed.futurePlans) ? parsed.futurePlans : []);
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
      'Name',
      'Type',
      'Category',
      'Amount',
      'Status',
      'Note',
    ];
    const regRows = expenses.map((b) => [
      selectedMonth,
      b.dueDay || 1,
      `"${b.name.replace(/"/g, '""')}"`,
      'Monthly Bill',
      `"${getCategoryById(b.categoryId).name}"`,
      b.amount.toFixed(2),
      b.paid ? 'Paid' : 'Unpaid',
      `"${(b.note || '').replace(/"/g, '""')}"`,
    ]);
    const planRows = selectedMonthPlanned.map((o) => [
      selectedMonth,
      o.dueDay,
      `"${o.title.replace(/"/g, '""')}"`,
      'Future Plan',
      `"${getCategoryById(o.categoryId).name}"`,
      o.amount.toFixed(2),
      o.paid ? 'Paid' : 'Unpaid',
      `"${(o.note || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...[...regRows, ...planRows].map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bills-and-plans-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadRichDemo = () => {
    const lastMonth = shiftMonth(todayInfo.monthKey, -1);
    const nextMonth = shiftMonth(todayInfo.monthKey, 1);
    const twoMonthsAhead = shiftMonth(todayInfo.monthKey, 2);
    const threeMonthsAhead = shiftMonth(todayInfo.monthKey, 3);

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
        ],
      },
    }));

    setFuturePlans([
      {
        id: 901,
        title: 'Mac / Tech Upgrade Installments',
        planType: 'installment',
        categoryId: 'subs',
        totalAmount: 900,
        startMonth: nextMonth,
        dueDay: 10,
        installmentsCount: 3,
        paidInstallments: [],
        priority: 'flexible',
        note: '0% interest 3-month split',
      },
      {
        id: 902,
        title: 'Annual Car Insurance & Tax',
        planType: 'sinking',
        categoryId: 'transport',
        totalAmount: 360,
        startMonth: twoMonthsAhead,
        dueDay: 18,
        installmentsCount: 1,
        paidInstallments: [],
        priority: 'essential',
        note: 'Yearly renewal',
      },
      {
        id: 903,
        title: 'Weekend Trip & Flights',
        planType: 'one-time',
        categoryId: 'fun',
        totalAmount: 480,
        startMonth: threeMonthsAhead,
        dueDay: 5,
        installmentsCount: 1,
        paidInstallments: [],
        priority: 'flexible',
        note: 'Hotel + flights booking',
      },
    ]);

    triggerCelebration('Loaded Full Demo with Future Plans! Open "🔮 Future Plan & Forecast" to explore.');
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
    triggerCelebration(`Cleared bills & plan for ${formatMonthLabel(selectedMonth)}.`);
  };

  // Safe two-step wipe of ALL months, future plans & demo data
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
    setFuturePlans([]);
    setSavingsGoal('');
    setCurrentSaved('');
    setConfirmResetAll(false);
    localStorage.removeItem('money_manager_v1');
    localStorage.removeItem('money_manager_v2');
    localStorage.removeItem('money_manager_v3');
    localStorage.removeItem('money_manager_v4');
    triggerCelebration('All data & future plans cleared! Clean slate ready.');
  };

  // Filtered & Sorted Regular Bills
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
            <p>Visual calendar, future expense forecasting, installments & cash-flow planning.</p>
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
            ✨ Load Full Demo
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
                Export all months, future plans, and settings to move between Mac and iPhone, or export CSV.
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
              ? `⚠️ Confirm Clear ${formatMonthOnly(selectedMonth)}`
              : `🧹 Clear ${formatMonthOnly(selectedMonth)}`}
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
            className={activeTab === 'future' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => setActiveTab('future')}
          >
            🔮 Future Plan & Forecast ({upcomingFutureRadar.length})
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
          <span className="kpi-label">Paid vs. Total ({formatMonthOnly(selectedMonth)})</span>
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
            {plannedMonthTotal > 0 && ` (incl. ${formatMoney(plannedMonthTotal)} planned)`}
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

        <div
          className="kpi-card clickable-card"
          onClick={() => setActiveTab('future')}
          title="Click to open Future Plan & Forecast"
        >
          <span className="kpi-label">🔮 Future Planned Queue</span>
          <div className="kpi-main text-accent">{formatMoney(totalFutureUnpaidCommitment)}</div>
          <small className="kpi-sub">
            {upcomingFutureRadar.length > 0
              ? `Next: ${upcomingFutureRadar[0].title} (${formatShortMonth(
                  upcomingFutureRadar[0].monthKey
                )})`
              : 'Click to schedule future expenses'}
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
            {overdueTotal > 0
              ? `Overdue: ${formatMoney(overdueTotal)}`
              : 'Zero overdue bills!'}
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
                Rollover Recurring to {formatMonthOnly(shiftMonth(selectedMonth, 1))} →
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

      {/* ===================================================================== */}
      {/* DEDICATED FUTURE PAYMENTS & CASH-FLOW FORECAST TAB                    */}
      {/* ===================================================================== */}
      {activeTab === 'future' && (
        <section className="future-workspace">
          {/* 6-Month Forward Cash-Flow Projection Table */}
          <div className="card">
            <div className="future-header">
              <div>
                <h2>🔭 6-Month Forward Cash-Flow Forecast</h2>
                <p className="muted-sm">
                  Projects upcoming paychecks minus recurring bills, scheduled future payments, and savings targets. Click any month to inspect its calendar.
                </p>
              </div>
            </div>

            <div className="forecast-grid">
              {forwardForecast.map((row) => {
                const isDeficit = row.projectedLeftover < 0;
                const isTight = !isDeficit && row.projectedLeftover < row.projPaycheck * 0.1;

                return (
                  <div
                    key={row.monthKey}
                    className={`forecast-card ${isDeficit ? 'deficit' : isTight ? 'tight' : 'healthy'}`}
                    onClick={() => {
                      setSelectedMonth(row.monthKey);
                      setActiveTab('split');
                    }}
                  >
                    <div className="forecast-top">
                      <strong>{row.label}</strong>
                      <span
                        className={`forecast-badge ${
                          isDeficit ? 'bad' : isTight ? 'warn' : 'ok'
                        }`}
                      >
                        {isDeficit ? '⚠️ Deficit Risk' : isTight ? '⚡ Tight' : '✓ Surplus'}
                      </span>
                    </div>

                    <div className="forecast-lines">
                      <div>
                        <span>Paycheck</span>
                        <strong className="text-success">+{formatMoneyShort(row.projPaycheck)}</strong>
                      </div>
                      <div>
                        <span>Recurring Bills</span>
                        <span>-{formatMoneyShort(row.projBills)}</span>
                      </div>
                      <div>
                        <span>🔮 Future Planned</span>
                        <strong className={row.projFutureExpenses > 0 ? 'text-accent' : ''}>
                          -{formatMoneyShort(row.projFutureExpenses)}
                        </strong>
                      </div>
                      <div>
                        <span>Planned Savings</span>
                        <span>-{formatMoneyShort(row.projSavings)}</span>
                      </div>
                    </div>

                    <div className="forecast-net">
                      <span>Projected Leftover</span>
                      <strong className={isDeficit ? 'text-danger' : 'text-success'}>
                        {formatMoney(row.projectedLeftover)}
                      </strong>
                    </div>

                    {row.plannedItems.length > 0 && (
                      <div className="forecast-pills">
                        {row.plannedItems.map((p) => (
                          <span key={p.uid} className="mini-plan-tag">
                            🔮 {p.title}: {formatMoneyShort(p.amount)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Left: Schedule New Future Payment | Right: Active Plans & Sinking Funds */}
          <div className="future-columns">
            <div className="card">
              <h2>➕ Plan a Future Payment or Expense</h2>
              <p className="muted-sm">
                Schedule one-time upcoming expenses, split big purchases into monthly installments, or calculate a monthly sinking-fund target.
              </p>

              <form className="bill-form" onSubmit={handleAddFuturePlan}>
                <label>
                  <span>Plan Type</span>
                  <div className="type-selector">
                    <button
                      type="button"
                      className={planType === 'one-time' ? 'type-btn active' : 'type-btn'}
                      onClick={() => setPlanType('one-time')}
                    >
                      📌 One-Time
                    </button>
                    <button
                      type="button"
                      className={planType === 'installment' ? 'type-btn active' : 'type-btn'}
                      onClick={() => setPlanType('installment')}
                    >
                      💳 Installments
                    </button>
                    <button
                      type="button"
                      className={planType === 'sinking' ? 'type-btn active' : 'type-btn'}
                      onClick={() => setPlanType('sinking')}
                    >
                      🐷 Save-Ahead
                    </button>
                  </div>
                </label>

                <label>
                  <span>Expense / Purchase Name</span>
                  <input
                    type="text"
                    placeholder="e.g. Car Insurance, Laptop Split, Summer Trip"
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    required
                  />
                </label>

                <div className="form-row">
                  <label>
                    <span>
                      {planType === 'installment' ? `Total Price (${cur})` : `Amount (${cur})`}
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="600.00"
                      value={planAmount}
                      onChange={(e) => setPlanAmount(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>Category</span>
                    <select
                      value={planCategoryId}
                      onChange={(e) => setPlanCategoryId(e.target.value)}
                    >
                      {settings.categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.icon} {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="form-row">
                  <label>
                    <span>
                      {planType === 'installment' ? 'First Payment Month' : 'Target Month'}
                    </span>
                    <input
                      type="month"
                      value={planStartMonth}
                      onChange={(e) => setPlanStartMonth(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    <span>Day of Month (1–31)</span>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={planDueDay}
                      onChange={(e) => setPlanDueDay(e.target.value)}
                    />
                  </label>
                </div>

                {planType === 'installment' && (
                  <label>
                    <span>Number of Monthly Installments (2–36)</span>
                    <input
                      type="number"
                      min="2"
                      max="36"
                      value={planInstallments}
                      onChange={(e) => setPlanInstallments(e.target.value)}
                    />
                    {Number(planAmount) > 0 && Number(planInstallments) >= 2 && (
                      <small className="calc-hint">
                        Breakdown: <strong>{planInstallments} payments</strong> of{' '}
                        <strong>
                          {formatMoney(Number(planAmount) / Number(planInstallments))}
                        </strong>
                        /month
                      </small>
                    )}
                  </label>
                )}

                {planType === 'sinking' && Number(planAmount) > 0 && planStartMonth && (
                  <div className="sinking-preview">
                    {(() => {
                      const monthsAway = Math.max(1, monthDiff(todayInfo.monthKey, planStartMonth) + 1);
                      const monthlySetAside = Number(planAmount) / monthsAway;
                      return (
                        <span>
                          🐷 Save-Ahead Plan: Set aside{' '}
                          <strong>{formatMoney(monthlySetAside)}/month</strong> across{' '}
                          <strong>{monthsAway} month(s)</strong> to pay in full on time.
                        </span>
                      );
                    })()}
                  </div>
                )}

                <div className="form-row">
                  <label>
                    <span>Priority</span>
                    <select
                      value={planPriority}
                      onChange={(e) => setPlanPriority(e.target.value)}
                    >
                      <option value="essential">🔴 Essential / Fixed</option>
                      <option value="flexible">🟡 Flexible / Optional</option>
                    </select>
                  </label>

                  <label>
                    <span>Note (Optional)</span>
                    <input
                      type="text"
                      placeholder="e.g. Store, policy #..."
                      value={planNote}
                      onChange={(e) => setPlanNote(e.target.value)}
                    />
                  </label>
                </div>

                <button type="submit" className="btn-primary">
                  🔮 Add to Future Plan & Calendar
                </button>
              </form>
            </div>

            {/* Active Future Plans & Installment Trackers */}
            <div className="card">
              <h2>📋 Scheduled Future Plans & Installments ({futurePlans.length})</h2>
              {futurePlans.length === 0 ? (
                <p className="empty-text">
                  No future expenses planned yet. Use the form on the left (or click{' '}
                  <strong>✨ Load Full Demo</strong> at the top) to plan upcoming expenses,
                  installments, or sinking funds.
                </p>
              ) : (
                <div className="future-plans-list">
                  {futurePlans.map((plan) => {
                    const cat = getCategoryById(plan.categoryId);
                    const occs = expandPlanOccurrences(plan);
                    const paidCount = occs.filter((o) => o.paid).length;
                    const paidAmt = occs.filter((o) => o.paid).reduce((s, o) => s + o.amount, 0);
                    const monthsAway = Math.max(
                      1,
                      monthDiff(todayInfo.monthKey, plan.startMonth) + 1
                    );

                    return (
                      <div
                        key={plan.id}
                        className="future-plan-card"
                        style={{ borderLeftColor: cat.color }}
                      >
                        <div className="fp-header">
                          <div>
                            <div className="fp-title-row">
                              <strong>
                                {cat.icon} {plan.title}
                              </strong>
                              <span className="fp-type-badge">
                                {plan.planType === 'installment'
                                  ? `💳 ${occs.length}x Installments`
                                  : plan.planType === 'sinking'
                                  ? '🐷 Save-Ahead'
                                  : '📌 One-Time'}
                              </span>
                              <span
                                className={`priority-pill ${
                                  plan.priority === 'essential' ? 'ess' : 'flex'
                                }`}
                              >
                                {plan.priority === 'essential' ? 'Essential' : 'Flexible'}
                              </span>
                            </div>
                            <small className="muted-sm">
                              Total: <strong>{formatMoney(plan.totalAmount)}</strong> • Paid:{' '}
                              <strong className="text-success">{formatMoney(paidAmt)}</strong> (
                              {paidCount}/{occs.length})
                              {plan.note && ` • ${plan.note}`}
                            </small>
                          </div>

                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => deleteFuturePlan(plan.id)}
                            title="Delete future plan"
                          >
                            ✕
                          </button>
                        </div>

                        {plan.planType === 'sinking' && paidCount === 0 && (
                          <div className="sinking-bar-note">
                            💡 Set aside{' '}
                            <strong>{formatMoney(plan.totalAmount / monthsAway)}/mo</strong> for{' '}
                            {monthsAway} month(s) until {formatMonthLabel(plan.startMonth)}.
                          </div>
                        )}

                        <div className="occ-chips">
                          {occs.map((occ) => (
                            <label
                              key={occ.uid}
                              className={`occ-chip ${occ.paid ? 'paid' : 'unpaid'}`}
                            >
                              <input
                                type="checkbox"
                                checked={occ.paid}
                                onChange={() =>
                                  toggleFutureOccurrencePaid(plan.id, occ.occIndex)
                                }
                              />
                              <span>
                                {formatShortMonth(occ.monthKey)} (Day {occ.dueDay}):{' '}
                                <strong>{formatMoney(occ.amount)}</strong>
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* VISUAL CALENDAR SECTION (Shown in 'split' and 'calendar' tabs)        */}
      {/* ===================================================================== */}
      {(activeTab === 'split' || activeTab === 'calendar') && (
        <section className="calendar-layout">
          <div className="card calendar-card">
            <div className="calendar-header">
              <div>
                <h2>🗓 {formatMonthLabel(selectedMonth)} Visual Bill & Future Plan Calendar</h2>
                <p className="muted-sm">
                  Click any day to inspect regular bills + 🔮 future planned items, or move your Payday.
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
                              b.paid
                                ? 'pill-paid'
                                : overdue
                                ? 'pill-overdue'
                                : b.isPlannedFuture
                                ? 'pill-future'
                                : 'pill-unpaid'
                            }`}
                            style={
                              !b.paid && !overdue ? { borderLeftColor: cat.color } : undefined
                            }
                            title={`${b.name} - ${formatMoney(b.amount)} (${
                              b.paid ? 'Paid' : overdue ? 'Overdue' : 'Scheduled'
                            })`}
                          >
                            <span>
                              {b.paid ? '✓' : overdue ? '!' : b.isPlannedFuture ? '🔮' : cat.icon}
                            </span>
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
                  📌 {formatMonthOnly(selectedMonth)} {selectedDay} Details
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

              {selectedDayRegularBills.length === 0 && selectedDayPlannedItems.length === 0 ? (
                <p className="muted-sm">No bills or planned payments on Day {selectedDay}.</p>
              ) : (
                <ul className="mini-bill-list">
                  {selectedDayRegularBills.map((b) => {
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

                  {selectedDayPlannedItems.map((occ) => {
                    const cat = getCategoryById(occ.categoryId);
                    return (
                      <li
                        key={occ.uid}
                        className={`mini-bill future-mini ${occ.paid ? 'paid' : ''}`}
                      >
                        <label className="mini-bill-check">
                          <input
                            type="checkbox"
                            checked={occ.paid}
                            onChange={() => toggleFutureOccurrencePaid(occ.planId, occ.occIndex)}
                          />
                          <div>
                            <strong>
                              🔮 {occ.title}
                            </strong>
                            <small>
                              {cat.icon} {formatMoney(occ.amount)} • Planned
                            </small>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Add New Monthly Bill Form */}
            <div className="card">
              <h3>➕ Add Monthly Bill (Day {billDueDay || selectedDay})</h3>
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
                    <span>Already paid in {formatMonthOnly(selectedMonth)}</span>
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

      {/* ===================================================================== */}
      {/* ANALYTICS & CHARTS SECTION                                            */}
      {/* ===================================================================== */}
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

      {/* ===================================================================== */}
      {/* FULL MASTER BILLS LEDGER (Shown in 'split' tab)                       */}
      {/* ===================================================================== */}
      {activeTab === 'split' && (
        <section className="card">
          <div className="ledger-header">
            <h2>
              📋 {formatMonthLabel(selectedMonth)} Complete Bill & Planned Ledger (
              {visibleExpenses.length + selectedMonthPlanned.length})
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
                No regular bills entered for <strong>{formatMonthLabel(selectedMonth)}</strong> yet.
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

          {visibleExpenses.length === 0 && selectedMonthPlanned.length === 0 ? (
            <p className="empty-text">
              No bills or planned payments match this view. Click any day on the calendar above or
              open <strong>🔮 Future Plan & Forecast</strong> to schedule upcoming expenses!
            </p>
          ) : (
            <ul className="bill-list">
              {selectedMonthPlanned.map((occ) => {
                const cat = getCategoryById(occ.categoryId);
                return (
                  <li
                    key={occ.uid}
                    className={`bill-item future-ledger-item ${occ.paid ? 'paid' : ''}`}
                    style={{ borderLeftColor: cat.color }}
                  >
                    <label className="bill-check">
                      <input
                        type="checkbox"
                        checked={occ.paid}
                        onChange={() => toggleFutureOccurrencePaid(occ.planId, occ.occIndex)}
                      />
                      <div>
                        <div className="bill-title-row">
                          <strong>🔮 {occ.title}</strong>
                          <span className={`status-badge ${occ.paid ? 'paid' : 'future'}`}>
                            {occ.paid ? '✓ Paid' : 'Planned Future'}
                          </span>
                        </div>
                        <div className="bill-meta">
                          <span
                            className="pill"
                            style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                          >
                            {cat.icon} {cat.name}
                          </span>
                          <span>Scheduled: Day {occ.dueDay}</span>
                          {occ.note && <span className="note-text">• {occ.note}</span>}
                        </div>
                      </div>
                    </label>

                    <div className="bill-right">
                      <span className="bill-amount">{formatMoney(occ.amount)}</span>
                      <button
                        type="button"
                        className="btn-icon-sm"
                        onClick={() => setActiveTab('future')}
                        title="Manage in Future Planner"
                      >
                        🔮
                      </button>
                    </div>
                  </li>
                );
              })}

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
