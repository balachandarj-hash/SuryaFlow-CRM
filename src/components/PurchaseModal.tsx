import { useMemo, useRef, useState } from 'react';
import {
  X,
  ShoppingCart,
  Plus,
  Trash2,
  Building2,
  FileUp,
  FileText,
} from 'lucide-react';
import {
  ParsedPurchasePdf,
  parsePurchaseBillPdf,
} from '../lib/pdfPurchaseParser';
import {
  MaterialPurchase,
  PAYMENT_METHODS,
  PURCHASE_CATEGORIES,
  PURCHASE_GST_RATES,
  PURCHASE_UNITS,
  PaymentMethod,
  PurchaseCategory,
  PurchaseLineItem,
  PurchasePaymentStatus,
  SolarLead,
  Vendor,
  formatInr,
} from '../types';

interface PurchaseModalProps {
  purchase: MaterialPurchase | null;
  initialPdfData?: ParsedPurchasePdf | null;
  nextPurchaseNumber: string;
  leads: SolarLead[];
  vendors: Vendor[];
  onQuickAddVendor?: (
    data: Omit<Vendor, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<string | void>;
  onClose: () => void;
  onSave: (
    data: Omit<MaterialPurchase, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

function makeEmptyItem(): PurchaseLineItem {
  return {
    id: `pitem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: '',
    hsnSac: '85414300',
    quantity: 1,
    unit: 'Nos',
    unitPriceInr: 0,
    gstRatePercent: 5,
    taxableAmountInr: 0,
    gstAmountInr: 0,
    totalInr: 0,
  };
}

function recalcItem(item: PurchaseLineItem): PurchaseLineItem {
  const qty = Math.max(0, Number(item.quantity) || 0);
  const rate = Math.max(0, Number(item.unitPriceInr) || 0);
  const gstPct = Math.max(0, Number(item.gstRatePercent) || 0);
  const taxable = Math.round(qty * rate);
  const gst = Math.round((taxable * gstPct) / 100);
  return {
    ...item,
    quantity: qty,
    unitPriceInr: rate,
    gstRatePercent: gstPct,
    taxableAmountInr: taxable,
    gstAmountInr: gst,
    totalInr: taxable + gst,
  };
}

export function PurchaseModal({
  purchase,
  initialPdfData,
  nextPurchaseNumber,
  leads,
  vendors,
  onQuickAddVendor,
  onClose,
  onSave,
  onDelete,
}: PurchaseModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const findMatchingVendor = (gstin?: string, name?: string) => {
    if (gstin) {
      const byGstin = vendors.find(
        (v) => v.gstin && v.gstin.toUpperCase() === gstin.toUpperCase()
      );
      if (byGstin) return byGstin;
    }
    if (name) {
      const lower = name.toLowerCase();
      return vendors.find(
        (v) =>
          v.name.toLowerCase() === lower ||
          v.name.toLowerCase().includes(lower) ||
          lower.includes(v.name.toLowerCase())
      );
    }
    return undefined;
  };

  const initialMatchedVendor =
    !purchase && initialPdfData
      ? findMatchingVendor(initialPdfData.vendorGstin, initialPdfData.vendorName)
      : undefined;

  const [purchaseNumber, setPurchaseNumber] = useState(
    purchase?.purchaseNumber ?? nextPurchaseNumber
  );
  const [purchaseDate, setPurchaseDate] = useState(
    purchase?.purchaseDate ?? initialPdfData?.vendorInvoiceDate ?? today
  );
  const [vendorId, setVendorId] = useState(
    purchase?.vendorId ?? initialMatchedVendor?.id ?? ''
  );
  const [vendorName, setVendorName] = useState(
    purchase?.vendorName ??
      initialMatchedVendor?.name ??
      initialPdfData?.vendorName ??
      ''
  );
  const [vendorGstin, setVendorGstin] = useState(
    purchase?.vendorGstin ??
      initialMatchedVendor?.gstin ??
      initialPdfData?.vendorGstin ??
      ''
  );
  const [vendorPhone, setVendorPhone] = useState(
    purchase?.vendorPhone ??
      initialMatchedVendor?.phone ??
      initialPdfData?.vendorPhone ??
      ''
  );
  const [savingVendor, setSavingVendor] = useState(false);
  const [vendorSavedMsg, setVendorSavedMsg] = useState('');
  const [vendorInvoiceNumber, setVendorInvoiceNumber] = useState(
    purchase?.vendorInvoiceNumber ?? initialPdfData?.vendorInvoiceNumber ?? ''
  );
  const [vendorInvoiceDate, setVendorInvoiceDate] = useState(
    purchase?.vendorInvoiceDate ?? initialPdfData?.vendorInvoiceDate ?? ''
  );
  const [leadId, setLeadId] = useState(purchase?.leadId ?? '');
  const [category, setCategory] = useState<PurchaseCategory>(
    purchase?.category ??
      initialPdfData?.category ??
      initialMatchedVendor?.category ??
      'Solar Panels'
  );
  const [items, setItems] = useState<PurchaseLineItem[]>(
    purchase?.items && purchase.items.length > 0
      ? purchase.items
      : initialPdfData?.items && initialPdfData.items.length > 0
        ? initialPdfData.items
        : [makeEmptyItem()]
  );

  const [parsedPdfInfo, setParsedPdfInfo] = useState<ParsedPurchasePdf | null>(
    initialPdfData ?? null
  );
  const [parsingPdf, setParsingPdf] = useState(false);
  const [showRawPdfText, setShowRawPdfText] = useState(false);

  const [paymentStatus, setPaymentStatus] = useState<PurchasePaymentStatus>(
    purchase?.paymentStatus ?? 'Unpaid'
  );
  const [paidAmountInr, setPaidAmountInr] = useState<string>(
    purchase ? String(purchase.paidAmountInr) : '0'
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMethod>(
    purchase?.paymentMode ?? 'NEFT / RTGS / IMPS'
  );
  const [paymentRef, setPaymentRef] = useState(purchase?.paymentRef ?? '');
  const [notes, setNotes] = useState(purchase?.notes ?? '');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const totals = useMemo(() => {
    const subtotalInr = items.reduce((s, it) => s + (it.taxableAmountInr || 0), 0);
    const gstTotalInr = items.reduce((s, it) => s + (it.gstAmountInr || 0), 0);
    const totalAmountInr = subtotalInr + gstTotalInr;
    return { subtotalInr, gstTotalInr, totalAmountInr };
  }, [items]);

  const updateItemField = (
    idx: number,
    patch: Partial<PurchaseLineItem>
  ) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? recalcItem({ ...it, ...patch }) : it))
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, makeEmptyItem()]);
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleStatusChange = (nextStatus: PurchasePaymentStatus) => {
    setPaymentStatus(nextStatus);
    if (nextStatus === 'Paid') {
      setPaidAmountInr(String(totals.totalAmountInr));
    } else if (nextStatus === 'Unpaid') {
      setPaidAmountInr('0');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!purchaseNumber.trim()) {
      setError('Purchase number is required.');
      return;
    }
    if (!vendorName.trim()) {
      setError('Vendor name is required.');
      return;
    }
    const validItems = items
      .map(recalcItem)
      .filter((it) => it.description.trim().length > 0);
    if (validItems.length === 0) {
      setError('Please add at least one material line item with a description.');
      return;
    }

    const subtotalInr = validItems.reduce((s, it) => s + it.taxableAmountInr, 0);
    const gstTotalInr = validItems.reduce((s, it) => s + it.gstAmountInr, 0);
    const totalAmountInr = subtotalInr + gstTotalInr;

    const rawPaid = Math.max(0, Math.round(Number(paidAmountInr) || 0));
    const finalPaid =
      paymentStatus === 'Paid'
        ? totalAmountInr
        : paymentStatus === 'Unpaid'
          ? 0
          : Math.min(rawPaid, totalAmountInr);

    const linkedLead = leads.find((l) => l.id === leadId);

    const payload: Omit<
      MaterialPurchase,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt'
    > = {
      purchaseNumber: purchaseNumber.trim(),
      purchaseDate: purchaseDate || today,
      ...(vendorId ? { vendorId } : {}),
      vendorName: vendorName.trim(),
      ...(vendorGstin.trim()
        ? { vendorGstin: vendorGstin.trim().toUpperCase() }
        : {}),
      ...(vendorPhone.trim() ? { vendorPhone: vendorPhone.trim() } : {}),
      ...(vendorInvoiceNumber.trim()
        ? { vendorInvoiceNumber: vendorInvoiceNumber.trim() }
        : {}),
      ...(vendorInvoiceDate ? { vendorInvoiceDate } : {}),
      ...(linkedLead
        ? { leadId: linkedLead.id, customerName: linkedLead.contactName }
        : {}),
      category,
      items: validItems,
      subtotalInr,
      gstTotalInr,
      totalAmountInr,
      paymentStatus,
      paidAmountInr: finalPaid,
      ...(finalPaid > 0 ? { paymentMode } : {}),
      ...(finalPaid > 0 && paymentRef.trim()
        ? { paymentRef: paymentRef.trim() }
        : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    try {
      setSaving(true);
      await onSave(payload, purchase?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save purchase');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!purchase || !onDelete) return;
    try {
      setDeleting(true);
      await onDelete(purchase.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete purchase');
    } finally {
      setDeleting(false);
    }
  };

  const parsedPaid =
    paymentStatus === 'Paid'
      ? totals.totalAmountInr
      : paymentStatus === 'Unpaid'
        ? 0
        : Math.min(
            Math.max(0, Math.round(Number(paidAmountInr) || 0)),
            totals.totalAmountInr
          );
  const balanceDue = Math.max(0, totals.totalAmountInr - parsedPaid);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {purchase
                  ? `Material Purchase: ${purchase.purchaseNumber}`
                  : 'Record Vendor Material Purchase'}
              </h2>
              <p className="text-xs text-slate-500">
                Track vendor bills, material quantities, input GST credit &amp; vendor payments
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* PDF Bill Upload & Auto-Fill */}
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <FileUp className="h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-semibold text-slate-900">
                      {parsedPdfInfo
                        ? `Auto-filled from ${parsedPdfInfo.fileName}`
                        : 'Upload Vendor Bill PDF to Auto-Fill'}
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Reads Vendor Name, GSTIN, Bill #, Date, Line Items &amp; GST automatically
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {parsedPdfInfo?.rawText && (
                    <button
                      type="button"
                      onClick={() => setShowRawPdfText((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {showRawPdfText ? 'Hide PDF Text' : 'View PDF Text'}
                    </button>
                  )}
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
                        setError('');
                        setParsingPdf(true);
                        const parsed = await parsePurchaseBillPdf(file);
                        setParsedPdfInfo(parsed);
                        const matched = findMatchingVendor(
                          parsed.vendorGstin,
                          parsed.vendorName
                        );
                        if (matched) {
                          setVendorId(matched.id);
                          setVendorName(matched.name);
                          setVendorGstin(matched.gstin ?? parsed.vendorGstin ?? '');
                          setVendorPhone(matched.phone ?? parsed.vendorPhone ?? '');
                        } else {
                          setVendorId('');
                          if (parsed.vendorName) setVendorName(parsed.vendorName);
                          if (parsed.vendorGstin) setVendorGstin(parsed.vendorGstin);
                          if (parsed.vendorPhone) setVendorPhone(parsed.vendorPhone);
                        }
                        if (parsed.vendorInvoiceNumber) {
                          setVendorInvoiceNumber(parsed.vendorInvoiceNumber);
                        }
                        if (parsed.vendorInvoiceDate) {
                          setVendorInvoiceDate(parsed.vendorInvoiceDate);
                          setPurchaseDate(parsed.vendorInvoiceDate);
                        }
                        if (parsed.category) {
                          setCategory(parsed.category);
                        }
                        if (parsed.items.length > 0) {
                          setItems(parsed.items);
                        }
                      } catch (err) {
                        setError(
                          err instanceof Error
                            ? `PDF parse failed: ${err.message}`
                            : 'Failed to read PDF file'
                        );
                      } finally {
                        setParsingPdf(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={parsingPdf}
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    {parsingPdf
                      ? 'Reading PDF...'
                      : parsedPdfInfo
                        ? 'Upload Another PDF'
                        : 'Choose PDF'}
                  </button>
                </div>
              </div>

              {parsedPdfInfo?.warnings && parsedPdfInfo.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-[11px] text-amber-800 space-y-0.5">
                  {parsedPdfInfo.warnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              )}

              {showRawPdfText && parsedPdfInfo?.rawText && (
                <pre className="max-h-40 overflow-auto rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] text-slate-600 whitespace-pre-wrap">
                  {parsedPdfInfo.rawText}
                </pre>
              )}
            </div>

            {/* Purchase & Allocation */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Purchase # <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={purchaseNumber}
                  onChange={(e) => setPurchaseNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Purchase Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Material Category
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as PurchaseCategory)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  {PURCHASE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Allocate to Customer / Stock
                </label>
                <select
                  value={leadId}
                  onChange={(e) => setLeadId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">General Stock / Inventory</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.contactName}
                      {l.city ? ` (${l.city})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Vendor Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Building2 className="h-3.5 w-3.5 text-amber-600" />
                  Vendor &amp; Supplier Bill Details
                </div>
                {onQuickAddVendor &&
                  vendorName.trim() &&
                  !vendors.some(
                    (v) =>
                      v.id === vendorId ||
                      v.name.toLowerCase() === vendorName.trim().toLowerCase()
                  ) && (
                    <button
                      type="button"
                      disabled={savingVendor}
                      onClick={async () => {
                        try {
                          setSavingVendor(true);
                          setVendorSavedMsg('');
                          const newId = await onQuickAddVendor({
                            name: vendorName.trim(),
                            ...(vendorGstin.trim()
                              ? { gstin: vendorGstin.trim().toUpperCase() }
                              : {}),
                            ...(vendorPhone.trim()
                              ? { phone: vendorPhone.trim() }
                              : {}),
                            category,
                          });
                          if (typeof newId === 'string' && newId) {
                            setVendorId(newId);
                          }
                          setVendorSavedMsg('Saved to Vendors');
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : 'Failed to save vendor'
                          );
                        } finally {
                          setSavingVendor(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Plus className="h-3 w-3" />
                      {savingVendor ? 'Saving...' : 'Save to Vendors'}
                    </button>
                  )}
                {vendorSavedMsg && (
                  <span className="text-[11px] font-medium text-emerald-700">
                    {vendorSavedMsg}
                  </span>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Select Saved Vendor
                </label>
                <select
                  value={vendorId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    setVendorId(selectedId);
                    setVendorSavedMsg('');
                    const v = vendors.find((x) => x.id === selectedId);
                    if (v) {
                      setVendorName(v.name);
                      setVendorGstin(v.gstin ?? '');
                      setVendorPhone(v.phone ?? '');
                      if (!purchase && v.category) {
                        setCategory(v.category);
                      }
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">
                    {vendors.length > 0
                      ? '-- Choose a saved vendor or enter manually below --'
                      : '-- No saved vendors yet (enter details below & click Save to Vendors) --'}
                  </option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.gstin ? ` (${v.gstin})` : ''}
                      {v.category ? ` · ${v.category}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vendor / Supplier Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    placeholder="e.g., Premier Energies / Polycab Distributors"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vendor GSTIN
                  </label>
                  <input
                    type="text"
                    value={vendorGstin}
                    onChange={(e) => setVendorGstin(e.target.value.toUpperCase())}
                    placeholder="e.g., 33AABCP1234A1Z5"
                    maxLength={20}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vendor Phone
                  </label>
                  <input
                    type="tel"
                    value={vendorPhone}
                    onChange={(e) => setVendorPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vendor Tax Invoice / Bill No.
                  </label>
                  <input
                    type="text"
                    value={vendorInvoiceNumber}
                    onChange={(e) => setVendorInvoiceNumber(e.target.value)}
                    placeholder="e.g., PE/26-27/0842"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vendor Bill Date
                  </label>
                  <input
                    type="date"
                    value={vendorInvoiceDate}
                    onChange={(e) => setVendorInvoiceDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Purchased Materials &amp; Input GST
                </h3>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Material
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-[680px] w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold">
                    <tr>
                      <th className="px-2.5 py-2 text-left">Material Description</th>
                      <th className="px-2 py-2 text-left w-24">HSN/SAC</th>
                      <th className="px-2 py-2 text-right w-16">Qty</th>
                      <th className="px-2 py-2 text-left w-20">Unit</th>
                      <th className="px-2 py-2 text-right w-28">Rate (Excl. GST)</th>
                      <th className="px-2 py-2 text-right w-20">GST %</th>
                      <th className="px-2.5 py-2 text-right w-28">Total (₹)</th>
                      <th className="px-2 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {items.map((it, idx) => (
                      <tr key={it.id}>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={it.description}
                            onChange={(e) =>
                              updateItemField(idx, { description: e.target.value })
                            }
                            placeholder="e.g., Premier 550Wp TOPCon Panels"
                            className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="text"
                            value={it.hsnSac ?? ''}
                            onChange={(e) =>
                              updateItemField(idx, { hsnSac: e.target.value })
                            }
                            placeholder="85414300"
                            className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={it.quantity}
                            onChange={(e) =>
                              updateItemField(idx, {
                                quantity: Number(e.target.value),
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2 py-1.5 text-right text-xs focus:border-amber-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <select
                            value={it.unit}
                            onChange={(e) =>
                              updateItemField(idx, { unit: e.target.value })
                            }
                            className="w-full rounded border border-slate-200 bg-white px-1.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                          >
                            {PURCHASE_UNITS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={it.unitPriceInr}
                            onChange={(e) =>
                              updateItemField(idx, {
                                unitPriceInr: Number(e.target.value),
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2 py-1.5 text-right text-xs focus:border-amber-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <select
                            value={it.gstRatePercent}
                            onChange={(e) =>
                              updateItemField(idx, {
                                gstRatePercent: Number(e.target.value),
                              })
                            }
                            className="w-full rounded border border-slate-200 bg-white px-1.5 py-1.5 text-right text-xs focus:border-amber-500 focus:outline-none"
                          >
                            {PURCHASE_GST_RATES.map((r) => (
                              <option key={r} value={r}>
                                {r}%
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2.5 py-2 text-right font-semibold text-slate-900">
                          {formatInr(it.totalInr)}
                          <div className="text-[10px] font-normal text-slate-400">
                            GST: {formatInr(it.gstAmountInr)}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-center">
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="Remove line item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="flex flex-wrap justify-end gap-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <span className="text-slate-500">Taxable Value:</span>{' '}
                  <strong className="text-slate-900">
                    {formatInr(totals.subtotalInr)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Input GST:</span>{' '}
                  <strong className="text-indigo-700">
                    {formatInr(totals.gstTotalInr)}
                  </strong>
                </div>
                <div className="text-sm">
                  <span className="text-slate-600">Grand Total:</span>{' '}
                  <strong className="text-slate-900">
                    {formatInr(totals.totalAmountInr)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Vendor Payment Tracking */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  Vendor Payment Status
                </span>
                <span className="text-xs font-semibold text-slate-700">
                  Balance Payable:{' '}
                  <span className={balanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                    {formatInr(balanceDue)}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Payment Status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) =>
                      handleStatusChange(e.target.value as PurchasePaymentStatus)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Unpaid">Unpaid</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Paid Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={
                      paymentStatus === 'Paid'
                        ? totals.totalAmountInr
                        : paymentStatus === 'Unpaid'
                          ? 0
                          : paidAmountInr
                    }
                    onChange={(e) => setPaidAmountInr(e.target.value)}
                    disabled={paymentStatus !== 'Partially Paid'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(e.target.value as PaymentMethod)
                    }
                    disabled={paymentStatus === 'Unpaid'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    UTR / Cheque / Ref #
                  </label>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    disabled={paymentStatus === 'Unpaid'}
                    placeholder="Optional reference"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Notes / Delivery Challan / Remarks
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Transport details, DC number, warranty batch notes..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div>
              {purchase && onDelete && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-red-700">
                      Delete this purchase?
                    </span>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {deleting ? 'Deleting...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : purchase
                    ? 'Update Purchase'
                    : 'Save Purchase'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
