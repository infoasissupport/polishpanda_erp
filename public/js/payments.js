// Page-specific behavior for payments.html
(function () {
  var tableBody = document.getElementById('invoiceTableBody');
  var emptyState = document.getElementById('invoiceEmptyState');
  var searchInput = document.getElementById('invoiceSearchInput');
  var filterSelect = document.getElementById('invoiceFilterSelect');
  var customRangeChip = document.getElementById('customRangeChip');
  var invDateRangeMenu = document.getElementById('invDateRangeMenu');
  var dateFromInput = document.getElementById('invDateFrom');
  var dateToInput = document.getElementById('invDateTo');
  var dateApplyBtn = document.getElementById('invDateApplyBtn');
  var prevBtn = document.getElementById('invoicePrevBtn');
  var nextBtn = document.getElementById('invoiceNextBtn');
  var pageInfo = document.getElementById('invoicePageInfo');
  var createBtn = document.getElementById('createInvoiceBtn');
  var exportBtn = document.getElementById('exportInvoicesBtn');
  var form = document.getElementById('invoiceForm');
  if (!tableBody) return;

  var PAGE_SIZE = 10;
  var activeFilter = 'all';
  var currentPage = 1;
  var selectedId = '';
  var nextNumber = 843;

  var METHOD_LABEL = { cash: 'Cash', upi: 'UPI', card: 'Card', upi_cash: 'UPI + Cash', split: 'UPI + Cash' };
  var METHOD_STYLE = {
    cash: 'background:#f1f2f4;color:#475569;',
    upi: 'background:#EFF6FF;color:#1D4ED8;',
    card: 'background:#f1f2f4;color:#475569;',
    upi_cash: 'background:#F3E8FF;color:#7E22CE;',
    split: 'background:#F3E8FF;color:#7E22CE;'
  };

  var INVOICES = [];
  var BRANCHES = [];

  // Fallback business details for the printable tax invoice — used whenever a
  // branch record doesn't have the field itself. There's no company-profile
  // table in the app yet, so these are placeholders until one exists.
  var COMPANY_PROFILE = {
    name: 'Shinewise',
    tagline: 'Car Wash & Detailing Studio',
    addressLines: ['Kochi, Kerala - 695013'],
    phone: '+91 9656192912',
    email: 'care@shinewise.in',
    website: 'www.shinewise.in',
    gstin: '32ABCDE1234F1Z5',
    bank: {
      name: 'State Bank of India',
      account: 'XXXXXXXX0001',
      ifsc: 'SBIN0001234',
      branch: 'Kochi',
      upi: 'shinewise@upi'
    }
  };

  var INVOICE_TERMS = [
    { title: 'Agreement to terms', text: 'By scheduling a service with us, you agree to abide by the following terms and conditions.' },
    { title: 'Services and pricing', text: 'Service descriptions and prices are subject to change without notice.' },
    { title: 'Appointments & cancellations', text: 'Appointments can be made via phone or in person. We require at least 24 hours’ notice for cancellations.' },
    { title: 'Vehicle condition', text: 'We are not responsible for pre-existing damage or conditions such as scratches, dents or mechanical issues.' },
    { title: 'Liability & warranty', text: 'We take the utmost care with your vehicle, but are not liable for damage resulting from detailing unless caused by our negligence.' },
    { title: 'Pickup & drop service', text: 'We are not responsible for any damage during pickup or drop-off, where offered.' },
    { title: 'Payment', text: 'Payment is due on completion of the service. We accept cash, UPI and card.' },
    { title: 'Privacy policy', text: 'We collect personal information solely to provide our services and never share it with third parties.' },
    { title: 'Changes to terms', text: 'We reserve the right to update these terms at any time. Changes will be posted at our branches.' },
    { title: 'Contact information', text: 'For any questions or concerns about this invoice, please contact us.' }
  ];

  function normalizeClientPhone(phone) {
    var digits = String(phone || '').replace(/\D+/g, '');
    if (digits.length > 10) return digits.slice(-10);
    return digits;
  }

  function getClientKey(inv) {
    var phone = normalizeClientPhone(inv && inv.phone);
    if (phone) return 'p:' + phone;
    var name = String((inv && inv.customer) || '').trim().toLowerCase();
    return name ? 'n:' + name : '';
  }

  function getClientPendingInvoices(inv) {
    if (!inv || inv.status !== 'pending') return [];
    var key = getClientKey(inv);
    if (!key) return [inv];
    return INVOICES.filter(function (other) {
      return other && other.status === 'pending' && getClientKey(other) === key;
    });
  }

  function parseReceiptRef(ref) {
    if (!ref || typeof ref !== 'string') return null;
    var m = /^RCPT-\d+-(\d+)-[A-Za-z0-9]+$/.exec(ref.trim());
    return m ? { ref: ref.trim(), number: m[1] } : null;
  }

  function getInvoicesForReceipt(ref) {
    if (!ref) return [];
    return INVOICES.filter(function (i) { return i && i.payment_reference === ref; });
  }

  async function sendReceiptOnWhatsApp(ref, receiptNo, customerName, phone, totalAmt, count) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (!digits) {
      alert('Customer phone number is not available.');
      return;
    }
    if (digits.length === 10) {
      digits = '91' + digits;
    }
    var companyName = 'Car Wash!';
    try {
      var setRes = await fetch('/api/settings?t=' + new Date().getTime());
      if (setRes.ok) {
        var settings = await setRes.json();
        if (settings && settings.company_name) companyName = settings.company_name;
      }
    } catch (e) {
      console.error('Failed to load settings for receipt WhatsApp', e);
    }
    var receiptLink = window.location.origin + '/receipt/' + encodeURIComponent(ref);
    var msg = 'Hello ' + (customerName || 'Customer') + ',\n\n' +
              'Thank you for your payment to *' + companyName + '*.\n\n' +
              '*Receipt No.:* #' + receiptNo + '\n' +
              (count > 1 ? '*Invoices Settled:* ' + count + '\n' : '') +
              '*Amount Received:* ' + formatMoney(totalAmt) + '\n\n' +
              '*View & Download Payment Receipt PDF:* ' + receiptLink;
    window.open('https://wa.me/' + digits + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  }

  function splitVehicleLabel(vehicle) {
    var parts = String(vehicle || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return { make: '—', model: '—' };
    return { make: parts[0], model: parts.slice(1).join(' ') || '—' };
  }

  // Invoice vehicle is saved as "PLATE (Model)"; older rows may hold only a plate or only a model.
  function parseInvoiceVehicle(vehicle) {
    var v = String(vehicle || '').trim();
    if (!v) return { number: '—', model: '—' };
    // Plates may contain spaces/dashes ("KL09 E 4567"), so take everything before the first "("
    var m = /^([^()]+)\((.*)\)\s*$/.exec(v);
    if (m) {
      var plate = m[1].trim();
      var model = m[2].trim();
      // Fallback labels look like "Sedan (KL66996)" - drop the repeated plate
      var dup = model.toLowerCase().lastIndexOf('(' + plate.toLowerCase() + ')');
      if (dup !== -1) model = model.slice(0, dup).trim();
      return { number: plate.toUpperCase(), model: model || '—' };
    }
    if (/\d/.test(v) && !/\s/.test(v)) return { number: v.toUpperCase(), model: '—' };
    return { number: '—', model: v };
  }

  function parseDateString(str) {
    if (!str) return null;
    if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
    if (typeof str !== 'string') str = String(str);
    str = str.trim();
    if (!str) return null;

    var isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
      var y = parseInt(isoMatch[1], 10);
      var m = parseInt(isoMatch[2], 10) - 1;
      var d = parseInt(isoMatch[3], 10);
      return new Date(y, m, d);
    }

    var dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      var d = parseInt(dmyMatch[1], 10);
      var m = parseInt(dmyMatch[2], 10) - 1;
      var y = parseInt(dmyMatch[3], 10);
      return new Date(y, m, d);
    }

    var dt = new Date(str);
    if (!isNaN(dt.getTime())) return dt;

    return null;
  }

  function formatInvoiceDateTime(inv) {
    var d = invoiceDate(inv);
    if (!d || isNaN(d.getTime())) return escapeHtml(inv.date || '—');
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function findInvoice(id) {
    return INVOICES.filter(function (i) { return i.id === id; })[0];
  }

  function formatMoney(value) {
    return '₹' + value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function getInvoiceProductsTotal(inv) {
    if (!inv) return 0;
    if (inv.products_total !== undefined && inv.products_total !== null) {
      return Number(inv.products_total) || 0;
    }
    var total = 0;
    if (inv.service_products && Array.isArray(inv.service_products)) {
      inv.service_products.forEach(function (p) {
        var rawQty = p.quantity != null ? String(p.quantity).trim() : '1';
        var isPct = rawQty.indexOf('%') !== -1;
        var qty = isPct ? 1 : (Number(rawQty) || 1);
        var price = Number(p.price) || 0;
        total += (qty * price);
      });
    }
    return total;
  }

  var SETTINGS = null;
  var ALL_SERVICES = [];

  async function ensureSettingsLoaded() {
    if (SETTINGS) return SETTINGS;
    try {
      var res = await fetch('/api/settings?t=' + new Date().getTime());
      if (res.ok) {
        SETTINGS = await res.json();
      }
    } catch (e) {
      console.error(e);
    }
    return SETTINGS;
  }

  async function ensureServicesLoaded() {
    if (ALL_SERVICES.length > 0) return ALL_SERVICES;
    try {
      var res = await fetch('/api/services?t=' + new Date().getTime());
      if (res.ok) {
        ALL_SERVICES = await res.json();
      }
    } catch (e) {
      console.error(e);
    }
    return ALL_SERVICES;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  // Breakdown of a GST-inclusive service price — mirrors App\Support\ServicePricing::breakdown()
  // and serviceBreakdown() in services.js: taxable = price ÷ (1 + GST%), service charge = taxable × SC%,
  // products share (taxable − service charge) equally; GST and the last product absorb the rounding.
  // weights (optional): saved product amounts — the products amount is shared in proportion to them, else equally
  function serviceBreakdown(gross, gstRate, scRate, productCount, weights) {
    gross = round2(Math.max(0, Number(gross) || 0));
    var taxableExact = gstRate > 0 ? gross / (1 + gstRate / 100) : gross;
    var scExact = taxableExact * scRate / 100;
    var taxable = round2(taxableExact);
    var serviceCharge = round2(scExact);
    var productsAmount = round2(taxable - serviceCharge);
    var productAmounts = [];
    if (productCount > 0) {
      var productsExact = taxableExact - scExact;
      var weightSum = (weights && weights.length === productCount) ? weights.reduce(function (a, w) { return a + (Number(w) || 0); }, 0) : 0;
      var allocated = 0;
      for (var i = 0; i < productCount - 1; i++) {
        var amt = weightSum > 0 ? round2(productsExact * (Number(weights[i]) || 0) / weightSum) : round2(productsExact / productCount);
        productAmounts.push(amt);
        allocated += amt;
      }
      productAmounts.push(round2(productsAmount - allocated));
    }
    return { gross: gross, taxable: taxable, gst: round2(gross - taxable), serviceCharge: serviceCharge, productsAmount: productsAmount, productAmounts: productAmounts };
  }

  // Service charge % configured on the service (default 0)
  function serviceChargeRate(inv) {
    var rawName = inv ? (inv.service || inv.service_name || '') : '';
    if (rawName && ALL_SERVICES && ALL_SERVICES.length) {
      var names = String(rawName).split(',').map(function (n) {
        return n.trim().toLowerCase();
      }).filter(Boolean);

      var match = ALL_SERVICES.find(function (s) {
        if (!s || !s.name) return false;
        var sName = String(s.name).trim().toLowerCase();
        return names.some(function (n) {
          return n === sName || sName.indexOf(n) !== -1 || n.indexOf(sName) !== -1;
        });
      });

      if (match && match.service_charge_rate !== null && match.service_charge_rate !== undefined && match.service_charge_rate !== '') {
        return Math.min(100, Math.max(0, Number(match.service_charge_rate) || 0));
      }
    }
    var r = SETTINGS ? SETTINGS.service_charge_rate : null;
    return (r === null || r === undefined || r === '') ? 0 : Math.min(100, Math.max(0, Number(r) || 0));
  }

  // Single source of truth for invoice tax maths (preview, table, email).
  // Must stay in sync with App\Support\InvoiceCalculator (server, printed invoice/PDF).
  // A service's products are a breakdown of its price, never an extra charge: gross = max(subtotal, products) + item
  //   GST-inclusive invoices (inv.tax_inclusive): GST is inside gross — taxable = gross ÷ (1 + rate%),
  //     GST = gross − taxable (split CGST/SGST), Total = gross − discount
  //   Legacy invoices: taxable = gross ; CGST/SGST = taxable × rate% ; Total = taxable + CGST + SGST − discount
  function computeInvoiceTotals(inv) {
    var productsTotal = getInvoiceProductsTotal(inv);
    var rawSubtotal = Number(inv.subtotal || inv.amount || 0);
    var servicePrice = Math.max(0, rawSubtotal - productsTotal); // part of the service not covered by its products
    var serviceTotal = round2(servicePrice + productsTotal);

    var itemPrice = Number(inv.item_price || 0);
    var itemQty = Math.max(1, Number(inv.item_quantity || 1));
    var itemTotal = 0;
    if (inv.items && Array.isArray(inv.items) && inv.items.length > 0) {
      for (var i = 0; i < inv.items.length; i++) {
        var ip = Number(inv.items[i].price || 0);
        var iq = Number(inv.items[i].quantity || 1);
        itemTotal += (ip * iq);
      }
      itemTotal = round2(itemTotal);
    } else {
      itemTotal = itemPrice * itemQty;
    }
    var taxableAmount = round2(serviceTotal + itemTotal);

    var cgstRate = (SETTINGS && SETTINGS.cgst_rate !== undefined && SETTINGS.cgst_rate !== null) ? Number(SETTINGS.cgst_rate) : 0;
    var sgstRate = (SETTINGS && SETTINGS.sgst_rate !== undefined && SETTINGS.sgst_rate !== null) ? Number(SETTINGS.sgst_rate) : 0;
    var settingsTaxRate = cgstRate + sgstRate;
    var cgstAmount, sgstAmount, taxRate;
    var discount = Number(inv.discount_amount || 0);
    var base = {
      productsTotal: productsTotal, servicePrice: servicePrice, serviceTotal: serviceTotal, itemPrice: itemPrice, itemQty: itemQty, itemTotal: itemTotal,
      items: inv.items || [], discount: discount, taxInclusive: !!(inv.tax_inclusive && inv.tax_inclusive !== '0')
    };

    if (base.taxInclusive) {
      var gross = taxableAmount;
      if (settingsTaxRate > 0) {
        taxRate = settingsTaxRate;
      } else {
        // No company rates configured: use the invoice's own GST rate, split equally
        taxRate = Number(inv.tax_rate || 0);
        cgstRate = taxRate / 2;
        sgstRate = taxRate / 2;
      }
      // Extract the GST already inside the price; SGST takes the rounding remainder
      // so taxable + CGST + SGST always equals the gross amount exactly
      var incTaxable = taxRate > 0 ? round2(gross / (1 + taxRate / 100)) : gross;
      var incGst = round2(gross - incTaxable);
      cgstAmount = taxRate > 0 ? round2(incGst * cgstRate / taxRate) : 0;
      sgstAmount = round2(incGst - cgstAmount);
      var sp = (inv.service_products && Array.isArray(inv.service_products)) ? inv.service_products : [];
      var weights = sp.map(function (p) {
        if (p.amount != null) return Number(p.amount);
        var rawQty = p.quantity != null ? String(p.quantity).trim() : '1';
        var isPct = rawQty.indexOf('%') !== -1;
        var qty = isPct ? 1 : (Number(rawQty) || 1);
        return qty * (Number(p.price) || 0);
      });
      // service charge rate configured on the service + products at their entered prices + the rest billed as the service itself
      // (same as App\Support\InvoiceCalculator)
      var scRate = serviceChargeRate(inv);
      var sb = serviceBreakdown(serviceTotal, taxRate, scRate, 0);
      var productAmounts = weights.map(round2);
      var productsSum = round2(productAmounts.reduce(function (a, v) { return a + v; }, 0));
      if (productsSum > sb.productsAmount + 0.005) {
        // entered prices no longer fit (e.g. the price was lowered later): scale them down so the invoice adds up
        productAmounts = serviceBreakdown(serviceTotal, taxRate, scRate, productAmounts.length, productAmounts).productAmounts;
        productsSum = sb.productsAmount;
      }
      return Object.assign(base, {
        serviceTaxable: sb.taxable, serviceChargeRate: scRate, serviceCharge: sb.serviceCharge, productAmounts: productAmounts,
        serviceRemainder: round2(sb.productsAmount - productsSum),
        gross: gross, taxableAmount: incTaxable, taxRate: taxRate, cgstRate: cgstRate, sgstRate: sgstRate,
        cgstAmount: cgstAmount, sgstAmount: sgstAmount, gst: incGst, total: Math.max(0, round2(gross - discount))
      });
    }

    if (settingsTaxRate > 0) {
      taxRate = settingsTaxRate;
      cgstAmount = round2(taxableAmount * cgstRate / 100);
      sgstAmount = round2(taxableAmount * sgstRate / 100);
    } else {
      // No company rates configured: fall back to the invoice's own GST, split equally
      taxRate = (inv.tax_rate !== undefined && inv.tax_rate !== null) ? Number(inv.tax_rate) : (inv.tax_amount > 0 ? 18 : 0);
      var gstTotal = (inv.tax_amount !== undefined && inv.tax_amount !== null) ? Number(inv.tax_amount) : taxableAmount * taxRate / 100;
      cgstRate = taxRate / 2;
      sgstRate = taxRate / 2;
      cgstAmount = round2(gstTotal / 2);
      sgstAmount = round2(gstTotal - cgstAmount);
    }

    var gst = round2(cgstAmount + sgstAmount);
    var total = Math.max(0, round2(taxableAmount + gst - discount));
    // Legacy invoices saved with a tax-inclusive amount and no company rates
    if (inv.amount && Number(inv.amount) > rawSubtotal && settingsTaxRate === 0) total = Number(inv.amount);

    return Object.assign(base, {
      gross: round2(taxableAmount + gst), taxableAmount: taxableAmount, taxRate: taxRate, cgstRate: cgstRate, sgstRate: sgstRate,
      cgstAmount: cgstAmount, sgstAmount: sgstAmount, gst: gst, total: total
    });
  }

  function getInvoiceEffectiveTotal(inv) {
    if (!inv) return 0;
    return computeInvoiceTotals(inv).total;
  }

  var NUM_WORDS_ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var NUM_WORDS_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function numberToWordsIndian(num) {
    num = Math.round(num);
    if (num === 0) return 'Zero';

    function twoDigits(n) {
      if (n < 20) return NUM_WORDS_ONES[n];
      return NUM_WORDS_TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + NUM_WORDS_ONES[n % 10] : '');
    }
    function threeDigits(n) {
      var str = '';
      if (n >= 100) {
        str += NUM_WORDS_ONES[Math.floor(n / 100)] + ' Hundred';
        n %= 100;
        if (n) str += ' ';
      }
      if (n > 0) str += twoDigits(n);
      return str;
    }

    var crore = Math.floor(num / 10000000); num %= 10000000;
    var lakh = Math.floor(num / 100000); num %= 100000;
    var thousand = Math.floor(num / 1000); num %= 1000;
    var rest = num;

    var parts = [];
    if (crore) parts.push(threeDigits(crore) + ' Crore');
    if (lakh) parts.push(threeDigits(lakh) + ' Lakh');
    if (thousand) parts.push(threeDigits(thousand) + ' Thousand');
    if (rest) parts.push(threeDigits(rest));
    return parts.join(' ');
  }

  async function ensureBranchesLoaded() {
    if (BRANCHES.length) return;
    try {
      var res = await fetch('/api/global?t=' + new Date().getTime());
      if (res.ok) {
        var data = await res.json();
        BRANCHES = data.branches || [];
      }
    } catch (e) {
      console.error(e);
    }
  }

  function methodCell(inv) {
    if (inv.status === 'pending') return '—';
    var label = METHOD_LABEL[inv.method] || String(inv.method).toUpperCase();
    return '<span class="tag" style="' + (METHOD_STYLE[inv.method] || 'background:#f1f2f4;color:#475569;') + '">' + escapeHtml(label) + '</span>';
  }

  function statusCell(inv) {
    return inv.status === 'paid'
      ? '<span class="tag" style="background:#E7F7EE;color:#166534;">Paid</span>'
      : '<span class="tag" style="background:#fdecec;color:#991b1b;">Pending</span>';
  }

  function invoiceDate(inv) {
    if (!inv) return null;
    // For paid invoices, prioritize the date on which payment was actually made (paid_at)
    // so daily/weekly filters and KPIs reflect when payment was actually collected
    if (inv.status === 'paid' && inv.paid_at) {
      var pd = parseDateString(inv.paid_at);
      if (pd) return pd;
    }
    // For pending invoices (or paid invoices without paid_at), use official invoice date or creation date
    var d = parseDateString(inv.date);
    if (d) return d;
    if (inv.created_at) {
      var cd = parseDateString(inv.created_at);
      if (cd) return cd;
    }
    return null;
  }

  function getInvoiceDisplayDate(inv) {
    if (!inv) return '—';
    if (inv.status === 'paid' && inv.paid_at) {
      var pd = parseDateString(inv.paid_at);
      if (pd) {
        return pd.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }
    return inv.last_wash || inv.date || '—';
  }

  function matchesFilter(inv) {
    var d = invoiceDate(inv);
    var passesDate = true;
    
    var tfSelect = document.getElementById('invoiceDateFilterSelect');
    var tf = tfSelect ? tfSelect.value : 'all';

    if (activeFilter === 'custom') {
      var from = dateFromInput && dateFromInput.value ? new Date(dateFromInput.value + 'T00:00:00') : null;
      var to = dateToInput && dateToInput.value ? new Date(dateToInput.value + 'T23:59:59') : null;
      if (d) {
        if (from && d < from) passesDate = false;
        if (to && d > to) passesDate = false;
      } else if (from || to) {
        passesDate = false;
      }
    } else if (tf !== 'all') {
      if (!d) {
        passesDate = false;
      } else {
        var now = new Date();
        if (tf === 'daily') {
          if (d.toDateString() !== now.toDateString()) passesDate = false;
        } else if (tf === 'weekly') {
          var weekAgo = new Date();
          weekAgo.setDate(now.getDate() - 7);
          if (d < weekAgo) passesDate = false;
        } else if (tf === 'monthly') {
          var monthAgo = new Date();
          monthAgo.setMonth(now.getMonth() - 1);
          if (d < monthAgo) passesDate = false;
        }
      }
    }
    
    if (!passesDate) return false;
    
    // Custom range mode should still respect the method filter dropdown
    var methodVal = document.getElementById('invoiceFilterSelect') ? document.getElementById('invoiceFilterSelect').value : 'all';
    
    if (methodVal === 'all') return true;
    if (methodVal === 'pending') return inv.status === 'pending';
    return inv.method === methodVal;
  }

  function matchesSearch(inv, query) {
    if (!query) return true;
    var veh = parseInvoiceVehicle(inv.vehicle);
    var haystack = (inv.id + ' ' + inv.customer + ' ' + (inv.phone || '') + ' ' + veh.number + ' ' + veh.model).toLowerCase();
    if (haystack.indexOf(query) !== -1) return true;
    // Ignore spaces/dashes on both sides so "kl09e4567", "KL 765", "kl-765" all match
    var compactQuery = query.replace(/[\s-]+/g, '');
    var compactPlate = veh.number.toLowerCase().replace(/[\s-]+/g, '');
    return !!compactQuery && compactPlate.indexOf(compactQuery) !== -1;
  }

  function getFiltered() {
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    return INVOICES.filter(function (i) { return matchesFilter(i) && matchesSearch(i, query); });
  }

  function renderKpis(filtered) {
    var totalAmountSum = 0, totalAmountCount = 0;
    var cashSum = 0, cashCount = 0;
    var upiSum = 0, upiCount = 0;
    var cardSum = 0, cardCount = 0;
    var splitSum = 0, splitCount = 0;
    
    var methodFilter = document.getElementById('invoiceFilterSelect') ? document.getElementById('invoiceFilterSelect').value : 'all';
    var isPendingOnly = (methodFilter === 'pending');

    filtered.forEach(function(inv) {
      var amt = getInvoiceEffectiveTotal(inv);
      if (isPendingOnly) {
        if (inv.status === 'pending') {
          totalAmountSum += amt;
          totalAmountCount++;
        }
      } else {
        if (inv.status === 'paid') {
          var m = (inv.method || '').toLowerCase();
          totalAmountSum += amt;
          totalAmountCount++;
          
          if (m === 'cash') {
            cashSum += amt;
            cashCount++;
          } else if (m === 'upi') {
            upiSum += amt;
            upiCount++;
          } else if (m === 'card') {
            cardSum += amt;
            cardCount++;
          } else if (m === 'upi_cash' || m === 'split') {
            splitSum += amt;
            splitCount++;
          }
        }
      }
    });

    var formatAmount = function(val) { return '₹' + Math.round(val).toLocaleString('en-IN'); };

    var totalAmtEl = document.getElementById('payKpiTotalAmount');
    if (totalAmtEl) {
      totalAmtEl.textContent = formatAmount(totalAmountSum);
      totalAmtEl.title = formatAmount(totalAmountSum);
    }
    var totalAmtSub = document.getElementById('payKpiTotalAmountSub');
    if (totalAmtSub) totalAmtSub.textContent = totalAmountCount + (totalAmountCount === 1 ? ' Invoice' : ' Invoices');

    var cashEl = document.getElementById('payKpiCash');
    if (cashEl) {
      cashEl.textContent = formatAmount(cashSum);
      cashEl.title = formatAmount(cashSum);
    }
    var cashSub = document.getElementById('payKpiCashSub');
    if (cashSub) cashSub.textContent = cashCount + (cashCount === 1 ? ' Invoice' : ' Invoices');

    var upiEl = document.getElementById('payKpiUpi');
    if (upiEl) {
      upiEl.textContent = formatAmount(upiSum);
      upiEl.title = formatAmount(upiSum);
    }
    var upiSub = document.getElementById('payKpiUpiSub');
    if (upiSub) upiSub.textContent = upiCount + (upiCount === 1 ? ' Invoice' : ' Invoices');

    var cardEl = document.getElementById('payKpiCard');
    if (cardEl) {
      cardEl.textContent = formatAmount(cardSum);
      cardEl.title = formatAmount(cardSum);
    }
    var cardSub = document.getElementById('payKpiCardSub');
    if (cardSub) cardSub.textContent = cardCount + (cardCount === 1 ? ' Invoice' : ' Invoices');

    var totalEl = document.getElementById('payKpiTotal');
    if (totalEl) {
      totalEl.textContent = formatAmount(splitSum);
      totalEl.title = formatAmount(splitSum);
    }
    var totalSub = document.getElementById('payKpiTotalSub');
    if (totalSub) totalSub.textContent = splitCount + (splitCount === 1 ? ' Invoice' : ' Invoices');
  }

  function renderTable() {
    var filtered = getFiltered();
    renderKpis(filtered);
    var pendingCountByClient = {};
    INVOICES.forEach(function (inv) {
      if (inv && inv.status === 'pending') {
        var key = getClientKey(inv);
        if (key) pendingCountByClient[key] = (pendingCountByClient[key] || 0) + 1;
      }
    });
    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    var start = (currentPage - 1) * PAGE_SIZE;
    var pageItems = filtered.slice(start, start + PAGE_SIZE);

    tableBody.innerHTML = '';
    pageItems.forEach(function (inv, idx) {
      var tr = document.createElement('tr');
      var veh = parseInvoiceVehicle(inv.vehicle);
      var cKey = inv.status === 'pending' ? getClientKey(inv) : '';
      var multiCount = cKey ? (pendingCountByClient[cKey] || 0) : 0;
      var multiBadge = multiCount > 1
        ? '<span class="inv-multi-pending-tag" title="Same client has ' + multiCount + ' pending invoices">' + multiCount + ' Pending</span>'
        : '';
      var recInfo = inv.status === 'paid' ? parseReceiptRef(inv.payment_reference) : null;
      var receiptBadge = recInfo
        ? '<span class="inv-receipt-tag" title="Combined Payment Receipt #' + escapeHtml(recInfo.number) + '">Receipt #' + escapeHtml(recInfo.number) + '</span>'
        : '';
      tr.className = 'inv-row' + (inv.id === selectedId ? ' selected' : '');
      tr.dataset.id = inv.id;
      tr.innerHTML =
        '<td class="col-num">' + (start + idx + 1) + '</td>' +
        '<td class="cell-primary inv-id">' + escapeHtml(inv.id) + '</td>' +
        '<td class="inv-customer">' + escapeHtml(inv.customer) + '</td>' +
        '<td class="inv-phone">' + escapeHtml(inv.phone || '—') + '</td>' +
        '<td class="inv-veh-no">' + escapeHtml(veh.number) + '</td>' +
        '<td class="inv-veh-model">' + escapeHtml(veh.model) + '</td>' +
        '<td class="inv-amount">₹' + getInvoiceEffectiveTotal(inv).toLocaleString('en-IN') + '</td>' +
        '<td class="inv-method">' + methodCell(inv) + '</td>' +
        '<td class="inv-status">' + statusCell(inv) + multiBadge + receiptBadge + '</td>' +
        '<td class="inv-wash"><div class="inv-wash-date">' + escapeHtml(getInvoiceDisplayDate(inv)) + '</div>' +
          (inv.loyalty_count > 0 ? '<div class="inv-wash-count"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="#F5B301" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>Washed ' + inv.loyalty_count + ' ' + (inv.loyalty_count === 1 ? 'Time' : 'Times') + '</div>' : '') + '</td>';
      tr.addEventListener('click', function () { selectInvoice(inv.id); });
      tableBody.appendChild(tr);
    });

    if (emptyState) emptyState.style.display = filtered.length ? 'none' : 'block';
    if (pageInfo) {
      if (filtered.length === 0) {
        pageInfo.textContent = 'No invoices';
      } else {
        var rangeStart = start + 1;
        var rangeEnd = Math.min(start + PAGE_SIZE, filtered.length);
        pageInfo.textContent = 'Showing ' + rangeStart + '–' + rangeEnd + ' of ' + filtered.length + ' invoices';
      }
    }
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    if (window.SW && SW.renderPager) SW.renderPager(prevBtn, nextBtn, currentPage, totalPages, function (p) { currentPage = p; renderTable(); });
  }


  function selectInvoice(id) {
    var inv = findInvoice(id);
    if (!inv) return;
    selectedId = id;

    var pv = parseInvoiceVehicle(inv.vehicle);
    document.getElementById('previewCustomerName').textContent = inv.customer || '—';
    document.getElementById('previewCustomerName').title = inv.customer || '';
    document.getElementById('previewVehiclePlate').textContent = pv.number !== '—' ? pv.number : (pv.model !== '—' ? pv.model : '—');
    document.getElementById('previewVehiclePlate').title = [pv.number, pv.model].filter(function (v) { return v && v !== '—'; }).join(' · ');
    document.getElementById('previewVehicleModel').textContent = pv.number !== '—' && pv.model !== '—' ? pv.model : 'Vehicle';

    tableBody.querySelectorAll('tr').forEach(function (row, i) {
      var filtered = getFiltered();
      var start = (currentPage - 1) * PAGE_SIZE;
      var rowInv = filtered[start + i];
      row.classList.toggle('selected', rowInv && rowInv.id === id);
    });

    var t = computeInvoiceTotals(inv);
    var servicePrice = t.servicePrice, itemPrice = t.itemPrice, itemQty = t.itemQty, itemTotal = t.itemTotal;
    var taxRate = t.taxRate, cgstRate = t.cgstRate, sgstRate = t.sgstRate;
    var cgstAmount = t.cgstAmount, sgstAmount = t.sgstAmount, gst = t.gst;
    var discount = t.discount, total = t.total;

    document.getElementById('previewMeta').textContent = inv.id + ' · ' + getInvoiceDisplayDate(inv) + (inv.branch_id ? ' · Branch #' + inv.branch_id : '');
    document.getElementById('previewService').textContent = inv.service;
    // Service shows its full price; the products listed under it are included in this amount
    document.getElementById('previewAmount').textContent = formatMoney(t.serviceTotal);
    document.getElementById('previewTaxable').textContent = formatMoney(t.taxableAmount);

    var gstRow = document.getElementById('previewGstRow');
    var cgstRow = document.getElementById('previewCgstRow');
    var sgstRow = document.getElementById('previewSgstRow');

    if (taxRate > 0) {
      if (gstRow) gstRow.style.display = 'none';
      if (cgstRow) {
        cgstRow.style.display = 'flex';
        document.getElementById('previewCgstLabel').textContent = 'CGST (' + cgstRate + '%)';
        document.getElementById('previewCgst').textContent = formatMoney(cgstAmount);
      }
      if (sgstRow) {
        sgstRow.style.display = 'flex';
        document.getElementById('previewSgstLabel').textContent = 'SGST (' + sgstRate + '%)';
        document.getElementById('previewSgst').textContent = formatMoney(sgstAmount);
      }
    } else {
      if (gstRow) {
        gstRow.style.display = 'flex';
        gstRow.querySelector('span:first-child').textContent = 'GST (' + taxRate + '%)';
        document.getElementById('previewGst').textContent = formatMoney(gst);
      }
      if (cgstRow) cgstRow.style.display = 'none';
      if (sgstRow) sgstRow.style.display = 'none';
    }
    
    var itemsContainer = document.getElementById('previewItemsList');
    var itemRow = document.getElementById('previewItemRow');
    var invItems = (inv.items && Array.isArray(inv.items) && inv.items.length > 0)
      ? inv.items
      : (inv.item_name && itemPrice > 0 ? [{ name: inv.item_name, price: itemPrice, quantity: itemQty }] : []);

    if (itemsContainer) {
      if (invItems.length > 0) {
        itemsContainer.innerHTML = invItems.map(function (it) {
          var iQty = Number(it.quantity) || 1;
          var iPrice = Number(it.price) || 0;
          var iTot = iQty * iPrice;
          var qtyStr = iQty > 1 ? ' (' + iQty + ' × ' + formatMoney(iPrice) + ')' : '';
          return '<div class="inv-preview-row"><span>' + escapeHtml(it.name || 'Additional Item') + qtyStr + '</span><span class="mono">' + formatMoney(iTot) + '</span></div>';
        }).join('');
        if (itemRow) itemRow.style.display = 'none';
      } else {
        itemsContainer.innerHTML = '';
        if (itemRow) itemRow.style.display = 'none';
      }
    } else if (itemRow) {
      if (inv.item_name && itemPrice > 0) {
        itemRow.style.display = 'flex';
        var qtyStr = itemQty > 1 ? ' (' + itemQty + ' × ' + formatMoney(itemPrice) + ')' : '';
        document.getElementById('previewItemName').textContent = inv.item_name + qtyStr;
        document.getElementById('previewItemPrice').textContent = formatMoney(itemTotal);
      } else {
        itemRow.style.display = 'none';
      }
    }

    var productsBox = document.getElementById('previewProductsBox');
    var productsList = document.getElementById('previewProductsList');
    var productsCount = document.getElementById('previewProductsCount');
    var breakdownRow = document.getElementById('previewBreakdownRow');
    if (productsBox && productsList) {
      var prods = (inv.service_products && Array.isArray(inv.service_products)) ? inv.service_products : [];
      if (prods.length > 0) {
        productsBox.style.display = 'block';
        if (productsCount) productsCount.textContent = prods.length + (prods.length === 1 ? ' item' : ' items');
        // item table: # | Item / Service (+HSN) | Qty | Price | Amount, then the service charge row
        productsList.innerHTML = prods.map(function (p, i) {
          var rawQty = p.quantity != null ? String(p.quantity).trim() : '1';
          var isPct = rawQty.indexOf('%') !== -1;
          var qtyDisplay = isPct ? rawQty : (Number(rawQty) || 1);
          var qtyNum = isPct ? 1 : (Number(rawQty) || 1);
          var price = Number(p.price) || 0;
          // GST-inclusive invoices: each product's equal share of the service's taxable value
          if (t.taxInclusive && t.productAmounts) price = (t.productAmounts[i] || 0) / qtyNum;
          return '<div class="inv-item-row">' +
            '<span class="inv-item-num">' + (i + 1) + '</span>' +
            '<span class="inv-item-name"><span class="inv-item-label">' + escapeHtml(p.name || 'Item') + '</span>' +
              (p.hsn_sac ? '<span class="inv-item-hsn">HSN ' + escapeHtml(p.hsn_sac) + '</span>' : '') + '</span>' +
            '<span class="inv-item-qty">' + escapeHtml(String(qtyDisplay)) + '</span>' +
            '<span class="inv-item-price mono">' + formatMoney(price) + '</span>' +
            '<span class="inv-item-amt mono">' + formatMoney(qtyNum * price) + '</span>' +
          '</div>';
        }).join('') +
          (t.taxInclusive && t.serviceCharge > 0 ? '<div class="inv-item-sc"><span>Service Charge <span class="inv-item-hsn" style="font-weight:400;margin-left:6px;font-size:11px;">SAC 998714</span></span>' +
            '<span class="mono">' + formatMoney(t.serviceCharge) + '</span></div>' : '');
        var productsTotalEl = document.getElementById('previewProductsTotal');
        // GST-inclusive: products + service charge = the service's taxable value
        if (productsTotalEl) productsTotalEl.textContent = formatMoney(t.taxInclusive ? t.serviceTaxable : t.productsTotal);
        if (breakdownRow) breakdownRow.style.display = 'flex';
      } else {
        productsBox.style.display = 'none';
        productsList.innerHTML = '';
        if (breakdownRow) breakdownRow.style.display = 'none';
      }
    }
    
    var discountRow = document.getElementById('discountRow');
    if (discountRow) {
      if (discount > 0) {
        discountRow.style.display = 'flex';
        document.getElementById('previewDiscount').textContent = '-' + formatMoney(discount);
      } else {
        discountRow.style.display = 'none';
      }
    }

    document.getElementById('previewTotal').textContent = formatMoney(total);

    var payAction = document.getElementById('payActionContainer');
    if (payAction) {
      payAction.style.display = inv.status === 'pending' ? 'block' : 'none';
    }

    var multiPayBox = document.getElementById('clientMultiPayBox');
    var multiPayList = document.getElementById('clientMultiPayList');
    var multiPayTitle = document.getElementById('clientMultiPayTitle');
    var multiPayTotal = document.getElementById('clientMultiPayTotal');
    var payAllBtnText = document.getElementById('payAllPendingBtnText');
    if (multiPayBox && multiPayList) {
      var clientPending = getClientPendingInvoices(inv);
      if (inv.status === 'pending' && clientPending.length > 1) {
        var combinedSum = 0;
        multiPayList.innerHTML = clientPending.map(function (cInv) {
          var amt = getInvoiceEffectiveTotal(cInv);
          combinedSum += amt;
          var cVeh = parseInvoiceVehicle(cInv.vehicle);
          var labelParts = [cInv.id];
          if (cVeh.number && cVeh.number !== '—') labelParts.push(cVeh.number);
          else if (cInv.service) labelParts.push(cInv.service);
          return '<div class="inv-multi-pay-item' + (cInv.id === inv.id ? ' is-current' : '') + '" data-inv-id="' + escapeHtml(cInv.id) + '">' +
            '<span class="inv-multi-pay-item-left" title="' + escapeHtml(cInv.service || '') + '">' + escapeHtml(labelParts.join(' · ')) + '</span>' +
            '<span class="inv-multi-pay-item-amt mono">' + formatMoney(amt) + '</span>' +
          '</div>';
        }).join('');
        combinedSum = round2(combinedSum);
        if (multiPayTitle) {
          multiPayTitle.textContent = clientPending.length + ' Pending ' + (clientPending.length === 1 ? 'invoice' : 'invoices') + ' for ' + (inv.customer || 'Client');
        }
        if (multiPayTotal) {
          multiPayTotal.textContent = formatMoney(combinedSum);
        }
        if (payAllBtnText) {
          payAllBtnText.textContent = 'Pay All ' + clientPending.length + ' Pending (' + formatMoney(combinedSum) + ')';
        }
        syncMultiPayMethod();
        multiPayBox.style.display = 'block';
      } else {
        multiPayBox.style.display = 'none';
        multiPayList.innerHTML = '';
      }
    }

    var isManager = (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager');

    var paidReceiptBox = document.getElementById('paidReceiptContainer');
    var recInfo = inv.status === 'paid' ? parseReceiptRef(inv.payment_reference) : null;
    if (paidReceiptBox) {
      if (recInfo) {
        var groupInvs = getInvoicesForReceipt(recInfo.ref);
        var groupSum = round2(groupInvs.reduce(function (s, g) { return s + getInvoiceEffectiveTotal(g); }, 0));
        var prTitle = document.getElementById('paidReceiptTitle');
        var prSub = document.getElementById('paidReceiptSub');
        if (prTitle) prTitle.textContent = 'Payment Receipt #' + recInfo.number;
        if (prSub) prSub.textContent = (groupInvs.length || 1) + ((groupInvs.length || 1) === 1 ? ' invoice' : ' invoices') + ' · Total ' + formatMoney(groupSum || total);
        paidReceiptBox.dataset.receiptRef = recInfo.ref;
        paidReceiptBox.dataset.receiptNumber = recInfo.number;
        paidReceiptBox.dataset.receiptTotal = String(groupSum || total);
        paidReceiptBox.dataset.receiptCount = String(groupInvs.length || 1);
        paidReceiptBox.style.display = 'block';
      } else {
        paidReceiptBox.style.display = 'none';
      }
    }

    var paidAdminAction = document.getElementById('paidAdminActionContainer');
    if (paidAdminAction) {
      if (!isManager && inv.status === 'paid') {
        paidAdminAction.style.display = 'block';
        var paidInfoSummary = document.getElementById('paidInfoSummary');
        if (paidInfoSummary) {
          var methodText = (inv.method || 'cash').toUpperCase();
          if (inv.method === 'upi_cash') {
            methodText = 'UPI + Cash (Cash: ₹' + (inv.split_cash || 0) + ', UPI: ₹' + (inv.split_upi || 0) + ')';
          }
          var pDateText = '';
          if (inv.paid_at) {
            var pDateObj = new Date(inv.paid_at);
            if (!isNaN(pDateObj.getTime())) {
              pDateText = ' on ' + pDateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            }
          } else if (inv.date) {
            pDateText = ' on ' + inv.date;
          }
          paidInfoSummary.textContent = 'Paid via ' + methodText + pDateText;
        }
      } else {
        paidAdminAction.style.display = 'none';
      }
    }

    var payDateGroup = document.getElementById('invPaymentDateGroup');
    var payDateInput = document.getElementById('invPaymentDateInput');
    if (payDateGroup && payDateInput) {
      var todayStr = new Date().toISOString().slice(0, 10);
      var invDateStr = '';
      if (inv.created_at) {
        invDateStr = String(inv.created_at).slice(0, 10);
      } else if (inv.date) {
        var parsed = parseDateString(inv.date);
        if (parsed && !isNaN(parsed.getTime())) {
          invDateStr = parsed.toISOString().slice(0, 10);
        }
      }
      if (!isManager && inv.status === 'pending' && invDateStr && invDateStr < todayStr) {
        payDateGroup.style.display = 'block';
        payDateInput.value = invDateStr;
      } else {
        payDateGroup.style.display = 'none';
        payDateInput.value = '';
      }
    }
  }

  function clearPreview() {
    var multiPayBox = document.getElementById('clientMultiPayBox');
    if (multiPayBox) multiPayBox.style.display = 'none';
    var paidReceiptBox = document.getElementById('paidReceiptContainer');
    if (paidReceiptBox) paidReceiptBox.style.display = 'none';
    var payDateGroup = document.getElementById('invPaymentDateGroup');
    if (payDateGroup) payDateGroup.style.display = 'none';
    var paidAdminAction = document.getElementById('paidAdminActionContainer');
    if (paidAdminAction) paidAdminAction.style.display = 'none';
    document.getElementById('previewMeta').textContent = 'No invoice selected';
    document.getElementById('previewCustomerName').textContent = '—';
    document.getElementById('previewVehiclePlate').textContent = '—';
    document.getElementById('previewVehicleModel').textContent = 'Vehicle';
    document.getElementById('previewService').textContent = 'Create or complete a wash to see billing here';
    document.getElementById('previewAmount').textContent = '₹0.00';
    document.getElementById('previewGst').textContent = '₹0.00';
    document.getElementById('previewTaxable').textContent = '₹0.00';
    document.getElementById('previewTotal').textContent = '₹0.00';
    var productsBox = document.getElementById('previewProductsBox');
    if (productsBox) productsBox.style.display = 'none';
    var breakdownRow = document.getElementById('previewBreakdownRow');
    if (breakdownRow) breakdownRow.style.display = 'none';
    var payAction = document.getElementById('payActionContainer');
    if (payAction) payAction.style.display = 'none';
  }

  if (filterSelect) {
    // Dashboard "Pending payments" card links here with ?filter=pending
    var requestedFilter = new URLSearchParams(window.location.search).get('filter');
    if (requestedFilter && filterSelect.querySelector('option[value="' + requestedFilter + '"]')) {
      filterSelect.value = requestedFilter;
      activeFilter = requestedFilter;
    }
    filterSelect.addEventListener('change', function () {
      if (invDateRangeMenu) invDateRangeMenu.classList.remove('open');
      if (customRangeChip) customRangeChip.classList.remove('active');
      activeFilter = filterSelect.value;
      currentPage = 1;
      renderTable();
    });
    
    var dateFilterSelect = document.getElementById('invoiceDateFilterSelect');
    if (dateFilterSelect) {
      dateFilterSelect.addEventListener('change', function () {
        if (invDateRangeMenu) invDateRangeMenu.classList.remove('open');
        if (customRangeChip) customRangeChip.classList.remove('active');
        if (activeFilter === 'custom') activeFilter = 'all'; // Reset custom if they change timeframe
        currentPage = 1;
        renderTable();
      });
    }
  }

  if (customRangeChip && invDateRangeMenu) {
    customRangeChip.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = !invDateRangeMenu.classList.contains('open');
      document.querySelectorAll('.dropdown-menu.open').forEach(function (m) { m.classList.remove('open'); });
      if (willOpen) {
        var rect = customRangeChip.getBoundingClientRect();
        var menuWidth = invDateRangeMenu.offsetWidth || 230;
        var left = Math.min(rect.left, window.innerWidth - menuWidth - 12);
        left = Math.max(left, 12);
        invDateRangeMenu.style.top = (rect.bottom + 8) + 'px';
        invDateRangeMenu.style.left = left + 'px';
        invDateRangeMenu.style.right = 'auto';
        invDateRangeMenu.classList.add('open');
        if (filterSelect) filterSelect.value = 'all';
        customRangeChip.classList.add('active');
        activeFilter = 'custom';
        currentPage = 1;
        renderTable();
      }
    });
    invDateRangeMenu.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () {
      invDateRangeMenu.classList.remove('open');
    });
  }

  if (dateApplyBtn) {
    dateApplyBtn.addEventListener('click', function () {
      invDateRangeMenu.classList.remove('open');
    });
  }

  // ---- Custom range: presets, Clear, close button, backdrop / body state ----
  (function () {
    if (!invDateRangeMenu) return;
    var presetsEl = document.getElementById('invRangePresets');
    var clearBtn = document.getElementById('invDateClearBtn');
    var closeBtn = document.getElementById('invRangeCloseBtn');
    var backdrop = document.getElementById('invRangeBackdrop');

    function isoDay(d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function closeMenu() { invDateRangeMenu.classList.remove('open'); }
    function markPreset(key) {
      if (!presetsEl) return;
      presetsEl.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-range') === key); });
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
        activeFilter = 'custom';
        if (customRangeChip) customRangeChip.classList.add('active');
        currentPage = 1;
        renderTable();
      });
    }
    // typing a date by hand clears the preset highlight
    [dateFromInput, dateToInput].forEach(function (inp) {
      if (inp) inp.addEventListener('input', function () { markPreset(null); });
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (dateFromInput) dateFromInput.value = '';
        if (dateToInput) dateToInput.value = '';
        markPreset(null);
        activeFilter = 'all';
        if (customRangeChip) customRangeChip.classList.remove('active');
        closeMenu();
        currentPage = 1;
        renderTable();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closeMenu);
    if (backdrop) backdrop.addEventListener('click', function (e) { e.stopPropagation(); closeMenu(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && invDateRangeMenu.classList.contains('open')) closeMenu();
    });

    // keep a body class in sync so CSS can show the backdrop / lift the toolbar above the footer
    new MutationObserver(function () {
      document.body.classList.toggle('pay-range-open', invDateRangeMenu.classList.contains('open'));
    }).observe(invDateRangeMenu, { attributes: true, attributeFilter: ['class'] });
  })();

  if (dateFromInput) {
    dateFromInput.addEventListener('change', function () {
      currentPage = 1;
      renderTable();
    });
  }
  if (dateToInput) {
    dateToInput.addEventListener('change', function () {
      currentPage = 1;
      renderTable();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      currentPage = 1;
      renderTable();
    });
  }
  // Search already filters as you type; the button applies it explicitly (and Enter does the same)
  var searchBtn = document.getElementById('invoiceSearchBtn');
  if (searchBtn) {
    searchBtn.addEventListener('click', function () {
      currentPage = 1;
      renderTable();
      if (searchInput) searchInput.focus();
    });
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { currentPage--; renderTable(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { currentPage++; renderTable(); });

  var emailBtn = document.getElementById('previewEmailBtn');
  if (emailBtn) {
    emailBtn.addEventListener('click', function () {
      var inv = findInvoice(selectedId);
      if (!inv) return;

      var email = prompt('Enter customer email address:', '');
      if (!email) return;

      var profileName = 'Shinewise Sparkle Auto Care';
      try {
        var swUser = localStorage.getItem('sw_user');
        if (swUser) {
          var userObj = JSON.parse(swUser);
          if (userObj && userObj.name) profileName = userObj.name;
        }
      } catch (e) {
        console.error(e);
      }

      var t = computeInvoiceTotals(inv);
      var subtotal = t.taxableAmount;
      var taxRate = t.taxRate;
      var gst = t.gst;
      var discount = t.discount;
      var total = t.total;

      var body = 'Hello ' + inv.customer + ',\n\n' +
                 'Thank you for your visit to ' + profileName + '.\n' +
                 'Here are your invoice details:\n\n' +
                 'Invoice ID: ' + inv.id + '\n' +
                 'Date: ' + inv.date + '\n' +
                 'Service: ' + inv.service + '\n' +
                 'Subtotal: ' + formatMoney(subtotal) + '\n' +
                 'GST (' + taxRate + '%): ' + formatMoney(gst) + '\n' +
                 (discount > 0 ? 'Discount: -' + formatMoney(discount) + '\n' : '') +
                 'Total Amount: ' + formatMoney(total) + '\n' +
                 'Status: ' + inv.status.toUpperCase() + '\n\n' +
                 'Best regards,\n' +
                 profileName;

      var mailtoLink = 'mailto:' + encodeURIComponent(email) +
                       '?subject=' + encodeURIComponent('Invoice ' + inv.id + ' - ' + profileName) +
                       '&body=' + encodeURIComponent(body);

      window.open(mailtoLink, '_self');
    });
  }

  var whatsappBtn = document.getElementById('previewWhatsappBtn');
  if (whatsappBtn) {
    whatsappBtn.addEventListener('click', async function () {
      var inv = findInvoice(selectedId);
      if (!inv) return;
      var digits = inv.phone.replace(/\D/g, '');
      if (!digits) {
        alert('Customer phone number is not available.');
        return;
      }
      if (digits.length === 10) {
        digits = '91' + digits; // Auto-prepend India country code
      }

      var profileName = 'Car wash!';
      var instagram = '';
      var google_business = '';
      try {
        var setRes = await fetch('/api/settings?t=' + new Date().getTime());
        if (setRes.ok) {
          var settings = await setRes.json();
          if (settings && settings.company_name) {
            profileName = settings.company_name;
          }
          if (settings && settings.instagram_url) {
            instagram = settings.instagram_url;
          }
          if (settings && settings.google_business_url) {
            google_business = settings.google_business_url;
          }
        }
      } catch (e) {
        console.error('Failed to load company name for whatsapp', e);
      }

      var msg = 'Hello ' + inv.customer + ',\n\n' +
                'Here is your invoice from *' + profileName + '*:\n\n';
                
      var pdfLink = window.location.origin + '/invoice/' + inv.id + '/view';
      msg += '*View & Download Invoice PDF:* ' + pdfLink;
      
      if (instagram) msg += '\n\n*Follow us on Instagram:* ' + instagram;
      if (google_business) msg += '\n\n*Review us on Google:* ' + google_business;
      
      msg += '\n\nThank you for your business!';

      window.open('https://wa.me/' + digits + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    });
  }

  var pdfBtn = document.getElementById('previewPdfBtn');
  if (pdfBtn) {
    pdfBtn.addEventListener('click', function () {
      var inv = findInvoice(selectedId);
      if (!inv) return;
      window.open('/invoice/' + inv.id + '/view', '_blank');
    });
  }

  var applyDiscountBtn = document.getElementById('applyDiscountBtn');
  if (applyDiscountBtn) {
    applyDiscountBtn.addEventListener('click', async function() {
      var inv = findInvoice(selectedId);
      if (!inv) return;
      var type = document.getElementById('discountTypeSelect').value;
      var input = Number(document.getElementById('discountInput').value) || 0;
      var subtotal = computeInvoiceTotals(inv).serviceTotal;
      if (subtotal === 0 && inv.amount > 0 && !inv.tax_amount && !inv.discount_amount) subtotal = inv.amount;
      
      var discountAmount = 0;
      if (type === 'percent') {
        discountAmount = Math.round(subtotal * (input / 100));
      } else {
        discountAmount = input;
      }

      try {
        var res = await fetch('/api/invoices/' + inv.id, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ _method: 'PUT', discount_amount: discountAmount })
        });
        if (res.ok) {
          window.SW.showToast('Discount applied');
          await loadInvoices();
          selectInvoice(inv.id);
        } else {
          alert('Failed to apply discount');
        }
      } catch (err) { console.error(err); }
    });
  }

  var markAsPaidBtn = document.getElementById('markAsPaidBtn');
  if (markAsPaidBtn) {
    markAsPaidBtn.addEventListener('click', async function () {
      var inv = findInvoice(selectedId);
      if (!inv) return;
      var method = document.getElementById('payMethodSelect').value;
      
      var payload = {
        _method: 'PUT',
        status: 'paid',
        method: method,
        paid_at: new Date().toISOString()
      };

      var payDateInput = document.getElementById('invPaymentDateInput');
      if (payDateInput && payDateInput.value) {
        var pDateVal = payDateInput.value;
        payload.paid_at = pDateVal + 'T12:00:00';
        var dParts = pDateVal.split('-');
        var dObj = new Date(parseInt(dParts[0], 10), parseInt(dParts[1], 10) - 1, parseInt(dParts[2], 10));
        if (!isNaN(dObj.getTime())) {
          payload.date = dObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        }
      }
      
      if (method === 'upi_cash') {
        var sc = Number(document.getElementById('splitCashInput').value) || 0;
        var su = Number(document.getElementById('splitUpiInput').value) || 0;
        if (Math.abs(round2(sc + su) - getInvoiceEffectiveTotal(inv)) > 0.005) {
          var splitErrEl = document.getElementById('splitErrorMsg');
          if (splitErrEl) {
            splitErrEl.textContent = 'Total does not match the invoice amount.';
            splitErrEl.style.display = 'block';
          }
          return;
        }
        payload.split_cash = sc;
        payload.split_upi = su;
      }

      try {
        var res = await fetch('/api/invoices/' + inv.id, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          window.SW.showToast('Invoice marked as Paid via ' + method.toUpperCase());
          await loadInvoices();
          selectInvoice(inv.id);
        } else {
          var err = await res.json();
          alert('Error: ' + (err.message || 'Could not update invoice.'));
        }
      } catch (err) {
        console.error(err);
        alert('A connection error occurred.');
      }
    });
  }

  var multiPayListEl = document.getElementById('clientMultiPayList');
  if (multiPayListEl) {
    multiPayListEl.addEventListener('click', function (e) {
      var item = e.target.closest('.inv-multi-pay-item');
      if (!item) return;
      var targetId = item.getAttribute('data-inv-id');
      if (targetId && targetId !== selectedId) {
        selectInvoice(targetId);
      }
    });
  }

  var payAllPendingBtn = document.getElementById('payAllPendingBtn');
  if (payAllPendingBtn) {
    payAllPendingBtn.addEventListener('click', async function () {
      var inv = findInvoice(selectedId);
      if (!inv) return;
      var clientPending = getClientPendingInvoices(inv);
      if (clientPending.length < 2) {
        if (markAsPaidBtn) markAsPaidBtn.click();
        return;
      }

      var method = document.getElementById('payMethodSelect').value;
      var combinedTotal = round2(clientPending.reduce(function (sum, c) {
        return sum + getInvoiceEffectiveTotal(c);
      }, 0));

      var payload = {
        invoice_ids: clientPending.map(function (c) { return c.id; }),
        method: method
      };

      var payDateInput = document.getElementById('invPaymentDateInput');
      if (payDateInput && payDateInput.value) {
        var pDateVal = payDateInput.value;
        payload.paid_at = pDateVal + 'T12:00:00';
        var dParts = pDateVal.split('-');
        var dObj = new Date(parseInt(dParts[0], 10), parseInt(dParts[1], 10) - 1, parseInt(dParts[2], 10));
        if (!isNaN(dObj.getTime())) {
          payload.date = dObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        }
      }

      var splitErrEl = document.getElementById('splitErrorMsg');
      if (splitErrEl) splitErrEl.style.display = 'none';

      if (method === 'upi_cash') {
        var sc = Number(document.getElementById('splitCashInput').value) || 0;
        var su = Number(document.getElementById('splitUpiInput').value) || 0;
        if (Math.abs(round2(sc + su) - combinedTotal) > 0.05) {
          if (splitErrEl) {
            splitErrEl.textContent = 'Cash + UPI must equal the combined total (' + formatMoney(combinedTotal) + ').';
            splitErrEl.style.display = 'block';
          }
          return;
        }
        payload.split_cash = sc;
        payload.split_upi = su;
      }

      var methodLabel = METHOD_LABEL[method] || method.toUpperCase();
      var okPayAll = await window.SW.confirm({
        title: 'Mark all as Paid?',
        message: 'All pending invoices for ' + (inv.customer || 'this client') + ' will be marked as paid.',
        details: [['Invoices', clientPending.length + ' pending'], ['Payment method', methodLabel], ['Total amount', formatMoney(combinedTotal)]],
        confirmText: 'Mark as Paid'
      });
      if (!okPayAll) return;

      payAllPendingBtn.disabled = true;
      try {
        var res = await fetch('/api/invoices/pay-bulk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          var resData = await res.json().catch(function () { return {}; });
          window.SW.showToast('All ' + clientPending.length + ' pending invoices marked as Paid via ' + methodLabel);
          await loadInvoices();
          selectInvoice(inv.id);
          if (resData && resData.receipt_ref) {
            openPaymentReceiptModal({
              ref: resData.receipt_ref,
              number: resData.receipt_number || '1',
              total: resData.total != null ? resData.total : combinedTotal,
              count: resData.count || clientPending.length,
              customer: inv.customer,
              phone: inv.phone,
              methodLabel: methodLabel
            });
          }
        } else {
          var err = await res.json().catch(function () { return {}; });
          alert('Error: ' + (err.message || 'Could not update pending invoices.'));
        }
      } catch (err) {
        console.error(err);
        alert('A connection error occurred.');
      } finally {
        payAllPendingBtn.disabled = false;
      }
    });
  }

  var activeReceiptInfo = null;
  function openPaymentReceiptModal(info) {
    activeReceiptInfo = info;
    var noEl = document.getElementById('prmReceiptNo');
    var amtEl = document.getElementById('prmTotalAmount');
    var metaEl = document.getElementById('prmMetaText');
    if (noEl) noEl.textContent = 'Receipt #' + info.number;
    if (amtEl) amtEl.textContent = formatMoney(info.total);
    if (metaEl) metaEl.textContent = (info.customer || 'Client') + ' · ' + info.count + ' invoices settled via ' + (info.methodLabel || 'Payment');
    if (window.SW && window.SW.openModal) window.SW.openModal('paymentReceiptModal');
  }

  var prmPdfBtn = document.getElementById('prmPdfBtn');
  if (prmPdfBtn) {
    prmPdfBtn.addEventListener('click', function () {
      if (!activeReceiptInfo || !activeReceiptInfo.ref) return;
      window.open('/receipt/' + encodeURIComponent(activeReceiptInfo.ref) + '?print=1', '_blank');
    });
  }
  var prmWhatsappBtn = document.getElementById('prmWhatsappBtn');
  if (prmWhatsappBtn) {
    prmWhatsappBtn.addEventListener('click', function () {
      if (!activeReceiptInfo || !activeReceiptInfo.ref) return;
      sendReceiptOnWhatsApp(activeReceiptInfo.ref, activeReceiptInfo.number, activeReceiptInfo.customer, activeReceiptInfo.phone, activeReceiptInfo.total, activeReceiptInfo.count);
    });
  }

  var receiptPdfBtn = document.getElementById('receiptPdfBtn');
  if (receiptPdfBtn) {
    receiptPdfBtn.addEventListener('click', function () {
      var box = document.getElementById('paidReceiptContainer');
      var ref = box ? box.dataset.receiptRef : '';
      if (!ref) return;
      window.open('/receipt/' + encodeURIComponent(ref) + '?print=1', '_blank');
    });
  }
  var receiptWhatsappBtn = document.getElementById('receiptWhatsappBtn');
  if (receiptWhatsappBtn) {
    receiptWhatsappBtn.addEventListener('click', function () {
      var inv = findInvoice(selectedId);
      var box = document.getElementById('paidReceiptContainer');
      var ref = box ? box.dataset.receiptRef : '';
      if (!inv || !ref) return;
      sendReceiptOnWhatsApp(
        ref,
        box.dataset.receiptNumber || '1',
        inv.customer,
        inv.phone,
        Number(box.dataset.receiptTotal) || getInvoiceEffectiveTotal(inv),
        Number(box.dataset.receiptCount) || 1
      );
    });
  }

  var revertToPendingBtn = document.getElementById('revertToPendingBtn');
  if (revertToPendingBtn) {
    revertToPendingBtn.addEventListener('click', async function () {
      if (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager') return;
      var inv = findInvoice(selectedId);
      if (!inv) return;
      var okRevert = await window.SW.confirm({
        title: 'Revert to Pending?',
        message: 'Invoice ' + (inv.invoice_number || inv.id) + ' will go back to Pending status.',
        confirmText: 'Revert',
        tone: 'danger'
      });
      if (!okRevert) return;
      try {
        var res = await fetch('/api/invoices/' + inv.id, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            _method: 'PUT',
            status: 'pending',
            payment_status: 'pending'
          })
        });
        if (res.ok) {
          window.SW.showToast('Invoice reverted to Pending');
          await loadInvoices();
          selectInvoice(inv.id);
        } else {
          var err = await res.json().catch(function () { return {}; });
          alert('Error: ' + (err.message || 'Could not revert invoice.'));
        }
      } catch (err) {
        console.error(err);
        alert('A connection error occurred.');
      }
    });
  }

  async function populateServices() {
    var dropdown = document.getElementById('invServiceName');
    if (!dropdown) return;
    try {
      var services = await ensureServicesLoaded();
      dropdown.innerHTML = '<option value="">Select a service</option>';
      services.forEach(function (s) {
        var opt = document.createElement('option');
        opt.value = s.name;
        opt.textContent = s.name + ' (₹' + s.price + ')';
        dropdown.appendChild(opt);
      });
    } catch (e) {
      console.error(e);
    }
  }

  async function populateBranches(selectedId) {
    var dropdown = document.getElementById('invBranch');
    if (!dropdown) return;
    try {
      var res = await fetch('/api/global?t=' + new Date().getTime());
      if (!res.ok) return;
      var data = await res.json();
      var branches = data.branches || [];
      BRANCHES = branches;
      dropdown.innerHTML = '<option value="">Select branch</option>';
      branches.forEach(function (branch, index) {
        var opt = document.createElement('option');
        opt.value = branch.id;
        opt.textContent = (branch.code ? branch.code + ' · ' : '') + branch.name + (branch.location ? ' · ' + branch.location : '');
        if ((selectedId && String(selectedId) === String(branch.id)) || (!selectedId && index === 0)) {
          opt.selected = true;
        }
        dropdown.appendChild(opt);
      });
    } catch (e) {
      console.error(e);
    }
  }

  var gstToggleEl = document.getElementById('invGstToggle');
  var taxRateInputEl = document.getElementById('invTaxRate');
  if (gstToggleEl && taxRateInputEl) {
    gstToggleEl.addEventListener('change', function () {
      if (this.checked) {
        taxRateInputEl.value = '18';
        taxRateInputEl.disabled = false;
      } else {
        taxRateInputEl.value = '0';
        taxRateInputEl.disabled = true;
      }
    });
  }

  function csvField(value) {
    var str = String(value == null ? '' : value);
    return /[",\r\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
  }

  if (exportBtn) {
    exportBtn.addEventListener('click', function () {
      var filtered = getFiltered();
      var lines = ['Invoice,Customer,Phone,Service,Amount,Method,Status,Date'];
      filtered.forEach(function (inv) {
        lines.push([
          csvField(inv.id),
          csvField(inv.customer),
          csvField(inv.phone),
          csvField(inv.service),
          csvField(inv.amount),
          csvField(inv.status === 'pending' ? '' : METHOD_LABEL[inv.method] || inv.method),
          csvField(inv.status),
          csvField(inv.date)
        ].join(','));
      });

      var blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'invoices-' + new Date().toLocaleDateString('en-CA') + '.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      if (window.SW) window.SW.showToast('Invoices exported');
    });
  }

  if (createBtn) {
    createBtn.addEventListener('click', async function () {
      await populateBranches();
      await populateServices();
      var taxRate = document.getElementById('invTaxRate');
      var gstToggle = document.getElementById('invGstToggle');
      if (gstToggle) gstToggle.checked = false;
      if (taxRate) {
        taxRate.value = '0';
        taxRate.disabled = true;
      }
      var discount = document.getElementById('invDiscount');
      if (discount && !discount.value) discount.value = '0';
      var dueAt = document.getElementById('invDueAt');
      if (dueAt && !dueAt.value) dueAt.value = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      window.SW.openModal('invoiceModal');
    });
  }

  if (form) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var customer = document.getElementById('invCustomer').value.trim();
      var phone = document.getElementById('invPhone').value.trim() || 'Not provided';
      var service = document.getElementById('invServiceName').value;
      var subtotal = Number(document.getElementById('invAmount').value) || 0;
      var branchId = document.getElementById('invBranch') ? document.getElementById('invBranch').value : '';
      var gstToggle = document.getElementById('invGstToggle');
      var isGstEnabled = gstToggle ? gstToggle.checked : true;
      var taxRate = isGstEnabled ? (Number(document.getElementById('invTaxRate').value) || 0) : 0;
      var discountAmount = Number(document.getElementById('invDiscount').value) || 0;
      var dueAt = document.getElementById('invDueAt').value || null;
      var method = document.getElementById('invMethod').value;
      var status = method === 'pending' ? 'pending' : 'paid';

      try {
        var res = await fetch('/api/invoices', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            customer: customer,
            phone: phone,
            service: service,
            subtotal: subtotal,
            tax_rate: taxRate,
            discount_amount: discountAmount,
            branch_id: branchId || null,
            due_at: dueAt,
            method: method,
            status: status
          })
        });

        if (res.ok) {
          var newInv = await res.json();
          if (filterSelect) filterSelect.value = 'all';
          if (customRangeChip) customRangeChip.classList.remove('active');
          if (invDateRangeMenu) invDateRangeMenu.classList.remove('open');
          activeFilter = 'all';
          if (searchInput) searchInput.value = '';
          currentPage = 1;

          await loadInvoices();
          selectInvoice(newInv.id);

          window.SW.closeModal('invoiceModal');
          window.SW.showToast('Invoice created: ' + newInv.id);
          form.reset();
        } else {
          var err = await res.json();
          alert('Error: ' + (err.message || 'Could not create invoice.'));
        }
      } catch (err) {
        console.error(err);
        alert('A connection error occurred.');
      }
    });
  }

  async function loadInvoices() {
    try {
      await Promise.all([ensureSettingsLoaded(), ensureServicesLoaded()]);
      var res = await fetch('/api/invoices?t=' + new Date().getTime());
      if (res.ok) {
        INVOICES = await res.json();
        var focusId = localStorage.getItem('sw_focus_invoice');
        if (focusId && INVOICES.some(function (i) { return i.id === focusId; })) {
          selectedId = focusId;
          localStorage.removeItem('sw_focus_invoice');
        }
        renderTable();
        if (INVOICES.length > 0) {
          var exists = INVOICES.some(function (i) { return i.id === selectedId; });
          if (!exists) {
            selectedId = INVOICES[0].id;
          }
          if (selectedId) {
            selectInvoice(selectedId);
          }
        } else {
          clearPreview();
        }
      }
    } catch (err) {
      console.error('Failed to load invoices:', err);
    }
  }
  
  var AVAILABLE_PRODUCTS = [];
  var editInvoiceItems = [];

  async function loadAvailableProducts(force) {
    if (!force && AVAILABLE_PRODUCTS.length) return AVAILABLE_PRODUCTS;
    try {
      var res = await fetch('/api/products?t=' + new Date().getTime());
      if (res.ok) {
        AVAILABLE_PRODUCTS = await res.json();
      }
    } catch (e) {
      console.error('Could not load products:', e);
    }
    return AVAILABLE_PRODUCTS;
  }

  function updateEditItemsSummary() {
    var countLabel = document.getElementById('editItemsCountLabel');
    var totalVal = document.getElementById('editItemTotalCalc');
    var totalRow = document.getElementById('editItemTotalRow');
    var emptyPlaceholder = document.getElementById('editInvoiceNoItems');

    var total = 0;
    for (var i = 0; i < editInvoiceItems.length; i++) {
      var item = editInvoiceItems[i];
      var p = Number(item.price) || 0;
      var q = Number(item.quantity) || 1;
      total += (p * q);
    }

    if (emptyPlaceholder) {
      emptyPlaceholder.style.display = editInvoiceItems.length === 0 ? 'block' : 'none';
    }
    if (totalRow) {
      totalRow.style.display = editInvoiceItems.length > 0 ? 'flex' : 'none';
    }
    if (countLabel) {
      countLabel.textContent = 'Total Additional Products (' + editInvoiceItems.length + '):';
    }
    if (totalVal) {
      totalVal.textContent = formatMoney(total);
    }
  }

  function renderEditInvoiceItems() {
    var container = document.getElementById('editInvoiceItemsContainer');
    if (!container) return;

    if (editInvoiceItems.length === 0) {
      container.innerHTML = '';
      updateEditItemsSummary();
      return;
    }

    container.innerHTML = editInvoiceItems.map(function (item, idx) {
      var price = item.price != null ? Number(item.price) : 0;
      var qty = item.quantity != null ? Number(item.quantity) : 1;
      var itemTotal = price * qty;
      var badge = item.product_id
        ? '<span style="font-size:11px; padding:2px 8px; border-radius:4px; background:#eff6ff; color:#2563eb; font-weight:600; white-space:nowrap;">Uploaded Product' + (item.unit ? ' (' + escapeHtml(item.unit) + ')' : '') + '</span>'
        : '<span style="font-size:11px; padding:2px 8px; border-radius:4px; background:#f1f5f9; color:#475569; font-weight:600; white-space:nowrap;">Custom Item</span>';

      return '<div class="edit-item-row" data-idx="' + idx + '" style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; box-shadow:0 1px 2px rgba(0,0,0,0.03);">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">' +
          '<div style="flex:1; display:flex; align-items:center; gap:8px; min-width:0;">' +
            '<input type="text" class="edit-item-name" data-idx="' + idx + '" value="' + escapeHtml(item.name || '') + '" placeholder="Item name" style="flex:1; height:34px; padding:0 10px; font-size:13px; font-weight:600; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">' +
            badge +
          '</div>' +
          '<button type="button" class="btn-remove-invoice-item" data-idx="' + idx + '" title="Remove product" style="color:#ef4444; width:30px; height:30px; border-radius:6px; background:#fee2e2; border:none; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>' +
          '</button>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; align-items:center;">' +
          '<div>' +
            '<label style="font-size:11px; color:#64748b; margin-bottom:3px; display:block;">Qty' + (item.unit ? ' (' + escapeHtml(item.unit) + ')' : '') + '</label>' +
            '<input type="number" class="edit-item-qty" data-idx="' + idx + '" min="1" step="1" value="' + qty + '" style="width:100%; height:32px; padding:0 8px; font-size:12.5px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">' +
          '</div>' +
          '<div>' +
            '<label style="font-size:11px; color:#64748b; margin-bottom:3px; display:block;">Unit Price (₹)</label>' +
            '<input type="number" class="edit-item-price" data-idx="' + idx + '" min="0" step="any" value="' + price + '" style="width:100%; height:32px; padding:0 8px; font-size:12.5px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">' +
          '</div>' +
          '<div>' +
            '<label style="font-size:11px; color:#64748b; margin-bottom:3px; display:block;">Subtotal</label>' +
            '<div class="edit-item-subtotal mono" data-idx="' + idx + '" style="height:32px; display:flex; align-items:center; font-size:13px; font-weight:700; color:#0f172a;">' +
              formatMoney(itemTotal) +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    updateEditItemsSummary();
  }

  var editInvoiceItemsContainer = document.getElementById('editInvoiceItemsContainer');
  if (editInvoiceItemsContainer) {
    editInvoiceItemsContainer.addEventListener('click', function (e) {
      var removeBtn = e.target.closest('.btn-remove-invoice-item');
      if (removeBtn) {
        var idx = parseInt(removeBtn.getAttribute('data-idx'));
        if (!isNaN(idx) && editInvoiceItems[idx] !== undefined) {
          editInvoiceItems.splice(idx, 1);
          renderEditInvoiceItems();
        }
      }
    });

    editInvoiceItemsContainer.addEventListener('input', function (e) {
      var target = e.target;
      var idx = parseInt(target.getAttribute('data-idx'));
      if (isNaN(idx) || !editInvoiceItems[idx]) return;

      if (target.classList.contains('edit-item-name')) {
        editInvoiceItems[idx].name = target.value;
      } else if (target.classList.contains('edit-item-qty')) {
        var q = Math.max(1, Number(target.value) || 1);
        editInvoiceItems[idx].quantity = q;
        var p = Number(editInvoiceItems[idx].price) || 0;
        var subtotalEl = editInvoiceItemsContainer.querySelector('.edit-item-subtotal[data-idx="' + idx + '"]');
        if (subtotalEl) subtotalEl.textContent = formatMoney(q * p);
        updateEditItemsSummary();
      } else if (target.classList.contains('edit-item-price')) {
        var pr = Math.max(0, Number(target.value) || 0);
        editInvoiceItems[idx].price = pr;
        var qVal = Number(editInvoiceItems[idx].quantity) || 1;
        var subtotalEl = editInvoiceItemsContainer.querySelector('.edit-item-subtotal[data-idx="' + idx + '"]');
        if (subtotalEl) subtotalEl.textContent = formatMoney(qVal * pr);
        updateEditItemsSummary();
      }
    });
  }

  async function populateProductSelectDropdown() {
    var select = document.getElementById('editProductSelect');
    if (!select) return;
    await loadAvailableProducts(true);
    select.innerHTML = '<option value="">-- Choose an uploaded product to add --</option>' +
      AVAILABLE_PRODUCTS.map(function (p) {
        var price = p.unit_cost != null ? p.unit_cost : 0;
        var stockStr = p.stock != null ? (' • Stock: ' + p.stock + (p.unit ? ' ' + p.unit : ' pcs')) : '';
        return '<option value="' + p.id + '">' +
          escapeHtml(p.name) + ' (₹' + Number(price).toLocaleString('en-IN') + stockStr + ')' +
          '</option>';
      }).join('');
  }

  var editProductSelectEl = document.getElementById('editProductSelect');
  if (editProductSelectEl) {
    editProductSelectEl.addEventListener('change', function () {
      var prodId = parseInt(this.value);
      if (!prodId) return;
      var prod = AVAILABLE_PRODUCTS.filter(function (p) { return p.id === prodId; })[0];
      if (prod) {
        var existing = editInvoiceItems.filter(function (it) { return it.product_id === prod.id; })[0];
        if (existing) {
          existing.quantity = (Number(existing.quantity) || 1) + 1;
        } else {
          editInvoiceItems.push({
            product_id: prod.id,
            name: prod.name,
            price: prod.unit_cost != null ? prod.unit_cost : 0,
            quantity: 1,
            hsn_sac: prod.hsn_sac || prod.hsn_code || prod.hsn || '',
            unit: prod.unit || 'pcs'
          });
        }
        renderEditInvoiceItems();
      }
      this.value = '';
    });
  }

  var editAddCustomItemBtn = document.getElementById('editAddCustomItemBtn');
  if (editAddCustomItemBtn) {
    editAddCustomItemBtn.addEventListener('click', function () {
      editInvoiceItems.push({
        product_id: null,
        name: '',
        price: 0,
        quantity: 1,
        hsn_sac: '',
        unit: 'pcs'
      });
      renderEditInvoiceItems();
      var inputs = document.querySelectorAll('.edit-item-name');
      if (inputs.length) {
        inputs[inputs.length - 1].focus();
      }
    });
  }

  var editInvoiceBtn = document.getElementById('previewEditBtn');
  var editInvoiceForm = document.getElementById('editInvoiceForm');
  var editInvoiceStatusSelect = document.getElementById('editInvoiceStatus');
  var editInvoiceMethodSelect = document.getElementById('editInvoiceMethod');

  function updateEditInvoiceVisibility() {
    var statusEl = document.getElementById('editInvoiceStatus');
    var methodEl = document.getElementById('editInvoiceMethod');
    var pSec = document.getElementById('editInvoicePaymentSection');
    var sSec = document.getElementById('editInvoiceSplitSection');
    var isPaid = statusEl && statusEl.value === 'paid';
    if (pSec) {
      pSec.style.display = isPaid ? 'block' : 'none';
    }
    if (sSec) {
      sSec.style.display = (isPaid && methodEl && methodEl.value === 'upi_cash') ? 'grid' : 'none';
    }
  }

  if (editInvoiceStatusSelect) {
    editInvoiceStatusSelect.addEventListener('change', updateEditInvoiceVisibility);
  }
  if (editInvoiceMethodSelect) {
    editInvoiceMethodSelect.addEventListener('change', updateEditInvoiceVisibility);
  }
  
  if (editInvoiceBtn) {
    editInvoiceBtn.addEventListener('click', async function () {
      if (window.AUTH_USER_ROLE === 'manager' || localStorage.getItem('sw_user_role') === 'manager') return;
      var inv = findInvoice(selectedId);
      if (!inv) return;
      document.getElementById('editInvoiceId').value = inv.id;
      document.getElementById('editInvoiceDate').value = inv.date || '';

      var statusEl = document.getElementById('editInvoiceStatus');
      if (statusEl) statusEl.value = inv.status || 'pending';

      var subtotalEl = document.getElementById('editInvoiceSubtotal');
      if (subtotalEl) {
        subtotalEl.value = (inv.subtotal != null ? inv.subtotal : (inv.amount != null ? inv.amount : ''));
      }

      var discountEl = document.getElementById('editInvoiceDiscount');
      if (discountEl) {
        discountEl.value = (inv.discount_amount != null ? inv.discount_amount : 0);
      }

      var notesEl = document.getElementById('editInvoiceNotes');
      if (notesEl) notesEl.value = inv.notes || '';

      var methodEl = document.getElementById('editInvoiceMethod');
      if (methodEl) {
        methodEl.value = (inv.method && inv.method !== 'pending') ? inv.method : 'cash';
      }

      var paidAtEl = document.getElementById('editInvoicePaidAt');
      if (paidAtEl) {
        var pDateVal = '';
        if (inv.paid_at) {
          pDateVal = String(inv.paid_at).slice(0, 10);
        } else if (inv.created_at) {
          pDateVal = String(inv.created_at).slice(0, 10);
        } else {
          pDateVal = new Date().toISOString().slice(0, 10);
        }
        paidAtEl.value = pDateVal;
      }

      var splitCashEl = document.getElementById('editInvoiceSplitCash');
      if (splitCashEl) splitCashEl.value = (inv.split_cash != null ? inv.split_cash : '');

      var splitUpiEl = document.getElementById('editInvoiceSplitUpi');
      if (splitUpiEl) splitUpiEl.value = (inv.split_upi != null ? inv.split_upi : '');

      updateEditInvoiceVisibility();

      if (inv.items && Array.isArray(inv.items) && inv.items.length > 0) {
        editInvoiceItems = inv.items.map(function (it) {
          return {
            product_id: it.product_id ? parseInt(it.product_id) : null,
            name: it.name || '',
            price: it.price != null ? Number(it.price) : 0,
            quantity: it.quantity != null ? Number(it.quantity) : 1,
            hsn_sac: it.hsn_sac || it.hsn_code || '',
            unit: it.unit || 'pcs'
          };
        });
      } else if (inv.item_name) {
        editInvoiceItems = [{
          product_id: inv.product_id ? parseInt(inv.product_id) : null,
          name: inv.item_name,
          price: inv.item_price != null ? Number(inv.item_price) : 0,
          quantity: inv.item_quantity != null ? Number(inv.item_quantity) : 1,
          hsn_sac: '',
          unit: 'pcs'
        }];
      } else {
        editInvoiceItems = [];
      }

      await populateProductSelectDropdown();
      renderEditInvoiceItems();
      window.SW.openModal('editInvoiceModal');
    });
  }

  if (editInvoiceForm) {
    editInvoiceForm.addEventListener('submit', async function (evt) {
      evt.preventDefault();
      var id = document.getElementById('editInvoiceId').value;
      if (!id) return;
      var dateVal = document.getElementById('editInvoiceDate').value.trim();
      var statusEl = document.getElementById('editInvoiceStatus');
      var statusVal = statusEl ? statusEl.value : 'pending';
      var subtotalEl = document.getElementById('editInvoiceSubtotal');
      var subtotalVal = subtotalEl && subtotalEl.value !== '' ? parseFloat(subtotalEl.value) : null;
      var discountEl = document.getElementById('editInvoiceDiscount');
      var discountVal = discountEl && discountEl.value !== '' ? parseFloat(discountEl.value) : 0;

      var validItems = editInvoiceItems.filter(function (it) {
        return (it.name && it.name.trim().length > 0) || (Number(it.price) > 0);
      }).map(function (it) {
        var pId = it.product_id ? parseInt(it.product_id) : null;
        if (!pId && it.name && AVAILABLE_PRODUCTS.length) {
          var matched = AVAILABLE_PRODUCTS.filter(function (p) {
            return p.name && p.name.trim().toLowerCase() === it.name.trim().toLowerCase();
          })[0];
          if (matched) {
            pId = matched.id;
            if (!it.hsn_sac) it.hsn_sac = matched.hsn_sac || matched.hsn_code || '';
            if (!it.unit) it.unit = matched.unit || 'pcs';
          }
        }
        return {
          product_id: pId,
          name: (it.name || '').trim(),
          price: Math.max(0, Number(it.price) || 0),
          quantity: Math.max(1, Number(it.quantity) || 1),
          hsn_sac: it.hsn_sac || null,
          unit: it.unit || null
        };
      });

      var payload = {
        status: statusVal,
        payment_status: statusVal,
        items: validItems
      };
      var notesInputEl = document.getElementById('editInvoiceNotes');
      if (notesInputEl) payload.notes = notesInputEl.value.trim();
      if (dateVal) payload.date = dateVal;
      if (subtotalVal !== null && !isNaN(subtotalVal) && subtotalVal >= 0) {
        payload.subtotal = subtotalVal;
      }
      if (!isNaN(discountVal) && discountVal >= 0) {
        payload.discount_amount = discountVal;
      }

      if (statusVal === 'paid') {
        var methodEl = document.getElementById('editInvoiceMethod');
        var methodVal = methodEl ? methodEl.value : 'cash';
        payload.method = methodVal;
        var paidAtEl = document.getElementById('editInvoicePaidAt');
        var paidAtVal = paidAtEl ? paidAtEl.value : '';
        if (paidAtVal) {
          payload.paid_at = paidAtVal + 'T12:00:00';
          var dParts = paidAtVal.split('-');
          var dObj = new Date(parseInt(dParts[0], 10), parseInt(dParts[1], 10) - 1, parseInt(dParts[2], 10));
          if (!isNaN(dObj.getTime())) {
            payload.date = dObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
          }
        }
        if (methodVal === 'upi_cash') {
          payload.split_cash = Number(document.getElementById('editInvoiceSplitCash').value) || 0;
          payload.split_upi = Number(document.getElementById('editInvoiceSplitUpi').value) || 0;
        }
      } else {
        payload.method = 'pending';
        payload.paid_at = null;
        payload.split_cash = null;
        payload.split_upi = null;
      }

      if (validItems.length === 0) {
        payload.item_name = null;
        payload.item_price = 0;
        payload.item_quantity = 1;
        payload.product_id = null;
      } else if (validItems.length === 1) {
        payload.item_name = validItems[0].name;
        payload.item_price = validItems[0].price;
        payload.item_quantity = validItems[0].quantity;
        payload.product_id = validItems[0].product_id || null;
      } else {
        payload.item_name = validItems.map(function (it) { return it.name; }).join(', ');
        payload.item_quantity = validItems.length;
        payload.item_price = validItems.reduce(function (sum, it) { return sum + (it.price * it.quantity); }, 0);
        payload.product_id = null;
      }

      payload._method = 'PUT';
      try {
        var res = await fetch('/api/invoices/' + id, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          window.SW.closeModal('editInvoiceModal');
          window.SW.showToast('Invoice updated');
          await loadInvoices();
          selectInvoice(id);
        } else {
          var errData = await res.json().catch(function () { return {}; });
          alert('Failed to update invoice: ' + (errData.message || 'Unknown error'));
        }
      } catch (err) { console.error(err); }
    });
  }
  function syncMultiPayMethod() {
    var sel = document.getElementById('payMethodSelect');
    var out = document.getElementById('clientMultiPayMethod');
    if (!sel || !out) return;
    var opt = sel.options[sel.selectedIndex];
    out.textContent = opt ? opt.text : (sel.value || 'Cash');
  }
  var payMethodSelEl = document.getElementById('payMethodSelect');
  if (payMethodSelEl) payMethodSelEl.addEventListener('change', syncMultiPayMethod);
  loadInvoices();
})();
