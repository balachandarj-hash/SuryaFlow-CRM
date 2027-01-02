import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  IndianRupee,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Invoice,
  MaterialPurchase,
  MiscExpense,
  PaymentReceipt,
  PayrollRecord,
  formatInr,
} from '../types';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface GstProfitLossViewProps {
  invoices: Invoice[];
  receipts: PaymentReceipt[];
  purchases: MaterialPurchase[];
  expenses: MiscExpense[];
  payrollRecords: PayrollRecord[];
}

export function GstProfitLossView({
  invoices,
  receipts,
  purchases,
  expenses,
  payrollRecords,
}: GstProfitLossViewProps) {
  const [pnlScope, setPnlScope] = useState<'ALL' | 'MONTH'>('ALL');
  const [gstMonth, setGstMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [gstTab, setGstTab] = useState<'output' | 'input' | 'nongst'>('output');
  const [gstSort, setGstSort] = useState<SortState | null>({
    key: 'doc',
    dir: 'desc',
  });

  const pnlMetrics = useMemo(() => {
    const inScope = (dateStr?: string) =>
      pnlScope === 'ALL' || Boolean(dateStr && dateStr.startsWith(gstMonth));

    const billedInvoices = invoices.filter(
      (i) => (i.status === 'Issued' || i.status === 'Sent') && inScope(i.invoiceDate)
    );
    const revenueExclGst = billedInvoices.reduce(
      (s, i) => s + (i.subtotalInr || 0),
      0
    );
    const outputGst = billedInvoices.reduce(
      (s, i) => s + (i.gstTotalInr || 0),
      0
    );
    const revenueInclGst = billedInvoices.reduce(
      (s, i) => s + (i.totalAmountInr || 0),
      0
    );

    const cashCollected = receipts
      .filter((r) => inScope(r.paymentDate))
      .reduce((s, r) => s + (r.amountInr || 0), 0);

    const scopedPurchases = purchases.filter((p) => inScope(p.purchaseDate));
    const materialCostExclGst = scopedPurchases.reduce(
      (s, p) => s + (p.subtotalInr || 0),
      0
    );
    const inputGstCredit = scopedPurchases.reduce(
      (s, p) => s + (p.gstTotalInr || 0),
      0
    );
    const purchasePaid = scopedPurchases.reduce(
      (s, p) => s + (p.paidAmountInr || 0),
      0
    );

    const scopedExpenses = expenses.filter((e) => inScope(e.expenseDate));
    const miscExpenseTotal = scopedExpenses.reduce(
      (s, e) => s + (e.amountInr || 0),
      0
    );

    const scopedPayroll = payrollRecords.filter(
      (p) => pnlScope === 'ALL' || p.month === gstMonth
    );
    const payrollTotal = scopedPayroll.reduce(
      (s, p) => s + (p.netPayableInr || 0),
      0
    );
    const payrollPaid = scopedPayroll
      .filter((p) => p.status === 'Paid')
      .reduce((s, p) => s + (p.netPayableInr || 0), 0);

    const grossProfit = revenueExclGst - materialCostExclGst;
    const grossMarginPct =
      revenueExclGst > 0 ? (grossProfit / revenueExclGst) * 100 : 0;
    const totalOperatingExpenses = miscExpenseTotal + payrollTotal;
    const netProfit = grossProfit - totalOperatingExpenses;
    const netMarginPct =
      revenueExclGst > 0 ? (netProfit / revenueExclGst) * 100 : 0;
    const operatingCashflow =
      cashCollected - purchasePaid - miscExpenseTotal - payrollPaid;

    return {
      billedInvoiceCount: billedInvoices.length,
      revenueExclGst,
      outputGst,
      revenueInclGst,
      cashCollected,
      materialCostExclGst,
      inputGstCredit,
      grossProfit,
      grossMarginPct,
      miscExpenseTotal,
      payrollTotal,
      totalOperatingExpenses,
      netProfit,
      netMarginPct,
      operatingCashflow,
    };
  }, [invoices, receipts, purchases, expenses, payrollRecords, pnlScope, gstMonth]);

  const gstReport = useMemo(() => {
    const outputInvoices = invoices.filter(
      (i) =>
        (i.status === 'Issued' || i.status === 'Sent') &&
        i.invoiceDate?.startsWith(gstMonth)
    );
    const inputPurchases = purchases.filter((p) =>
      p.purchaseDate?.startsWith(gstMonth)
    );
    const monthMiscExpenses = expenses.filter((e) =>
      e.expenseDate?.startsWith(gstMonth)
    );

    const outputTaxable = outputInvoices.reduce(
      (s, i) => s + (i.subtotalInr || 0),
      0
    );
    const outputGst = outputInvoices.reduce(
      (s, i) => s + (i.gstTotalInr || 0),
      0
    );
    const outputTotal = outputInvoices.reduce(
      (s, i) => s + (i.totalAmountInr || 0),
      0
    );

    const inputTaxable = inputPurchases.reduce(
      (s, p) => s + (p.subtotalInr || 0),
      0
    );
    const inputGst = inputPurchases.reduce(
      (s, p) => s + (p.gstTotalInr || 0),
      0
    );
    const inputTotal = inputPurchases.reduce(
      (s, p) => s + (p.totalAmountInr || 0),
      0
    );

    const nonGstExpenses = monthMiscExpenses.reduce(
      (s, e) => s + (e.amountInr || 0),
      0
    );
    const netGstPayable = outputGst - inputGst;

    return {
      outputInvoices,
      inputPurchases,
      monthMiscExpenses,
      outputTaxable,
      outputGst,
      outputTotal,
      inputTaxable,
      inputGst,
      inputTotal,
      nonGstExpenses,
      netGstPayable,
    };
  }, [invoices, purchases, expenses, gstMonth]);

  const handleDownloadPnlCsv = () => {
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const periodLabel = pnlScope === 'ALL' ? 'All Time' : gstMonth;
    const rows: string[][] = [
      ['REVGENPRO SOLUTIONS PVT LTD - PROFIT & LOSS STATEMENT', periodLabel],
      ['GSTIN', '33AANCR4371D1ZF'],
      [],
      ['Line Item', 'Amount (INR)', 'Notes'],
      [
        'Billed Revenue (Excl. GST)',
        pnlMetrics.revenueExclGst.toFixed(2),
        `${pnlMetrics.billedInvoiceCount} Issued/Sent Invoices; Cash Collected: ${pnlMetrics.cashCollected.toFixed(2)}`,
      ],
      [
        'Less: Material Purchases (Excl. GST)',
        (-pnlMetrics.materialCostExclGst).toFixed(2),
        `Input GST Credit: ${pnlMetrics.inputGstCredit.toFixed(2)}`,
      ],
      [
        'Gross Profit',
        pnlMetrics.grossProfit.toFixed(2),
        `Gross Margin: ${pnlMetrics.grossMarginPct.toFixed(1)}%`,
      ],
      [
        'Less: Misc. Expenses (Non-GST)',
        (-pnlMetrics.miscExpenseTotal).toFixed(2),
        'Civil work, travel, conveyance, labour',
      ],
      [
        'Less: Staff Payroll',
        (-pnlMetrics.payrollTotal).toFixed(2),
        'Net payable salaries',
      ],
      [
        'Net Profit / (Loss)',
        pnlMetrics.netProfit.toFixed(2),
        `Net Margin: ${pnlMetrics.netMarginPct.toFixed(1)}%; Operating Cashflow: ${pnlMetrics.operatingCashflow.toFixed(2)}`,
      ],
    ];
    const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RGP_Profit_Loss_${pnlScope === 'ALL' ? 'All_Time' : gstMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPnlPdf = () => {
    const win = window.open('', '_blank', 'width=860,height=780');
    if (!win) return;
    const periodLabel = pnlScope === 'ALL' ? 'All Time' : gstMonth;
    win.document.write(`<!doctype html>
<html>
<head>
  <title>Profit & Loss Statement - ${periodLabel}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 28px; color: #0f172a; font-size: 13px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 18px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #1e293b; color: #fff; font-size: 11px; }
    .amt { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .sub { background: #f8fafc; font-weight: 700; }
    .net { background: ${pnlMetrics.netProfit >= 0 ? '#ecfdf5' : '#fff1f2'}; font-weight: 800; font-size: 14px; }
  </style>
</head>
<body>
  <div class="hdr">
    <div><h1>REVGENPRO SOLUTIONS PVT LTD</h1><div>GSTIN: 33AANCR4371D1ZF · RGP Solar CRM</div></div>
    <div style="text-align:right;"><strong>Profit &amp; Loss Statement (P&amp;L)</strong><br/>Period: ${periodLabel}</div>
  </div>
  <table>
    <thead><tr><th>Particulars</th><th class="amt">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Billed Revenue (Excl. GST) — ${pnlMetrics.billedInvoiceCount} Invoices</td><td class="amt">${formatInr(pnlMetrics.revenueExclGst)}</td></tr>
      <tr><td>Less: Material Purchases (Excl. GST)</td><td class="amt">- ${formatInr(pnlMetrics.materialCostExclGst)}</td></tr>
      <tr class="sub"><td>Gross Profit (${pnlMetrics.grossMarginPct.toFixed(1)}% margin)</td><td class="amt">${formatInr(pnlMetrics.grossProfit)}</td></tr>
      <tr><td>Less: Misc. Expenses (Non-GST: Civil, Travel, Conveyance)</td><td class="amt">- ${formatInr(pnlMetrics.miscExpenseTotal)}</td></tr>
      <tr><td>Less: Staff Payroll</td><td class="amt">- ${formatInr(pnlMetrics.payrollTotal)}</td></tr>
      <tr class="net"><td>Net Profit / (Loss) (${pnlMetrics.netMarginPct.toFixed(1)}% margin)</td><td class="amt">${formatInr(pnlMetrics.netProfit)}</td></tr>
    </tbody>
  </table>
  <p style="margin-top:16px; color:#475569; font-size:12px;">
    Cash Collected: <strong>${formatInr(pnlMetrics.cashCollected)}</strong> ·
    Net Operating Cashflow: <strong>${formatInr(pnlMetrics.operatingCashflow)}</strong>
  </p>
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  const handleDownloadGstCsv = () => {
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows: string[][] = [
      ['REVGENPRO SOLUTIONS PVT LTD - MONTHLY GST REPORT', gstMonth],
      ['GSTIN', '33AANCR4371D1ZF'],
      [],
      ['SUMMARY', 'Taxable Value (INR)', 'CGST (INR)', 'SGST (INR)', 'Total GST (INR)', 'Invoice Total (INR)'],
      [
        'Output GST (Sales Tax Invoices)',
        gstReport.outputTaxable.toFixed(2),
        (gstReport.outputGst / 2).toFixed(2),
        (gstReport.outputGst / 2).toFixed(2),
        gstReport.outputGst.toFixed(2),
        gstReport.outputTotal.toFixed(2),
      ],
      [
        'Input GST Credit (Vendor Purchases)',
        gstReport.inputTaxable.toFixed(2),
        (gstReport.inputGst / 2).toFixed(2),
        (gstReport.inputGst / 2).toFixed(2),
        gstReport.inputGst.toFixed(2),
        gstReport.inputTotal.toFixed(2),
      ],
      [
        gstReport.netGstPayable >= 0 ? 'Net GST Payable' : 'Net ITC Credit Carried Forward',
        '',
        (Math.abs(gstReport.netGstPayable) / 2).toFixed(2),
        (Math.abs(gstReport.netGstPayable) / 2).toFixed(2),
        gstReport.netGstPayable.toFixed(2),
        '',
      ],
      [
        'Non-GST Misc. Expenses (Excluded from ITC)',
        gstReport.nonGstExpenses.toFixed(2),
        '0.00',
        '0.00',
        '0.00',
        gstReport.nonGstExpenses.toFixed(2),
      ],
      [],
      ['OUTPUT GST - SALES TAX INVOICES'],
      ['Invoice #', 'Date', 'Customer Name', 'Customer GSTIN', 'Status', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Total Amount'],
      ...gstReport.outputInvoices.map((i) => [
        i.invoiceNumber,
        i.invoiceDate,
        i.customerName,
        i.customerGstin || 'B2C / Unregistered',
        i.status,
        (i.subtotalInr || 0).toFixed(2),
        ((i.gstTotalInr || 0) / 2).toFixed(2),
        ((i.gstTotalInr || 0) / 2).toFixed(2),
        (i.gstTotalInr || 0).toFixed(2),
        (i.totalAmountInr || 0).toFixed(2),
      ]),
      [],
      ['INPUT GST CREDIT - VENDOR PURCHASES'],
      ['Purchase #', 'Date', 'Vendor Name', 'Vendor GSTIN', 'Vendor Inv #', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Total Amount'],
      ...gstReport.inputPurchases.map((p) => [
        p.purchaseNumber,
        p.purchaseDate,
        p.vendorName,
        p.vendorGstin || 'Unregistered',
        p.vendorInvoiceNumber || '',
        (p.subtotalInr || 0).toFixed(2),
        ((p.gstTotalInr || 0) / 2).toFixed(2),
        ((p.gstTotalInr || 0) / 2).toFixed(2),
        (p.gstTotalInr || 0).toFixed(2),
        (p.totalAmountInr || 0).toFixed(2),
      ]),
    ];

    const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RGP_GST_Report_${gstMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintGstPdf = () => {
    const win = window.open('', '_blank', 'width=960,height=900');
    if (!win) return;
    const outRows = gstReport.outputInvoices
      .map(
        (i) => `<tr>
          <td>${i.invoiceNumber}</td><td>${i.invoiceDate}</td><td>${i.customerName}</td>
          <td>${i.customerGstin || 'B2C'}</td>
          <td class="amt">${formatInr(i.subtotalInr)}</td>
          <td class="amt">${formatInr(i.gstTotalInr / 2)}</td>
          <td class="amt">${formatInr(i.gstTotalInr / 2)}</td>
          <td class="amt">${formatInr(i.gstTotalInr)}</td>
          <td class="amt">${formatInr(i.totalAmountInr)}</td>
        </tr>`
      )
      .join('');
    const inRows = gstReport.inputPurchases
      .map(
        (p) => `<tr>
          <td>${p.purchaseNumber}</td><td>${p.purchaseDate}</td><td>${p.vendorName}</td>
          <td>${p.vendorGstin || '—'}</td>
          <td class="amt">${formatInr(p.subtotalInr)}</td>
          <td class="amt">${formatInr(p.gstTotalInr / 2)}</td>
          <td class="amt">${formatInr(p.gstTotalInr / 2)}</td>
          <td class="amt">${formatInr(p.gstTotalInr)}</td>
          <td class="amt">${formatInr(p.totalAmountInr)}</td>
        </tr>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html>
<head>
  <title>GST Report - ${gstMonth}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 28px; color: #0f172a; font-size: 12px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 18px; }
    h2 { margin: 18px 0 8px; font-size: 14px; color: #1e293b; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #1e293b; color: #fff; font-size: 11px; }
    .amt { text-align: right; font-variant-numeric: tabular-nums; }
    .sum { background: #fef3c7; font-weight: 700; }
  </style>
</head>
<body>
  <div class="hdr">
    <div><h1>REVGENPRO SOLUTIONS PVT LTD</h1><div>GSTIN: 33AANCR4371D1ZF · RGP Solar CRM</div></div>
    <div style="text-align:right;"><strong>Monthly GST Report</strong><br/>Period: ${gstMonth}</div>
  </div>
  <table>
    <thead><tr><th>Summary</th><th class="amt">Taxable Value</th><th class="amt">CGST</th><th class="amt">SGST</th><th class="amt">Total GST</th><th class="amt">Gross Total</th></tr></thead>
    <tbody>
      <tr><td>Output GST (Sales Invoices)</td><td class="amt">${formatInr(gstReport.outputTaxable)}</td><td class="amt">${formatInr(gstReport.outputGst / 2)}</td><td class="amt">${formatInr(gstReport.outputGst / 2)}</td><td class="amt">${formatInr(gstReport.outputGst)}</td><td class="amt">${formatInr(gstReport.outputTotal)}</td></tr>
      <tr><td>Input GST Credit (Purchases)</td><td class="amt">${formatInr(gstReport.inputTaxable)}</td><td class="amt">${formatInr(gstReport.inputGst / 2)}</td><td class="amt">${formatInr(gstReport.inputGst / 2)}</td><td class="amt">${formatInr(gstReport.inputGst)}</td><td class="amt">${formatInr(gstReport.inputTotal)}</td></tr>
      <tr class="sum"><td>${gstReport.netGstPayable >= 0 ? 'Net GST Payable' : 'Net ITC Balance'}</td><td class="amt">—</td><td class="amt">${formatInr(Math.abs(gstReport.netGstPayable) / 2)}</td><td class="amt">${formatInr(Math.abs(gstReport.netGstPayable) / 2)}</td><td class="amt">${formatInr(gstReport.netGstPayable)}</td><td class="amt">—</td></tr>
    </tbody>
  </table>
  <h2>Output GST — Sales Tax Invoices (${gstReport.outputInvoices.length})</h2>
  <table>
    <thead><tr><th>Invoice #</th><th>Date</th><th>Customer</th><th>GSTIN</th><th class="amt">Taxable</th><th class="amt">CGST</th><th class="amt">SGST</th><th class="amt">GST</th><th class="amt">Total</th></tr></thead>
    <tbody>${outRows || '<tr><td colspan="9">No issued/sent invoices in this month.</td></tr>'}</tbody>
  </table>
  <h2>Input GST Credit — Vendor Purchases (${gstReport.inputPurchases.length})</h2>
  <table>
    <thead><tr><th>Purchase #</th><th>Date</th><th>Vendor</th><th>GSTIN</th><th class="amt">Taxable</th><th class="amt">CGST</th><th class="amt">SGST</th><th class="amt">GST</th><th class="amt">Total</th></tr></thead>
    <tbody>${inRows || '<tr><td colspan="9">No purchases in this month.</td></tr>'}</tbody>
  </table>
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
            GST &amp; Profit &amp; Loss Statement
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Revgenpro Solutions Pvt Ltd · GSTIN 33AANCR4371D1ZF · Monthly GST (Output vs ITC) &amp; P&amp;L Accounting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">
            Report Month:
          </label>
          <input
            type="month"
            value={gstMonth}
            onChange={(e) => setGstMonth(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
          />
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Billed Revenue ({pnlScope === 'ALL' ? 'All Time' : gstMonth})
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900">
            {formatInr(pnlMetrics.revenueExclGst)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Incl. GST: {formatInr(pnlMetrics.revenueInclGst)}
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-2xs ${
            pnlMetrics.netProfit >= 0
              ? 'border-emerald-200 bg-emerald-50/50'
              : 'border-rose-200 bg-rose-50/50'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            <span>Net Profit / (Loss)</span>
            {pnlMetrics.netProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            )}
          </div>
          <div
            className={`mt-1.5 text-xl font-extrabold ${
              pnlMetrics.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatInr(pnlMetrics.netProfit)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            Margin: {pnlMetrics.netMarginPct.toFixed(1)}%
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
            GST Output / ITC ({gstMonth})
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-indigo-950">
            {formatInr(gstReport.outputGst)}
          </div>
          <div className="mt-0.5 text-[11px] text-indigo-700">
            ITC Available: {formatInr(gstReport.inputGst)}
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-2xs ${
            gstReport.netGstPayable >= 0
              ? 'border-amber-200 bg-amber-50/60'
              : 'border-emerald-200 bg-emerald-50/60'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            {gstReport.netGstPayable >= 0
              ? 'Net GST Payable'
              : 'ITC Credit Balance'}
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900">
            {formatInr(Math.abs(gstReport.netGstPayable))}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            CGST {formatInr(Math.abs(gstReport.netGstPayable) / 2)} + SGST{' '}
            {formatInr(Math.abs(gstReport.netGstPayable) / 2)}
          </div>
        </div>
      </div>

      {/* Profit & Loss Statement + Monthly GST Report */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Profit & Loss Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <IndianRupee className="h-4 w-4 text-emerald-600" />
                Profit &amp; Loss Statement (P&amp;L)
              </h3>
              <p className="text-xs text-slate-500">
                Revenue (Excl. GST) minus Material Cost, Non-GST Misc. Expenses &amp; Staff Payroll
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPnlScope('ALL')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    pnlScope === 'ALL'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  All Time
                </button>
                <button
                  type="button"
                  onClick={() => setPnlScope('MONTH')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    pnlScope === 'MONTH'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {gstMonth}
                </button>
              </div>
              <button
                type="button"
                onClick={handleDownloadPnlCsv}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={handlePrintPnlPdf}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                PDF
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <div>
                <div className="font-semibold text-slate-800">
                  Billed Revenue (Excl. GST)
                </div>
                <div className="text-[11px] text-slate-500">
                  {pnlMetrics.billedInvoiceCount} Issued/Sent Invoice
                  {pnlMetrics.billedInvoiceCount === 1 ? '' : 's'} · Cash Collected:{' '}
                  {formatInr(pnlMetrics.cashCollected)}
                </div>
              </div>
              <span className="font-bold text-slate-900">
                {formatInr(pnlMetrics.revenueExclGst)}
              </span>
            </div>

            <div className="flex items-center justify-between px-4 py-2.5">
              <div>
                <div className="font-medium text-slate-700">
                  Less: Material Purchases (Excl. GST)
                </div>
                <div className="text-[11px] text-slate-400">
                  Input GST Credit: {formatInr(pnlMetrics.inputGstCredit)}
                </div>
              </div>
              <span className="font-semibold text-rose-700">
                - {formatInr(pnlMetrics.materialCostExclGst)}
              </span>
            </div>

            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5">
              <div className="font-bold text-slate-900">
                Gross Profit ({pnlMetrics.grossMarginPct.toFixed(1)}% margin)
              </div>
              <span
                className={`font-bold ${
                  pnlMetrics.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatInr(pnlMetrics.grossProfit)}
              </span>
            </div>

            <div className="flex items-center justify-between px-4 py-2.5">
              <div className="font-medium text-slate-700">
                Less: Misc. Expenses (Non-GST: Civil, Travel, Conveyance)
              </div>
              <span className="font-semibold text-rose-700">
                - {formatInr(pnlMetrics.miscExpenseTotal)}
              </span>
            </div>

            <div className="flex items-center justify-between px-4 py-2.5">
              <div className="font-medium text-slate-700">
                Less: Staff Payroll
              </div>
              <span className="font-semibold text-rose-700">
                - {formatInr(pnlMetrics.payrollTotal)}
              </span>
            </div>

            <div
              className={`flex items-center justify-between px-4 py-3 ${
                pnlMetrics.netProfit >= 0 ? 'bg-emerald-50' : 'bg-rose-50'
              }`}
            >
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Net Profit / (Loss)
                </div>
                <div className="text-[11px] text-slate-600">
                  Net Margin: {pnlMetrics.netMarginPct.toFixed(1)}% · Net Operating Cashflow:{' '}
                  {formatInr(pnlMetrics.operatingCashflow)}
                </div>
              </div>
              <span
                className={`text-base font-extrabold ${
                  pnlMetrics.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatInr(pnlMetrics.netProfit)}
              </span>
            </div>
          </div>
        </div>

        {/* Monthly GST Report Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                Monthly GST Report ({gstMonth})
              </h3>
              <p className="text-xs text-slate-500">
                Output GST (Sales) vs Input GST Credit (Purchases) · CGST 50% / SGST 50%
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleDownloadGstCsv}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={handlePrintGstPdf}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">Output GST (Sales)</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {formatInr(gstReport.outputGst)}
              </div>
              <div className="text-[10px] text-slate-500">
                Taxable: {formatInr(gstReport.outputTaxable)}
              </div>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
              <div className="text-[11px] font-medium text-indigo-700">Input GST (ITC)</div>
              <div className="mt-1 text-sm font-bold text-indigo-900">
                {formatInr(gstReport.inputGst)}
              </div>
              <div className="text-[10px] text-indigo-700">
                Taxable: {formatInr(gstReport.inputTaxable)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                gstReport.netGstPayable >= 0
                  ? 'border-amber-200 bg-amber-50/70'
                  : 'border-emerald-200 bg-emerald-50/70'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-600">
                {gstReport.netGstPayable >= 0 ? 'Net GST Payable' : 'ITC Credit Balance'}
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {formatInr(Math.abs(gstReport.netGstPayable))}
              </div>
              <div className="text-[10px] text-slate-500">
                Non-GST Exp: {formatInr(gstReport.nonGstExpenses)}
              </div>
            </div>
          </div>

          {/* View Monthly GST Invoices / Purchases / Non-GST Expenses */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setGstTab('output')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    gstTab === 'output'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Sales ({gstReport.outputInvoices.length})
                </button>
                <button
                  type="button"
                  onClick={() => setGstTab('input')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    gstTab === 'input'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Purchases ({gstReport.inputPurchases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setGstTab('nongst')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    gstTab === 'nongst'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Non-GST ({gstReport.monthMiscExpenses.length})
                </button>
              </div>
              <span className="text-[11px] text-slate-400">
                CGST 50% · SGST 50%
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
              {gstTab === 'nongst' ? (
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-2 py-2">Category</th>
                      <th className="px-2 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Amount (0% GST)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstReport.monthMiscExpenses.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                          No non-GST expenses for {gstMonth}.
                        </td>
                      </tr>
                    ) : (
                      gstReport.monthMiscExpenses.map((exp) => (
                        <tr key={exp.id}>
                          <td className="px-3 py-2 font-medium text-slate-700">
                            {exp.expenseDate}
                          </td>
                          <td className="px-2 py-2 font-semibold text-slate-900">
                            {exp.category}
                          </td>
                          <td className="px-2 py-2 text-slate-600">
                            {exp.description || exp.paidBy || exp.customerName || '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-slate-900">
                            {formatInr(exp.amountInr)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <tr>
                      <SortableTh
                        label="Doc #"
                        sortKey="doc"
                        sort={gstSort}
                        onSort={(k) => setGstSort((s) => toggleSort(s, k))}
                        className="px-3 py-2"
                      />
                      <SortableTh
                        label="Party"
                        sortKey="party"
                        sort={gstSort}
                        onSort={(k) => setGstSort((s) => toggleSort(s, k))}
                        className="px-2 py-2"
                      />
                      <SortableTh
                        label="Taxable"
                        sortKey="taxable"
                        sort={gstSort}
                        onSort={(k) => setGstSort((s) => toggleSort(s, k))}
                        className="px-2 py-2"
                        align="right"
                      />
                      <SortableTh
                        label="GST"
                        sortKey="gst"
                        sort={gstSort}
                        onSort={(k) => setGstSort((s) => toggleSort(s, k))}
                        className="px-2 py-2"
                        align="right"
                      />
                      <SortableTh
                        label="Total"
                        sortKey="total"
                        sort={gstSort}
                        onSort={(k) => setGstSort((s) => toggleSort(s, k))}
                        className="px-3 py-2"
                        align="right"
                      />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstTab === 'output' ? (
                      gstReport.outputInvoices.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                            No Issued/Sent sales invoices for {gstMonth}.
                          </td>
                        </tr>
                      ) : (
                        sortRows(gstReport.outputInvoices, gstSort, {
                          doc: (inv) => inv.invoiceDate || inv.invoiceNumber,
                          party: (inv) => inv.customerName,
                          taxable: (inv) => inv.subtotalInr || 0,
                          gst: (inv) => inv.gstTotalInr || 0,
                          total: (inv) => inv.totalAmountInr || 0,
                        }).map((inv) => (
                          <tr key={inv.id}>
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              {inv.invoiceNumber}
                              <div className="text-[10px] font-normal text-slate-400">
                                {inv.invoiceDate}
                              </div>
                            </td>
                            <td className="px-2 py-2 text-slate-700">{inv.customerName}</td>
                            <td className="px-2 py-2 text-right">{formatInr(inv.subtotalInr)}</td>
                            <td className="px-2 py-2 text-right font-semibold text-slate-800">
                              {formatInr(inv.gstTotalInr)}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-slate-900">
                              {formatInr(inv.totalAmountInr)}
                            </td>
                          </tr>
                        ))
                      )
                    ) : gstReport.inputPurchases.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                          No GST purchase bills for {gstMonth}.
                        </td>
                      </tr>
                    ) : (
                      sortRows(gstReport.inputPurchases, gstSort, {
                        doc: (pur) => pur.purchaseDate || pur.purchaseNumber,
                        party: (pur) => pur.vendorName,
                        taxable: (pur) => pur.subtotalInr || 0,
                        gst: (pur) => pur.gstTotalInr || 0,
                        total: (pur) => pur.totalAmountInr || 0,
                      }).map((pur) => (
                        <tr key={pur.id}>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {pur.purchaseNumber}
                            <div className="text-[10px] font-normal text-slate-400">
                              {pur.purchaseDate}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-slate-700">{pur.vendorName}</td>
                          <td className="px-2 py-2 text-right">{formatInr(pur.subtotalInr)}</td>
                          <td className="px-2 py-2 text-right font-semibold text-indigo-700">
                            {formatInr(pur.gstTotalInr)}
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-slate-900">
                            {formatInr(pur.totalAmountInr)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
