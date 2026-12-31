import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Receipt,
  Send,
  Mail,
  Printer,
  CheckCircle2,
  FileCheck2,
} from 'lucide-react';
import {
  Invoice,
  PAYMENT_TYPES,
  PaymentReceipt,
  PaymentType,
  Quotation,
  formatInr,
} from '../types';
import { buildReceiptShareText, openPrintableReceipt } from './ReceiptModal';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface ReceiptsViewProps {
  receipts: PaymentReceipt[];
  quotations: Quotation[];
  invoices?: Invoice[];
  onCreateReceipt: (quotationId?: string) => void;
  onEditReceipt: (r: PaymentReceipt) => void;
  onMarkSent: (r: PaymentReceipt, via: 'WhatsApp' | 'Email') => Promise<void>;
  onCreateInvoice?: (quotationId: string) => void;
  onEditInvoice?: (inv: Invoice) => void;
}

const TYPE_BADGE: Record<PaymentType, string> = {
  'Advance Payment': 'bg-amber-50 text-amber-800 border-amber-200',
  'In-Between / Milestone Payment': 'bg-blue-50 text-blue-800 border-blue-200',
  'Final Payment': 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function ReceiptsView({
  receipts,
  quotations,
  invoices = [],
  onCreateReceipt,
  onEditReceipt,
  onMarkSent,
  onCreateInvoice,
  onEditInvoice,
}: ReceiptsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<SortState | null>({ key: 'receipt', dir: 'desc' });

  const acceptedQuotes = useMemo(
    () => quotations.filter((q) => q.status === 'Accepted'),
    [quotations]
  );

  const paidByQuote = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of receipts) {
      map[r.quotationId] = (map[r.quotationId] || 0) + (r.amountInr || 0);
    }
    return map;
  }, [receipts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return receipts.filter((r) => {
      const matchesType = typeFilter === 'ALL' || r.paymentType === typeFilter;
      const matchesSearch =
        !q ||
        r.receiptNumber.toLowerCase().includes(q) ||
        r.quoteNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerPhone.toLowerCase().includes(q) ||
        (r.transactionRef || '').toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [receipts, search, typeFilter]);

  const sorted = useMemo(
    () =>
      sortRows(filtered, sort, {
        receipt: (r) => r.paymentDate || r.receiptNumber,
        customer: (r) => r.customerName,
        type: (r) => r.paymentType,
        mode: (r) => r.paymentMode,
        amount: (r) => r.amountInr || 0,
        balance: (r) => r.balanceAfterPaymentInr || 0,
      }),
    [filtered, sort]
  );

  const stats = useMemo(() => {
    const total = receipts.reduce((s, r) => s + (r.amountInr || 0), 0);
    const advance = receipts
      .filter((r) => r.paymentType === 'Advance Payment')
      .reduce((s, r) => s + (r.amountInr || 0), 0);
    const milestone = receipts
      .filter((r) => r.paymentType === 'In-Between / Milestone Payment')
      .reduce((s, r) => s + (r.amountInr || 0), 0);
    const finalAmt = receipts
      .filter((r) => r.paymentType === 'Final Payment')
      .reduce((s, r) => s + (r.amountInr || 0), 0);
    return { total, advance, milestone, finalAmt };
  }, [receipts]);

  const handleQuickWhatsApp = async (
    e: React.MouseEvent,
    r: PaymentReceipt
  ) => {
    e.stopPropagation();
    const digits = r.customerPhone.replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(buildReceiptShareText(r));
    window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
    await onMarkSent(r, 'WhatsApp');
  };

  const handleQuickEmail = async (e: React.MouseEvent, r: PaymentReceipt) => {
    e.stopPropagation();
    const subject = encodeURIComponent(
      `Payment Receipt ${r.receiptNumber} - ${r.paymentType} (${r.quoteNumber})`
    );
    const body = encodeURIComponent(
      buildReceiptShareText(r).replace(/\*/g, '')
    );
    window.location.href = `mailto:${r.customerEmail || ''}?subject=${subject}&body=${body}`;
    await onMarkSent(r, 'Email');
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Payment Receipts
          </h2>
          <p className="text-xs text-slate-500">
            Record Advance, Milestone, and Final payments against accepted quotes and send receipts to customers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt #, quote #, customer, UTR..."
              className="w-64 rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Payment Types</option>
            {PAYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onCreateReceipt(acceptedQuotes[0]?.id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Record Payment
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Total Collected</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatInr(stats.total)}
          </div>
          <div className="text-[11px] text-slate-400">
            {receipts.length} receipt{receipts.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-2xs">
          <div className="text-xs font-medium text-amber-800">Advance Payments</div>
          <div className="mt-1 text-xl font-bold text-amber-900">
            {formatInr(stats.advance)}
          </div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 shadow-2xs">
          <div className="text-xs font-medium text-blue-800">In-Between Payments</div>
          <div className="mt-1 text-xl font-bold text-blue-900">
            {formatInr(stats.milestone)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 shadow-2xs">
          <div className="text-xs font-medium text-emerald-800">Final Payments</div>
          <div className="mt-1 text-xl font-bold text-emerald-900">
            {formatInr(stats.finalAmt)}
          </div>
        </div>
      </div>

      {/* Receipts Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Receipt className="mx-auto h-10 w-10 text-emerald-500" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {receipts.length === 0
              ? 'No payment receipts recorded yet'
              : 'No matching payment receipts'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {receipts.length === 0
              ? 'Record an Advance, In-Between, or Final payment against an accepted quote to generate and send a receipt.'
              : 'Try adjusting your search or payment type filter.'}
          </p>
          {receipts.length === 0 && (
            <button
              type="button"
              onClick={() => onCreateReceipt(acceptedQuotes[0]?.id)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Record First Payment
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Native Mobile Receipt Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((r) => {
              const existingInv = invoices.find(
                (i) => i.quotationId === r.quotationId
              );
              return (
                <div
                  key={r.id}
                  onClick={() => onEditReceipt(r)}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs active:scale-[0.99] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {r.receiptNumber}
                      </div>
                      <div className="text-xs font-medium text-slate-600">
                        {r.customerName} · {r.quoteNumber}
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      {r.paymentType}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {r.paymentDate} · {r.paymentMode}
                    </span>
                    <div className="text-right">
                      <span className="text-sm font-bold text-emerald-700">
                        {formatInr(r.amountInr)}
                      </span>
                      <span className="ml-1.5 text-[11px] text-slate-500">
                        Bal: {formatInr(r.balanceAfterPaymentInr)}
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {existingInv && onEditInvoice && (
                      <button
                        type="button"
                        onClick={() => onEditInvoice(existingInv)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                          existingInv.status === 'Draft'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                        }`}
                      >
                        <FileCheck2 className="h-3 w-3" />
                        {existingInv.invoiceNumber} ({existingInv.status})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleQuickWhatsApp(e, r)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                    >
                      <Send className="h-3 w-3" />
                      WA
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleQuickEmail(e, r)}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800"
                    >
                      <Mail className="h-3 w-3" />
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => openPrintableReceipt(r)}
                      className="ml-auto rounded-lg border border-slate-200 p-1.5 text-slate-600"
                      title="Print PDF"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <SortableTh label="Receipt #" sortKey="receipt" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Customer & Quote" sortKey="customer" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Payment Type" sortKey="type" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Mode & Ref" sortKey="mode" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Amount Paid" sortKey="amount" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Balance" sortKey="balance" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <th className="px-4 py-3 text-right">Send / Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onEditReceipt(r)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-900">
                        {r.receiptNumber}
                      </div>
                      <div className="text-xs text-slate-500">{r.paymentDate}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-900">
                        {r.customerName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.quoteNumber} · {r.customerPhone}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          TYPE_BADGE[r.paymentType]
                        }`}
                      >
                        {r.paymentType}
                      </span>
                      {r.sentVia && (
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Sent via {r.sentVia}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{r.paymentMode}</div>
                      {r.transactionRef && (
                        <div className="text-slate-500">Ref: {r.transactionRef}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top font-bold text-emerald-700">
                      {formatInr(r.amountInr)}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs font-semibold text-slate-700">
                      {formatInr(r.balanceAfterPaymentInr)}
                    </td>
                    <td
                      className="px-4 py-3.5 align-top text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        {(() => {
                          const totalPaid = paidByQuote[r.quotationId] || 0;
                          const isFullyPaid =
                            r.quoteTotalInr > 0 && totalPaid >= r.quoteTotalInr;
                          const existingInv = invoices.find(
                            (inv) => inv.quotationId === r.quotationId
                          );
                          if (existingInv && onEditInvoice) {
                            return (
                              <button
                                type="button"
                                onClick={() => onEditInvoice(existingInv)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                  existingInv.status === 'Draft'
                                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                                }`}
                                title={`Open ${existingInv.status} Invoice ${existingInv.invoiceNumber}`}
                              >
                                <FileCheck2 className="h-3 w-3" />
                                {existingInv.invoiceNumber} ({existingInv.status})
                              </button>
                            );
                          }
                          if (isFullyPaid && onCreateInvoice) {
                            return (
                              <button
                                type="button"
                                onClick={() => onCreateInvoice(r.quotationId)}
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                                title="Full payment received — Create Tax Invoice"
                              >
                                <FileCheck2 className="h-3 w-3" />
                                Create Invoice
                              </button>
                            );
                          }
                          return null;
                        })()}
                        <button
                          type="button"
                          onClick={(e) => handleQuickWhatsApp(e, r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          title="Send Receipt via WhatsApp"
                        >
                          <Send className="h-3 w-3" />
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleQuickEmail(e, r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                          title="Send Receipt via Email"
                        >
                          <Mail className="h-3 w-3" />
                          Email
                        </button>
                        <button
                          type="button"
                          onClick={() => openPrintableReceipt(r)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Print / Save PDF"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Native Mobile FAB */}
      <button
        type="button"
        onClick={() => onCreateReceipt(acceptedQuotes[0]?.id)}
        aria-label="Record Payment"
        className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 active:scale-95 transition md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
