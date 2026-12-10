@php
  $companyName = $settings->company_name ?: 'Forward Prime Solutions';

  // Indian comma format: 130688 -> 1,30,688.00
  $inr = function ($num): string {
      $val = round((float) $num, 2);
      $neg = $val < 0;
      $val = abs($val);
      $parts = explode('.', number_format($val, 2, '.', ''));
      $int = $parts[0];
      $dec = $parts[1];
      if (strlen($int) > 3) {
          $last3 = substr($int, -3);
          $rest = substr($int, 0, -3);
          $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);
          $int = $rest . ',' . $last3;
      }
      return ($neg ? '-' : '') . $int . '.' . $dec;
  };

  // Indian numbering system words: 130688 -> "One Lakh Thirty Thousand Six Hundred and Eighty Eight Rupees only"
  $spellIndian = function (int $n): string {
      if ($n === 0) return 'Zero';
      $ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
          'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
      $tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
      $two = fn ($x) => $x < 20 ? $ones[$x] : trim($tens[intdiv($x, 10)] . ($x % 10 ? ' ' . $ones[$x % 10] : ''));
      $three = function ($x) use ($ones, $two) {
          if ($x < 100) return $two($x);
          $rem = $x % 100;
          return $ones[intdiv($x, 100)] . ' Hundred' . ($rem ? ' and ' . $two($rem) : '');
      };
      $parts = [];
      if ($n >= 10000000) {
          $crores = intdiv($n, 10000000);
          $parts[] = ($crores >= 100 ? $three($crores) : $two($crores)) . ' Crore';
          $n %= 10000000;
      }
      if ($n >= 100000) {
          $parts[] = $two(intdiv($n, 100000)) . ' Lakh';
          $n %= 100000;
      }
      if ($n >= 1000) {
          $parts[] = $two(intdiv($n, 1000)) . ' Thousand';
          $n %= 1000;
      }
      if ($n > 0) {
          $parts[] = $three($n);
      }
      return implode(' ', $parts);
  };

  $rupees = (int) floor(round($totalReceived, 2));
  $paise = (int) round((round($totalReceived, 2) - $rupees) * 100);
  $words = $spellIndian($rupees) . ' Rupees';
  if ($paise > 0) {
      $words .= ' and ' . $spellIndian($paise) . ' Paisa';
  }
  $words .= ' only';

  $states = [
      '01' => 'Jammu and Kashmir', '02' => 'Himachal Pradesh', '03' => 'Punjab', '04' => 'Chandigarh', '05' => 'Uttarakhand',
      '06' => 'Haryana', '07' => 'Delhi', '08' => 'Rajasthan', '09' => 'Uttar Pradesh', '10' => 'Bihar', '11' => 'Sikkim',
      '12' => 'Arunachal Pradesh', '13' => 'Nagaland', '14' => 'Manipur', '15' => 'Mizoram', '16' => 'Tripura', '17' => 'Meghalaya',
      '18' => 'Assam', '19' => 'West Bengal', '20' => 'Jharkhand', '21' => 'Odisha', '22' => 'Chhattisgarh', '23' => 'Madhya Pradesh',
      '24' => 'Gujarat', '26' => 'Dadra and Nagar Haveli and Daman and Diu', '27' => 'Maharashtra', '29' => 'Karnataka', '30' => 'Goa',
      '31' => 'Lakshadweep', '32' => 'Kerala', '33' => 'Tamil Nadu', '34' => 'Puducherry', '35' => 'Andaman and Nicobar Islands',
      '36' => 'Telangana', '37' => 'Andhra Pradesh', '38' => 'Ladakh',
  ];
  $companyStateCode = !empty($settings->company_gstin) ? substr($settings->company_gstin, 0, 2) : null;
  $companyState = ($companyStateCode && isset($states[$companyStateCode])) ? ($companyStateCode . '-' . $states[$companyStateCode]) : null;

  $custGstin = $customerRecord->gstin ?? null;
  $custStateCode = $custGstin ? substr($custGstin, 0, 2) : $companyStateCode;
  $custState = ($custStateCode && isset($states[$custStateCode])) ? ($custStateCode . '-' . $states[$custStateCode]) : null;
@endphp
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="format-detection" content="telephone=no">
  <title>Payment Receipt #{{ $receiptNumber }}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; background: #f2f4f7; color: #111; font: 12px/1.45 Roboto, "Segoe UI", Arial, Helvetica, sans-serif; }
    .toolbar-bar {
      position: sticky; top: 0; z-index: 10;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 10px 18px; background: #111418; color: #fff; font-size: 13.5px;
    }
    .toolbar-bar button {
      border: 0; border-radius: 8px; background: #e3121b; color: #fff;
      font-weight: 700; font-size: 13.5px; padding: 8px 16px; cursor: pointer;
    }
    .toolbar-bar button:hover { background: #c80e16; }
    .page {
      width: 210mm; max-width: calc(100vw - 24px); margin: 18px auto;
      padding: 10mm; background: #fff; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08);
    }
    h1 { margin: 0 0 6px; text-align: center; font-size: 15px; font-weight: 700; color: #111; }
    .box { border: 1px solid #444; }
    .hdr { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 12px; border-bottom: 1px solid #444; }
    .hdr-logo { flex-shrink: 0; }
    .hdr-logo img { max-width: 78px; max-height: 78px; object-fit: contain; display: block; }
    .hdr-company { text-align: right; flex: 1; }
    .hdr-company .co-name { font-size: 16px; font-weight: 700; letter-spacing: .01em; margin-bottom: 2px; }
    .hdr-company .co-meta { font-size: 11px; color: #222; line-height: 1.5; }

    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; }
    .col-left { border-right: 1px solid #444; }
    .col-right { display: flex; flex-direction: column; justify-content: space-between; }

    .bar-head { background: #0a6c94; color: #fff; font-weight: 700; font-size: 11.5px; padding: 5px 8px; }
    .pad { padding: 8px; }
    .cust-name { font-weight: 700; font-size: 12.5px; text-transform: uppercase; margin-bottom: 4px; }
    .cust-meta { font-size: 11.5px; line-height: 1.65; color: #111; }

    .meta-block { padding: 28px 8px 12px; text-align: right; font-size: 11.5px; line-height: 1.7; flex: 1; display: flex; flex-direction: column; justify-content: center; }
    .meta-block b { font-weight: 700; }

    .amt-row { display: flex; align-items: center; justify-content: space-between; padding: 8px; font-size: 12px; border-bottom: 1px solid #444; }
    .amt-row:last-child { border-bottom: 0; }
    .amt-val { font-weight: 600; white-space: nowrap; }

    .words-row { border-top: 1px solid #444; }
    .words-body { padding: 10px 8px; font-size: 12px; color: #111; min-height: 44px; }
    .inv-list-box { border-top: 1px dashed #ccc; padding: 8px; font-size: 11px; color: #333; }
    .inv-list-title { font-weight: 700; margin-bottom: 4px; color: #111; }
    .inv-list-line { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }

    .sign-box { padding: 10px 8px; text-align: center; display: flex; flex-direction: column; justify-content: space-between; align-items: center; min-height: 110px; height: 100%; }
    .sign-imgs { display: flex; align-items: center; justify-content: center; gap: 12px; margin: 8px 0; }
    .sign-imgs img { max-height: 55px; max-width: 150px; object-fit: contain; }
    .sign-imgs img.seal { max-height: 70px; max-width: 70px; }
    .sign-space { height: 48px; }

    a, a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
    @page { size: A4; margin: 8mm; }
    @media print {
      body { background: #fff; }
      .no-print { display: none !important; }
      .page { width: 100%; max-width: none; margin: 0; padding: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar-bar no-print">
    <span>Payment Receipt #{{ $receiptNumber }} &middot; ₹ {{ $inr($totalReceived) }}</span>
    <button type="button" onclick="window.print()">Download / Print PDF</button>
  </div>

  <main class="page">
    <h1>Payment Receipt</h1>
    <section class="box">
      <div class="hdr">
        <div class="hdr-logo">
          @if(!empty($settings->company_logo))
            <img src="{{ asset($settings->company_logo) }}" alt="{{ $companyName }}">
          @endif
        </div>
        <div class="hdr-company">
          <div class="co-name">{{ strtoupper($companyName) }}</div>
          <div class="co-meta">
            @if(!empty($settings->company_address)){!! str_replace("\n", ', ', e(trim($settings->company_address))) !!}<br>@endif
            @if(!empty($settings->company_phone))Phone no.: {{ $settings->company_phone }} @endif
            @if(!empty($settings->company_email))Email: {{ $settings->company_email }}@endif
            @if(!empty($settings->company_phone) || !empty($settings->company_email))<br>@endif
            @if(!empty($settings->company_gstin))GSTIN: {{ $settings->company_gstin }}@if($companyState), State: {{ $companyState }}@endif
            @elseif($companyState)State: {{ $companyState }}@endif
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="col-left">
          <div class="bar-head">Received From:</div>
          <div class="pad">
            <div class="cust-name">{{ strtoupper($customerName ?: 'Customer') }}</div>
            <div class="cust-meta">
              @if(!empty($customerRecord?->district)){{ $customerRecord->district }}<br>@endif
              Contact No.: {{ $customerPhone ?: '-' }}<br>
              @if($custGstin)GSTIN Number: {{ $custGstin }}<br>@endif
              @if($custState)State: {{ $custState }}@endif
            </div>
          </div>
        </div>
        <div class="col-right">
          <div class="meta-block">
            <div><b>Receipt No.:</b> {{ $receiptNumber }}</div>
            <div><b>Date:</b> {{ $date }}</div>
          </div>
          <div>
            <div class="bar-head">Amounts:</div>
            <div class="amt-row">
              <span>Received</span>
              <span class="amt-val">₹ {{ $inr($totalReceived) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-2 words-row">
        <div class="col-left">
          <div class="bar-head">Amount In Words</div>
          <div class="words-body">{{ $words }}</div>
          <div class="inv-list-box">
            <div class="inv-list-title">Payment Mode: {{ $paymentMode }} &middot; Invoices Settled ({{ count($invoiceSummaries) }})</div>
            @foreach($invoiceSummaries as $item)
              <div class="inv-list-line">
                <span>{{ $item['id'] }}@if(!empty($item['vehicle'])) ({{ $item['vehicle'] }})@endif</span>
                <span>₹ {{ $inr($item['amount']) }}</span>
              </div>
            @endforeach
          </div>
        </div>
        <div>
          <div class="sign-box">
            <div>For, {{ strtoupper($companyName) }}</div>
            @if(!empty($settings->signature) || !empty($settings->seal))
              <div class="sign-imgs">
                @if(!empty($settings->seal))
                  <img class="seal" src="{{ asset($settings->seal) }}" alt="Seal">
                @endif
                @if(!empty($settings->signature))
                  <img src="{{ asset($settings->signature) }}" alt="Authorized Signatory">
                @endif
              </div>
            @else
              <div class="sign-space"></div>
            @endif
            <div>Authorized Signatory</div>
          </div>
        </div>
      </div>
    </section>
  </main>

  @if(request()->boolean('print'))
    <script>window.onload = function () { window.print(); };</script>
  @endif
</body>
</html>
