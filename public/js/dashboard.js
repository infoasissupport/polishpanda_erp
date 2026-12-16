// Page-specific behavior for dashboard.html
(function () {
  var btn = document.getElementById('newBookingBtn');
  var form = document.getElementById('newBookingForm');
  if (!btn || !form) return;

  window.nbSelectedPhotos = [];
  var nbPhotosPreview = document.getElementById('nbPhotosPreview');
  
  function renderNbPhotosPreview() {
    if (!nbPhotosPreview) return;
    nbPhotosPreview.innerHTML = '';
    window.nbSelectedPhotos.forEach(function(file) {
      var reader = new FileReader();
      reader.onload = function(evt) {
        var div = document.createElement('div');
        div.className = 'photo-ph';
        div.style.backgroundImage = 'url(' + evt.target.result + ')';
        div.style.backgroundSize = 'cover';
        div.style.backgroundPosition = 'center';
        nbPhotosPreview.appendChild(div);
      };
      reader.readAsDataURL(file);
    });
  }

  function handleNbPhotoPick(capture) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (capture) {
      input.capture = 'environment';
    } else {
      input.multiple = true;
    }
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = async function () {
      var files = input.files;
      if (files && files.length > 0) {
        for (var i = 0; i < files.length; i++) {
          await new Promise(function(resolve) {
            var reader = new FileReader();
            reader.readAsDataURL(files[i]);
            reader.onload = function(event) {
              var img = new Image();
              img.src = event.target.result;
              img.onload = function() {
                var canvas = document.createElement('canvas');
                var max_size = 1200;
                var width = img.width;
                var height = img.height;
                if (width > height) {
                  if (width > max_size) { height *= max_size / width; width = max_size; }
                } else {
                  if (height > max_size) { width *= max_size / height; height = max_size; }
                }
                canvas.width = width;
                canvas.height = height;
                var ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(function(blob) {
                  window.nbSelectedPhotos.push(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
                  resolve();
                }, 'image/jpeg', 0.85);
              };
            };
          });
        }
        renderNbPhotosPreview();
      }
      document.body.removeChild(input);
    };
    input.click();
  }

  var btnGal = document.getElementById('nbAddBeforePhotoGallery');
  var btnCam = document.getElementById('nbAddBeforePhotoCamera');
  if (btnGal) btnGal.addEventListener('click', function() { handleNbPhotoPick(false); });
  if (btnCam) btnCam.addEventListener('click', function() { handleNbPhotoPick(true); });

  async function populateServices(preserveSelection) {
    var container = document.getElementById('nbServicesContainer');
    if (!container) return;
    var previouslyChecked = [];
    if (preserveSelection) {
      document.querySelectorAll('input[name="nbServices"]:checked').forEach(function (cb) {
        previouslyChecked.push(cb.value);
      });
    }
    try {
      var res = await fetch('/api/services');
      if (res.ok) {
        var services = await res.json();
        container.innerHTML = '';
        services.forEach(function (s) {
          var label = document.createElement('label');
          label.className = 'svc-option';
          label.setAttribute('data-name', s.name.toLowerCase());

          var checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.name = 'nbServices';
          checkbox.value = s.name;
          checkbox.checked = previouslyChecked.includes(s.name);

          label.appendChild(checkbox);
          label.appendChild(document.createTextNode(s.name + ' (₹' + s.price + ')'));
          container.appendChild(label);
        });
      }
    } catch (e) {
      console.error(e);
    }
    renderServiceChips();
    applyServiceFilter(document.getElementById('nbServiceSearch') ? document.getElementById('nbServiceSearch').value : '');
  }

  function renderServiceChips() {
    var chipList = document.getElementById('nbSvcChips');
    if (!chipList) return;
    var checked = Array.prototype.slice.call(document.querySelectorAll('input[name="nbServices"]:checked'));
    if (checked.length === 0) {
      chipList.innerHTML = '<span class="svc-placeholder" id="nbSvcPlaceholder">Search and select services…</span>';
      return;
    }
    chipList.innerHTML = checked.map(function (cb) {
      return '<span class="svc-chip" data-service="' + cb.value.replace(/"/g, '&quot;') + '">' + cb.value + '<span class="svc-chip-remove" title="Remove">&times;</span></span>';
    }).join('');
  }

  function applyServiceFilter(query) {
    var normalized = (query || '').trim().toLowerCase();
    var emptyState = document.getElementById('nbSvcEmpty');
    var options = document.querySelectorAll('#nbServicesContainer .svc-option');
    var visibleCount = 0;
    options.forEach(function (opt) {
      var matches = !normalized || opt.getAttribute('data-name').indexOf(normalized) !== -1;
      opt.classList.toggle('svc-option-hidden', !matches);
      if (matches) visibleCount++;
    });
    if (emptyState) emptyState.style.display = (normalized && visibleCount === 0) ? 'block' : 'none';
  }

  var svcSelect = document.getElementById('nbSvcSelect');
  var svcControl = document.getElementById('nbSvcControl');
  var svcDropdown = document.getElementById('nbSvcDropdown');
  var svcSearchInput = document.getElementById('nbServiceSearch');
  var svcServicesContainer = document.getElementById('nbServicesContainer');
  var svcChipsEl = document.getElementById('nbSvcChips');

  if (svcControl && svcDropdown) {
    svcControl.addEventListener('click', function () {
      var willOpen = !svcDropdown.classList.contains('open');
      if (willOpen) {
        svcDropdown.classList.add('open');
        if (svcSearchInput) svcSearchInput.focus();
      } else {
        svcDropdown.classList.remove('open');
        if (svcSearchInput) svcSearchInput.value = '';
        applyServiceFilter('');
      }
    });
  }

  if (svcSearchInput) {
    svcSearchInput.addEventListener('input', function () {
      applyServiceFilter(svcSearchInput.value);
    });
  }

  if (svcServicesContainer) {
    svcServicesContainer.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'nbServices') renderServiceChips();
    });
  }

  if (svcChipsEl) {
    svcChipsEl.addEventListener('click', function (e) {
      var chip = e.target.closest('.svc-chip-remove');
      if (!chip) return;
      var serviceName = chip.parentElement.getAttribute('data-service');
      var cb = document.querySelector('input[name="nbServices"][value="' + CSS.escape(serviceName) + '"]');
      if (cb) cb.checked = false;
      renderServiceChips();
    });
  }

  document.addEventListener('click', function (e) {
    if (svcSelect && svcDropdown && svcDropdown.classList.contains('open') && !svcSelect.contains(e.target)) {
      svcDropdown.classList.remove('open');
      if (svcSearchInput) svcSearchInput.value = '';
      applyServiceFilter('');
    }
  });

  async function populateStaffDropdown() {
    var dropdown = document.getElementById('nbStaff');
    if (!dropdown) return;
    try {
      var res = await fetch('/api/staff');
      if (!res.ok) return;
      var staff = await res.json();
      dropdown.innerHTML = '<option value="">Select staff</option>';
      staff.forEach(function (st) {
        var opt = document.createElement('option');
        opt.value = st.name;
        opt.textContent = st.name;
        dropdown.appendChild(opt);
      });
    } catch (e) {
      console.error(e);
    }
  }

  btn.addEventListener('click', async function () {
    form.reset();
    var loyaltyEl = document.getElementById('nbVehicleLoyalty');
    if (loyaltyEl) {
      loyaltyEl.textContent = '';
      loyaltyEl.style.display = 'none';
    }
    var phoneLoyaltyEl = document.getElementById('nbPhoneLoyalty');
    if (phoneLoyaltyEl) {
      phoneLoyaltyEl.textContent = '';
      phoneLoyaltyEl.style.display = 'none';
    }
    if (document.getElementById('nbPhotosPreview')) {
      document.getElementById('nbPhotosPreview').innerHTML = '';
    }
    window.nbSelectedPhotos = [];
    var dateInput = document.getElementById('nbDate');
    var isManager = (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager');
    var todayStr = new Date().toISOString().slice(0, 10);
    if (dateInput) {
      dateInput.value = todayStr;
      if (isManager) {
        dateInput.min = todayStr;
      } else {
        dateInput.removeAttribute('min');
      }
    }
    checkNbPastDate();

    var timeInput = document.getElementById('nbTime');
    if (timeInput) {
      var now = new Date();
      var hrs = now.getHours();
      var mins = now.getMinutes();
      timeInput.value = (hrs < 10 ? '0' + hrs : hrs) + ':' + (mins < 10 ? '0' + mins : mins);
    }

    var pickupInput = document.getElementById('nbPickup');
    if (pickupInput) pickupInput.checked = false;
    var waInput = document.getElementById('nbWhatsappOptIn');
    if (waInput) waInput.checked = true;
    var vehicleTypeInput = document.getElementById('nbVehicleType');
    if (vehicleTypeInput) vehicleTypeInput.value = 'sedan';
    resetReminderFields();
    await populateStaffDropdown();
    await populateServices();
    window.SW.openModal('newBookingModal');
  });

  // Follow-up reminder helper functions
  function resetReminderFields() {
    var nbReminderType = document.getElementById('nbReminderType');
    var nbReminderDateWrap = document.getElementById('nbReminderDateWrap');
    var nbReminderDate = document.getElementById('nbReminderDate');
    var nbReminderNoteWrap = document.getElementById('nbReminderNoteWrap');
    var nbReminderNote = document.getElementById('nbReminderNote');
    if (nbReminderType) nbReminderType.value = 'none';
    if (nbReminderDateWrap) nbReminderDateWrap.style.display = 'none';
    if (nbReminderNoteWrap) nbReminderNoteWrap.style.display = 'none';
    if (nbReminderDate) nbReminderDate.value = '';
    if (nbReminderNote) nbReminderNote.value = '';
  }

  function updateReminderDateFromType() {
    var nbReminderType = document.getElementById('nbReminderType');
    var nbReminderDateWrap = document.getElementById('nbReminderDateWrap');
    var nbReminderDate = document.getElementById('nbReminderDate');
    var nbReminderNoteWrap = document.getElementById('nbReminderNoteWrap');
    var nbDateInput = document.getElementById('nbDate');
    if (!nbReminderType) return;

    var type = nbReminderType.value;
    if (type === 'none') {
      if (nbReminderDateWrap) nbReminderDateWrap.style.display = 'none';
      if (nbReminderNoteWrap) nbReminderNoteWrap.style.display = 'none';
      if (nbReminderDate) nbReminderDate.value = '';
    } else {
      if (nbReminderDateWrap) nbReminderDateWrap.style.display = 'block';
      if (nbReminderNoteWrap) nbReminderNoteWrap.style.display = 'block';

      var baseStr = (nbDateInput && nbDateInput.value) ? nbDateInput.value : new Date().toISOString().slice(0, 10);
      var baseParts = baseStr.split('-');
      var baseDate = new Date(parseInt(baseParts[0], 10), parseInt(baseParts[1], 10) - 1, parseInt(baseParts[2], 10));

      if (type === '1_week') {
        var d = new Date(baseDate);
        d.setDate(d.getDate() + 7);
        if (nbReminderDate) nbReminderDate.value = formatDateForInput(d);
      } else if (type === '1_month') {
        var d2 = new Date(baseDate);
        d2.setMonth(d2.getMonth() + 1);
        if (nbReminderDate) nbReminderDate.value = formatDateForInput(d2);
      } else if (type === 'custom') {
        if (nbReminderDate && !nbReminderDate.value) {
          nbReminderDate.value = baseStr;
        }
      }
    }
  }

  function formatDateForInput(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function checkNbPastDate() {
    var nbDateInput = document.getElementById('nbDate');
    var notice = document.getElementById('nbPastDateNotice');
    var label = document.getElementById('nbPastDateLabel');
    if (!nbDateInput || !notice) return;
    var isManager = (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager');
    if (isManager) {
      notice.style.display = 'none';
      return;
    }
    var val = nbDateInput.value;
    var todayStr = new Date().toISOString().slice(0, 10);
    if (val && val < todayStr) {
      if (label) {
        var parts = val.split('-');
        var d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        label.textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      }
      notice.style.display = 'flex';
    } else {
      notice.style.display = 'none';
    }
  }

  var nbReminderTypeEl = document.getElementById('nbReminderType');
  if (nbReminderTypeEl) {
    nbReminderTypeEl.addEventListener('change', updateReminderDateFromType);
  }
  var nbDateEl = document.getElementById('nbDate');
  if (nbDateEl) {
    nbDateEl.addEventListener('change', function () {
      checkNbPastDate();
      var rt = document.getElementById('nbReminderType');
      if (rt && (rt.value === '1_week' || rt.value === '1_month')) {
        updateReminderDateFromType();
      }
    });
    nbDateEl.addEventListener('input', checkNbPastDate);
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var submitBtn = document.getElementById('bookingSubmitBtn') || form.querySelector('button[type="submit"]');
    if (submitBtn && (submitBtn.disabled || submitBtn.dataset.swSubmitting === '1')) {
      return;
    }

    var customer = document.getElementById('nbCustomer').value.trim();
    var phone = document.getElementById('nbPhone') ? document.getElementById('nbPhone').value.trim() : '';
    var vehicle = document.getElementById('nbVehicle') ? document.getElementById('nbVehicle').value.trim() : '';
    var vehiclePlate = document.getElementById('nbVehiclePlate') ? document.getElementById('nbVehiclePlate').value.trim() : '';
    var servicesList = [];
    document.querySelectorAll('input[name="nbServices"]:checked').forEach(function (cb) {
      servicesList.push(cb.value);
    });
    if (servicesList.length === 0) {
      alert('Please select at least one service.');
      return;
    }
    var service = servicesList.join(', ');
    var vehicleType = document.getElementById('nbVehicleType') ? document.getElementById('nbVehicleType').value : 'sedan';
    var staff = document.getElementById('nbStaff') ? document.getElementById('nbStaff').value : '';
    var bay = document.getElementById('nbBay') ? document.getElementById('nbBay').value : '';
    var time = document.getElementById('nbTime').value;
    var source = document.getElementById('nbSource').value || 'walkin';
    var bookingDate = document.getElementById('nbDate') ? document.getElementById('nbDate').value : '';
    var isManager = (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager');
    var todayStr = new Date().toISOString().slice(0, 10);
    if (isManager && bookingDate && bookingDate < todayStr) {
      alert('Managers cannot create appointments for previous dates.');
      return;
    }
    var pickupRequired = document.getElementById('nbPickup') ? document.getElementById('nbPickup').checked : false;
    var whatsappOptIn = document.getElementById('nbWhatsappOptIn') ? document.getElementById('nbWhatsappOptIn').checked : true;
    var notes = document.getElementById('nbNotes') ? document.getElementById('nbNotes').value.trim() : '';
    var reminderType = document.getElementById('nbReminderType') ? document.getElementById('nbReminderType').value : 'none';
    var reminderDate = document.getElementById('nbReminderDate') ? document.getElementById('nbReminderDate').value : '';
    var reminderNote = document.getElementById('nbReminderNote') ? document.getElementById('nbReminderNote').value.trim() : '';
    var status = 'confirmed'; // Default status

    await window.SW.withSubmitDelay(submitBtn, async function (ctx) {
      try {
        function buildBookingFormData(forceDuplicate) {
          var fd = new FormData();
          fd.append('customer', customer);
          if (phone) fd.append('phone', phone);
          if (vehicle) fd.append('vehicle', vehicle);
          if (vehiclePlate) fd.append('vehicle_plate', vehiclePlate);
          if (vehicleType) fd.append('vehicle_type', vehicleType);
          fd.append('service', service);
          if (staff) fd.append('staff', staff);
          if (bay) fd.append('bay', bay);
          fd.append('time', time);
          fd.append('source', source);
          fd.append('status', status);
          if (bookingDate) fd.append('booking_date', bookingDate);
          fd.append('pickup_required', pickupRequired ? '1' : '0');
          fd.append('whatsapp_opt_in', whatsappOptIn ? '1' : '0');
          if (notes) fd.append('notes', notes);
          if (reminderType && reminderType !== 'none') {
            fd.append('reminder_type', reminderType);
            if (reminderDate) fd.append('reminder_date', reminderDate);
            if (reminderNote) fd.append('reminder_note', reminderNote);
          }
          if (forceDuplicate) {
            fd.append('force_duplicate', '1');
          }
          if (window.nbSelectedPhotos && window.nbSelectedPhotos.length > 0) {
            for (var i = 0; i < window.nbSelectedPhotos.length; i++) {
              fd.append('photos_before[]', window.nbSelectedPhotos[i]);
            }
          }
          return fd;
        }

        function postBooking(forceDuplicate) {
          return fetch('/api/bookings', {
            method: 'POST',
            headers: {
              'Accept': 'application/json'
            },
            body: buildBookingFormData(forceDuplicate)
          });
        }

        var res = await postBooking(false);
        if (res.status === 409) {
          var dup = await res.json().catch(function () { return {}; });
          if (dup && dup.duplicate_today) {
            var proceed = await window.SW.confirmDuplicateVehicle(dup, vehiclePlate);
            if (!proceed) {
              ctx.skipDelay();
              return;
            }
            ctx.resetDelayStart();
            res = await postBooking(true);
          }
        }

        if (res.ok) {
          window.SW.closeModal('newBookingModal');
          window.SW.showToast('Booking created for ' + customer);

          // Reload dashboard stats to update numbers and chart
          if (window.loadDashboardStats) {
            window.loadDashboardStats();
          }
          form.reset();
          var loyaltyEl = document.getElementById('nbVehicleLoyalty');
          if (loyaltyEl) {
            loyaltyEl.textContent = '';
            loyaltyEl.style.display = 'none';
          }
          var phoneLoyaltyEl = document.getElementById('nbPhoneLoyalty');
          if (phoneLoyaltyEl) {
            phoneLoyaltyEl.textContent = '';
            phoneLoyaltyEl.style.display = 'none';
          }
          if (document.getElementById('nbPhotosPreview')) {
            document.getElementById('nbPhotosPreview').innerHTML = '';
          }
          window.nbSelectedPhotos = [];
        } else {
          var err = await res.json();
          alert('Error: ' + (err.message || 'Could not create booking.'));
        }
      } catch (err) {
        console.error(err);
        alert('A connection error occurred.');
      }
    }, { delayMs: 2500, loadingHtml: 'Creating...' });
  });
})();

(function () {
  // KPIs, live queue and panels load even if the chart library is unavailable; only the chart needs Highcharts
  // The revenue chart panel was removed from the dashboard; without it only the chart drawing is skipped
  // (an early return here would also stop the KPI cards and Live Queue below from loading).
  var container = document.getElementById('revenueChart');

  function themeColor(varName) {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }

  function trimmed(value, decimals) {
    var factor = Math.pow(10, decimals);
    return String(Math.round(value * factor) / factor);
  }

  function formatRupees(value) {
    if (value >= 100000) return '₹' + trimmed(value / 100000, 2) + 'L';
    if (value >= 1000) return '₹' + trimmed(value / 1000, 1) + 'k';
    return '₹' + value;
  }

  var accent = themeColor('--accent');
  var accentDim = themeColor('--accent-dim');
  var borderColor = themeColor('--border');
  var textColor = themeColor('--text-3');
  var text1 = themeColor('--text-1');
  var surface2 = themeColor('--surface-2');

  var chart;
  var selectedChartType = 'column';
  var latestCategories = [];
  var latestData = [];

  function renderChart(categories, dataSeries) {
    latestCategories = categories;
    latestData = dataSeries;
    if (!container || !window.Highcharts) return;
    // brand red bars, fading to a darker red at the base
    var barColor = { linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 }, stops: [[0, '#ff2d2d'], [1, '#d10f17']] };
    var formattedData = dataSeries.map(function (value) { return { y: value, color: barColor }; });

    if (chart) {
      chart.destroy();
    }

    chart = Highcharts.chart('revenueChart', {
      chart: {
        type: selectedChartType,
        backgroundColor: 'transparent',
        style: { fontFamily: 'Inter, -apple-system, sans-serif' },
        spacing: [16, 8, 8, 8]
      },
      title: { text: null },
      credits: { enabled: false },
      exporting: { enabled: false },
      legend: { enabled: false },
      xAxis: {
        categories: categories,
        lineColor: '#ddd',
        tickColor: '#ddd',
        labels: { style: { color: textColor, fontSize: '10.5px' } }
      },
      yAxis: {
        title: { text: null },
        gridLineColor: '#e5e7eb',
        gridLineDashStyle: 'Dash',
        labels: {
          style: { color: textColor, fontSize: '10.5px' },
          formatter: function () { return formatRupees(this.value); }
        }
      },
      tooltip: {
        backgroundColor: surface2,
        borderColor: borderColor,
        borderRadius: 8,
        style: { color: text1, fontSize: '12.5px' },
        formatter: function () {
          return '<b>' + this.key + '</b><br>' + formatRupees(this.y);
        }
      },
      plotOptions: {
        series: {
          color: '#e3121b',
          dataLabels: {
            enabled: true,
            crop: false,
            overflow: 'allow',
            style: { color: '#101828', fontSize: '12px', fontWeight: '700', textOutline: 'none' },
            formatter: function () { return this.y > 0 ? formatRupees(this.y) : null; }
          }
        },
        area: { fillOpacity: 0.12, marker: { radius: 3 } },
        column: {
          borderRadius: 4,
          borderWidth: 0,
          pointPadding: 0.2,
          groupPadding: 0.12,
          maxPointWidth: 64,
          states: { hover: { brightness: 0.15 } }
        }
      },
      series: [{ data: formattedData }]
    });
  }

  var chartTypeSelect = document.getElementById('revenueChartType');
  if (chartTypeSelect) {
    chartTypeSelect.addEventListener('change', function () {
      selectedChartType = this.value;
      var chartTypeLabel = document.getElementById('revenueChartTypeLabel');
      if (chartTypeLabel) chartTypeLabel.textContent = this.options[this.selectedIndex].text;
      if (latestCategories.length) renderChart(latestCategories, latestData);
    });
  }

  var rangeSelect = document.getElementById('revenueRange');
  if (rangeSelect) {
    rangeSelect.addEventListener('change', function () {
      var text = this.options[this.selectedIndex].text;
      var rangeLabel = document.getElementById('revenueRangeLabel');
      var rangeTitle = document.getElementById('revenueRangeTitle');
      if (rangeLabel) rangeLabel.textContent = text;
      if (rangeTitle) rangeTitle.textContent = text;
      if (window.loadDashboardStats) window.loadDashboardStats();
    });
  }


  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var WL_CAR_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h-2v-6l2-5h9l4 5h1a2 2 0 0 1 2 2v4h-2"></path><circle cx="7" cy="17" r="2"></circle><circle cx="17" cy="17" r="2"></circle><path d="M9 17h6"></path></svg>';

  // Empty-state markup lives in dashboard.blade.php; keep a copy to restore when the queue empties
  // "12 min", "1 h 05 min" since a timestamp
  function waitingTime(since) {
    var d = since ? new Date(since) : null;
    if (!d || isNaN(d.getTime())) return '—';
    var mins = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
    if (mins < 60) return mins + ' min';
    var h = Math.floor(mins / 60);
    if (h < 24) return h + ' h ' + String(mins % 60).padStart(2, '0') + ' min';
    return Math.floor(h / 24) + ' d';
  }

  var dashQueueNewBtn = document.getElementById('dashQueueNewBtn');
  if (dashQueueNewBtn) dashQueueNewBtn.addEventListener('click', function () {
    var b = document.getElementById('newBookingBtn'); if (b) b.click();
  });

  function statusPill(status) {
    var s = String(status || '').toLowerCase();
    var label = s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '—';
    return '<span class="dash-pill dash-pill--' + escapeHtml(s.replace(/[^a-z]/g, '')) + '">' + escapeHtml(label) + '</span>';
  }

  function fillPanel(tbodyId, emptyId, items, rowFn) {
    var tbody = document.getElementById(tbodyId);
    var empty = document.getElementById(emptyId);
    if (!tbody) return;
    items = Array.isArray(items) ? items : [];
    tbody.innerHTML = items.map(rowFn).join('');
    if (empty) empty.style.display = items.length ? 'none' : '';
  }

  function renderBottomPanels(stats) {
    fillPanel('dashRecentPayments', 'dashRecentPaymentsEmpty', stats.recentPayments, function (p) {
      return '<tr><td class="dash-td-strong">' + escapeHtml(p.invoice_number || p.id) + '</td><td>' + escapeHtml(p.customer || '—') + '</td>' +
        '<td class="dash-td-strong">₹' + Number(p.amount || 0).toLocaleString('en-IN') + '</td><td>' + escapeHtml(p.date || '—') + '</td><td>' + statusPill(p.status) + '</td></tr>';
    });
    fillPanel('dashTopServices', 'dashTopServicesEmpty', stats.topServicesMonth, function (s) {
      return '<tr><td class="dash-td-strong">' + escapeHtml(s.name || '—') + '</td><td>' + s.count + '</td><td class="dash-td-strong">₹' + Number(s.revenue || 0).toLocaleString('en-IN') + '</td></tr>';
    });
  }

  var QUEUE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // "2026-11-27" -> "27 Nov 2026" (parsed as a plain date so the timezone can't shift the day)
  function formatQueueDay(ymd) {
    var p = String(ymd).split('-');
    if (p.length !== 3) return ymd;
    return parseInt(p[2], 10) + ' ' + QUEUE_MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  // timestamp -> "27 Nov 2026, 10:30 AM"
  function formatQueueDateTime(value) {
    var d = value ? new Date(value) : null;
    if (!d || isNaN(d.getTime())) return '';
    var h = d.getHours(), ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return d.getDate() + ' ' + QUEUE_MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' +
      h + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + ampm;
  }

  // Live Queue: cached rows + the selected status tab survive the 5s refresh
  var lastQueueRows = [];
  var queueFilter = 'all';
  var Q_ICONS = {
    user: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg>',
    clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    service: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/></svg>',
    cal: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>',
    bay: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21V8l9-5l9 5v13"/><path d="M7 21v-8h10v8"/></svg>'
  };
  var Q_TABS = [['all', 'All'], ['waiting', 'Waiting'], ['starting', 'Starting'], ['washing', 'Washing']];

  function renderQueueCards() {
    var list = document.getElementById('dashboardQueueRows');
    var tabs = document.getElementById('dashQueueFilters');
    if (!list) return;
    var rows = lastQueueRows;

    if (tabs) {
      var counts = { all: rows.length, waiting: 0, starting: 0, washing: 0 };
      rows.forEach(function (r) { counts[r.cls] = (counts[r.cls] || 0) + 1; });
      if (queueFilter !== 'all' && !counts[queueFilter]) queueFilter = 'all';
      tabs.style.display = rows.length ? '' : 'none';
      tabs.innerHTML = Q_TABS.map(function (t) {
        return '<button type="button" class="dash-qtab dash-qtab--' + t[0] + (queueFilter === t[0] ? ' is-active' : '') + '" data-filter="' + t[0] + '">' +
          (t[0] === 'all' ? '' : '<span class="dash-qtab-dot"></span>') + t[1] +
          '<span class="dash-qtab-count">' + counts[t[0]] + '</span></button>';
      }).join('');
    }

    var shown = queueFilter === 'all' ? rows : rows.filter(function (r) { return r.cls === queueFilter; });
    list.innerHTML = shown.map(function (r) {
      var title = r.name || r.plate || 'Vehicle';
      var plate = r.name ? r.plate : '';
      var sinceMs = r.since ? new Date(r.since).getTime() : NaN;
      var recent = !isNaN(sinceMs) && (Date.now() - sinceMs) < 24 * 3600 * 1000;
      return '<div class="dash-qcard dash-qcard--' + r.cls + '">' +
        '<div class="dash-qcard-head">' +
          '<div class="dash-qcard-id">' +
            '<div class="dash-qcard-title">' + escapeHtml(title) + '</div>' +
            (plate ? '<span class="dash-qcard-plate">' + escapeHtml(plate) + '</span>' : '') +
          '</div>' +
          '<span class="dash-qcard-pill"><span class="dash-qcard-dot"></span>' + r.status + '</span>' +
        '</div>' +
        '<div class="dash-qcard-body">' +
          '<div class="dash-qcard-service"' + (r.service ? ' title="' + escapeHtml(r.service) + '"' : '') + '>' + Q_ICONS.service +
            '<span>' + escapeHtml(r.service || 'No service selected') + '</span></div>' +
          '<div class="dash-qcard-grid">' +
            '<div class="dash-qcard-field"><span class="dash-qcard-label">Customer</span>' +
              '<span class="dash-qcard-value dash-qcard-customer">' + escapeHtml(r.customer || '—') + '</span></div>' +
            '<div class="dash-qcard-field"><span class="dash-qcard-label">Bay</span>' +
              '<span class="dash-qcard-value">' + escapeHtml(r.bay || '—') + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="dash-qcard-foot">' +
          '<span class="dash-qcard-date">' + Q_ICONS.cal + '<span>' + escapeHtml(r.date || '—') + '</span></span>' +
          (recent ? '<span class="dash-qcard-wait">' + Q_ICONS.clock + escapeHtml(waitingTime(r.since)) + '</span>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  var queueTabsEl = document.getElementById('dashQueueFilters');
  if (queueTabsEl) queueTabsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.dash-qtab');
    if (!btn) return;
    queueFilter = btn.getAttribute('data-filter') || 'all';
    renderQueueCards();
  });

  async function loadLiveQueue() {
    var queueContainer = document.getElementById('dashboardQueueRows');
    if (!queueContainer) return;

    try {
      var jcRes = await fetch('/api/jobcards');
      var bkRes = await fetch('/api/bookings');
      var emptyEl = document.getElementById('dashQueueEmpty');
      if (!jcRes.ok || !bkRes.ok) {
        if (emptyEl) emptyEl.style.display = 'none';
        queueContainer.innerHTML = '<div class="dash-queue-error">Failed to load data (Database down?)</div>';
        return;
      }

      var jobcards = await jcRes.json();
      var bookings = await bkRes.json();

      // Queue cards: waiting bookings first, then job cards starting, then washing
      var rows = [];
      bookings.forEach(function (b) {
        if (b.status !== 'waiting' && b.status !== 'confirmed') return;
        var bookingDay = b.booking_date ? String(b.booking_date).slice(0, 10) : '';
        rows.push({ order: 0, name: b.vehicle, plate: b.vehicle_plate, bay: b.bay, customer: b.customer,
          date: bookingDay ? formatQueueDay(bookingDay) + (b.time_label ? ', ' + b.time_label : '') : formatQueueDateTime(b.created_at),
          service: b.service, since: b.created_at, status: 'Waiting', cls: 'waiting' });
      });
      jobcards.forEach(function (card) {
        if (card.stage === 'completed' || card.stage === 'cancelled') return;
        var washing = card.stage === 'inprogress';
        // job card vehicle is stored as "PLATE (Vehicle name)"
        var m = String(card.vehicle || '').match(/^(.*?)\s*\(([^()]*)\)\s*$/);
        rows.push({ order: washing ? 2 : 1, name: m ? m[2] : '', plate: m ? m[1] : card.vehicle, bay: card.bay,
          customer: card.customer, date: formatQueueDateTime(card.created_at), service: card.service,
          since: card.started_at_at || card.created_at, status: washing ? 'Washing' : 'Starting', cls: washing ? 'washing' : 'starting' });
      });
      rows.sort(function (a, b) { return a.order - b.order; });

      lastQueueRows = rows;
      if (emptyEl) emptyEl.style.display = rows.length ? 'none' : '';
      renderQueueCards();

    } catch (err) {
      console.error('Failed to load dashboard queue:', err);
    }
  }

  async function loadDashboardStats() {
    try {
      var rangeSelect = document.getElementById('revenueRange');
      var days = rangeSelect ? rangeSelect.value : '7';
      var res = await fetch('/api/dashboard/stats?days=' + encodeURIComponent(days));
      if (!res.ok) return;
      var stats = await res.json();

      // Update KPI cards with real computed data
      var kpiBookings = document.getElementById('kpiTodayBookings');
      if (kpiBookings) kpiBookings.textContent = stats.todayBookings;

      var kpiWaiting = document.getElementById('kpiCarsWaiting');
      if (kpiWaiting) kpiWaiting.textContent = stats.carsWaiting;

      var kpiCompleted = document.getElementById('kpiCompletedToday');
      if (kpiCompleted) kpiCompleted.textContent = stats.completedToday;

      var kpiRevenue = document.getElementById('kpiRevenueToday');
      if (kpiRevenue) kpiRevenue.textContent = formatRupees(stats.revenueToday);

      var kpiWeekly = document.getElementById('kpiRevenueWeekly');
      if (kpiWeekly) kpiWeekly.textContent = formatRupees(stats.revenueWeekly);

      var kpiMonthly = document.getElementById('kpiRevenueMonthly');
      if (kpiMonthly) kpiMonthly.textContent = formatRupees(stats.revenueMonthly);

      var kpiPending = document.getElementById('kpiPendingPayments');
      if (kpiPending) kpiPending.textContent = formatRupees(stats.pendingPayments);


      renderBottomPanels(stats);

      // Render Highcharts chart with real revenue data
      renderChart(stats.revenueChart.categories, stats.revenueChart.data);

    } catch (err) {
      console.error('Failed to load dashboard stats:', err);
    }
  }

  window.loadDashboardStats = loadDashboardStats;
  loadDashboardStats();
  loadLiveQueue();
  setInterval(loadLiveQueue, 5000);
  var nbVehiclePlate = document.getElementById('nbVehiclePlate');
  var nbVehicleLoyalty = document.getElementById('nbVehicleLoyalty');
  if (nbVehiclePlate && nbVehicleLoyalty) {
    var nbLoyaltyTimeout;
    nbVehiclePlate.addEventListener('input', function() {
      clearTimeout(nbLoyaltyTimeout);
      nbVehicleLoyalty.style.color = '#10B981';
      nbVehicleLoyalty.style.display = 'none';
      var val = nbVehiclePlate.value.trim();
      if (val.length < 3) return;
      
      nbLoyaltyTimeout = setTimeout(async function() {
        try {
          var res = await fetch('/api/loyalty?vehicle=' + encodeURIComponent(val));
          if (res.ok) {
            var data = await res.json();
            if (data.customer) {
              var cust = data.customer;
              var cInput = document.getElementById('nbCustomer');
              var pInput = document.getElementById('nbPhone');
              if (cInput && !cInput.value) cInput.value = cust.name || '';
              if (pInput && !pInput.value) {
                pInput.value = cust.phone || '';
                pInput.dispatchEvent(new Event('input'));
              }
            }
            if (data.count > 0) {
              nbVehicleLoyalty.textContent = '🌟 Loyalty: Washed ' + data.count + ' times previously';
              nbVehicleLoyalty.style.display = 'block';
            } else {
              nbVehicleLoyalty.textContent = 'New Vehicle';
              nbVehicleLoyalty.style.color = '#64748B';
              nbVehicleLoyalty.style.display = 'block';
            }
          }
        } catch (e) {}
      }, 600);
    });
  }

  var nbPhone = document.getElementById('nbPhone');
  var nbPhoneLoyalty = document.getElementById('nbPhoneLoyalty');
  if (nbPhone && nbPhoneLoyalty) {
    var nbPhoneLoyaltyTimeout;
    var checkPhoneLoyalty = function() {
      clearTimeout(nbPhoneLoyaltyTimeout);
      nbPhoneLoyalty.style.color = '#10B981';
      nbPhoneLoyalty.style.display = 'none';
      var val = nbPhone.value.trim().replace(/\D+/g, '');
      if (val.length < 5) return;

      nbPhoneLoyaltyTimeout = setTimeout(async function() {
        try {
          var res = await fetch('/api/loyalty?phone=' + encodeURIComponent(val));
          if (res.ok) {
            var data = await res.json();
            if (data.customer) {
              var cust = data.customer;
              var custInput = document.getElementById('nbCustomer');
              if (custInput && !custInput.value) {
                custInput.value = cust.name || '';
              }
              if (cust.vehicles && cust.vehicles.length > 0) {
                var firstV = cust.vehicles[0];
                var vInput = document.getElementById('nbVehicle');
                var vPlateInput = document.getElementById('nbVehiclePlate');
                var vTypeInput = document.getElementById('nbVehicleType');
                if (vInput && !vInput.value) vInput.value = firstV.brand || '';
                if (vPlateInput && !vPlateInput.value) {
                  vPlateInput.value = firstV.plate || '';
                  vPlateInput.dispatchEvent(new Event('input'));
                }
                if (vTypeInput && firstV.type) vTypeInput.value = firstV.type.toLowerCase();
              }
            }
            if (data.count > 0) {
              nbPhoneLoyalty.textContent = '🌟 Loyalty: Washed ' + data.count + (data.count === 1 ? ' time' : ' times') + ' previously';
              nbPhoneLoyalty.style.color = '#10B981';
              nbPhoneLoyalty.style.display = 'block';
            } else if (data.customer) {
              nbPhoneLoyalty.textContent = 'Customer identified (0 previous washes)';
              nbPhoneLoyalty.style.color = '#64748B';
              nbPhoneLoyalty.style.display = 'block';
            } else if (val.length >= 10) {
              nbPhoneLoyalty.textContent = 'New Customer';
              nbPhoneLoyalty.style.color = '#64748B';
              nbPhoneLoyalty.style.display = 'block';
            }
          }
        } catch (e) {}
      }, 500);
    };

    nbPhone.addEventListener('input', checkPhoneLoyalty);
    nbPhone.addEventListener('change', checkPhoneLoyalty);
  }

  // Autocomplete logic for New Booking Customer/Phone
  var CUSTOMERS_DATA = [];
  var hasFetchedCustomers = false;
  
  async function fetchCustomersForAutocomplete() {
    if (hasFetchedCustomers) return;
    try {
      var res = await fetch('/api/customers');
      if (res.ok) {
        CUSTOMERS_DATA = await res.json();
        hasFetchedCustomers = true;
      }
    } catch(e) {}
  }

  function getMatches(query) {
    if (!query) return [];
    var q = query.toLowerCase();
    var matches = [];
    CUSTOMERS_DATA.forEach(function(c) {
      if ((c.name && c.name.toLowerCase().includes(q)) || (c.phone && c.phone.includes(q))) {
        if (c.vehicles && c.vehicles.length > 0) {
          c.vehicles.forEach(function(v) {
            matches.push({ customer: c, vehicle: v });
          });
        } else {
          matches.push({ customer: c, vehicle: null });
        }
      }
    });
    return matches.slice(0, 10);
  }

  // prefix = id prefix of the form fields: 'nb' (New booking) or 'np' (New Product)
  function renderDropdown(dropdown, matches, prefix) {
    var nbCustomerInput = document.getElementById(prefix + 'Customer');
    var nbPhoneInput = document.getElementById(prefix + 'Phone');
    if (matches.length === 0) {
      dropdown.style.display = 'none';
      return;
    }
    dropdown.innerHTML = '';
    matches.forEach(function(m) {
      var item = document.createElement('div');
      item.className = 'autocomplete-item';
      
      var nameHtml = '<div class="autocomplete-item-name">' + escapeHtml(m.customer.name) + ' (' + escapeHtml(m.customer.phone) + ')</div>';
      var descHtml = '';
      if (m.vehicle) {
        descHtml = '<div class="autocomplete-item-desc">Vehicle: ' + escapeHtml(m.vehicle.brand || 'Car') + ' - ' + escapeHtml(m.vehicle.plate || '') + '</div>';
      }
      item.innerHTML = nameHtml + descHtml;
      
      item.addEventListener('click', function() {
        if (nbCustomerInput) nbCustomerInput.value = m.customer.name || '';
        if (nbPhoneInput) {
          nbPhoneInput.value = m.customer.phone || '';
          nbPhoneInput.dispatchEvent(new Event('input'));
        }
        if (m.vehicle) {
          var nbVehicleInput = document.getElementById(prefix + 'Vehicle');
          var nbVehiclePlateInput = document.getElementById(prefix + 'VehiclePlate');
          var nbVehicleTypeInput = document.getElementById(prefix + 'VehicleType');
          
          if (nbVehicleInput) nbVehicleInput.value = m.vehicle.brand || '';
          if (nbVehiclePlateInput) nbVehiclePlateInput.value = m.vehicle.plate || '';
          if (nbVehicleTypeInput && m.vehicle.type) {
             nbVehicleTypeInput.value = m.vehicle.type.toLowerCase();
          }
        }
        dropdown.style.display = 'none';
        
        var nbVehiclePlateInput = document.getElementById(prefix + 'VehiclePlate');
        if (nbVehiclePlateInput) {
            nbVehiclePlateInput.dispatchEvent(new Event('input'));
        }
      });
      
      dropdown.appendChild(item);
    });
    dropdown.style.display = 'block';
  }

  function handleInput(e, dropdown, prefix) {
    fetchCustomersForAutocomplete();
    var query = e.target.value.trim();
    if (query.length < 2) {
      dropdown.style.display = 'none';
      return;
    }
    var matches = getMatches(query);
    renderDropdown(dropdown, matches, prefix);
  }

  ['nb', 'np'].forEach(function (prefix) {
    [['Customer', 'CustomerDropdown'], ['Phone', 'PhoneDropdown']].forEach(function (pair) {
      var input = document.getElementById(prefix + pair[0]);
      var dropdown = document.getElementById(prefix + pair[1]);
      if (!input || !dropdown) return;
      input.addEventListener('input', function (e) { handleInput(e, dropdown, prefix); });
      input.addEventListener('focus', function (e) { handleInput(e, dropdown, prefix); });
      document.addEventListener('click', function (e) {
        if (!input.contains(e.target) && !dropdown.contains(e.target)) dropdown.style.display = 'none';
      });
    });
  });

})();
// KPI cards open the page behind each number (click, Enter or Space)
(function () {
  document.querySelectorAll('#dashboard .dash-stat-card[data-href]').forEach(function (card) {
    function go() { window.location.href = card.dataset.href; }
    card.addEventListener('click', go);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });
})();

// New Product popup: a booking whose items are inventory products (one unit of each is taken from stock on save)
(function () {
  var openBtn = document.getElementById('newProductBtn');
  var form = document.getElementById('newProductForm');
  if (!openBtn || !form) return;

  var selectEl = document.getElementById('npProdSelect');
  var control = document.getElementById('npProdControl');
  var dropdown = document.getElementById('npProdDropdown');
  var search = document.getElementById('npProdSearch');
  var container = document.getElementById('npProdContainer');
  var chips = document.getElementById('npProdChips');
  var emptyEl = document.getElementById('npProdEmpty');
  var submitBtn = document.getElementById('npSubmitBtn');

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function checkedBoxes() {
    return Array.prototype.slice.call(container.querySelectorAll('input[name="npProducts"]:checked'));
  }

  function renderChips() {
    var checked = checkedBoxes();
    if (!checked.length) {
      chips.innerHTML = '<span class="svc-placeholder">Search and select products…</span>';
      return;
    }
    chips.innerHTML = checked.map(function (cb) {
      return '<span class="svc-chip" data-id="' + esc(cb.value) + '">' + esc(cb.dataset.name) +
        '<span class="svc-chip-remove" title="Remove">&times;</span></span>';
    }).join('');
  }

  function applyFilter(query) {
    var q = (query || '').trim().toLowerCase();
    var visible = 0;
    container.querySelectorAll('.svc-option').forEach(function (opt) {
      var match = !q || opt.getAttribute('data-name').indexOf(q) !== -1;
      opt.classList.toggle('svc-option-hidden', !match);
      if (match) visible++;
    });
    emptyEl.style.display = (q && visible === 0) ? 'block' : 'none';
  }

  function closeDropdown() {
    dropdown.classList.remove('open');
    search.value = '';
    applyFilter('');
  }

  async function loadProducts() {
    container.innerHTML = '';
    try {
      var res = await fetch('/api/products', { headers: { 'Accept': 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var products = (await res.json()).filter(function (p) { return p.active !== false; });
      if (!products.length) {
        container.innerHTML = '<div class="svc-empty" style="display:block;">No products yet. Add them on the Products page.</div>';
        return;
      }
      products.forEach(function (p) {
        var label = document.createElement('label');
        label.className = 'svc-option';
        label.setAttribute('data-name', String(p.name || '').toLowerCase());
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.name = 'npProducts';
        cb.value = p.id;
        cb.dataset.name = p.name || '';
        cb.dataset.price = Number(p.unit_cost || 0);
        cb.dataset.hsn = p.hsn_sac || p.hsn_code || p.hsn || '';
        cb.dataset.unit = p.unit || 'pcs';
        label.appendChild(cb);
        var stock = Number(p.stock || 0);
        label.appendChild(document.createTextNode(
          (p.name || '') + ' (₹' + Number(p.unit_cost || 0).toLocaleString('en-IN') + ' · ' + (stock > 0 ? stock + ' in stock' : 'out of stock') + ')'));
        container.appendChild(label);
      });
    } catch (e) {
      console.error(e);
      container.innerHTML = '<div class="svc-empty" style="display:block;">Could not load products.</div>';
    }
  }

  control.addEventListener('click', function () {
    if (dropdown.classList.contains('open')) { closeDropdown(); return; }
    dropdown.classList.add('open');
    search.focus();
  });
  search.addEventListener('input', function () { applyFilter(search.value); });
  container.addEventListener('change', function (e) {
    if (e.target && e.target.name === 'npProducts') renderChips();
  });
  chips.addEventListener('click', function (e) {
    var remove = e.target.closest('.svc-chip-remove');
    if (!remove) return;
    e.stopPropagation();
    var cb = container.querySelector('input[name="npProducts"][value="' + CSS.escape(remove.parentElement.getAttribute('data-id')) + '"]');
    if (cb) cb.checked = false;
    renderChips();
  });
  document.addEventListener('click', function (e) {
    if (dropdown.classList.contains('open') && !selectEl.contains(e.target)) closeDropdown();
  });

  openBtn.addEventListener('click', async function () {
    form.reset();
    var now = new Date();
    document.getElementById('npDate').value =
      now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    document.getElementById('npTime').value = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    document.getElementById('npVehicleType').value = 'sedan';
    closeDropdown();
    await loadProducts();
    renderChips();
    window.SW.openModal('newProductModal');
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var selected = checkedBoxes();
    if (!selected.length) {
      alert('Please select at least one product.');
      return;
    }
    var val = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
    var customer = val('npCustomer');
    var phone = val('npPhone');
    if (!phone) {
      alert('Please enter the phone number — it is needed for the invoice.');
      return;
    }
    // Same "PLATE (Model)" text job card invoices use, so Payments shows number and model
    var plate = val('npVehiclePlate').toUpperCase(), model = val('npVehicle');
    var vehicle = plate ? plate + (model ? ' (' + model + ')' : '') : model;

    // A pending invoice for the selected products, one of each at the product's price.
    // The invoice itself takes them out of stock; the amount is edited on the Payments page if needed.
    var payload = {
      customer: customer,
      phone: phone,
      service: 'Product Sale',
      subtotal: 0,
      tax_rate: 0,
      method: 'pending',
      status: 'pending',
      items: selected.map(function (cb) {
        return {
          product_id: Number(cb.value),
          name: cb.dataset.name,
          price: Number(cb.dataset.price || 0),
          quantity: 1,
          hsn_sac: cb.dataset.hsn || '',
          unit: cb.dataset.unit || 'pcs'
        };
      })
    };
    if (vehicle) payload.vehicle = vehicle;

    submitBtn.disabled = true;
    try {
      var res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        var err = await res.json().catch(function () { return {}; });
        alert('Error: ' + (err.message || 'Could not create the invoice.'));
        submitBtn.disabled = false;
        return;
      }
      var invoice = await res.json();
      window.SW.closeModal('newProductModal');
      window.SW.showToast('Invoice ' + (invoice.invoice_number || invoice.id) + ' created — opening payment');
      // Payments selects this invoice on load (same hand-off the job cards "Pay" action uses)
      localStorage.setItem('sw_focus_invoice', invoice.id);
      window.location.href = '/payments';
    } catch (err2) {
      console.error(err2);
      alert('A connection error occurred.');
      submitBtn.disabled = false;
    }
  });
})();
