import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  FileText,
  Send,
  Mail,
  Printer,
  Zap,
  Receipt,
} from 'lucide-react';
import {
  PaymentReceipt,
  Quotation,
  QuoteStatus,
  calculateTamilNaduTopUp,
  formatInr,
} from '../types';
import {
  buildQuoteShareText,
  openPrintableProformaInvoice,
  openPrintableQuote,
} from './QuoteModal';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface QuotationsViewProps {
  quotations: Quotation[];
  receipts?: PaymentReceipt[];
  onCreateQuote: () => void;
  onEditQuote: (q: Quotation) => void;
  onMarkSent: (q: Quotation, via: 'WhatsApp' | 'Email') => Promise<void>;
  onStatusChange?: (q: Quotation, status: QuoteStatus) => Promise<void>;
  onRecordPayment?: (q: Quotation) => void;
}

const STATUS_BADGE: Record<QuoteStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Sent: 'bg-blue-50 text-blue-700 border-blue-200',
  Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function QuotationsView({
  quotations,
  receipts = [],
  onCreateQuote,
  onEditQuote,
  onMarkSent,
  onStatusChange,
  onRecordPayment,
}: QuotationsViewProps) {
  const paidByQuote = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of receipts) {
      map[r.quotationId] = (map[r.quotationId] || 0) + (r.amountInr || 0);
    }
    return map;
  }, [receipts]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | QuoteStatus>('ALL');
  const [sort, setSort] = useState<SortState | null>({ key: 'quote', dir: 'desc' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((qt) => {
      if (statusFilter !== 'ALL' && qt.status !== statusFilter) return false;
      if (!q) return true;
      return (
        qt.quoteNumber.toLowerCase().includes(q) ||
        qt.customerName.toLowerCase().includes(q) ||
        qt.customerPhone.toLowerCase().includes(q) ||
        (qt.panelBrand || '').toLowerCase().includes(q)
      );
    });
  }, [quotations, search, statusFilter]);

  const sorted = useMemo(
    () =>
      sortRows(filtered, sort, {
        quote: (q) => q.quoteDate || q.quoteNumber,
        customer: (q) => q.customerName,
        system: (q) => q.capacityKw || 0,
        total: (q) => q.totalAmountInr || 0,
        status: (q) => q.status,
      }),
    [filtered, sort]
  );

  const totalQuoted = useMemo(
    () => filtered.reduce((s, q) => s + (q.totalAmountInr || 0), 0),
    [filtered]
  );

  const handleQuickWhatsApp = async (e: React.MouseEvent, q: Quotation) => {
    e.stopPropagation();
    const digits = q.customerPhone.replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(buildQuoteShareText(q));
    await onMarkSent(q, 'WhatsApp');
    window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
  };

  const handleQuickEmail = async (e: React.MouseEvent, q: Quotation) => {
    e.stopPropagation();
    const subject = encodeURIComponent(
      `Solar Quotation ${q.quoteNumber} - ${q.capacityKw || 3} kW ${q.systemType || 'On-Grid'}`
    );
    const body = encodeURIComponent(buildQuoteShareText(q).replace(/\*/g, ''));
    await onMarkSent(q, 'Email');
    window.location.href = `mailto:${q.customerEmail || ''}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:min-w-[220px] sm:flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quote no, customer, phone..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | QuoteStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Sent">Sent</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>

          <div className="hidden items-center gap-4 border-l border-slate-200 pl-4 text-xs text-slate-600 md:flex">
            <span>
              <strong className="text-slate-900">{filtered.length}</strong> quotations
            </span>
            <span>
              <strong className="text-slate-900">{formatInr(totalQuoted)}</strong> total
              quoted
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateQuote}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          Create Quotation
        </button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {quotations.length === 0 ? 'No quotations yet' : 'No matching quotations'}
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Create an itemized solar quotation from any lead and send it directly via
            WhatsApp, Email, or PDF.
          </p>
          {quotations.length === 0 && (
            <button
              type="button"
              onClick={onCreateQuote}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Create First Quotation
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Native Mobile Quotation Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((q) => (
              <div
                key={q.id}
                onClick={() => onEditQuote(q)}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs active:scale-[0.99] transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {q.quoteNumber}
                    </div>
                    <div className="text-xs font-medium text-slate-600">
                      {q.customerName}
                    </div>
                  </div>
                  <select
                    value={q.status}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      e.stopPropagation();
                      onStatusChange?.(q, e.target.value as QuoteStatus);
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      q.status === 'Accepted'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : q.status === 'Sent'
                          ? 'border-blue-200 bg-blue-50 text-blue-800'
                          : q.status === 'Rejected'
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-slate-200 bg-slate-100 text-slate-700'
                    }`}
                  >
                    <option value="Draft">Draft</option>
                    <option value="Sent">Sent</option>
                    <option value="Accepted">Accepted</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {q.capacityKw ? `${q.capacityKw} kW ${q.systemType || ''}` : q.quoteDate}
                    {q.quoteDate ? ` · ${q.quoteDate}` : ''}
                  </span>
                  <div className="text-right">
                    <span className="text-sm font-bold text-slate-900">
                      {formatInr(q.totalAmountInr)}
                    </span>
                    <span className="ml-1.5 text-[11px] text-emerald-700 font-medium">
                      (Net {formatInr(q.netCustomerPayableInr)})
                    </span>
                  </div>
                </div>

                <div
                  className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {q.status === 'Accepted' && onRecordPayment && (
                    <button
                      type="button"
                      onClick={() => onRecordPayment(q)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                    >
                      <Receipt className="h-3 w-3" />
                      Pay
                    </button>
                  )}
                  {q.status === 'Accepted' &&
                    (paidByQuote[q.id] || 0) < q.totalAmountInr && (
                      <button
                        type="button"
                        onClick={() => openPrintableProformaInvoice(q)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-800"
                      >
                        <FileText className="h-3 w-3" />
                        Proforma
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={(e) => handleQuickWhatsApp(e, q)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                  >
                    <Send className="h-3 w-3" />
                    WA
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleQuickEmail(e, q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800"
                  >
                    <Mail className="h-3 w-3" />
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintableQuote(q)}
                    className="ml-auto rounded-lg border border-slate-200 p-1.5 text-slate-600"
                    title="Print PDF"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <SortableTh label="Quote #" sortKey="quote" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Customer" sortKey="customer" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="System" sortKey="system" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Total (incl. GST)" sortKey="total" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Status" sortKey="status" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <th className="px-4 py-3 text-right">Send / Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((q) => (
                  <tr
                    key={q.id}
                    onClick={() => onEditQuote(q)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-900">{q.quoteNumber}</div>
                      <div className="text-xs text-slate-500">{q.quoteDate}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-900">
                        {q.customerName}
                      </div>
                      <div className="text-xs text-slate-500">{q.customerPhone}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        <Zap className="h-3 w-3" />
                        {q.capacityKw || 3} kW · {q.systemType || 'On-Grid'}
                      </span>
                      <div className="mt-1 text-xs text-slate-500">
                        {[q.panelBrand, q.inverterBrand].filter(Boolean).join(' + ')}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top font-semibold text-slate-900">
                      {formatInr(q.totalAmountInr)}
                      {(() => {
                        const central = q.estimatedSubsidyInr || 0;
                        if (!central) return null;
                        const tnTopUp =
                          q.subsidyEligible !== false && central <= 78000
                            ? calculateTamilNaduTopUp(
                                q.capacityKw,
                                q.systemType,
                                undefined,
                                true
                              )
                            : 0;
                        const totalSub = central + tnTopUp;
                        return (
                          <div className="text-xs font-normal text-emerald-700">
                            Subsidy: -{formatInr(totalSub)}
                          </div>
                        );
                      })()}
                    </td>
                    <td
                      className="px-4 py-3.5 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {onStatusChange ? (
                        <select
                          value={q.status}
                          onChange={(e) =>
                            onStatusChange(q, e.target.value as QuoteStatus)
                          }
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold focus:outline-none cursor-pointer ${
                            STATUS_BADGE[q.status]
                          }`}
                        >
                          <option value="Draft">Draft</option>
                          <option value="Sent">Sent</option>
                          <option value="Accepted">Accepted</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      ) : (
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            STATUS_BADGE[q.status]
                          }`}
                        >
                          {q.status}
                        </span>
                      )}
                      {q.sentVia && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          via {q.sentVia}
                        </div>
                      )}
                    </td>
                    <td
                      className="px-4 py-3.5 align-top text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        {onRecordPayment && (
                          <button
                            type="button"
                            disabled={q.status !== 'Accepted'}
                            onClick={() => onRecordPayment(q)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                              q.status === 'Accepted'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                            }`}
                            title={
                              q.status === 'Accepted'
                                ? 'Record payment & move to Payment Receipts'
                                : 'Available only when quote is Accepted'
                            }
                          >
                            <Receipt className="h-3 w-3" />
                            Record Payment
                          </button>
                        )}
                        {q.status === 'Accepted' &&
                          (paidByQuote[q.id] || 0) < q.totalAmountInr && (
                            <button
                              type="button"
                              onClick={() => openPrintableProformaInvoice(q)}
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                              title="Proforma Invoice for Bank Submission (full project value, without pending amount)"
                            >
                              <FileText className="h-3 w-3" />
                              Proforma
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={(e) => handleQuickWhatsApp(e, q)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          title="Send via WhatsApp"
                        >
                          <Send className="h-3 w-3" />
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleQuickEmail(e, q)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                          title="Send via Email"
                        >
                          <Mail className="h-3 w-3" />
                          Email
                        </button>
                        <button
                          type="button"
                          onClick={() => openPrintableQuote(q)}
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
        onClick={onCreateQuote}
        aria-label="New Quotation"
        className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-600/30 active:scale-95 transition md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
