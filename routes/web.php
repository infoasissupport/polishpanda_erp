<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CarwashApiController;
use App\Support\InvoiceCalculator;
use Illuminate\Support\Facades\Route;

Route::middleware('auth')->group(function () {
Route::get('/', function () {
   return view('dashboard');
});
});
// Guest Web Views
Route::get('/login', function () {
    return view('login');
})->name('login');

Route::get('/sign-up', function () {
    return view('sign-up');
});

// Authenticated Web Views (protected by auth middleware)
Route::middleware('auth')->group(function () {
    Route::get('/dashboard', function () {
        return view('dashboard');
    });
    Route::get('/bookings', function () {
        return view('bookings');
    });
    Route::get('/crm', function () {
        return view('crm');
    });
    Route::get('/leads', function () {
        return view('leads');
    });
    Route::get('/staff', function () {
        return view('staff');
    });
    Route::get('/staff/{id}/salary-slip', [CarwashApiController::class, 'salarySlip']);
    Route::get('/inventory', function () {
        return view('inventory');
    });
    Route::get('/jobcards', function () {
        return view('jobcards');
    });
    Route::get('/payments', function () {
        return view('payments');
    });
    Route::get('/vehicles', function () {
        return redirect('/crm');
    });
    Route::get('/services', function () {
        return view('services');
    });
    Route::get('/products', function () {
        return view('products');
    });
    Route::get('/queue', function () {
        return view('queue');
    });
    Route::get('/display', function () {
        return view('display');
    });
    Route::get('/branches', function () {
        return view('branches');
    });
    Route::get('/settings', function () {
        return view('settings');
    });
    Route::get('/reports', function () {
        return view('reports');
    });
    Route::get('/expenses', function () {
        return view('expenses');
    });
    
    // Manager Portal
    Route::get('/manager', function () {
        return view('manager');
    });
});

// API Routes
Route::prefix('api')->group(function () {
    // Auth routes
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    // SaaS features routes
    Route::get('/global', [CarwashApiController::class, 'getGlobalData']);
    Route::post('/branches', [CarwashApiController::class, 'createBranch']);
    Route::get('/branches', [CarwashApiController::class, 'getBranches']);
    Route::put('/branches/{id}', [CarwashApiController::class, 'updateBranch']);
    Route::delete('/branches/{id}', [CarwashApiController::class, 'deleteBranch']);
    Route::get('/dashboard/stats', [CarwashApiController::class, 'getDashboardStats']);
    Route::get('/reports/data', [CarwashApiController::class, 'getReportsData']);
    Route::get('/bookings', [CarwashApiController::class, 'getBookings']);
    Route::post('/bookings', [CarwashApiController::class, 'createBooking']);
    Route::put('/bookings/{id}', [CarwashApiController::class, 'updateBooking']);
    Route::delete('/bookings/{id}', [CarwashApiController::class, 'deleteBooking']);
    Route::get('/customers', [CarwashApiController::class, 'getCustomers']);
    Route::post('/customers', [CarwashApiController::class, 'createCustomer']);
    Route::put('/customers/{id}', [CarwashApiController::class, 'updateCustomer']);
    Route::delete('/customers/{id}', [CarwashApiController::class, 'deleteCustomer']);

    Route::get('/leads', [CarwashApiController::class, 'getLeads']);
    Route::get('/leads/follow-ups', [CarwashApiController::class, 'getLeadFollowUpsOverview']);
    Route::post('/leads/{id}/follow-ups/complete', [CarwashApiController::class, 'completeLeadFollowUp']);
    Route::post('/leads', [CarwashApiController::class, 'createLead']);
    Route::put('/leads/{id}', [CarwashApiController::class, 'updateLead']);
    Route::delete('/leads/{id}', [CarwashApiController::class, 'deleteLead']);
    Route::post('/leads/{id}/convert', [CarwashApiController::class, 'convertLead']);
    Route::get('/leads/{id}/follow-ups', [CarwashApiController::class, 'getLeadFollowUps']);
    Route::post('/leads/{id}/follow-ups', [CarwashApiController::class, 'addLeadFollowUp']);

    Route::get('/vehicles', [CarwashApiController::class, 'getVehicles']);
    Route::put('/vehicles/{id}', [CarwashApiController::class, 'updateVehicle']);
    Route::delete('/vehicles/{id}', [CarwashApiController::class, 'deleteVehicle']);
    Route::get('/services', [CarwashApiController::class, 'getServices']);
    Route::get('/loyalty', [CarwashApiController::class, 'getLoyalty']);

    Route::post('/services', [CarwashApiController::class, 'createService']);
    Route::put('/services/{id}', [CarwashApiController::class, 'updateService']);
    Route::delete('/services/{id}', [CarwashApiController::class, 'deleteService']);

    Route::get('/staff', [CarwashApiController::class, 'getStaff']);
    Route::post('/staff', [CarwashApiController::class, 'createStaff']);
    Route::put('/staff/{id}', [CarwashApiController::class, 'updateStaff']);
    Route::post('/staff/attendance/bulk', [CarwashApiController::class, 'bulkUpdateAttendance']);
    Route::get('/staff/{id}/attendance', [CarwashApiController::class, 'getStaffMonthlyAttendance']);
    Route::get('/staff/{id}/salary', [CarwashApiController::class, 'getStaffSalary']);
    Route::post('/staff/{id}/photo', [CarwashApiController::class, 'uploadStaffPhoto']);
    Route::post('/staff/{id}/document', [CarwashApiController::class, 'uploadStaffDocument']);
    Route::delete('/staff/{id}', [CarwashApiController::class, 'deleteStaff']);

    Route::get('/managers', [CarwashApiController::class, 'getManagers']);
    Route::post('/managers', [CarwashApiController::class, 'createManager']);
    Route::put('/managers/{id}', [CarwashApiController::class, 'updateManager']);
    Route::delete('/managers/{id}', [CarwashApiController::class, 'deleteManager']);

    Route::get('/inventory', [CarwashApiController::class, 'getInventory']);
    Route::post('/inventory', [CarwashApiController::class, 'createInventory']);
    Route::put('/inventory/{id}', [CarwashApiController::class, 'updateInventory']);
    Route::delete('/inventory/{id}', [CarwashApiController::class, 'deleteInventory']);

    Route::get('/products', [CarwashApiController::class, 'getInventory']);
    Route::post('/products', [CarwashApiController::class, 'createInventory']);
    Route::put('/products/{id}', [CarwashApiController::class, 'updateInventory']);
    Route::delete('/products/{id}', [CarwashApiController::class, 'deleteInventory']);

    Route::get('/bays', [CarwashApiController::class, 'getBays']);
    Route::post('/bays', [CarwashApiController::class, 'createBay']);
    Route::delete('/bays/{id}', [CarwashApiController::class, 'deleteBay']);

    Route::get('/jobcards', [CarwashApiController::class, 'getJobCards']);
    Route::post('/jobcards', [CarwashApiController::class, 'createJobCard']);
    Route::put('/jobcards/{id}', [CarwashApiController::class, 'updateJobCard']);
    Route::post('/jobcards/{id}/photos', [CarwashApiController::class, 'uploadJobCardPhoto']);
    Route::delete('/jobcards/{id}/photos', [CarwashApiController::class, 'deleteJobCardPhoto']);

    Route::get('/invoices', [CarwashApiController::class, 'getInvoices']);
    Route::post('/invoices', [CarwashApiController::class, 'createInvoice']);
    Route::post('/invoices/pay-bulk', [CarwashApiController::class, 'payBulkInvoices']);
    Route::put('/invoices/{id}', [CarwashApiController::class, 'updateInvoice']);
    Route::delete('/invoices/{id}', [CarwashApiController::class, 'deleteInvoice']);

    Route::get('/expenses', [CarwashApiController::class, 'getExpenses']);
    Route::post('/expenses', [CarwashApiController::class, 'createExpense']);
    Route::put('/expenses/{id}', [CarwashApiController::class, 'updateExpense']);
    Route::delete('/expenses/{id}', [CarwashApiController::class, 'deleteExpense']);
    
    Route::get('/settings', [CarwashApiController::class, 'getSettings']);
    Route::post('/settings', [CarwashApiController::class, 'saveSettings']);
});

// Customer-facing estimate (link sent on WhatsApp from the Leads Estimation popup).
// Found only by the estimate's random share token, never by lead id.
Route::get('/estimate/{token}', function ($token) {
    abort_unless(is_string($token) && strlen($token) >= 32, 404);
    $lead = null;
    try {
        $lead = \App\Models\Lead::where('estimate->share_token', $token)->first();
    } catch (\Throwable $e) {
        $lead = null;
    }
    if (!$lead) {
        $escapedToken = addcslashes($token, '\\%_');
        $lead = \App\Models\Lead::whereNotNull('estimate')
            ->where('estimate', 'like', '%' . $escapedToken . '%')
            ->get()
            ->first(function ($l) use ($token) {
                if (!is_array($l->estimate)) {
                    return false;
                }
                if (($l->estimate['share_token'] ?? null) === $token) {
                    return true;
                }
                foreach (($l->estimate['estimates'] ?? []) as $est) {
                    if (is_array($est) && ($est['share_token'] ?? null) === $token) {
                        return true;
                    }
                }
                return false;
            });
    }
    abort_unless($lead && is_array($lead->estimate), 404);

    $matchedEstimate = null;
    foreach (($lead->estimate['estimates'] ?? []) as $est) {
        if (is_array($est) && ($est['share_token'] ?? null) === $token) {
            $matchedEstimate = $est;
            break;
        }
    }
    if (!$matchedEstimate && ($lead->estimate['share_token'] ?? null) === $token) {
        $matchedEstimate = $lead->estimate;
    }
    abort_unless(is_array($matchedEstimate), 404);

    $settings = \App\Models\CompanySetting::where('user_id', $lead->user_id)->first();
    $company = [
        'company_name' => $settings->company_name ?? null,
        'company_address' => $settings->company_address ?? null,
        'company_phone' => $settings->company_phone ?? null,
        'company_email' => $settings->company_email ?? null,
        'company_gstin' => $settings->company_gstin ?? null,
        'company_logo_url' => !empty($settings?->company_logo) ? asset($settings->company_logo) : null,
        'signature_url' => !empty($settings?->signature) ? asset($settings->signature) : null,
        'seal_url' => !empty($settings?->seal) ? asset($settings->seal) : null,
    ];
    // only what the document shows — no internal lead fields
    $customer = [
        'name' => $lead->name,
        'phone' => $lead->phone,
        'vehicle' => $lead->vehicle,
        'vehicle_plate' => $lead->vehicle_plate,
    ];
    $estimate = collect($matchedEstimate)->except(['share_token', 'estimates', 'active_index'])->all();

    return view('estimate-view', compact('customer', 'estimate', 'company'));
})->name('estimate.view');

Route::get('/receipt/{ref}', function ($ref) {
    abort_unless(is_string($ref) && preg_match('/^RCPT-\d+-(\d+)-[A-Za-z0-9]+$/', $ref, $m), 404);
    $receiptNumber = (int) $m[1];

    $invoices = \App\Models\Invoice::where('payment_reference', $ref)->orderBy('id', 'asc')->get();
    abort_if($invoices->isEmpty(), 404);

    $primary = $invoices->first();
    $userId = $primary->user_id;
    $settings = \App\Models\CompanySetting::where('user_id', $userId)->first();
    if (!$settings) {
        $settings = new \App\Models\CompanySetting([
            'company_name' => 'Forward Prime Solutions',
        ]);
    }

    $customerRecord = $primary->phone
        ? \App\Models\Customer::where('user_id', $userId)->where('phone', $primary->phone)->first()
        : null;

    $totalReceived = 0.0;
    $totalCash = 0.0;
    $totalUpi = 0.0;
    $invoiceSummaries = [];
    foreach ($invoices as $inv) {
        $t = InvoiceCalculator::totals($inv, $settings);
        $amt = round((float) $t['total'], 2);
        $totalReceived = round($totalReceived + $amt, 2);
        $totalCash = round($totalCash + (float) ($inv->split_cash ?? 0), 2);
        $totalUpi = round($totalUpi + (float) ($inv->split_upi ?? 0), 2);
        $invoiceSummaries[] = [
            'id' => $inv->invoice_number ?: $inv->id,
            'vehicle' => $inv->vehicle,
            'service' => $inv->service,
            'amount' => $amt,
        ];
    }

    $methodRaw = strtolower((string) ($primary->method ?? 'cash'));
    if ($methodRaw === 'upi_cash' || $totalCash > 0 || $totalUpi > 0) {
        $paymentMode = 'UPI + Cash (Cash: ₹' . number_format($totalCash, 2) . ', UPI: ₹' . number_format($totalUpi, 2) . ')';
    } elseif ($methodRaw === 'upi') {
        $paymentMode = 'UPI';
    } else {
        $paymentMode = ucfirst($methodRaw ?: 'Cash');
    }

    $date = $primary->paid_at
        ? \Carbon\Carbon::parse($primary->paid_at)->setTimezone('Asia/Kolkata')->format('d-m-Y')
        : now()->setTimezone('Asia/Kolkata')->format('d-m-Y');

    $customerName = $primary->customer;
    $customerPhone = $primary->phone;

    return view('receipt-print', compact(
        'receiptNumber', 'date', 'settings', 'customerRecord', 'customerName', 'customerPhone',
        'totalReceived', 'paymentMode', 'invoiceSummaries'
    ));
})->name('receipt.view');

Route::get('/invoice/{id}/view', function ($id) {
    $invoice = \App\Models\Invoice::find($id);
    if (!$invoice) return "Invoice not found";
    
    $settings = \App\Models\CompanySetting::where('user_id', $invoice->user_id)->first();
    if (!$settings) {
        $settings = new \App\Models\CompanySetting([
            'company_name' => 'Phoenix Autospa',
            'company_tagline' => 'Cleaner Cars Happier Journeys',
            'company_phone' => '9778447160, 8593053592',
            'company_address' => "Kurishumukku Junction, Anchal
Kollam, Kerala - 691306",
            'bank_account_name' => 'Nandu Krishnan',
            'bank_name' => 'Canara Bank',
            'bank_account_number' => '2856101013277',
            'bank_ifsc' => 'CNRB0002856'
        ]);
    }
    
    $date = ($invoice->status === 'paid' && $invoice->paid_at)
        ? $invoice->paid_at->format('d M Y')
        : ($invoice->date ?: ($invoice->created_at ? $invoice->created_at->format('d M Y') : now()->format('d M Y')));

    // Same maths as computeInvoiceTotals() in public/js/payments.js (see App\Support\InvoiceCalculator).
    // A service's products are a breakdown of its price, never an extra charge.
    $services = InvoiceCalculator::servicesFor($invoice);
    $serviceProducts = $services->flatMap(fn ($svc) => is_array($svc->products) ? $svc->products : [])->values()->all();
    $t = InvoiceCalculator::totals($invoice, $settings, InvoiceCalculator::productsTotal($serviceProducts), count($serviceProducts), InvoiceCalculator::productWeights($serviceProducts));

    $subtotal = $t['subtotal'];
    $productsTotal = $t['productsTotal'];
    $servicePrice = $t['servicePrice'];      // part of the service not covered by its products
    $combinedSubtotal = $t['serviceTotal'];  // service total = remainder + included products
    $item_price = $t['itemPrice'];
    $item_quantity = $t['itemQuantity'];
    $item_total = $t['itemTotal'];
    $items = $t['items'] ?? [];
    $taxRate = $t['taxRate'];
    $cgstRate = $t['cgstRate'];
    $sgstRate = $t['sgstRate'];
    $cgstAmount = $t['cgstAmount'];
    $sgstAmount = $t['sgstAmount'];
    $taxAmount = $t['taxAmount'];
    $discount = $t['discount'];
    $total = $t['total'];
    $taxInclusive = $t['taxInclusive'];   // line prices already contain GST
    $taxableBase = $t['taxable'];         // GST-exclusive base of the whole invoice
    $breakdown = $taxInclusive ? [         // service taxable value = products + service remainder + mandatory service charge
        'serviceCharge' => $t['serviceCharge'], 'serviceChargeRate' => $t['serviceChargeRate'],
        'productAmounts' => $t['productAmounts'], 'serviceRemainder' => $t['serviceRemainder'],
        'serviceTaxable' => $t['serviceTaxable'], 'itemTaxable' => $t['itemTaxable'],
    ] : null;

    $customerRecord = $invoice->phone
        ? \App\Models\Customer::where('user_id', $invoice->user_id)->where('phone', $invoice->phone)->first()
        : null;

    return view('invoice-print', compact(
        'invoice', 'settings', 'servicePrice', 'subtotal', 'productsTotal',
        'combinedSubtotal', 'item_price', 'item_quantity', 'item_total', 'items', 'taxRate', 'taxAmount',
        'cgstRate', 'sgstRate', 'cgstAmount', 'sgstAmount',
        'discount', 'total', 'date', 'serviceProducts', 'customerRecord', 'taxInclusive', 'taxableBase', 'breakdown'
    ));
});
