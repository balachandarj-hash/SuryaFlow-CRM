import { useMemo, useState } from 'react';
import {
  X,
  Receipt,
  Trash2,
  Send,
  Mail,
  Printer,
  Copy,
  Check,
} from 'lucide-react';
import {
  COMPANY_PROFILE,
  PAYMENT_METHODS,
  PAYMENT_TYPES,
  PaymentMethod,
  PaymentReceipt,
  PaymentType,
  Quotation,
  formatInr,
} from '../types';

interface ReceiptModalProps {
  receipt: PaymentReceipt | null;
  defaultQuotationId?: string;
  nextReceiptNumber: string;
  quotations: Quotation[];
  existingReceipts: PaymentReceipt[];
  onClose: () => void;
  onSave: (
    data: Omit<PaymentReceipt, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function buildReceiptShareText(r: {
  receiptNumber: string;
  quoteNumber: string;
  customerName: string;
  paymentType: PaymentType;
  paymentDate: string;
  amountInr: number;
  paymentMode: PaymentMethod;
  transactionRef?: string;
  quoteTotalInr: number;
  previouslyPaidInr: number;
  balanceAfterPaymentInr: number;
}): string {
  const lines = [
    `*${COMPANY_PROFILE.name}*`,
    `GSTIN: ${COMPANY_PROFILE.gstin}`,
    `*Payment Receipt — ${r.receiptNumber}*`,
    `Dear ${r.customerName},`,
    ``,
    `Thank you! We confirm receipt of your payment against Quotation *${r.quoteNumber}*:`,
    `• *Payment Type:* ${r.paymentType}`,
    `• *Amount Received:* ${formatInr(r.amountInr)}`,
    `• *Payment Date:* ${r.paymentDate}`,
    `• *Payment Mode:* ${r.paymentMode}${r.transactionRef ? ` (Ref: ${r.transactionRef})` : ''}`,
    ``,
    `*Account Summary:*`,
    `• *Total Project Value (incl. GST):* ${formatInr(r.quoteTotalInr)}`,
    `• *Previously Paid:* ${formatInr(r.previouslyPaidInr)}`,
    `• *This Payment:* ${formatInr(r.amountInr)}`,
    `• *Balance Remaining:* ${formatInr(r.balanceAfterPaymentInr)}`,
    ``,
    `Branch: ${COMPANY_PROFILE.branchAddress}`,
    `Thank you for choosing ${COMPANY_PROFILE.name}!`,
  ];
  return lines.join('\n');
}

export function openPrintableReceipt(
  r: Omit<PaymentReceipt, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
) {
  const win = window.open('', '_blank', 'width=850,height=780');
  if (!win) return;

  win.document.write(`<!doctype html>
<html>
<head>
  <title>Payment Receipt ${r.receiptNumber} - ${r.customerName}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #1e293b; margin: 28px; font-size: 13px; }
    .header { display:flex; justify-content:space-between; gap:16px; border-bottom:2px solid #059669; padding-bottom:14px; margin-bottom:18px; }
    .title { font-size:20px; font-weight:700; color:#0f172a; }
    .sub { font-size:11.5px; color:#475569; margin-top:3px; line-height:1.45; }
    .box { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; margin-bottom:14px; }
    .amount-banner { background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:14px 18px; display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:10px 18px; font-size:13px; }
    .summary { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 16px; margin-bottom:16px; }
    .summary div { display:flex; justify-content:space-between; padding:5px 0; }
    .balance { border-top:2px solid #cbd5e1; margin-top:6px; padding-top:8px; font-size:15px; font-weight:700; color:#0f172a; }
    .footer { display:flex; justify-content:space-between; align-items:flex-end; margin-top:34px; font-size:12px; color:#475569; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <div class="header">
    <div style="max-width:65%;">
      <div class="title">${COMPANY_PROFILE.name}</div>
      <div class="sub"><strong>GSTIN:</strong> ${COMPANY_PROFILE.gstin}</div>
      <div class="sub"><strong>Branch:</strong> ${COMPANY_PROFILE.branchAddress}</div>
      <div class="sub"><strong>Regd. Office:</strong> ${COMPANY_PROFILE.registeredAddress}</div>
    </div>
    <div style="text-align:right;white-space:nowrap;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#059669;">Payment Receipt</div>
      <div style="font-weight:700;font-size:16px;margin-top:2px;">${r.receiptNumber}</div>
      <div class="sub">Date: ${r.paymentDate}</div>
      <div class="sub">Against Quote: <strong>${r.quoteNumber}</strong></div>
    </div>
  </div>

  <div class="amount-banner">
    <div>
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#047857;">${r.paymentType}</div>
      <div style="font-size:12.5px;color:#065f46;margin-top:2px;">Received with thanks from <strong>${r.customerName}</strong></div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:11px;color:#047857;font-weight:600;">Amount Received</div>
      <div style="font-size:22px;font-weight:800;color:#064e3b;">${formatInr(r.amountInr)}</div>
    </div>
  </div>

  <div class="box">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:8px;">Customer &amp; Payment Details</div>
    <div class="grid">
      <div><strong>Customer Name:</strong> ${r.customerName}</div>
      <div><strong>Payment Mode:</strong> ${r.paymentMode}</div>
      <div><strong>Phone:</strong> ${r.customerPhone}</div>
      <div><strong>Reference / UTR:</strong> ${r.transactionRef || '—'}</div>
      ${r.customerEmail ? `<div><strong>Email:</strong> ${r.customerEmail}</div>` : '<div></div>'}
      <div><strong>Quotation Ref:</strong> ${r.quoteNumber}</div>
    </div>
    ${r.customerAddress ? `<div style="margin-top:6px;font-size:12.5px;color:#475569;"><strong>Address:</strong> ${r.customerAddress}</div>` : ''}
    ${r.notes ? `<div style="margin-top:6px;font-size:12.5px;color:#475569;"><strong>Notes:</strong> ${r.notes}</div>` : ''}
  </div>

  <div class="summary">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:4px;">Payment Summary</div>
    <div><span>Total Project Value (incl. GST)</span><span>${formatInr(r.quoteTotalInr)}</span></div>
    <div><span>Previously Received</span><span>${formatInr(r.previouslyPaidInr)}</span></div>
    <div style="color:#047857;font-weight:600;"><span>Current Payment (${r.paymentType})</span><span>-${formatInr(r.amountInr)}</span></div>
    <div class="balance"><span>Balance Remaining</span><span>${formatInr(r.balanceAfterPaymentInr)}</span></div>
  </div>

  <div class="footer">
    <div>
      <div><strong>Bank:</strong> ${COMPANY_PROFILE.bank.bankName} (${COMPANY_PROFILE.bank.branch})</div>
      <div><strong>A/C:</strong> ${COMPANY_PROFILE.bank.accountNumber} · <strong>IFSC:</strong> ${COMPANY_PROFILE.bank.ifsc}</div>
    </div>
    <div style="text-align:right;">
      <div style="margin-bottom:24px;">For <strong>${COMPANY_PROFILE.name}</strong></div>
      <div style="border-top:1px solid #94a3b8;padding-top:4px;font-size:11px;">Authorized Signatory</div>
    </div>
  </div>
  <script>window.print();</script>
</body>
</html>`);
  win.document.close();
}

export function ReceiptModal({
  receipt,
  defaultQuotationId,
  nextReceiptNumber,
  quotations,
  existingReceipts,
  onClose,
  onSave,
  onDelete,
}: ReceiptModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const sortedQuotations = useMemo(() => {
    const accepted = quotations.filter((q) => q.status === 'Accepted');
    const others = quotations.filter((q) => q.status !== 'Accepted');
    return { accepted, others };
  }, [quotations]);

  const initialQuote =
    quotations.find(
      (q) => q.id === (receipt?.quotationId ?? defaultQuotationId)
    ) ??
    sortedQuotations.accepted[0] ??
    quotations[0];

  const calcPreviouslyPaid = (qId: string, excludeReceiptId?: string) =>
    existingReceipts
      .filter((r) => r.quotationId === qId && r.id !== excludeReceiptId)
      .reduce((sum, r) => sum + (Number(r.amountInr) || 0), 0);

  const [quotationId, setQuotationId] = useState(
    receipt?.quotationId ?? initialQuote?.id ?? ''
  );
  const [receiptNumber, setReceiptNumber] = useState(
    receipt?.receiptNumber ?? nextReceiptNumber
  );
  const [paymentDate, setPaymentDate] = useState(
    receipt?.paymentDate ?? todayStr
  );
  const [paymentType, setPaymentType] = useState<PaymentType>(
    receipt?.paymentType ?? 'Advance Payment'
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMethod>(
    receipt?.paymentMode ?? 'UPI'
  );
  const [transactionRef, setTransactionRef] = useState(
    receipt?.transactionRef ?? ''
  );

  const initialPrevPaid = initialQuote
    ? calcPreviouslyPaid(initialQuote.id, receipt?.id)
    : 0;
  const initialSuggestedAmount = (() => {
    if (receipt) return String(receipt.amountInr);
    if (!initialQuote) return '';
    const remaining = Math.max(0, initialQuote.totalAmountInr - initialPrevPaid);
    if (initialPrevPaid === 0) {
      return String(Math.round(initialQuote.totalAmountInr * 0.6));
    }
    return String(remaining);
  })();

  const [amountInr, setAmountInr] = useState<string>(initialSuggestedAmount);
  const [notes, setNotes] = useState(receipt?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const selectedQuote = quotations.find((q) => q.id === quotationId);
  const quoteTotalInr = selectedQuote?.totalAmountInr ?? receipt?.quoteTotalInr ?? 0;
  const previouslyPaidInr = selectedQuote
    ? calcPreviouslyPaid(selectedQuote.id, receipt?.id)
    : receipt?.previouslyPaidInr ?? 0;
  const currentAmount = Math.max(0, Number(amountInr) || 0);
  const balanceAfterPaymentInr = Math.max(
    0,
    quoteTotalInr - previouslyPaidInr - currentAmount
  );

  const handleSelectQuotation = (qId: string) => {
    setQuotationId(qId);
    const q = quotations.find((x) => x.id === qId);
    if (!q || receipt) return;
    const prev = calcPreviouslyPaid(q.id);
    const remaining = Math.max(0, q.totalAmountInr - prev);
    if (paymentType === 'Advance Payment' && prev === 0) {
      setAmountInr(String(Math.round(q.totalAmountInr * 0.6)));
    } else if (paymentType === 'In-Between / Milestone Payment') {
      setAmountInr(
        String(Math.min(remaining, Math.round(q.totalAmountInr * 0.3)))
      );
    } else {
      setAmountInr(String(remaining));
    }
  };

  const handleSelectPaymentType = (nextType: PaymentType) => {
    setPaymentType(nextType);
    if (!selectedQuote || receipt) return;
    const remaining = Math.max(0, selectedQuote.totalAmountInr - previouslyPaidInr);
    if (nextType === 'Advance Payment') {
      setAmountInr(
        String(Math.min(remaining, Math.round(selectedQuote.totalAmountInr * 0.6)))
      );
    } else if (nextType === 'In-Between / Milestone Payment') {
      setAmountInr(
        String(Math.min(remaining, Math.round(selectedQuote.totalAmountInr * 0.3)))
      );
    } else {
      setAmountInr(String(remaining));
    }
  };

  const buildPayload = (
    sentVia?: string
  ): Omit<PaymentReceipt, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> => {
    return {
      receiptNumber: receiptNumber.trim(),
      quotationId: selectedQuote?.id ?? receipt?.quotationId ?? '',
      quoteNumber: selectedQuote?.quoteNumber ?? receipt?.quoteNumber ?? '',
      leadId: selectedQuote?.leadId ?? receipt?.leadId,
      customerName:
        selectedQuote?.customerName ?? receipt?.customerName ?? '',
      customerPhone:
        selectedQuote?.customerPhone ?? receipt?.customerPhone ?? '',
      customerEmail:
        selectedQuote?.customerEmail ?? receipt?.customerEmail ?? '',
      customerAddress:
        selectedQuote?.customerAddress ?? receipt?.customerAddress ?? '',
      paymentType,
      paymentDate,
      amountInr: currentAmount,
      paymentMode,
      transactionRef: transactionRef.trim(),
      quoteTotalInr,
      previouslyPaidInr,
      balanceAfterPaymentInr,
      notes: notes.trim(),
      sentAt: sentVia ? new Date().toISOString() : receipt?.sentAt,
      sentVia: sentVia ?? receipt?.sentVia,
    };
  };

  const validate = () => {
    if (!quotationId || !selectedQuote) {
      setError('Please select an accepted quotation for this payment.');
      return false;
    }
    if (!receiptNumber.trim()) {
      setError('Receipt number is required.');
      return false;
    }
    if (currentAmount <= 0) {
      setError('Please enter a valid payment amount greater than 0.');
      return false;
    }
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      await onSave(buildPayload(), receipt?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save receipt.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload('WhatsApp');
      await onSave(payload, receipt?.id);
      const digits = payload.customerPhone.replace(/\D/g, '');
      const waPhone = digits.length === 10 ? `91${digits}` : digits;
      const text = encodeURIComponent(buildReceiptShareText(payload));
      window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send receipt.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendEmail = async () => {
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload('Email');
      await onSave(payload, receipt?.id);
      const subject = encodeURIComponent(
        `Payment Receipt ${payload.receiptNumber} - ${payload.paymentType} (${payload.quoteNumber})`
      );
      const body = encodeURIComponent(
        buildReceiptShareText(payload).replace(/\*/g, '')
      );
      window.location.href = `mailto:${(payload.customerEmail || '').trim()}?subject=${subject}&body=${body}`;
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send receipt.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!validate()) return;
    const payload = buildPayload();
    await navigator.clipboard.writeText(
      buildReceiptShareText(payload).replace(/\*/g, '')
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {receipt
                  ? `Payment Receipt ${receipt.receiptNumber}`
                  : 'Record Payment Receipt'}
              </h2>
              <p className="text-xs text-slate-500">
                Record Advance, Milestone, or Final payment against an accepted quote & send receipt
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

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Quotation & Receipt Info */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Accepted Quotation <span className="text-red-500">*</span>
                </label>
                <select
                  value={quotationId}
                  onChange={(e) => handleSelectQuotation(e.target.value)}
                  disabled={Boolean(receipt)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                  required
                >
                  <option value="">-- Select quotation --</option>
                  {sortedQuotations.accepted.length > 0 && (
                    <optgroup label="Accepted Quotes">
                      {sortedQuotations.accepted.map((q) => {
                        const paid = calcPreviouslyPaid(q.id, receipt?.id);
                        return (
                          <option key={q.id} value={q.id}>
                            {q.quoteNumber} · {q.customerName} ({formatInr(q.totalAmountInr)} · Paid: {formatInr(paid)})
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {sortedQuotations.others.length > 0 && (
                    <optgroup label="Other Quotes">
                      {sortedQuotations.others.map((q) => {
                        const paid = calcPreviouslyPaid(q.id, receipt?.id);
                        return (
                          <option key={q.id} value={q.id}>
                            {q.quoteNumber} [{q.status}] · {q.customerName} ({formatInr(q.totalAmountInr)} · Paid: {formatInr(paid)})
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Receipt Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {selectedQuote && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-slate-900">
                    {selectedQuote.customerName}
                  </span>{' '}
                  · {selectedQuote.customerPhone}
                  {selectedQuote.customerAddress
                    ? ` · ${selectedQuote.customerAddress}`
                    : ''}
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                  {selectedQuote.status}
                </span>
              </div>
            )}

            {/* Payment Details */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Payment Stage / Type
                </label>
                <select
                  value={paymentType}
                  onChange={(e) =>
                    handleSelectPaymentType(e.target.value as PaymentType)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {PAYMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Amount Received (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  placeholder="e.g., 120000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Transaction / UTR / Cheque Ref
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g., UTR123456789 or Cheque #00412"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional payment remarks"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Account Summary */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2 text-sm">
              <div className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                Payment Summary Against {selectedQuote?.quoteNumber || 'Quote'}
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Total Quote Value (incl. GST)</span>
                <span className="font-semibold">{formatInr(quoteTotalInr)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Previously Paid</span>
                <span>{formatInr(previouslyPaidInr)}</span>
              </div>
              <div className="flex justify-between text-emerald-800 font-semibold">
                <span>This Receipt ({paymentType})</span>
                <span>-{formatInr(currentAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-emerald-300 pt-2 text-base font-bold text-slate-900">
                <span>Balance Remaining</span>
                <span>{formatInr(balanceAfterPaymentInr)}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {receipt && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      confirm(`Delete payment receipt ${receipt.receiptNumber}?`)
                    ) {
                      await onDelete(receipt.id);
                      onClose();
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (validate()) openPrintableReceipt(buildPayload());
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Receipt'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSendEmail}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" />
                Send Email
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSendWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send WhatsApp
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
