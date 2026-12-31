import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  ShoppingCart,
  IndianRupee,
  Building2,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileUp,
} from 'lucide-react';
import {
  ParsedPurchasePdf,
  parsePurchaseBillPdf,
} from '../lib/pdfPurchaseParser';
import {
  MaterialPurchase,
  PURCHASE_CATEGORIES,
  PurchasePaymentStatus,
  formatInr,
} from '../types';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface PurchasesViewProps {
  purchases: MaterialPurchase[];
  vendorCount?: number;
  onCreatePurchase: () => void;
  onCreateFromPdf: (parsed: ParsedPurchasePdf) => void;
  onEditPurchase: (purchase: MaterialPurchase) => void;
  onManageVendors: () => void;
}

export function PurchasesView({
  purchases,
  vendorCount = 0,
  onCreatePurchase,
  onCreateFromPdf,
  onEditPurchase,
  onManageVendors,
}: PurchasesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PurchasePaymentStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [sort, setSort] = useState<SortState | null>({ key: 'purchase', dir: 'desc' });
  const [parsingPdf, setParsingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (statusFilter !== 'All' && p.paymentStatus !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'All' && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.purchaseNumber.toLowerCase().includes(q) ||
        p.vendorName.toLowerCase().includes(q) ||
        (p.vendorGstin || '').toLowerCase().includes(q) ||
        (p.vendorInvoiceNumber || '').toLowerCase().includes(q) ||
        (p.customerName || '').toLowerCase().includes(q) ||
        p.items.some((item) => item.description.toLowerCase().includes(q))
      );
    });
  }, [purchases, search, statusFilter, categoryFilter]);

  const sorted = useMemo(
    () =>
      sortRows(filtered, sort, {
        purchase: (p) => p.purchaseDate || p.purchaseNumber,
        vendor: (p) => p.vendorName,
        category: (p) => p.category,
        taxable: (p) => p.subtotalInr || 0,
        total: (p) => p.totalAmountInr || 0,
        status: (p) => p.paymentStatus,
      }),
    [filtered, sort]
  );

  const stats = useMemo(() => {
    const totalSpend = purchases.reduce((s, p) => s + (p.totalAmountInr || 0), 0);
    const inputGst = purchases.reduce((s, p) => s + (p.gstTotalInr || 0), 0);
    const totalPaid = purchases.reduce((s, p) => s + (p.paidAmountInr || 0), 0);
    const pendingPayable = Math.max(0, totalSpend - totalPaid);
    return { totalSpend, inputGst, totalPaid, pendingPayable };
  }, [purchases]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Material Purchases</h2>
          <p className="text-xs text-slate-500">
            Record vendor bills, solar panels, inverters, structures &amp; BOS material purchases, input GST, and vendor payments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                setPdfError('');
                setParsingPdf(true);
                const parsed = await parsePurchaseBillPdf(file);
                onCreateFromPdf(parsed);
              } catch (err) {
                setPdfError(
                  err instanceof Error
                    ? `Could not read PDF: ${err.message}`
                    : 'Could not read PDF file'
                );
              } finally {
                setParsingPdf(false);
              }
            }}
          />
          <button
            type="button"
            onClick={onManageVendors}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Building2 className="h-4 w-4 text-amber-600" />
            Vendors ({vendorCount})
          </button>
          <button
            type="button"
            disabled={parsingPdf}
            onClick={() => pdfInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" />
            {parsingPdf ? 'Reading PDF...' : 'Upload PDF Bill'}
          </button>
          <button
            type="button"
            onClick={onCreatePurchase}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Record Purchase
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {pdfError}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Purchases</span>
            <ShoppingCart className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900">
            {formatInr(stats.totalSpend)}
          </div>
          <div className="text-[11px] text-slate-400">
            {purchases.length} vendor bill{purchases.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Input GST Credit</span>
            <IndianRupee className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1 text-lg font-bold text-indigo-700">
            {formatInr(stats.inputGst)}
          </div>
          <div className="text-[11px] text-slate-400">Eligible ITC</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Paid to Vendors</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-lg font-bold text-emerald-700">
            {formatInr(stats.totalPaid)}
          </div>
          <div className="text-[11px] text-slate-400">Settled amount</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Payables</span>
            <Clock className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-1 text-lg font-bold text-rose-700">
            {formatInr(stats.pendingPayable)}
          </div>
          <div className="text-[11px] text-slate-400">Balance due to vendors</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search purchase #, vendor, GSTIN, bill #, customer, item..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-amber-500 focus:bg-white focus:outline-none"
          >
            <option value="All">All Categories</option>
            {PURCHASE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | PurchasePaymentStatus)
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-amber-500 focus:bg-white focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Paid">Paid</option>
          </select>
        </div>
      </div>

      {/* Purchases Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ShoppingCart className="mx-auto h-10 w-10 text-amber-500" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {purchases.length === 0
              ? 'No material purchases recorded yet'
              : 'No matching material purchases'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {purchases.length === 0
              ? 'Record your vendor purchases for solar panels, inverters, structures, and BOS materials to track costs & input GST.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {purchases.length === 0 && (
            <button
              type="button"
              onClick={onCreatePurchase}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Record First Purchase
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Native Mobile Purchase Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((p) => {
              const balance = Math.max(0, (p.totalAmountInr || 0) - (p.paidAmountInr || 0));
              const statusClass =
                p.paymentStatus === 'Paid'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : p.paymentStatus === 'Partially Paid'
                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                    : 'bg-rose-100 text-rose-800 border-rose-200';
              return (
                <div
                  key={p.id}
                  onClick={() => onEditPurchase(p)}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs active:scale-[0.99] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {p.vendorName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.purchaseNumber} · {p.purchaseDate}
                        {p.vendorInvoiceNumber ? ` · Bill ${p.vendorInvoiceNumber}` : ''}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusClass}`}
                    >
                      {p.paymentStatus}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {p.category}
                    </span>
                    <div className="text-right">
                      <span className="text-sm font-bold text-slate-900">
                        {formatInr(p.totalAmountInr)}
                      </span>
                      {balance > 0 && (
                        <span className="ml-1.5 text-[11px] font-medium text-rose-600">
                          (Due {formatInr(balance)})
                        </span>
                      )}
                    </div>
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
                  <SortableTh label="Purchase #" sortKey="purchase" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Vendor & Bill" sortKey="vendor" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Category & Allocation" sortKey="category" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Taxable + GST" sortKey="taxable" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Total & Paid" sortKey="total" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                  <SortableTh label="Status" sortKey="status" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((p) => {
                  const balance = Math.max(0, (p.totalAmountInr || 0) - (p.paidAmountInr || 0));
                  const statusClass =
                    p.paymentStatus === 'Paid'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : p.paymentStatus === 'Partially Paid'
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : 'bg-rose-100 text-rose-800 border-rose-200';
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onEditPurchase(p)}
                      className="cursor-pointer transition hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {p.purchaseNumber}
                        </div>
                        <div className="text-xs text-slate-500">{p.purchaseDate}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-1.5 font-medium text-slate-900">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          {p.vendorName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {p.vendorInvoiceNumber
                            ? `Bill: ${p.vendorInvoiceNumber}${p.vendorInvoiceDate ? ` (${p.vendorInvoiceDate})` : ''}`
                            : 'No bill #'}
                          {p.vendorGstin ? ` · GSTIN: ${p.vendorGstin}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {p.category}
                        </span>
                        <div className="mt-1 text-xs text-slate-500">
                          {p.customerName
                            ? `Project: ${p.customerName}`
                            : 'General Stock / Inventory'}
                          {` · ${p.items.length} item${p.items.length === 1 ? '' : 's'}`}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-xs">
                        <div className="text-slate-700">
                          Taxable: <span className="font-medium">{formatInr(p.subtotalInr)}</span>
                        </div>
                        <div className="text-indigo-700">
                          Input GST: <span className="font-medium">{formatInr(p.gstTotalInr)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {formatInr(p.totalAmountInr)}
                        </div>
                        <div className="text-xs text-slate-500">
                          Paid: {formatInr(p.paidAmountInr)}
                          {balance > 0 ? ` · Bal: ${formatInr(balance)}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusClass}`}
                        >
                          {p.paymentStatus === 'Paid' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : p.paymentStatus === 'Partially Paid' ? (
                            <Clock className="h-3 w-3" />
                          ) : (
                            <AlertCircle className="h-3 w-3" />
                          )}
                          {p.paymentStatus}
                        </span>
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

      {/* Native Mobile FAB */}
      <button
        type="button"
        onClick={onCreatePurchase}
        aria-label="Record Purchase"
        className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-600/30 active:scale-95 transition md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
