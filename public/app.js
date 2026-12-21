(() => {
  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const LOCAL_STORAGE_PREFIX = 'pocketflow_expense_backup_v2_';

  const now = new Date();
  const state = {
    user: null,
    expenses: [],
    categories: [],
    settings: { currency: '₹', monthlyBudget: 0 },
    level: 'hour', // 'year' | 'month' | 'date' | 'hour'
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: null, // null = all hours of the day, 0..23 = focused hour
    dateViewMode: 'calendar', // 'calendar' | 'list'
    showEmptyHours: false,
    categoryFilter: null, // categoryId or null
    quickCategoryId: 'petrol',
    modalCategoryId: 'petrol',
    offlineMode: false
  };

  // DOM Elements
  const el = {
    authScreen: document.getElementById('authScreen'),
    appShell: document.getElementById('appShell'),
    tabLoginBtn: document.getElementById('tabLoginBtn'),
    tabRegisterBtn: document.getElementById('tabRegisterBtn'),
    authErrorBanner: document.getElementById('authErrorBanner'),
    authLoginPane: document.getElementById('authLoginPane'),
    authRegisterPane: document.getElementById('authRegisterPane'),
    loginForm: document.getElementById('loginForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    loginSubmitBtn: document.getElementById('loginSubmitBtn'),
    registerForm: document.getElementById('registerForm'),
    regName: document.getElementById('regName'),
    regUsername: document.getElementById('regUsername'),
    regPassword: document.getElementById('regPassword'),
    regConfirmPassword: document.getElementById('regConfirmPassword'),
    registerSubmitBtn: document.getElementById('registerSubmitBtn'),
    userPill: document.getElementById('userPill'),
    logoutBtn: document.getElementById('logoutBtn'),
    saveStatus: document.getElementById('saveStatus'),
    breadcrumbBar: document.getElementById('breadcrumbBar'),
    levelQuickSelect: document.getElementById('levelQuickSelect'),
    viewTitle: document.getElementById('viewTitle'),
    viewSubtitle: document.getElementById('viewSubtitle'),
    viewControls: document.getElementById('viewControls'),
    activeFilterBar: document.getElementById('activeFilterBar'),
    activeFilterName: document.getElementById('activeFilterName'),
    clearFilterBtn: document.getElementById('clearFilterBtn'),
    explorerContent: document.getElementById('explorerContent'),
    summaryScopeTitle: document.getElementById('summaryScopeTitle'),
    donutChartWrap: document.getElementById('donutChartWrap'),
    kpiTotal: document.getElementById('kpiTotal'),
    kpiCount: document.getElementById('kpiCount'),
    kpiAvg: document.getElementById('kpiAvg'),
    budgetMeterWrap: document.getElementById('budgetMeterWrap'),
    budgetText: document.getElementById('budgetText'),
    budgetFill: document.getElementById('budgetFill'),
    categoryBreakdown: document.getElementById('categoryBreakdown'),
    formContextBadge: document.getElementById('formContextBadge'),
    quickAddForm: document.getElementById('quickAddForm'),
    quickCurrency: document.getElementById('quickCurrency'),
    quickAmount: document.getElementById('quickAmount'),
    quickAmtChips: document.getElementById('quickAmtChips'),
    quickCategoryGrid: document.getElementById('quickCategoryGrid'),
    quickYear: document.getElementById('quickYear'),
    quickMonth: document.getElementById('quickMonth'),
    quickDay: document.getElementById('quickDay'),
    quickHour: document.getElementById('quickHour'),
    quickNote: document.getElementById('quickNote'),
    todayJumpBtn: document.getElementById('todayJumpBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    openAddModalBtn: document.getElementById('openAddModalBtn'),
    expenseModal: document.getElementById('expenseModal'),
    expenseModalTitle: document.getElementById('expenseModalTitle'),
    modalExpenseForm: document.getElementById('modalExpenseForm'),
    modalExpenseId: document.getElementById('modalExpenseId'),
    modalCurrency: document.getElementById('modalCurrency'),
    modalAmount: document.getElementById('modalAmount'),
    modalCategoryGrid: document.getElementById('modalCategoryGrid'),
    modalYear: document.getElementById('modalYear'),
    modalMonth: document.getElementById('modalMonth'),
    modalDay: document.getElementById('modalDay'),
    modalHour: document.getElementById('modalHour'),
    modalMinute: document.getElementById('modalMinute'),
    modalNote: document.getElementById('modalNote'),
    modalDeleteBtn: document.getElementById('modalDeleteBtn'),
    settingsModal: document.getElementById('settingsModal'),
    settingCurrency: document.getElementById('settingCurrency'),
    settingBudget: document.getElementById('settingBudget'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    quickManageCatsBtn: document.getElementById('quickManageCatsBtn'),
    modalManageCatsBtn: document.getElementById('modalManageCatsBtn'),
    emojiQuickRow: document.getElementById('emojiQuickRow'),
    addCategoryForm: document.getElementById('addCategoryForm'),
    newCatIcon: document.getElementById('newCatIcon'),
    newCatName: document.getElementById('newCatName'),
    newCatColor: document.getElementById('newCatColor'),
    manageCategoriesList: document.getElementById('manageCategoriesList'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    toast: document.getElementById('toast')
  };

  // Helpers
  function formatMoney(amount) {
    const val = Number(amount) || 0;
    const formatted = Number.isInteger(val)
      ? val.toLocaleString('en-IN')
      : val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${state.settings.currency}${formatted}`;
  }

  function formatHourLabel(hour24) {
    const h = ((hour24 % 24) + 24) % 24;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:00 ${suffix}`;
  }

  function formatTimeExact(hour, minute = 0) {
    const h = ((hour % 24) + 24) % 24;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const mm = String(minute || 0).padStart(2, '0');
    return `${h12}:${mm} ${suffix}`;
  }

  function daysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
  }

  function getCategory(id) {
    return state.categories.find((c) => c.id === id) || {
      id: id || 'other',
      name: id || 'Other',
      icon: '📦',
      color: '#64748b'
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2400);
  }

  function setSaveBadge(status) {
    el.saveStatus.classList.remove('saving', 'offline');
    if (status === 'saving') {
      el.saveStatus.classList.add('saving');
      el.saveStatus.innerHTML = '<span class="dot"></span> Saving...';
    } else if (status === 'offline') {
      el.saveStatus.classList.add('offline');
      el.saveStatus.innerHTML = '<span class="dot"></span> Local Backup';
    } else {
      el.saveStatus.innerHTML = '<span class="dot"></span> Saved';
    }
  }

  function getLocalMirrorKey() {
    return `${LOCAL_STORAGE_PREFIX}${state.user?.id || 'anon'}`;
  }

  function saveLocalMirror() {
    if (!state.user) return;
    try {
      localStorage.setItem(getLocalMirrorKey(), JSON.stringify({
        expenses: state.expenses,
        categories: state.categories,
        settings: state.settings
      }));
    } catch {
      // ignore quota errors
    }
  }

  function switchAuthTab(tab) {
    const isLogin = tab === 'login';
    el.tabLoginBtn.classList.toggle('active', isLogin);
    el.tabLoginBtn.setAttribute('aria-selected', String(isLogin));
    el.tabRegisterBtn.classList.toggle('active', !isLogin);
    el.tabRegisterBtn.setAttribute('aria-selected', String(!isLogin));
    el.authLoginPane.classList.toggle('hidden', !isLogin);
    el.authRegisterPane.classList.toggle('hidden', isLogin);
    el.authErrorBanner.classList.add('hidden');
  }

  function showAuthError(msg) {
    el.authErrorBanner.textContent = msg;
    el.authErrorBanner.classList.remove('hidden');
  }

  function showAuthScreen(tab = 'login') {
    el.appShell.classList.add('hidden');
    el.authScreen.classList.remove('hidden');
    switchAuthTab(tab);
  }

  function resetViewToToday() {
    const t = new Date();
    state.level = 'hour';
    state.year = t.getFullYear();
    state.month = t.getMonth() + 1;
    state.day = t.getDate();
    state.hour = null;
  }

  function showAppShell() {
    el.authScreen.classList.add('hidden');
    el.appShell.classList.remove('hidden');
    if (state.user) {
      el.userPill.textContent = `👤 ${state.user.name || state.user.username}`;
      el.userPill.title = `@${state.user.username}`;
    }
  }

  async function apiRequest(url, options = {}) {
    setSaveBadge('saving');
    try {
      const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options
      });
      if (res.status === 401 && !url.startsWith('/api/auth/')) {
        state.user = null;
        state.expenses = [];
        state.categories = [];
        showAuthScreen();
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }
      const data = await res.json();
      state.offlineMode = false;
      setSaveBadge('saved');
      return data;
    } catch (err) {
      if (err.name === 'TypeError' || String(err.message).includes('Failed to fetch')) {
        state.offlineMode = true;
        setSaveBadge('offline');
        throw new Error('OFFLINE_FALLBACK');
      }
      setSaveBadge('saved');
      throw err;
    }
  }

  async function loadUserWorkspace() {
    try {
      const data = await apiRequest('/api/state');
      state.expenses = data.expenses || [];
      state.categories = data.categories || [];
      state.settings = data.settings || { currency: '₹', monthlyBudget: 0 };
      saveLocalMirror();
    } catch (err) {
      if (err.message === 'OFFLINE_FALLBACK') {
        const cached = localStorage.getItem(getLocalMirrorKey());
        if (cached) {
          const parsed = JSON.parse(cached);
          state.expenses = parsed.expenses || [];
          state.categories = parsed.categories || [];
          state.settings = parsed.settings || { currency: '₹', monthlyBudget: 0 };
        }
      }
    }
    state.categoryFilter = null;
    if (state.categories.length && !state.categories.some((c) => c.id === state.quickCategoryId)) {
      state.quickCategoryId = state.categories[0].id;
      state.modalCategoryId = state.categories[0].id;
    }
  }

  // Scoped Filtering
  function getScopedExpenses(includeCategoryFilter = true) {
    return state.expenses.filter((exp) => {
      if (state.level === 'month' || state.level === 'date' || state.level === 'hour') {
        if (exp.year !== state.year) return false;
      }
      if (state.level === 'date' || state.level === 'hour') {
        if (exp.month !== state.month) return false;
      }
      if (state.level === 'hour') {
        if (exp.day !== state.day) return false;
        if (state.hour !== null && exp.hour !== state.hour) return false;
      }
      if (includeCategoryFilter && state.categoryFilter && exp.categoryId !== state.categoryFilter) {
        return false;
      }
      return true;
    });
  }

  // Select Population
  function getAvailableYears() {
    const years = new Set([now.getFullYear(), now.getFullYear() - 1, now.getFullYear() + 1, state.year]);
    for (const exp of state.expenses) years.add(exp.year);
    return Array.from(years).sort((a, b) => b - a);
  }

  function populateDateTimeSelectors(prefix, selected) {
    const yEl = el[`${prefix}Year`];
    const mEl = el[`${prefix}Month`];
    const dEl = el[`${prefix}Day`];
    const hEl = el[`${prefix}Hour`];
    const minEl = el[`${prefix}Minute`];

    const years = getAvailableYears();
    yEl.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join('');
    yEl.value = String(selected.year);

    mEl.innerHTML = MONTHS.map((name, idx) => `<option value="${idx + 1}">${name}</option>`).join('');
    mEl.value = String(selected.month);

    updateDayOptions(yEl, mEl, dEl, selected.day);

    hEl.innerHTML = Array.from({ length: 24 }, (_, h) =>
      `<option value="${h}">${formatHourLabel(h)}</option>`
    ).join('');
    hEl.value = String(selected.hour);

    if (minEl) {
      minEl.innerHTML = Array.from({ length: 60 }, (_, m) =>
        `<option value="${m}">:${String(m).padStart(2, '0')}</option>`
      ).join('');
      minEl.value = String(selected.minute || 0);
    }
  }

  function updateDayOptions(yEl, mEl, dEl, desiredDay) {
    const y = Number(yEl.value);
    const m = Number(mEl.value);
    const maxDay = daysInMonth(y, m);
    const clamped = Math.min(Number(desiredDay) || 1, maxDay);
    dEl.innerHTML = Array.from({ length: maxDay }, (_, i) => {
      const d = i + 1;
      const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
      return `<option value="${d}">${d} (${wd})</option>`;
    }).join('');
    dEl.value = String(clamped);
  }

  function syncQuickFormToContext() {
    const current = new Date();
    const target = {
      year: state.level === 'year' ? current.getFullYear() : state.year,
      month: (state.level === 'year' || state.level === 'month')
        ? (state.year === current.getFullYear() ? current.getMonth() + 1 : 1)
        : state.month,
      day: state.level === 'hour'
        ? state.day
        : (state.year === current.getFullYear() && state.month === current.getMonth() + 1 ? current.getDate() : 1),
      hour: state.level === 'hour' && state.hour !== null ? state.hour : current.getHours()
    };

    populateDateTimeSelectors('quick', target);

    if (state.level === 'year') el.formContextBadge.textContent = 'All Years';
    else if (state.level === 'month') el.formContextBadge.textContent = `${state.year}`;
    else if (state.level === 'date') el.formContextBadge.textContent = `${MONTHS_SHORT[state.month - 1]} ${state.year}`;
    else if (state.hour !== null) el.formContextBadge.textContent = `${state.day} ${MONTHS_SHORT[state.month - 1]} · ${formatHourLabel(state.hour)}`;
    else el.formContextBadge.textContent = `${state.day} ${MONTHS_SHORT[state.month - 1]} ${state.year}`;
  }

  function renderCategoryChips(container, activeId, onPick) {
    container.innerHTML = state.categories.map((cat) => `
      <button
        type="button"
        class="cat-chip ${cat.id === activeId ? 'selected' : ''}"
        data-cat-id="${escapeHtml(cat.id)}"
        style="--cat-color:${cat.color}"
      >
        <span>${escapeHtml(cat.icon)}</span>
        <span>${escapeHtml(cat.name)}</span>
      </button>
    `).join('');

    container.querySelectorAll('.cat-chip').forEach((btn) => {
      btn.addEventListener('click', () => onPick(btn.dataset.catId));
    });
  }

  // Breadcrumbs & Flow Indicator
  function renderBreadcrumbs() {
    const parts = [
      { label: 'All Years', active: state.level === 'year', onClick: () => navigateTo('year') }
    ];

    if (state.level === 'month' || state.level === 'date' || state.level === 'hour') {
      parts.push({
        label: `${state.year}`,
        active: state.level === 'month',
        onClick: () => navigateTo('month', { year: state.year })
      });
    }
    if (state.level === 'date' || state.level === 'hour') {
      parts.push({
        label: `${MONTHS[state.month - 1]}`,
        active: state.level === 'date',
        onClick: () => navigateTo('date', { year: state.year, month: state.month })
      });
    }
    if (state.level === 'hour') {
      const wd = WEEKDAYS[new Date(state.year, state.month - 1, state.day).getDay()];
      parts.push({
        label: `${state.day} ${MONTHS_SHORT[state.month - 1]} (${wd})`,
        active: state.hour === null,
        onClick: () => navigateTo('hour', { year: state.year, month: state.month, day: state.day, hour: null })
      });
      if (state.hour !== null) {
        parts.push({
          label: formatHourLabel(state.hour),
          active: true,
          onClick: () => {}
        });
      }
    }

    el.breadcrumbBar.innerHTML = parts.map((p, idx) => `
      ${idx > 0 ? '<span class="crumb-sep">&gt;</span>' : ''}
      <button type="button" class="crumb-btn ${p.active ? 'active' : ''}" data-crumb="${idx}">
        ${escapeHtml(p.label)}
      </button>
    `).join('');

    el.breadcrumbBar.querySelectorAll('.crumb-btn').forEach((btn) => {
      const idx = Number(btn.dataset.crumb);
      btn.addEventListener('click', parts[idx].onClick);
    });

    const levels = [
      { key: 'year', label: 'Year' },
      { key: 'month', label: 'Month' },
      { key: 'date', label: 'Date' },
      { key: 'hour', label: 'Hour' }
    ];
    el.levelQuickSelect.innerHTML = levels.map((lv, i) => `
      ${i > 0 ? '<span>&gt;</span>' : ''}
      <span class="level-tag ${state.level === lv.key ? 'active' : ''}">${lv.label}</span>
    `).join('');
  }

  function navigateTo(level, params = {}) {
    if (params.year !== undefined) state.year = params.year;
    if (params.month !== undefined) state.month = params.month;
    if (params.day !== undefined) {
      const maxD = daysInMonth(state.year, state.month);
      state.day = Math.min(params.day, maxD);
    }
    state.hour = params.hour !== undefined ? params.hour : null;
    state.level = level;
    renderAll();
  }

  // Category Breakdown Helper
  function buildCategoryTotals(expenses) {
    const map = new Map();
    let total = 0;
    for (const exp of expenses) {
      total += exp.amount;
      map.set(exp.categoryId, (map.get(exp.categoryId) || 0) + exp.amount);
    }
    const items = Array.from(map.entries())
      .map(([catId, sum]) => ({
        category: getCategory(catId),
        sum,
        pct: total > 0 ? (sum / total) * 100 : 0
      }))
      .sort((a, b) => b.sum - a.sum);
    return { total, items };
  }

  function renderMiniBar(expenses) {
    const { total, items } = buildCategoryTotals(expenses);
    if (total <= 0) return '<div class="mini-bars"></div>';
    return `
      <div class="mini-bars">
        ${items.map((it) =>
          `<span class="mini-bar-seg" style="width:${it.pct.toFixed(1)}%;background:${it.category.color}" title="${escapeHtml(it.category.name)}: ${formatMoney(it.sum)}"></span>`
        ).join('')}
      </div>
    `;
  }

  // Render Explorer Levels
  function renderExplorer() {
    el.activeFilterBar.classList.toggle('hidden', !state.categoryFilter);
    if (state.categoryFilter) {
      const cat = getCategory(state.categoryFilter);
      el.activeFilterName.textContent = `${cat.icon} ${cat.name}`;
    }

    if (state.level === 'year') renderYearView();
    else if (state.level === 'month') renderMonthView();
    else if (state.level === 'date') renderDateView();
    else renderHourView();
  }

  function renderYearView() {
    el.viewTitle.textContent = 'Years';
    el.viewSubtitle.textContent = 'Flow: Year > Month > Date > Hour — pick a year to explore';
    el.viewControls.innerHTML = '';

    const years = getAvailableYears();
    const filtered = getScopedExpenses(true);

    el.explorerContent.innerHTML = `
      <div class="cards-grid">
        ${years.map((y) => {
          const list = filtered.filter((e) => e.year === y);
          const total = list.reduce((s, e) => s + e.amount, 0);
          const activeMonths = new Set(list.map((e) => e.month)).size;
          const isCurrent = y === now.getFullYear();
          return `
            <button type="button" class="period-card ${isCurrent ? 'is-current' : ''} ${list.length === 0 ? 'empty-card' : ''}" data-year="${y}">
              <div class="period-top">
                <span class="period-name">${y}</span>
                ${isCurrent ? '<span class="period-badge now">Current</span>' : `<span class="period-badge">${activeMonths} mo</span>`}
              </div>
              <div class="period-amount">${formatMoney(total)}</div>
              ${renderMiniBar(list)}
              <div class="period-meta">
                <span>${list.length} ${list.length === 1 ? 'entry' : 'entries'}</span>
                <span>Open months &rarr;</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;

    el.explorerContent.querySelectorAll('[data-year]').forEach((card) => {
      card.addEventListener('click', () => navigateTo('month', { year: Number(card.dataset.year) }));
    });
  }

  function renderMonthView() {
    el.viewTitle.textContent = `${state.year} — Months`;
    el.viewSubtitle.textContent = 'Pick a month to see daily expenses';
    el.viewControls.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" id="prevYearBtn">&larr; ${state.year - 1}</button>
      <button type="button" class="btn btn-ghost btn-sm" id="nextYearBtn">${state.year + 1} &rarr;</button>
    `;
    document.getElementById('prevYearBtn').addEventListener('click', () => navigateTo('month', { year: state.year - 1 }));
    document.getElementById('nextYearBtn').addEventListener('click', () => navigateTo('month', { year: state.year + 1 }));

    const filtered = getScopedExpenses(true);

    el.explorerContent.innerHTML = `
      <div class="cards-grid">
        ${MONTHS.map((name, idx) => {
          const m = idx + 1;
          const list = filtered.filter((e) => e.month === m);
          const total = list.reduce((s, e) => s + e.amount, 0);
          const activeDays = new Set(list.map((e) => e.day)).size;
          const isCurrent = state.year === now.getFullYear() && m === now.getMonth() + 1;
          return `
            <button type="button" class="period-card ${isCurrent ? 'is-current' : ''} ${list.length === 0 ? 'empty-card' : ''}" data-month="${m}">
              <div class="period-top">
                <span class="period-name">${name}</span>
                ${isCurrent ? '<span class="period-badge now">This month</span>' : `<span class="period-badge">${activeDays} d</span>`}
              </div>
              <div class="period-amount">${formatMoney(total)}</div>
              ${renderMiniBar(list)}
              <div class="period-meta">
                <span>${list.length} ${list.length === 1 ? 'entry' : 'entries'}</span>
                <span>Open dates &rarr;</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;

    el.explorerContent.querySelectorAll('[data-month]').forEach((card) => {
      card.addEventListener('click', () => navigateTo('date', { year: state.year, month: Number(card.dataset.month) }));
    });
  }

  function renderDateView() {
    el.viewTitle.textContent = `${MONTHS[state.month - 1]} ${state.year} — Dates`;
    el.viewSubtitle.textContent = 'Click any date to inspect hour-by-hour spending';

    el.viewControls.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" id="prevMonthBtn">&larr; Prev</button>
      <button type="button" class="btn btn-ghost btn-sm" id="nextMonthBtn">Next &rarr;</button>
      <button type="button" class="btn btn-ghost btn-sm" id="toggleDateViewBtn">
        ${state.dateViewMode === 'calendar' ? '📋 List View' : '📅 Calendar'}
      </button>
    `;

    document.getElementById('prevMonthBtn').addEventListener('click', () => {
      const m = state.month === 1 ? 12 : state.month - 1;
      const y = state.month === 1 ? state.year - 1 : state.year;
      navigateTo('date', { year: y, month: m });
    });
    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      const m = state.month === 12 ? 1 : state.month + 1;
      const y = state.month === 12 ? state.year + 1 : state.year;
      navigateTo('date', { year: y, month: m });
    });
    document.getElementById('toggleDateViewBtn').addEventListener('click', () => {
      state.dateViewMode = state.dateViewMode === 'calendar' ? 'list' : 'calendar';
      renderExplorer();
    });

    const filtered = getScopedExpenses(true);
    const totalDays = daysInMonth(state.year, state.month);
    const firstWeekday = new Date(state.year, state.month - 1, 1).getDay();

    if (state.dateViewMode === 'calendar') {
      const cells = [];
      for (const wd of WEEKDAYS) {
        cells.push(`<div class="cal-weekday">${wd}</div>`);
      }
      for (let b = 0; b < firstWeekday; b++) {
        cells.push('<div class="cal-cell blank"></div>');
      }
      for (let d = 1; d <= totalDays; d++) {
        const dayExpenses = filtered.filter((e) => e.day === d);
        const dayTotal = dayExpenses.reduce((s, e) => s + e.amount, 0);
        const isToday = state.year === now.getFullYear() && state.month === now.getMonth() + 1 && d === now.getDate();
        const uniqueCats = Array.from(new Set(dayExpenses.map((e) => e.categoryId))).slice(0, 5);

        cells.push(`
          <button type="button" class="cal-cell ${isToday ? 'today' : ''}" data-day="${d}">
            <div class="cal-day-row">
              <span class="cal-day-num">${d}</span>
              ${dayExpenses.length ? `<span class="cal-count">${dayExpenses.length}</span>` : ''}
            </div>
            <div class="cal-amount ${dayTotal === 0 ? 'zero' : ''}">
              ${dayTotal > 0 ? formatMoney(dayTotal) : '—'}
            </div>
            <div class="cal-dots">
              ${uniqueCats.map((cid) => `<span class="cal-dot" style="background:${getCategory(cid).color}"></span>`).join('')}
            </div>
          </button>
        `);
      }
      el.explorerContent.innerHTML = `<div class="calendar-grid">${cells.join('')}</div>`;
    } else {
      const rows = [];
      for (let d = totalDays; d >= 1; d--) {
        const dayExpenses = filtered.filter((e) => e.day === d);
        if (dayExpenses.length === 0) continue;
        const dayTotal = dayExpenses.reduce((s, e) => s + e.amount, 0);
        const wd = WEEKDAYS[new Date(state.year, state.month - 1, d).getDay()];
        rows.push(`
          <button type="button" class="date-row" data-day="${d}">
            <div>
              <strong>${d} ${MONTHS_SHORT[state.month - 1]} (${wd})</strong>
              <div class="muted small">${dayExpenses.length} ${dayExpenses.length === 1 ? 'expense' : 'expenses'}</div>
            </div>
            <div class="period-amount" style="font-size:1.05rem">${formatMoney(dayTotal)}</div>
          </button>
        `);
      }
      el.explorerContent.innerHTML = rows.length
        ? `<div class="date-list">${rows.join('')}</div>`
        : `<div class="empty-state">No expenses recorded in ${MONTHS[state.month - 1]} ${state.year} yet.<br><br>Use <strong>Quick Add Expense</strong> on the right to add one!</div>`;
    }

    el.explorerContent.querySelectorAll('[data-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateTo('hour', { year: state.year, month: state.month, day: Number(btn.dataset.day), hour: null });
      });
    });
  }

  function renderHourView() {
    const wd = WEEKDAYS[new Date(state.year, state.month - 1, state.day).getDay()];
    el.viewTitle.textContent = `${state.day} ${MONTHS[state.month - 1]} ${state.year} (${wd}) — Hours`;
    el.viewSubtitle.textContent = state.hour !== null
      ? `Focused on ${formatHourLabel(state.hour)} — click "All 24 Hours" to zoom back out`
      : 'Hourly breakdown — click any hour to focus or "+ Add here" to log at that hour';

    el.viewControls.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" id="prevDayBtn">&larr; Prev Day</button>
      <button type="button" class="btn btn-ghost btn-sm" id="nextDayBtn">Next Day &rarr;</button>
      ${state.hour !== null
        ? '<button type="button" class="btn btn-primary btn-sm" id="showAllDayHoursBtn">Show All Hours</button>'
        : `<button type="button" class="btn btn-ghost btn-sm" id="toggleEmptyHoursBtn">${state.showEmptyHours ? 'Hide Empty Hours' : 'Show All 24 Hours'}</button>`
      }
    `;

    document.getElementById('prevDayBtn').addEventListener('click', () => {
      const dt = new Date(state.year, state.month - 1, state.day - 1);
      navigateTo('hour', { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate(), hour: null });
    });
    document.getElementById('nextDayBtn').addEventListener('click', () => {
      const dt = new Date(state.year, state.month - 1, state.day + 1);
      navigateTo('hour', { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate(), hour: null });
    });

    const showAllBtn = document.getElementById('showAllDayHoursBtn');
    if (showAllBtn) {
      showAllBtn.addEventListener('click', () => {
        state.hour = null;
        renderAll();
      });
    }
    const toggleEmptyBtn = document.getElementById('toggleEmptyHoursBtn');
    if (toggleEmptyBtn) {
      toggleEmptyBtn.addEventListener('click', () => {
        state.showEmptyHours = !state.showEmptyHours;
        renderExplorer();
      });
    }

    const filtered = getScopedExpenses(true);
    const hoursToRender = state.hour !== null
      ? [state.hour]
      : Array.from({ length: 24 }, (_, h) => h);

    const slotHtml = [];
    for (const h of hoursToRender) {
      const items = filtered
        .filter((e) => e.hour === h)
        .sort((a, b) => (a.minute || 0) - (b.minute || 0));

      if (!state.showEmptyHours && state.hour === null && items.length === 0) {
        continue;
      }

      const hTotal = items.reduce((s, e) => s + e.amount, 0);
      slotHtml.push(`
        <div class="hour-slot ${items.length > 0 ? 'has-items' : ''}">
          <div class="hour-slot-header">
            <div class="hour-label-wrap">
              <button type="button" class="hour-time-pill" data-focus-hour="${h}" title="Focus this hour">
                ${formatHourLabel(h)}
              </button>
              <span class="muted small">${items.length} ${items.length === 1 ? 'item' : 'items'}</span>
            </div>
            <div class="hour-right">
              <span class="hour-total">${formatMoney(hTotal)}</span>
              <button type="button" class="btn btn-ghost btn-sm" data-add-hour="${h}">+ Add here</button>
            </div>
          </div>
          ${items.length > 0 ? `
            <div class="hour-items">
              ${items.map((exp) => {
                const cat = getCategory(exp.categoryId);
                return `
                  <div class="expense-row">
                    <div class="expense-left">
                      <div class="cat-badge-icon" style="background:${cat.color}22;border:1px solid ${cat.color}55">
                        ${escapeHtml(cat.icon)}
                      </div>
                      <div class="expense-info">
                        <div class="expense-title">
                          <span>${escapeHtml(cat.name)}</span>
                          <span class="expense-time-sub">${formatTimeExact(exp.hour, exp.minute)}</span>
                        </div>
                        ${exp.note ? `<div class="expense-note">${escapeHtml(exp.note)}</div>` : ''}
                      </div>
                    </div>
                    <div class="expense-actions">
                      <span class="expense-price">${formatMoney(exp.amount)}</span>
                      <button type="button" class="btn btn-ghost btn-sm" data-edit-id="${exp.id}">Edit</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
        </div>
      `);
    }

    if (slotHtml.length === 0) {
      el.explorerContent.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🧾</div>
          <div>No expenses on <strong>${state.day} ${MONTHS[state.month - 1]} ${state.year}</strong> yet.</div>
          <p class="muted small" style="margin:6px 0 16px">Add an entry from Quick Add or tap below to log your first spend for this date.</p>
          <button type="button" class="btn btn-primary" id="emptyDayAddBtn">+ Log First Expense</button>
          <button type="button" class="btn btn-ghost" id="emptyShow24Btn" style="margin-left:8px">Show All 24 Hours</button>
        </div>
      `;
      document.getElementById('emptyDayAddBtn').addEventListener('click', () => {
        openExpenseModal({
          year: state.year,
          month: state.month,
          day: state.day,
          hour: now.getHours(),
          minute: now.getMinutes()
        });
      });
      document.getElementById('emptyShow24Btn').addEventListener('click', () => {
        state.showEmptyHours = true;
        renderExplorer();
      });
      return;
    }

    el.explorerContent.innerHTML = `<div class="hour-timeline">${slotHtml.join('')}</div>`;

    el.explorerContent.querySelectorAll('[data-focus-hour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const h = Number(btn.dataset.focusHour);
        state.hour = state.hour === h ? null : h;
        renderAll();
      });
    });

    el.explorerContent.querySelectorAll('[data-add-hour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openExpenseModal({
          year: state.year,
          month: state.month,
          day: state.day,
          hour: Number(btn.dataset.addHour),
          minute: 0
        });
      });
    });

    el.explorerContent.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.expenses.find((e) => e.id === btn.dataset.editId);
        if (found) openExpenseModal(found);
      });
    });
  }

  // Summary & Category Breakdown
  function renderSummary() {
    if (state.level === 'year') el.summaryScopeTitle.textContent = 'All Years Summary';
    else if (state.level === 'month') el.summaryScopeTitle.textContent = `${state.year} Summary`;
    else if (state.level === 'date') el.summaryScopeTitle.textContent = `${MONTHS[state.month - 1]} ${state.year} Summary`;
    else if (state.hour !== null) el.summaryScopeTitle.textContent = `${state.day} ${MONTHS_SHORT[state.month - 1]} · ${formatHourLabel(state.hour)}`;
    else el.summaryScopeTitle.textContent = `${state.day} ${MONTHS_SHORT[state.month - 1]} ${state.year} Summary`;

    const scopedAllCats = getScopedExpenses(false);
    const scopedFiltered = getScopedExpenses(true);

    const total = scopedFiltered.reduce((s, e) => s + e.amount, 0);
    const count = scopedFiltered.length;
    const avg = count > 0 ? total / count : 0;

    el.kpiTotal.textContent = formatMoney(total);
    el.kpiCount.textContent = String(count);
    el.kpiAvg.textContent = formatMoney(avg);

    // Budget Meter (for Month or Date scope against monthly budget)
    const budget = Number(state.settings.monthlyBudget) || 0;
    if (budget > 0 && (state.level === 'date' || state.level === 'hour')) {
      const monthTotal = state.expenses
        .filter((e) => e.year === state.year && e.month === state.month)
        .reduce((s, e) => s + e.amount, 0);
      const pct = Math.min((monthTotal / budget) * 100, 100);
      el.budgetMeterWrap.classList.remove('hidden');
      el.budgetText.textContent = `${formatMoney(monthTotal)} / ${formatMoney(budget)}`;
      el.budgetFill.style.width = `${pct.toFixed(1)}%`;
      el.budgetFill.classList.remove('warn', 'over');
      if (monthTotal > budget) el.budgetFill.classList.add('over');
      else if (monthTotal >= budget * 0.8) el.budgetFill.classList.add('warn');
    } else {
      el.budgetMeterWrap.classList.add('hidden');
    }

    // Category Breakdown & SVG Donut Ring
    const { total: allCatsTotal, items } = buildCategoryTotals(scopedAllCats);
    renderDonutChart(items, allCatsTotal);

    if (items.length === 0) {
      el.categoryBreakdown.innerHTML = '<p class="muted small">No expenses in this period yet.</p>';
      return;
    }

    el.categoryBreakdown.innerHTML = items.map((it) => {
      const isSelected = state.categoryFilter === it.category.id;
      return `
        <button type="button" class="breakdown-item ${isSelected ? 'active' : ''}" data-filter-cat="${escapeHtml(it.category.id)}">
          <div class="breakdown-top">
            <span>${escapeHtml(it.category.icon)} ${escapeHtml(it.category.name)}</span>
            <span>${formatMoney(it.sum)} (${it.pct.toFixed(0)}%)</span>
          </div>
          <div class="breakdown-bar-bg">
            <div class="breakdown-bar-fill" style="width:${it.pct.toFixed(1)}%;background:${it.category.color}"></div>
          </div>
        </button>
      `;
    }).join('');

    el.categoryBreakdown.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.filterCat;
        state.categoryFilter = state.categoryFilter === cid ? null : cid;
        renderAll();
      });
    });
  }

  function renderDonutChart(items, total) {
    const size = 118;
    const stroke = 13;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;

    if (!items.length || total <= 0) {
      el.donutChartWrap.innerHTML = `
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="${stroke}" />
        </svg>
        <div class="donut-center">
          <span class="donut-center-label">Spent</span>
          <span class="donut-center-val mono">${formatMoney(0)}</span>
        </div>
      `;
      return;
    }

    let offset = 0;
    const circles = items.map((it) => {
      const segLen = (it.sum / total) * circumference;
      const dashArray = `${Math.max(segLen - 2, 1)} ${circumference}`;
      const seg = `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="${it.category.color}" stroke-width="${stroke}" stroke-dasharray="${dashArray}" stroke-dashoffset="${-offset}" stroke-linecap="round" transform="rotate(-90 ${size / 2} ${size / 2})" />`;
      offset += segLen;
      return seg;
    }).join('');

    const topItem = items[0];
    el.donutChartWrap.innerHTML = `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="rgba(148,163,184,0.1)" stroke-width="${stroke}" />
        ${circles}
      </svg>
      <div class="donut-center">
        <span class="donut-center-label">${escapeHtml(topItem.category.icon)} Top</span>
        <span class="donut-center-val mono">${topItem.pct.toFixed(0)}%</span>
      </div>
    `;
  }

  function renderCurrencyLabels() {
    el.quickCurrency.textContent = state.settings.currency;
    el.modalCurrency.textContent = state.settings.currency;
  }

  function pickQuickCategory(cid) {
    state.quickCategoryId = cid;
    renderCategoryChips(el.quickCategoryGrid, state.quickCategoryId, pickQuickCategory);
  }

  function renderAll() {
    renderCurrencyLabels();
    renderBreadcrumbs();
    renderExplorer();
    renderSummary();
    syncQuickFormToContext();
    renderCategoryChips(el.quickCategoryGrid, state.quickCategoryId, pickQuickCategory);
  }

  // CRUD Operations
  async function createExpense(payload) {
    try {
      const created = await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      state.expenses.push(created);
    } catch (err) {
      if (err.message !== 'OFFLINE_FALLBACK') throw err;
      state.expenses.push({
        id: `local-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    saveLocalMirror();
  }

  async function updateExpense(id, payload) {
    try {
      const updated = await apiRequest(`/api/expenses/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      const idx = state.expenses.findIndex((e) => e.id === id);
      if (idx !== -1) state.expenses[idx] = updated;
    } catch (err) {
      if (err.message !== 'OFFLINE_FALLBACK') throw err;
      const idx = state.expenses.findIndex((e) => e.id === id);
      if (idx !== -1) {
        state.expenses[idx] = { ...state.expenses[idx], ...payload, updatedAt: new Date().toISOString() };
      }
    }
    saveLocalMirror();
  }

  async function deleteExpense(id) {
    try {
      await apiRequest(`/api/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (err) {
      if (err.message !== 'OFFLINE_FALLBACK') throw err;
    }
    state.expenses = state.expenses.filter((e) => e.id !== id);
    saveLocalMirror();
  }

  // Modal Management
  function openExpenseModal(preset = null) {
    const isEdit = Boolean(preset && preset.id);
    el.expenseModalTitle.textContent = isEdit ? 'Edit Expense' : 'Add Expense';
    el.modalExpenseId.value = isEdit ? preset.id : '';
    el.modalDeleteBtn.classList.toggle('hidden', !isEdit);

    const cur = new Date();
    const dt = {
      year: preset?.year ?? (state.level === 'year' ? cur.getFullYear() : state.year),
      month: preset?.month ?? (state.level === 'year' || state.level === 'month' ? cur.getMonth() + 1 : state.month),
      day: preset?.day ?? (state.level === 'hour' ? state.day : cur.getDate()),
      hour: preset?.hour ?? (state.level === 'hour' && state.hour !== null ? state.hour : cur.getHours()),
      minute: preset?.minute ?? (isEdit ? 0 : cur.getMinutes())
    };

    populateDateTimeSelectors('modal', dt);
    el.modalAmount.value = isEdit ? String(preset.amount) : '';
    el.modalNote.value = isEdit ? (preset.note || '') : '';
    state.modalCategoryId = preset?.categoryId || state.quickCategoryId || state.categories[0]?.id;

    const pickModalCat = (cid) => {
      state.modalCategoryId = cid;
      renderCategoryChips(el.modalCategoryGrid, cid, pickModalCat);
    };
    renderCategoryChips(el.modalCategoryGrid, state.modalCategoryId, pickModalCat);

    el.expenseModal.classList.remove('hidden');
    setTimeout(() => el.modalAmount.focus(), 30);
  }

  const QUICK_EMOJIS = ['🏷️', '⛽', '🚬', '🍔', '☕', '🍺', '🚗', '🏠', '🎮', '💊', '🛒', '📱', '✈️', '🏋️'];

  function openCategoriesManager() {
    renderSettingsModal();
    el.settingsModal.classList.remove('hidden');
    setTimeout(() => el.newCatName.focus(), 40);
  }

  function renderSettingsModal() {
    el.settingCurrency.value = state.settings.currency || '₹';
    el.settingBudget.value = String(state.settings.monthlyBudget || 0);

    el.emojiQuickRow.innerHTML = QUICK_EMOJIS.map((em) => `
      <button type="button" class="emoji-pick-btn ${el.newCatIcon.value === em ? 'active' : ''}" data-pick-emoji="${em}">${em}</button>
    `).join('');

    el.emojiQuickRow.querySelectorAll('[data-pick-emoji]').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.newCatIcon.value = btn.dataset.pickEmoji;
        el.emojiQuickRow.querySelectorAll('.emoji-pick-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const countByCat = new Map();
    for (const exp of state.expenses) {
      countByCat.set(exp.categoryId, (countByCat.get(exp.categoryId) || 0) + 1);
    }

    el.manageCategoriesList.innerHTML = state.categories.map((cat) => {
      const cnt = countByCat.get(cat.id) || 0;
      return `
        <span class="manage-cat-pill">
          <span>${escapeHtml(cat.icon)}</span>
          <span>${escapeHtml(cat.name)}</span>
          ${cnt > 0 ? `<span class="cat-usage-count">(${cnt})</span>` : ''}
          <button type="button" data-del-cat="${escapeHtml(cat.id)}" title="Delete category">✕</button>
        </span>
      `;
    }).join('');

    el.manageCategoriesList.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (state.categories.length <= 1) {
          showToast('Keep at least one category.');
          return;
        }
        const cid = btn.dataset.delCat;
        let reassignedTo = null;
        try {
          const result = await apiRequest(`/api/categories/${encodeURIComponent(cid)}`, { method: 'DELETE' });
          reassignedTo = result.reassignedTo || null;
        } catch (err) {
          if (err.message !== 'OFFLINE_FALLBACK') {
            showToast(err.message);
            return;
          }
        }
        state.categories = state.categories.filter((c) => c.id !== cid);
        const fallbackId = reassignedTo || state.categories.find((c) => c.id === 'other')?.id || state.categories[0].id;
        for (const exp of state.expenses) {
          if (exp.categoryId === cid) exp.categoryId = fallbackId;
        }
        if (state.quickCategoryId === cid) state.quickCategoryId = state.categories[0].id;
        if (state.modalCategoryId === cid) state.modalCategoryId = state.categories[0].id;
        if (state.categoryFilter === cid) state.categoryFilter = null;
        saveLocalMirror();
        renderSettingsModal();
        renderAll();
        showToast('Category deleted');
      });
    });
  }

  // Event Bindings
  el.quickYear.addEventListener('change', () => updateDayOptions(el.quickYear, el.quickMonth, el.quickDay, el.quickDay.value));
  el.quickMonth.addEventListener('change', () => updateDayOptions(el.quickYear, el.quickMonth, el.quickDay, el.quickDay.value));
  el.modalYear.addEventListener('change', () => updateDayOptions(el.modalYear, el.modalMonth, el.modalDay, el.modalDay.value));
  el.modalMonth.addEventListener('change', () => updateDayOptions(el.modalYear, el.modalMonth, el.modalDay, el.modalDay.value));

  el.quickAmtChips.querySelectorAll('[data-add-amt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.addAmt) || 0;
      const current = Number(el.quickAmount.value) || 0;
      el.quickAmount.value = String(current + delta);
      el.quickAmount.focus();
    });
  });

  el.quickAddForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const amount = Number(el.quickAmount.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Enter a valid amount');
      return;
    }

    const payload = {
      amount,
      categoryId: state.quickCategoryId,
      year: Number(el.quickYear.value),
      month: Number(el.quickMonth.value),
      day: Number(el.quickDay.value),
      hour: Number(el.quickHour.value),
      minute: new Date().getMinutes(),
      note: el.quickNote.value.trim()
    };

    try {
      await createExpense(payload);
      el.quickAmount.value = '';
      el.quickNote.value = '';
      renderAll();
      const cat = getCategory(payload.categoryId);
      showToast(`Saved ${formatMoney(amount)} for ${cat.icon} ${cat.name}`);
    } catch (err) {
      showToast(err.message);
    }
  });

  el.modalExpenseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const amount = Number(el.modalAmount.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Enter a valid amount');
      return;
    }

    const payload = {
      amount,
      categoryId: state.modalCategoryId,
      year: Number(el.modalYear.value),
      month: Number(el.modalMonth.value),
      day: Number(el.modalDay.value),
      hour: Number(el.modalHour.value),
      minute: Number(el.modalMinute.value),
      note: el.modalNote.value.trim()
    };

    try {
      const id = el.modalExpenseId.value;
      if (id) {
        await updateExpense(id, payload);
        showToast('Expense updated');
      } else {
        await createExpense(payload);
        showToast('Expense added');
      }
      el.expenseModal.classList.add('hidden');
      renderAll();
    } catch (err) {
      showToast(err.message);
    }
  });

  el.modalDeleteBtn.addEventListener('click', async () => {
    const id = el.modalExpenseId.value;
    if (!id) return;
    await deleteExpense(id);
    el.expenseModal.classList.add('hidden');
    renderAll();
    showToast('Expense deleted');
  });

  el.clearFilterBtn.addEventListener('click', () => {
    state.categoryFilter = null;
    renderAll();
  });

  el.todayJumpBtn.addEventListener('click', () => {
    const t = new Date();
    navigateTo('hour', {
      year: t.getFullYear(),
      month: t.getMonth() + 1,
      day: t.getDate(),
      hour: null
    });
  });

  el.openAddModalBtn.addEventListener('click', () => openExpenseModal());

  el.settingsBtn.addEventListener('click', () => {
    renderSettingsModal();
    el.settingsModal.classList.remove('hidden');
  });

  el.quickManageCatsBtn.addEventListener('click', openCategoriesManager);
  el.modalManageCatsBtn.addEventListener('click', () => {
    el.expenseModal.classList.add('hidden');
    openCategoriesManager();
  });

  el.saveSettingsBtn.addEventListener('click', async () => {
    const currency = el.settingCurrency.value || '₹';
    const monthlyBudget = Math.max(0, Number(el.settingBudget.value) || 0);
    try {
      const updated = await apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ currency, monthlyBudget })
      });
      state.settings = updated;
    } catch (err) {
      if (err.message !== 'OFFLINE_FALLBACK') {
        showToast(err.message);
        return;
      }
      state.settings = { currency, monthlyBudget };
    }
    saveLocalMirror();
    renderAll();
    showToast('Preferences saved');
  });

  el.addCategoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.newCatName.value.trim();
    const icon = el.newCatIcon.value.trim() || '🏷️';
    const color = el.newCatColor.value || '#6366f1';
    if (!name) return;

    try {
      const cat = await apiRequest('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name, icon, color })
      });
      state.categories.push(cat);
    } catch (err) {
      if (err.message !== 'OFFLINE_FALLBACK') {
        showToast(err.message);
        return;
      }
      state.categories.push({ id: `cat-${Date.now()}`, name, icon, color });
    }
    el.newCatName.value = '';
    saveLocalMirror();
    renderSettingsModal();
    renderAll();
    showToast(`Added category ${icon} ${name}`);
  });

  el.exportJsonBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({
      expenses: state.expenses,
      categories: state.categories,
      settings: state.settings,
      exportedAt: new Date().toISOString()
    }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pocketflow-expenses-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  el.importJsonInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = await apiRequest('/api/import', {
        method: 'POST',
        body: JSON.stringify(parsed)
      });
      state.expenses = data.expenses || [];
      state.categories = data.categories || state.categories;
      state.settings = data.settings || state.settings;
      saveLocalMirror();
      renderSettingsModal();
      renderAll();
      showToast('Backup imported successfully');
    } catch (err) {
      showToast(err.message === 'OFFLINE_FALLBACK' ? 'Server offline; import failed' : 'Invalid backup JSON');
    } finally {
      el.importJsonInput.value = '';
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).classList.add('hidden');
    });
  });

  [el.expenseModal, el.settingsModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  });

  // Theme Toggle (Light White is default; dark mode optional)
  function initTheme() {
    const saved = localStorage.getItem('pocketflow_theme_v2');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      el.themeToggleBtn.textContent = '☀️';
    } else {
      el.themeToggleBtn.textContent = '🌙';
    }
  }
  el.themeToggleBtn.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    el.themeToggleBtn.textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('pocketflow_theme_v2', isDark ? 'dark' : 'light');
  });

  // Auth Flow Handlers
  el.tabLoginBtn.addEventListener('click', () => switchAuthTab('login'));
  el.tabRegisterBtn.addEventListener('click', () => switchAuthTab('register'));

  el.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.authErrorBanner.classList.add('hidden');
    const username = el.loginUsername.value.trim();
    const password = el.loginPassword.value;
    if (!username || !password) return;

    el.loginSubmitBtn.disabled = true;
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      state.user = res.user;
      resetViewToToday();
      await loadUserWorkspace();
      showAppShell();
      renderAll();
      setTimeout(() => el.quickAmount.focus(), 50);
      showToast(`Welcome back, ${state.user.name}!`);
    } catch (err) {
      showAuthError(err.message === 'OFFLINE_FALLBACK' ? 'Server unreachable' : err.message);
    } finally {
      el.loginSubmitBtn.disabled = false;
    }
  });

  el.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.authErrorBanner.classList.add('hidden');
    const name = el.regName.value.trim();
    const username = el.regUsername.value.trim();
    const password = el.regPassword.value;
    const confirm = el.regConfirmPassword.value;

    if (password !== confirm) {
      showAuthError('Passwords do not match.');
      return;
    }

    el.registerSubmitBtn.disabled = true;
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, username, password })
      });
      state.user = res.user;
      resetViewToToday();
      await loadUserWorkspace();
      showAppShell();
      renderAll();
      setTimeout(() => el.quickAmount.focus(), 50);
      showToast(`Account created! Welcome, ${state.user.name}!`);
    } catch (err) {
      showAuthError(err.message === 'OFFLINE_FALLBACK' ? 'Server unreachable' : err.message);
    } finally {
      el.registerSubmitBtn.disabled = false;
    }
  });

  el.logoutBtn.addEventListener('click', async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network issues on logout
    }
    state.user = null;
    state.expenses = [];
    state.categories = [];
    state.categoryFilter = null;
    el.loginPassword.value = '';
    el.regPassword.value = '';
    el.regConfirmPassword.value = '';
    showAuthScreen('login');
    showToast('Signed out');
  });

  // Boot
  async function boot() {
    initTheme();
    try {
      const auth = await apiRequest('/api/auth/me');
      if (auth.authenticated && auth.user) {
        state.user = auth.user;
        resetViewToToday();
        await loadUserWorkspace();
        showAppShell();
        renderAll();
      } else {
        showAuthScreen('login');
      }
    } catch {
      showAuthScreen('login');
    }
  }

  boot();
})();
