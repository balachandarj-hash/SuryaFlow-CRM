import { useMemo, useState } from 'react';
import {
  Search,
  FileCheck2,
  Send,
  Mail,
  Printer,
  Zap,
} from 'lucide-react';
import { Invoice, formatInr } from '../types';
import { buildInvoiceShareText, openPrintableInvoice } from './InvoiceModal';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface InvoicesViewProps {
  invoices: Invoice[];
  onEditInvoice: (inv: Invoice) => void;
  onMarkSent: (inv: Invoice, via: 'WhatsApp' | 'Email') => Promise<void>;
}

export function InvoicesView({
  invoices,
  onEditInvoice,
  onMarkSent,
}: InvoicesViewProps) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortState | null>({ key: 'invoice', dir: 'desc' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.quoteNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerPhone.toLowerCase().includes(q) ||
        inv.inverterSerialNumber.toLowerCase().includes(q) ||
        inv.panelSerialNumbers.some((sn) => sn.toLowerCase().includes(q))
      );
    });
  }, [invoices, search]);

  const sorted = useMemo(
    () =>
      sortRows(filtered, sort, {
        invoice: (inv) => inv.invoiceDate || inv.invoiceNumber,
        customer: (inv) => inv.customerName,
        system: (inv) => inv.capacityKw || 0,
        total: (inv) => inv.totalAmountInr || 0,
        status: (inv) => inv.status,
      }),
    [filtered, sort]
  );

  const handleQuickWhatsApp = async (e: React.MouseEvent, inv: Invoice) => {
    e.stopPropagation();
    if (inv.status === 'Draft') return;
    const digits = inv.customerPhone.replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(buildInvoiceShareText(inv));
    window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
    await onMarkSent(inv, 'WhatsApp');
  };

  const handleQuickEmail = async (e: React.MouseEvent, inv: Invoice) => {
    e.stopPropagation();
    if (inv.status === 'Draft') return;
    const subject = encodeURIComponent(
      `Tax Invoice ${inv.invoiceNumber} - ${inv.capacityKw || 3} kW Solar Plant`
    );
    const body = encodeURIComponent(
      buildInvoiceShareText(inv).replace(/\*/g, '')
    );
    window.location.href = `mailto:${inv.customerEmail || ''}?subject=${subject}&body=${body}`;
    await onMarkSent(inv, 'Email');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Tax Invoices</h2>
          <p className="text-xs text-slate-500">
            Auto-created as Drafts when 100% payment is recorded in Payment Receipts. Enter Panel &amp; Inverter serial numbers to issue.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, quote #, customer, S/N..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Invoices Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FileCheck2 className="mx-auto h-10 w-10 text-indigo-500" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {invoices.length === 0
              ? 'No tax invoices yet'
              : 'No matching tax invoices'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {invoices.length === 0
              ? 'A Draft Tax Invoice is automatically created once final payment totaling 100% of an Accepted quote is recorded in Payment Receipts.'
              : 'Try adjusting your search query.'}
          </p>
        </div>
      ) : (
        <>
          {/* Native Mobile Invoice Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((inv) => {
              const isDraft = inv.status === 'Draft';
              return (
                <div
                  key={inv.id}
                  onClick={() => onEditInvoice(inv)}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs active:scale-[0.99] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {inv.invoiceNumber}
                      </div>
                      <div className="text-xs font-medium text-slate-600">
                        {inv.customerName} · {inv.quoteNumber}
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        inv.status === 'Sent'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : inv.status === 'Issued'
                            ? 'border-blue-200 bg-blue-50 text-blue-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {inv.invoiceDate}
                      {inv.panelSerialNumbers.length > 0
                        ? ` · ${inv.panelSerialNumbers.length} Panel S/Ns`
                        : ' · S/Ns pending'}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {formatInr(inv.totalAmountInr)}
                    </span>
                  </div>

                  <div
                    className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isDraft ? (
                      <button
                        type="button"
                        onClick={() => onEditInvoice(inv)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                      >
                        Enter S/Ns &amp; Issue
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => handleQuickWhatsApp(e, inv)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          <Send className="h-3 w-3" />
                          WA
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleQuickEmail(e, inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800"
                        >
                          <Mail className="h-3 w-3" />
                          Email
                        </button>
                        <button
                          type="button"
                          onClick={() => openPrintableInvoice(inv)}
                          className="ml-auto rounded-lg border border-slate-200 p-1.5 text-slate-600"
                          title="Print PDF"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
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
                  <SortableTh label="Invoice #" sortKey="invoice" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Customer & Quote" sortKey="customer" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="System & Serial Nos." sortKey="system" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Invoice Total" sortKey="total" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Status" sortKey="status" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((inv) => {
                  const isDraft = inv.status === 'Draft';
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onEditInvoice(inv)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900">
                          {inv.invoiceNumber}
                        </div>
                        <div className="text-xs text-slate-500">{inv.invoiceDate}</div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900">
                          {inv.customerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {inv.quoteNumber} · {inv.customerPhone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                          <Zap className="h-3 w-3" />
                          {inv.capacityKw || 3} kW · {inv.systemType || 'On-Grid'}
                        </span>
                        <div className="mt-1 text-slate-600">
                          Panels: {inv.panelSerialNumbers.length} S/Ns · Inverter S/N:{' '}
                          <span className="font-mono font-semibold">
                            {inv.inverterSerialNumber || 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top font-bold text-slate-900">
                        {formatInr(inv.totalAmountInr)}
                        <div className="text-xs font-normal text-emerald-700">
                          Paid in full
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            inv.status === 'Sent'
                              ? 'border-blue-200 bg-blue-50 text-blue-700'
                              : inv.status === 'Issued'
                                ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                        {inv.sentVia && (
                          <div className="mt-1 text-[11px] text-slate-500">
                            via {inv.sentVia}
                          </div>
                        )}
                      </td>
                      <td
                        className="px-4 py-3.5 align-top text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {isDraft ? (
                            <button
                              type="button"
                              onClick={() => onEditInvoice(inv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              Enter S/Ns &amp; Issue
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={(e) => handleQuickWhatsApp(e, inv)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                                title="Send Invoice via WhatsApp"
                              >
                                <Send className="h-3 w-3" />
                                WhatsApp
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleQuickEmail(e, inv)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                                title="Send Invoice via Email"
                              >
                                <Mail className="h-3 w-3" />
                                Email
                              </button>
                              <button
                                type="button"
                                onClick={() => openPrintableInvoice(inv)}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                title="Print / Save PDF"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}
    </div>
  );
}
