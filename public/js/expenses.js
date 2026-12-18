(function () {
  var tableBody = document.getElementById('expTableBody');
  var emptyState = document.getElementById('expEmptyState');
  var searchInput = document.getElementById('expSearchInput');
  var categoryFilter = document.getElementById('expCategoryFilter');
  var branchFilter = document.getElementById('expBranchFilter');
  var sortableHeaders = document.querySelectorAll('.exp-sortable');
  var prevBtn = document.getElementById('expPrevBtn');
  var nextBtn = document.getElementById('expNextBtn');
  var pageInfo = document.getElementById('expPageInfo');
  var pageNumbers = document.getElementById('expPageNumbers');
  var newBtn = document.getElementById('newExpenseBtn');
  var exportBtn = document.getElementById('exportExpensesBtn');
  var modal = document.getElementById('expenseModal');
  var modalTitle = document.getElementById('expenseModalTitle');
  var submitBtn = document.getElementById('expenseSubmitBtn');
  var form = document.getElementById('expenseForm');

  var dateRangeDropdown = document.getElementById('expDateRangeDropdown');
  var dateRangeBtn = document.getElementById('expDateRangeBtn');
  var dateRangeLabel = document.getElementById('expDateRangeLabel');
  var dateRangeMenu = document.getElementById('expDateRangeMenu');
  var dateFromInput = document.getElementById('expDateFrom');
  var dateToInput = document.getElementById('expDateTo');
  var dateApplyBtn = document.getElementById('expDateApplyBtn');

  var categorySelect = document.getElementById('expCategory');
  var branchSelect = document.getElementById('expBranch');
  var staffRow = document.getElementById('expStaffRow');
  var staffSelect = document.getElementById('expStaff');
  var inventoryRow = document.getElementById('expInventoryRow');
  var inventorySelect = document.getElementById('expInventory');
  var productRow = document.getElementById('expProductRow');
  var productSelect = document.getElementById('expProduct');
  var vehicleRow = document.getElementById('expVehicleRow');
  var vehicleSelect = document.getElementById('expVehicle');
  var nameInput = document.getElementById('expName');
  var amountInput = document.getElementById('expAmount');
  var dateInput = document.getElementById('expDate');
  var notesInput = document.getElementById('expNotes');

    var expGlobalDateFilter = document.getElementById('expGlobalDateFilter');
  if (expGlobalDateFilter) {
    expGlobalDateFilter.addEventListener('change', function() {
      currentPage = 1;
      renderKpis();
      renderTable();
    });
  }

  function getGlobalFilteredExpenses() {
    if (!expGlobalDateFilter) return EXPENSES;
    var filter = expGlobalDateFilter.value;
    if (filter === 'all') return EXPENSES;
    
    var now = new Date();
    var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    var weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());

    var monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    return EXPENSES.filter(function(e) {
      var d = parseExpenseDate(e);
      if (!d) return false;
      if (filter === 'today') return d >= todayStart;
      if (filter === 'week') return d >= weekStart;
      if (filter === 'month') return d >= monthStart;
      return true;
    });
  }

  if (!tableBody) return;

  var PAGE_SIZE = 5;
  var activeFilter = 'all';
  var activeBranch = 'all';
  var currentPage = 1;
  var editingId = null;
  var sortKey = 'expense_date';
  var sortDir = 'desc';

  var EXPENSES = [];
  var REVENUE_TOTAL = 0;
  var BRANCHES = [];
  var STAFF = [];
  var INVENTORY_ITEMS = [];
  var PRODUCTS = [];
  var VEHICLES = [];

  var CATEGORY_META = {
    emi: { label: 'EMI', icon: 'ti-credit-card', bg: '#EEF2FF', color: '#4338CA' },
    rent: { label: 'Rent', icon: 'ti-building-store', bg: '#EFF6FF', color: '#1D4ED8' },
    staff_salary: { label: 'Staff Salary', icon: 'ti-users', bg: '#ECFDF5', color: '#15803D', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21v-1.5A4.5 4.5 0 0 1 9.5 15h5a4.5 4.5 0 0 1 4.5 4.5V21"/></svg>' },
    inventory: { label: 'Inventory', icon: 'ti-package', bg: '#FFF7ED', color: '#C2410C' },
    use_product: { label: 'Use Product', icon: 'ti-box', bg: '#FDF2F8', color: '#DB2777', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>' },
    utilities: { label: 'Utilities', icon: 'ti-bulb', bg: '#F5F3FF', color: '#6D28D9' },
    other: { label: 'Other', icon: 'ti-dots', bg: '#F1F5F9', color: '#475569' }
  };

  var TRASH_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';
  var PENCIL_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';

  function categoryMeta(cat) {
    return CATEGORY_META[cat] || CATEGORY_META.other;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function findExpense(id) {
    return EXPENSES.filter(function (e) { return e.id === id; })[0];
  }

  function formatMoney(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function parseExpenseDate(e) {
    var d = new Date(e.expense_date);
    return isNaN(d.getTime()) ? null : d;
  }

  function matchesFilter(expense) {
    var categoryOk = activeFilter === 'all' || expense.category === activeFilter;
    var branchOk = activeBranch === 'all' || String(expense.branch_id) === activeBranch;
    return categoryOk && branchOk;
  }

  function matchesSearch(expense, query) {
    if (!query) return true;
    var categoryLabel = categoryMeta(expense.category).label;
    var haystack = (expense.name + ' ' + categoryLabel + ' ' + (expense.notes || '')).toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function matchesDateRange(expense) {
    var from = dateFromInput && dateFromInput.value ? new Date(dateFromInput.value + 'T00:00:00') : null;
    var to = dateToInput && dateToInput.value ? new Date(dateToInput.value + 'T23:59:59') : null;
    if (!from && !to) return true;
    var d = parseExpenseDate(expense);
    if (!d) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }

  function getBranchName(branchId) {
    var match = BRANCHES.find(function (b) { return b.id == branchId; });
    return match ? match.name : 'All branches';
  }

  function sortValue(e) {
    switch (sortKey) {
      case 'expense_date': return e.expense_date || '';
      case 'name': return (e.name || '').toLowerCase();
      case 'category': return categoryMeta(e.category).label.toLowerCase();
      case 'branch': return getBranchName(e.branch_id).toLowerCase();
      case 'amount': return Number(e.amount) || 0;
      case 'notes': return (e.notes || '').toLowerCase();
      default: return '';
    }
  }

  function getFiltered() {
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var list = EXPENSES.filter(function (e) {
      return matchesFilter(e) && matchesSearch(e, query) && matchesDateRange(e);
    });

    list.sort(function (a, b) {
      var va = sortValue(a);
      var vb = sortValue(b);
      var cmp = va < vb ? -1 : (va > vb ? 1 : 0);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }

  function formatDateCell(dateStr) {
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return { day: '—', month: escapeHtml(dateStr || ''), sub: '' };
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
      day: String(d.getDate()).padStart(2, '0'),
      month: months[d.getMonth()] + ' ' + d.getFullYear(),
      sub: days[d.getDay()]
    };
  }

  function updateSortHeaders() {
    sortableHeaders.forEach(function (th) {
      th.classList.toggle('sort-active', th.getAttribute('data-sort') === sortKey);
    });
  }

  function renderTable() {
    var filtered = getFiltered();
    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    var start = (currentPage - 1) * PAGE_SIZE;
    var pageItems = filtered.slice(start, start + PAGE_SIZE);

    tableBody.innerHTML = '';
    pageItems.forEach(function (e, idx) {
      var tr = document.createElement('tr');
      var meta = categoryMeta(e.category);
      var dateInfo = formatDateCell(e.expense_date);

      tr.innerHTML =
        '<td class="col-sl">' + (start + idx + 1) + '</td>' +
        '<td><div class="exp-date-cell">' +
          '<div class="exp-date-day">' + dateInfo.day + '</div>' +
          '<div><div class="exp-date-month">' + dateInfo.month + '</div><div class="exp-date-sub">' + dateInfo.sub + '</div></div>' +
        '</div></td>' +
        '<td><div class="exp-name-cell">' +
          '<div><div class="exp-name">' + escapeHtml(e.name) + '</div><div class="exp-sub" title="' + escapeHtml(e.notes || '') + '">' + escapeHtml(e.notes || '') + '</div></div>' +
        '</div></td>' +
        '<td><span class="exp-cat-pill" style="background:' + meta.bg + ';color:' + meta.color + ';">' + escapeHtml(meta.label) + '</span></td>' +
        '<td class="exp-col-branch">' + escapeHtml(getBranchName(e.branch_id)) + '</td>' +
        '<td class="exp-amount">' + formatMoney(e.amount) + '</td>' +
        '<td class="exp-notes' + (e.notes ? '' : ' exp-notes--empty') + '" title="' + escapeHtml(e.notes || '') + '">' + escapeHtml(e.notes || '—') + '</td>' +
        '<td><div class="exp-actions">' +
          '<button type="button" class="exp-action-btn edit" title="Edit expense">' + PENCIL_SVG + '</button>' +
          '<button type="button" class="exp-action-btn delete" title="Delete expense">' + TRASH_SVG + '</button>' +
        '</div></td>';

      tr.querySelector('.exp-action-btn.edit').addEventListener('click', function () {
        openEdit(e.id);
      });

      tr.querySelector('.exp-action-btn.delete').addEventListener('click', async function (evt) {
        evt.stopPropagation();
        if (!confirm('Are you sure you want to delete expense "' + e.name + '"?')) return;

        try {
          var res = await fetch('/api/expenses/' + e.id, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ _method: 'DELETE' })
          });

          if (res.ok) {
            if (window.SW) window.SW.showToast('Expense deleted successfully');
            await loadExpenses();
          } else {
            alert('Could not delete expense.');
          }
        } catch (err) {
          console.error(err);
          alert('A connection error occurred.');
        }
      });

      tableBody.appendChild(tr);
    });

    if (emptyState) emptyState.style.display = filtered.length ? 'none' : 'block';

    if (pageInfo) {
      if (filtered.length === 0) {
        pageInfo.textContent = 'No expenses';
      } else {
        var rangeStart = start + 1;
        var rangeEnd = Math.min(start + PAGE_SIZE, filtered.length);
        pageInfo.textContent = 'Showing ' + rangeStart + ' to ' + rangeEnd + ' of ' + filtered.length + ' expenses';
      }
    }

    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    if (window.SW && SW.renderPager) SW.renderPager(prevBtn, nextBtn, currentPage, totalPages, function (p) { currentPage = p; renderTable(); });

    updateSortHeaders();
  }

  function renderKpis() {
    var total = 0;
    var categoriesSeen = {};
    var now = new Date();
    var thisKey = now.getFullYear() + '-' + now.getMonth();
    var lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    var lastKey = lastMonthDate.getFullYear() + '-' + lastMonthDate.getMonth();

    var thisMonthSum = 0, thisMonthCount = 0, lastMonthSum = 0, lastMonthCount = 0;

    getGlobalFilteredExpenses().forEach(function (e) {
      total += Number(e.amount) || 0;
    });

    EXPENSES.forEach(function (e) {
      var amount = Number(e.amount) || 0;
      categoriesSeen[e.category] = true;

      var d = parseExpenseDate(e);
      if (!d) return;
      var key = d.getFullYear() + '-' + d.getMonth();
      if (key === thisKey) {
        thisMonthSum += amount;
        thisMonthCount++;
      } else if (key === lastKey) {
        lastMonthSum += amount;
        lastMonthCount++;
      }
    });

    var totalEl = document.getElementById('expKpiTotal');
    if (totalEl) totalEl.textContent = formatMoney(total);
    
    var totalSubEl = document.querySelector('.exp-kpi:nth-child(1) .exp-kpi-sub');
    var totalLabelEl = document.querySelector('.exp-kpi:nth-child(1) .exp-kpi-label');
    if (totalSubEl && expGlobalDateFilter) {
      var val = expGlobalDateFilter.value;
      var subLabels = { 'all': 'All time', 'today': 'Today', 'week': 'This Week', 'month': 'This Month' };
      var headLabels = { 'all': 'Total Expenses', 'today': 'Today\'s Expenses', 'week': 'Weekly Expenses', 'month': 'Monthly Expenses' };
      
      totalSubEl.textContent = subLabels[val] || 'All time';
      if (totalLabelEl) totalLabelEl.textContent = headLabels[val] || 'Total Expenses';
    }

    var catEl = document.getElementById('expKpiCategories');
    if (catEl) catEl.textContent = Object.keys(categoriesSeen).length;

    var thisMonthEl = document.getElementById('expKpiThisMonth');
    if (thisMonthEl) thisMonthEl.textContent = formatMoney(thisMonthSum);
    var thisMonthSubEl = document.getElementById('expKpiThisMonthSub');
    if (thisMonthSubEl) thisMonthSubEl.textContent = thisMonthCount + (thisMonthCount === 1 ? ' Expense' : ' Expenses');

    var lastMonthEl = document.getElementById('expKpiLastMonth');
    if (lastMonthEl) lastMonthEl.textContent = formatMoney(lastMonthSum);
    var lastMonthSubEl = document.getElementById('expKpiLastMonthSub');
    if (lastMonthSubEl) lastMonthSubEl.textContent = lastMonthCount + (lastMonthCount === 1 ? ' Expense' : ' Expenses');

    var totalExpenseAllTime = 0;
    EXPENSES.forEach(function (e) {
      totalExpenseAllTime += Number(e.amount) || 0;
    });
    var totalExpenseEl = document.getElementById('expKpiTotalExpense');
    if (totalExpenseEl) totalExpenseEl.textContent = formatMoney(totalExpenseAllTime);
    var totalExpenseSubEl = document.getElementById('expKpiTotalExpenseSub');
    if (totalExpenseSubEl) totalExpenseSubEl.textContent = EXPENSES.length + (EXPENSES.length === 1 ? ' Expense' : ' Expenses');

    var totalRevenueEl = document.getElementById('expKpiTotalRevenue');
    if (totalRevenueEl) totalRevenueEl.textContent = formatMoney(REVENUE_TOTAL);
  }

  // category select change handler to reveal options
  if (categorySelect) {
    categorySelect.addEventListener('change', function () {
      var cat = categorySelect.value;

      staffRow.style.display = cat === 'staff_salary' ? 'block' : 'none';
      inventoryRow.style.display = cat === 'inventory' ? 'block' : 'none';
      if (productRow) productRow.style.display = cat === 'use_product' ? 'block' : 'none';
      if (vehicleRow) vehicleRow.style.display = (cat === 'use_product' && productSelect && productSelect.value) ? 'block' : 'none';

      staffSelect.value = '';
      inventorySelect.value = '';
      if (productSelect) productSelect.value = '';
      if (vehicleSelect) vehicleSelect.value = '';
    });
  }

  // use product dropdown select auto-filler
  if (productSelect) {
    productSelect.addEventListener('change', function () {
      var prodId = productSelect.value;
      if (!prodId) {
        if (vehicleRow) vehicleRow.style.display = 'none';
        if (vehicleSelect) vehicleSelect.value = '';
        return;
      }

      // Show vehicle dropdown when product is selected
      if (vehicleRow) vehicleRow.style.display = 'block';

      var match = PRODUCTS.find(function (p) { return p.id == prodId; });
      if (match) {
        var baseTitle = 'Use Product: ' + match.name;
        var vehText = '';
        if (vehicleSelect && vehicleSelect.value) {
          var selOpt = vehicleSelect.options[vehicleSelect.selectedIndex];
          if (selOpt && selOpt.dataset.plate) {
            vehText = ' (' + selOpt.dataset.plate + ')';
          }
        }
        nameInput.value = baseTitle + vehText;
        amountInput.value = match.price || match.unit_cost || '';
      }
    });
  }

  // vehicle dropdown select handler
  if (vehicleSelect) {
    vehicleSelect.addEventListener('change', function () {
      var vehId = vehicleSelect.value;
      var prodId = productSelect ? productSelect.value : null;
      var match = PRODUCTS.find(function (p) { return p.id == prodId; });
      if (match) {
        var baseTitle = 'Use Product: ' + match.name;
        var vehText = '';
        if (vehId) {
          var selOpt = vehicleSelect.options[vehicleSelect.selectedIndex];
          if (selOpt && selOpt.dataset.plate) {
            vehText = ' (' + selOpt.dataset.plate + ')';
          }
        }
        nameInput.value = baseTitle + vehText;
      }
    });
  }

  // staff dropdown select auto-filler
  var expSalaryType = document.getElementById('expSalaryType');
  
  // Remaining salary for the expense date's month, with last month's balance carried forward
  // (previous balance + base salary - paid so far, leaving out the payment being edited)
  var salaryFillToken = 0;
  async function fillRemainingSalary(staffId, baseSalary) {
    var token = ++salaryFillToken;
    var d = dateInput.value ? new Date(dateInput.value + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var monthKey = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    var url = '/api/staff/' + staffId + '/salary?month=' + monthKey + (editingId ? '&exclude_expense=' + encodeURIComponent(editingId) : '');
    var remaining = baseSalary;
    try {
      var res = await fetch(url, { headers: { 'Accept': 'application/json' } });
      if (res.ok) {
        var data = await res.json();
        if (data.selected) remaining = Number(data.selected.closing_balance) || 0;
      }
    } catch (err) {
      console.error('Failed to load remaining salary:', err);
    }
    // a newer staff / type / date choice has taken over meanwhile
    if (token !== salaryFillToken || !expSalaryType || expSalaryType.value !== 'monthly' || String(staffSelect.value) !== String(staffId)) return;
    amountInput.value = Math.max(0, Math.round(remaining));
  }

  function updateStaffSalaryFields() {
    if (!staffSelect || !expSalaryType) return;
    var staffId = staffSelect.value;
    if (!staffId) return;

    var match = STAFF.find(function (s) { return s.id == staffId; });
    if (!match) return;

    var type = expSalaryType.value;
    var baseSalary = Number(match.base_salary) || 0;

    if (type === 'monthly') {
      nameInput.value = 'Salary: ' + match.name;
      fillRemainingSalary(staffId, baseSalary);
    } else if (type === 'advance') {
      nameInput.value = 'Advance Salary: ' + match.name;
      amountInput.value = '';
    } else if (type === 'daily') {
      nameInput.value = 'Daily Salary: ' + match.name;
      amountInput.value = Math.round(baseSalary / 30);
    }
  }

  if (staffSelect) {
    staffSelect.addEventListener('change', updateStaffSalaryFields);
  }
  if (expSalaryType) {
    expSalaryType.addEventListener('change', updateStaffSalaryFields);
  }
  if (dateInput) {
    dateInput.addEventListener('change', function() {
      if (staffRow && staffRow.style.display === 'block') updateStaffSalaryFields();
    });
  }

  // inventory dropdown select auto-filler
  if (inventorySelect) {
    inventorySelect.addEventListener('change', function () {
      var itemId = inventorySelect.value;
      if (!itemId) return;

      var match = INVENTORY_ITEMS.find(function (i) { return i.id == itemId; });
      if (match) {
        nameInput.value = 'Restock: ' + match.name;
        amountInput.value = match.unit_cost || '';
      }
    });
  }

  sortableHeaders.forEach(function (th) {
    th.addEventListener('click', function () {
      var key = th.getAttribute('data-sort');
      if (sortKey === key) {
        sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        sortKey = key;
        sortDir = 'asc';
      }
      renderTable();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      currentPage = 1;
      renderTable();
    });
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { if (currentPage > 1) { currentPage--; renderTable(); } });
  if (nextBtn) nextBtn.addEventListener('click', function () { currentPage++; renderTable(); });

  function formatRangeLabel() {
    if (!dateFromInput.value && !dateToInput.value) return 'Select date range';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function fmt(v) {
      if (!v) return '…';
      var d = new Date(v + 'T00:00:00');
      return String(d.getDate()).padStart(2, '0') + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
    }
    return fmt(dateFromInput.value) + ' - ' + fmt(dateToInput.value);
  }

  function populateBranchFilter() {
    if (!branchFilter) return;
    branchFilter.innerHTML = '<option value="all">All branches</option>' + BRANCHES.map(function (b) {
      return '<option value="' + escapeHtml(String(b.id)) + '">' + escapeHtml(b.name) + '</option>';
    }).join('');
    branchFilter.value = BRANCHES.some(function (b) { return String(b.id) === activeBranch; }) ? activeBranch : 'all';
    activeBranch = branchFilter.value;
  }

  // Table filters: category + branch take effect on Apply; Clear resets every filter (same as Job Cards)
  var applyFiltersBtn = document.getElementById('expApplyFilters');
  var clearFiltersBtn = document.getElementById('expClearFilters');

  if (applyFiltersBtn) {
    applyFiltersBtn.addEventListener('click', function () {
      activeFilter = categoryFilter ? categoryFilter.value : 'all';
      activeBranch = branchFilter ? branchFilter.value : 'all';
      currentPage = 1;
      renderTable();
    });
  }
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', function () {
      if (searchInput) searchInput.value = '';
      if (categoryFilter) categoryFilter.value = 'all';
      if (branchFilter) branchFilter.value = 'all';
      if (dateFromInput) dateFromInput.value = '';
      if (dateToInput) dateToInput.value = '';
      if (dateRangeLabel) dateRangeLabel.textContent = 'Select date range';
      activeFilter = 'all';
      activeBranch = 'all';
      currentPage = 1;
      renderTable();
    });
  }

  if (dateRangeBtn) {
    dateRangeBtn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dateRangeBtn.click(); }
    });
  }
  if (dateRangeBtn && dateRangeMenu) {
    dateRangeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = !dateRangeMenu.classList.contains('open');
      document.querySelectorAll('.dropdown-menu.open').forEach(function (m) { m.classList.remove('open'); });
      if (willOpen) {
        dateRangeMenu.classList.add('open');
      }
    });
    dateRangeMenu.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () {
      dateRangeMenu.classList.remove('open');
    });
  }

  if (dateApplyBtn) {
    dateApplyBtn.addEventListener('click', function () {
      dateRangeMenu.classList.remove('open');
      if (dateRangeLabel) dateRangeLabel.textContent = formatRangeLabel();
      currentPage = 1;
      renderTable();
    });
  }

  // ---- Custom range: presets, Clear, close button, backdrop / body state (same as Payments) ----
  (function () {
    if (!dateRangeMenu) return;
    var presetsEl = document.getElementById('expRangePresets');
    var clearBtn = document.getElementById('expDateClearBtn');
    var closeBtn = document.getElementById('expRangeCloseBtn');
    var backdrop = document.getElementById('expRangeBackdrop');

    function isoDay(d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function closeMenu() { dateRangeMenu.classList.remove('open'); }
    function markPreset(key) {
      if (!presetsEl) return;
      presetsEl.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-range') === key); });
    }
    function applyRange() {
      if (dateRangeLabel) dateRangeLabel.textContent = formatRangeLabel();
      currentPage = 1;
      renderTable();
    }

    if (presetsEl) {
      presetsEl.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-range]');
        if (!btn) return;
        var key = btn.getAttribute('data-range');
        var today = new Date(); today.setHours(0, 0, 0, 0);
        var from = new Date(today), to = new Date(today);
        if (key === 'yesterday') { from.setDate(from.getDate() - 1); to = new Date(from); }
        else if (key === '7d') { from.setDate(from.getDate() - 6); }
        else if (key === '30d') { from.setDate(from.getDate() - 29); }
        else if (key === 'month') { from = new Date(today.getFullYear(), today.getMonth(), 1); }
        else if (key === 'lastmonth') { from = new Date(today.getFullYear(), today.getMonth() - 1, 1); to = new Date(today.getFullYear(), today.getMonth(), 0); }
        if (dateFromInput) dateFromInput.value = isoDay(from);
        if (dateToInput) dateToInput.value = isoDay(to);
        markPreset(key);
        applyRange();
      });
    }
    [dateFromInput, dateToInput].forEach(function (inp) {
      if (inp) inp.addEventListener('input', function () { markPreset(null); });
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (dateFromInput) dateFromInput.value = '';
        if (dateToInput) dateToInput.value = '';
        markPreset(null);
        closeMenu();
        applyRange();
      });
    }
    // the toolbar's "Clear" also resets the preset highlight
    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', function () { markPreset(null); });

    if (closeBtn) closeBtn.addEventListener('click', closeMenu);
    if (backdrop) backdrop.addEventListener('click', function (e) { e.stopPropagation(); closeMenu(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dateRangeMenu.classList.contains('open')) closeMenu();
    });

    new MutationObserver(function () {
      document.body.classList.toggle('range-sheet-open', dateRangeMenu.classList.contains('open'));
    }).observe(dateRangeMenu, { attributes: true, attributeFilter: ['class'] });
  })();

  function resetForm() {
    form.reset();
    staffRow.style.display = 'none';
    inventoryRow.style.display = 'none';
    if (productRow) productRow.style.display = 'none';
    if (vehicleRow) vehicleRow.style.display = 'none';
  }

  function populateBranchOptions(selectedId) {
    if (!branchSelect) return;
    branchSelect.innerHTML = BRANCHES.map(function (b) {
      return '<option value="' + b.id + '">' + escapeHtml(b.name) + '</option>';
    }).join('');
    if (selectedId != null) { branchSelect.value = selectedId; return; }
    // Branch field is hidden: new expenses go to the branch selected in the header
    var current = localStorage.getItem("sw_branch") || "";
    var match = BRANCHES.find(function (br) { return (br.code ? br.code + " · " + br.name : br.name) === current; });
    if (match) branchSelect.value = String(match.id);
  }

  function openCreate() {
    editingId = null;
    modalTitle.textContent = 'New Expense';
    submitBtn.innerHTML = '<i class="ti ti-check"></i>Save expense';
    resetForm();

    if (dateInput) dateInput.value = new Date().toISOString().substring(0, 10);
    populateBranchOptions(null);

    if (window.SW) window.SW.openModal('expenseModal');
  }

  function openEdit(id) {
    if (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager') return;
    var e = findExpense(id);
    if (!e) return;
    editingId = id;
    modalTitle.textContent = 'Edit Expense';
    submitBtn.innerHTML = '<i class="ti ti-check"></i>Save changes';

    populateBranchOptions(e.branch_id);

    categorySelect.value = e.category;
    var cat = categorySelect.value;
    staffRow.style.display = cat === 'staff_salary' ? 'block' : 'none';
    inventoryRow.style.display = cat === 'inventory' ? 'block' : 'none';
    if (productRow) productRow.style.display = cat === 'use_product' ? 'block' : 'none';

    staffSelect.value = cat === 'staff_salary' && e.ref_id ? e.ref_id : '';
    inventorySelect.value = cat === 'inventory' && e.ref_id ? e.ref_id : '';
    if (productSelect) productSelect.value = cat === 'use_product' && e.ref_id ? e.ref_id : '';

    if (vehicleRow) {
      vehicleRow.style.display = (cat === 'use_product' && productSelect && productSelect.value) ? 'block' : 'none';
      if (vehicleSelect) {
        vehicleSelect.value = (cat === 'use_product' && e.vehicle_id) ? e.vehicle_id : '';
        if (!vehicleSelect.value && cat === 'use_product' && (e.name || e.notes)) {
          var text = (e.name + ' ' + (e.notes || '')).toLowerCase();
          var foundVeh = VEHICLES.find(function(v) {
            return v.plate && text.indexOf(v.plate.toLowerCase()) !== -1;
          });
          if (foundVeh) vehicleSelect.value = foundVeh.id;
        }
      }
    }

    nameInput.value = e.name;
    amountInput.value = e.amount;
    
    var ed = e.expense_date || '';
    if(ed.indexOf('T') !== -1) ed = ed.substring(0, 10);
    dateInput.value = ed;
    
    notesInput.value = e.notes || '';

    if (window.SW) window.SW.openModal('expenseModal');
  }

  if (newBtn) newBtn.addEventListener('click', openCreate);

  if (form) {
    form.addEventListener('submit', async function (evt) {
      evt.preventDefault();

      var category = categorySelect.value;
      var branchId = branchSelect.value;
      var name = nameInput.value.trim();
      var amount = parseInt(amountInput.value) || 0;
      var expenseDate = dateInput.value;
      var notes = notesInput.value.trim();

      var refId = null;
      if (category === 'staff_salary') {
        refId = staffSelect.value || null;
      } else if (category === 'inventory') {
        refId = inventorySelect.value || null;
      } else if (category === 'use_product') {
        refId = productSelect ? (productSelect.value || null) : null;
      }

      var vehicleId = (category === 'use_product' && vehicleSelect && vehicleSelect.value) ? vehicleSelect.value : null;
      var vehiclePlate = '';
      if (vehicleId && vehicleSelect) {
        var selOpt = vehicleSelect.options[vehicleSelect.selectedIndex];
        vehiclePlate = selOpt && selOpt.dataset.plate ? selOpt.dataset.plate : '';
      }

      if (vehiclePlate && notes.indexOf(vehiclePlate) === -1) {
        notes = notes ? (notes + ' | Vehicle: ' + vehiclePlate) : ('Vehicle: ' + vehiclePlate);
      }

      var payload = {
        category: category,
        branch_id: branchId || null,
        name: name,
        amount: amount,
        expense_date: expenseDate,
        notes: notes,
        ref_id: refId,
        vehicle_id: vehicleId
      };

      try {
        var res;
        if (editingId) {
          res = await fetch('/api/expenses/' + editingId, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload)
          });
        } else {
          res = await fetch('/api/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload)
          });
        }

        if (res.ok) {
          if (window.SW) {
            window.SW.showToast(editingId ? 'Expense updated successfully' : 'Expense created successfully');
            window.SW.closeModal('expenseModal');
          }
          await loadExpenses();
        } else {
          var err = await res.json();
          alert('Error: ' + (err.message || 'Could not save expense.'));
        }
      } catch (err) {
        console.error(err);
        alert('A network connection error occurred.');
      }
    });
  }

  async function loadMetadata() {
    try {
      var statsRes = await fetch('/api/dashboard/stats?t=' + new Date().getTime());
      if (statsRes.ok) {
        var statsData = await statsRes.json();
        REVENUE_TOTAL = statsData.revenueTotal || 0;
      }
      var globalRes = await fetch('/api/global');
      if (globalRes.ok) {
        var data = await globalRes.json();
        BRANCHES = data.branches || [];
        populateBranchFilter();
      }

      var staffRes = await fetch('/api/staff?t=' + new Date().getTime());
      if (staffRes.ok) {
        STAFF = await staffRes.json();
        if (staffSelect) {
          staffSelect.innerHTML = '<option value="">-- Select Staff Member --</option>' +
            STAFF.map(function (s) {
              return '<option value="' + s.id + '">' + escapeHtml(s.name) + ' (Base Salary: ₹' + (s.base_salary || 0) + ')</option>';
            }).join('');
        }
      }

      var invRes = await fetch('/api/inventory');
      if (invRes.ok) {
        INVENTORY_ITEMS = await invRes.json();
        if (inventorySelect) {
          inventorySelect.innerHTML = '<option value="">-- Select Inventory Item --</option>' +
            INVENTORY_ITEMS.map(function (i) {
              return '<option value="' + i.id + '">' + escapeHtml(i.name) + ' (Unit Cost: ₹' + (i.unit_cost || 0) + ')</option>';
            }).join('');
        }
      }

      var prodRes = await fetch('/api/products?t=' + new Date().getTime());
      if (prodRes.ok) {
        PRODUCTS = await prodRes.json();
        if (productSelect) {
          productSelect.innerHTML = '<option value="">-- Select Product --</option>' +
            PRODUCTS.map(function (p) {
              var priceText = p.price ? ('₹' + p.price) : (p.unit_cost ? ('Cost: ₹' + p.unit_cost) : '');
              var stockText = (p.stock !== undefined && p.stock !== null) ? ('Stock: ' + p.stock + (p.unit ? (' ' + p.unit) : '')) : '';
              var extra = [priceText, stockText].filter(Boolean).join(' · ');
              return '<option value="' + p.id + '">' + escapeHtml(p.name) + (extra ? ' (' + extra + ')' : '') + '</option>';
            }).join('');
        }
      }

      var vehRes = await fetch('/api/vehicles?t=' + new Date().getTime());
      if (vehRes.ok) {
        VEHICLES = await vehRes.json();
        if (vehicleSelect) {
          vehicleSelect.innerHTML = '<option value="">-- Select Vehicle --</option>' +
            VEHICLES.map(function (v) {
              var customerName = v.customer && v.customer.name ? v.customer.name : '';
              var label = v.plate + (v.brand ? ' - ' + v.brand : '') + (customerName ? ' (' + customerName + ')' : '');
              return '<option value="' + v.id + '" data-plate="' + escapeHtml(v.plate) + '">' + escapeHtml(label) + '</option>';
            }).join('');
        }
      }
    } catch (err) {
      console.error('Failed to load metadata:', err);
    }
  }

  async function loadExpenses() {
    try {
      var res = await fetch('/api/expenses?t=' + new Date().getTime());
      if (res.ok) {
        EXPENSES = await res.json();
        renderKpis();
        renderTable();
      }
    } catch (err) {
      console.error('Failed to load expenses:', err);
    }
  }

    if (exportBtn) {
    exportBtn.addEventListener('click', function () {
      var data = getFiltered();
      if (!data.length) {
        alert('No data to export!');
        return;
      }
      
      var csv = 'Date,Expense Name,Category,Branch,Amount,Notes\n';
      data.forEach(function (e) {
        var row = [
          e.expense_date ? e.expense_date.split('T')[0] : '',
          '"' + (e.name || '').replace(/"/g, '""') + '"',
          '"' + (e.category || '').replace(/"/g, '""') + '"',
          '"' + (e.branch_name || '').replace(/"/g, '""') + '"',
          e.amount || 0,
          '"' + (e.notes || '').replace(/"/g, '""').replace(/\n/g, ' ') + '"'
        ];
        csv += row.join(',') + '\n';
      });

      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', 'expenses_export_' + new Date().toISOString().split('T')[0] + '.csv');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }
  loadMetadata().then(loadExpenses);
})();
