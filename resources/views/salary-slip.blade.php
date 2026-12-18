@php
  $companyName = $settings->company_name ?: 'Our company';
  // Address on one line: split on new lines and commas, trim stray spaces/commas/full stops,
  // drop empty parts, then join once with ", " (no doubled ", ," from the saved text)
  $addressLine = collect(preg_split('/[\r\n,]+/', (string) $settings->company_address))
    ->map(fn ($part) => trim($part, " \t.,"))
    ->filter(fn ($part) => $part !== '')
    ->implode(', ');
  // logo uploaded in Settings, else the app's own logo (the one in the sidebar)
  $logoUrl = $settings->company_logo && is_file(public_path($settings->company_logo))
    ? asset($settings->company_logo)
    : (is_file(public_path('images/forward-logo-256.png')) ? asset('images/forward-logo-256.png') : null);
  $rs = fn ($v) => ((int) round((float) $v) < 0 ? '-' : '') . '₹ ' . number_format(abs((float) $v), 2);
  $empCode = $staff->employee_id ?: ('EMP' . str_pad((string) $staff->id, 3, '0', STR_PAD_LEFT));
  $joined = $staff->joined_at ? \Carbon\Carbon::parse($staff->joined_at)->format('d M Y') : '-';

  $closing = $row['closing_balance'] ?? 0;
  $payable = ($row['opening_balance'] ?? 0) + ($row['base_salary'] ?? 0);
  if ($closing > 0) {
    $closingNote = 'Balance due to the employee, carried to next month';
  } elseif ($closing < 0) {
    $closingNote = 'Paid in excess, adjusted against next month\'s salary';
  } else {
    $closingNote = 'Fully settled';
  }

  // Total paid in words (Indian numbering)
  $spell = function (int $n) {
    $ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    $tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    $two = fn ($x) => $x < 20 ? $ones[$x] : trim($tens[intdiv($x, 10)] . ' ' . $ones[$x % 10]);
    $three = fn ($x) => trim(($x >= 100 ? $ones[intdiv($x, 100)] . ' Hundred ' : '') . ($x % 100 ? $two($x % 100) : ''));
    $words = function ($x) use (&$words, $two, $three) {
      if ($x === 0) return 'Zero';
      $parts = [];
      if ($x >= 10000000) { $parts[] = $words(intdiv($x, 10000000)) . ' Crore'; $x %= 10000000; }
      if ($x >= 100000) { $parts[] = $two(intdiv($x, 100000)) . ' Lakh'; $x %= 100000; }
      if ($x >= 1000) { $parts[] = $two(intdiv($x, 1000)) . ' Thousand'; $x %= 1000; }
      if ($x > 0) $parts[] = $three($x);
      return implode(' ', $parts);
    };
    return $words($n);
  };
  $paidWords = $spell(abs((int) ($row['total_paid'] ?? 0))) . ' Rupees only';

  // Saved PDF gets this name from the page title
  $fileTitle = 'Salary-Slip-' . preg_replace('/[^A-Za-z0-9]+/', '-', trim($staff->name)) . '-' . $period;
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{ $fileTitle }}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f2f4f7; font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 13px; }
    .toolbar { max-width: 800px; margin: 16px auto 0; display: flex; justify-content: flex-end; gap: 8px; }
    .toolbar button { height: 36px; padding: 0 16px; border-radius: 8px; border: 1px solid #d0d5dd; background: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }
    .toolbar button.primary { background: #dc2626; border-color: #dc2626; color: #fff; }
    .page { max-width: 800px; margin: 12px auto 24px; background: #fff; padding: 28px 32px; border: 1px solid #e4e7ec; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #111; padding-bottom: 14px; }
    .company { display: flex; gap: 12px; align-items: flex-start; }
    .company { align-items: center; }
    .company img { width: 72px; height: 72px; object-fit: contain; flex-shrink: 0; }
    .company .name { font-size: 19px; font-weight: 700; }
    .company .meta { color: #444; font-size: 12px; line-height: 1.5; margin-top: 3px; }
    .doc-title { text-align: right; }
    .doc-title h1 { margin: 0; font-size: 20px; letter-spacing: .04em; text-transform: uppercase; }
    .doc-title .period { margin-top: 4px; font-size: 13px; color: #444; }
    .section-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #444; margin: 20px 0 8px; }
    .details { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #ccc; }
    .details div { padding: 7px 10px; border-bottom: 1px solid #e5e5e5; display: flex; gap: 8px; }
    .details div:nth-child(odd) { border-right: 1px solid #e5e5e5; }
    .details span:first-child { color: #555; min-width: 110px; }
    .details span:last-child { font-weight: 600; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #ccc; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; font-size: 12px; }
    .r { text-align: right; white-space: nowrap; }
    tr.strong td { font-weight: 700; background: #fafafa; }
    .pos { color: #15803d; }
    .neg { color: #dc2626; }
    .note { font-size: 11.5px; color: #555; font-weight: 400; }
    .words { margin-top: 10px; padding: 8px 10px; border: 1px dashed #bbb; font-size: 12.5px; }
    .empty { padding: 14px; text-align: center; color: #777; border: 1px solid #ccc; }
    .formula { margin-top: 6px; font-size: 11px; color: #666; }
    .signs { display: flex; justify-content: space-between; margin-top: 48px; gap: 24px; }
    .sign { width: 45%; text-align: center; font-size: 12px; }
    .sign .line { border-top: 1px solid #333; padding-top: 6px; margin-top: 8px; }
    .sign img { max-height: 50px; max-width: 160px; object-fit: contain; display: block; margin: 0 auto; }
    .foot { margin-top: 20px; font-size: 10.5px; color: #888; text-align: center; }
    @media print {
      body { background: #fff; }
      .toolbar { display: none; }
      .page { margin: 0; border: 0; max-width: none; padding: 0; }
      @page { size: A4; margin: 14mm; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="window.close()">Close</button>
    <button type="button" class="primary" onclick="window.print()">Download PDF / Print</button>
  </div>

  <main class="page">
    <div class="head">
      <div class="company">
        @if($logoUrl)
          <img src="{{ $logoUrl }}" alt="{{ $companyName }}">
        @endif
        <div>
          <div class="name">{{ $companyName }}</div>
          <div class="meta">
            @if($addressLine !== ''){{ $addressLine }}<br>@endif
            @if($settings->company_phone)Phone: {{ $settings->company_phone }}<br>@endif
            @if($settings->company_email)Email: {{ $settings->company_email }}@endif
          </div>
        </div>
      </div>
      <div class="doc-title">
        <h1>Salary Slip</h1>
        <div class="period">Pay period: <b>{{ $monthLabel }}</b></div>
      </div>
    </div>

    <div class="section-title">Employee details</div>
    <div class="details">
      <div><span>Name</span><span>{{ $staff->name }}</span></div>
      <div><span>Employee ID</span><span>{{ $empCode }}</span></div>
      <div><span>Designation</span><span>{{ $staff->job_title ?: ($staff->role ? ucfirst($staff->role) : '-') }}</span></div>
      <div><span>Branch</span><span>{{ $branchName ?: '-' }}</span></div>
      <div><span>Phone</span><span>{{ $staff->phone ?: '-' }}</span></div>
      <div><span>Joining date</span><span>{{ $joined }}</span></div>
    </div>

    @if(!$row)
      <div class="section-title">Salary</div>
      <div class="empty">No salary is recorded for {{ $monthLabel }}.</div>
    @else
      <div class="section-title">Salary summary</div>
      <table>
        <tbody>
          <tr><td>Base salary</td><td class="r">{{ $rs($row['base_salary']) }}</td></tr>
          <tr>
            <td>Previous month balance <span class="note">({{ $row['opening_balance'] < 0 ? 'paid in excess last month' : ($row['opening_balance'] > 0 ? 'unpaid from last month' : 'none') }})</span></td>
            <td class="r {{ $row['opening_balance'] > 0 ? 'pos' : ($row['opening_balance'] < 0 ? 'neg' : '') }}">{{ $rs($row['opening_balance']) }}</td>
          </tr>
          <tr class="strong"><td>Total payable this month</td><td class="r">{{ $rs($payable) }}</td></tr>
          <tr><td>Advance / daily given</td><td class="r">{{ $rs($row['advance_paid']) }}</td></tr>
          <tr><td>Salary paid</td><td class="r">{{ $rs($row['salary_paid']) }}</td></tr>
          <tr class="strong"><td>Total paid</td><td class="r">{{ $rs($row['total_paid']) }}</td></tr>
          <tr class="strong">
            <td>Closing balance <span class="note">({{ $closingNote }})</span></td>
            <td class="r {{ $closing > 0 ? 'pos' : ($closing < 0 ? 'neg' : '') }}">{{ $rs($closing) }}</td>
          </tr>
        </tbody>
      </table>
      <div class="formula">Previous balance + Base salary − Total paid = Closing balance</div>
      <div class="words">Total paid in words: <b>{{ $paidWords }}</b></div>

      <div class="section-title">Payments given</div>
      @if(empty($payments))
        <div class="empty">No payments were given in {{ $monthLabel }}.</div>
      @else
        <table>
          <thead>
            <tr><th style="width:6%">#</th><th style="width:18%">Given date</th><th style="width:14%">Type</th><th>Purpose</th><th class="r" style="width:18%">Amount</th></tr>
          </thead>
          <tbody>
            @foreach($payments as $i => $p)
              <tr>
                <td>{{ $i + 1 }}</td>
                <td>{{ \Carbon\Carbon::parse($p['date'])->format('d M Y') }}</td>
                <td>{{ $p['type'] }}</td>
                <td>{{ $p['purpose'] }}</td>
                <td class="r">{{ $rs($p['amount']) }}</td>
              </tr>
            @endforeach
            <tr class="strong"><td colspan="4">Total</td><td class="r">{{ $rs($row['total_paid']) }}</td></tr>
          </tbody>
        </table>
      @endif
    @endif

    <div class="signs">
      <div class="sign">
        <div style="height:50px;"></div>
        <div class="line">Employee signature</div>
      </div>
      <div class="sign">
        @if($settings->signature)
          <img src="{{ asset($settings->signature) }}" alt="">
        @else
          <div style="height:50px;"></div>
        @endif
        <div class="line">Authorised signatory, {{ $companyName }}</div>
      </div>
    </div>

    <div class="foot">Generated on {{ now()->format('d M Y, h:i A') }}</div>
  </main>

  <script>
    // open the print dialog so the slip can be saved as a PDF right away
    window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 300); });
  </script>
</body>
</html>
