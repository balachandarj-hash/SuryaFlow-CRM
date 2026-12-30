import { useMemo, useState } from 'react';
import {
  X,
  FileCheck2,
  Trash2,
  Send,
  Mail,
  Printer,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  COMPANY_PROFILE,
  Invoice,
  InvoiceStatus,
  PaymentReceipt,
  Quotation,
  formatInr,
} from '../types';

interface InvoiceModalProps {
  invoice: Invoice | null;
  defaultQuotationId?: string;
  nextInvoiceNumber: string;
  quotations: Quotation[];
  receipts: PaymentReceipt[];
  existingInvoices: Invoice[];
  onClose: () => void;
  onSave: (
    data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

function getPanelWarrantyLine(years?: number): string {
  const total = years === 30 ? 30 : 25;
  const prod = total === 30 ? 12 : 10;
  return `0–${prod} Yrs Product & ${prod + 1}–${total} Yrs Performance Warranty (${total} Yrs)`;
}

const INVOICE_TERMS_AND_CONDITIONS = [
  '1. Products once sold cannot be returned or refunded.',
  '2. The company provides a 5-year service warranty for any technical defects or plant shutdown issues.',
  '3. The company will coordinate with manufacturers for warranty claims; however, all product warranties are claimed directly from the respective manufacturers.',
  '4. The company is not responsible for any processing or turnaround delays from manufacturers during warranty claims.',
  '5. Net metering deposits and DISCOM statutory charges shall be borne by the customer.',
  '6. No separate warranty card is required; this Tax Invoice serves as valid proof of purchase for claiming product warranties directly from the respective manufacturers.',
];

function parseSerialNumbers(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function buildInvoiceShareText(inv: {
  invoiceNumber: string;
  quoteNumber: string;
  customerName: string;
  invoiceDate: string;
  capacityKw?: number;
  systemType?: string;
  panelBrand?: string;
  panelSerialNumbers: string[];
  inverterBrand?: string;
  inverterSerialNumber: string;
  panelWarrantyYears?: number;
  inverterWarrantyYears?: number;
  totalAmountInr: number;
  totalPaidInr: number;
}): string {
  const lines = [
    `*${COMPANY_PROFILE.name}*`,
    `GSTIN: ${COMPANY_PROFILE.gstin}`,
    `*TAX INVOICE — ${inv.invoiceNumber}*`,
    `Dear ${inv.customerName},`,
    ``,
    `Thank you for your full payment! Here is your Solar Tax Invoice summary (against Quote *${inv.quoteNumber}*):`,
    `• *Invoice Date:* ${inv.invoiceDate}`,
    `• *System:* ${inv.capacityKw || 3} kW ${inv.systemType || 'On-Grid'}`,
    `• *Solar Panels:* ${inv.panelBrand || 'Solar PV'} | S/Ns: ${inv.panelSerialNumbers.join(', ') || '—'}`,
    `• *Panel Warranty:* ${getPanelWarrantyLine(inv.panelWarrantyYears)}`,
    `• *Inverter:* ${inv.inverterBrand || 'Inverter'} | S/N: ${inv.inverterSerialNumber || '—'}`,
    `• *Inverter Warranty:* ${inv.inverterWarrantyYears || 8} Years Warranty`,
    `• *BOS, Structure & Service Warranty:* 1 Year BOS & Structure · 5 Years Service`,
    `• *Invoice Total (incl. GST):* ${formatInr(inv.totalAmountInr)}`,
    `• *Total Paid:* ${formatInr(inv.totalPaidInr)} (PAID IN FULL)`,
    ``,
    `Branch: ${COMPANY_PROFILE.branchAddress}`,
  ];
  return lines.join('\n');
}

export function openPrintableInvoice(
  inv: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
) {
  const win = window.open('', '_blank', 'width=920,height=840');
  if (!win) return;

  const panelSpec = [
    inv.panelBrand || 'DCR Solar PV',
    inv.panelCapacityWp ? `${inv.panelCapacityWp} Wp` : '',
    inv.numberOfPanels ? `× ${inv.numberOfPanels} Nos` : '',
    inv.panelTechnology,
  ]
    .filter(Boolean)
    .join(' · ');

  const inverterSpec = [
    inv.inverterBrand || 'Solar Inverter',
    inv.inverterCapacityKw ? `${inv.inverterCapacityKw} kW` : '',
    inv.inverterType,
    inv.inverterMppt,
    inv.inverterPhase,
  ]
    .filter(Boolean)
    .join(' · ');

  const bosSpec = [
    inv.acCableBrand || inv.acCableSizeSqmm
      ? `AC Cable: ${[inv.acCableBrand, inv.acCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    inv.dcCableBrand || inv.dcCableSizeSqmm
      ? `DC Cable: ${[inv.dcCableBrand, inv.dcCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    inv.earthingCableSpec ? `Earthing: ${inv.earthingCableSpec}` : '',
    inv.lightningArresterSpec ? `LA: ${inv.lightningArresterSpec}` : '',
    inv.earthingRodsCount ? `Earthing Rods: ${inv.earthingRodsCount} Nos` : '',
    inv.earthingEnclosure || '',
  ]
    .filter(Boolean)
    .join(' · ');

  const panelWarrantyText = getPanelWarrantyLine(inv.panelWarrantyYears);
  const inverterWarrantyText = `${inv.inverterWarrantyYears || 8} Years Manufacturer Warranty`;

  const rowsHtml = inv.items
    .map((item, idx) => {
      let extraHtml = '';
      if (idx === 0) {
        extraHtml = `<div style="font-size:11.5px;color:#334155;margin-top:5px;line-height:1.5;">
          <div><strong>Panels:</strong> ${panelSpec}</div>
          <div><strong>Panel S/Ns (${inv.panelSerialNumbers.length}):</strong> ${
            inv.panelSerialNumbers.length > 0
              ? inv.panelSerialNumbers.join(', ')
              : '—'
          }</div>
          <div><strong>Panel Warranty:</strong> ${panelWarrantyText}</div>
          <div style="margin-top:3px;"><strong>Inverter:</strong> ${inverterSpec}</div>
          <div><strong>Inverter S/N:</strong> ${inv.inverterSerialNumber || '—'}</div>
          <div><strong>Inverter Warranty:</strong> ${inverterWarrantyText}</div>
          ${
            inv.items.length === 1 && bosSpec
              ? `<div style="margin-top:3px;"><strong>Cables &amp; Protection:</strong> ${bosSpec} · <strong>BOS &amp; Structure Warranty:</strong> 1 Year · <strong>Service Warranty:</strong> 5 Years</div>`
              : ''
          }
        </div>`;
      } else if (idx === 1) {
        extraHtml = `<div style="font-size:11.5px;color:#334155;margin-top:5px;line-height:1.5;">
          ${inv.structureType ? `<div><strong>Structure &amp; BOS:</strong> ${inv.structureType}</div>` : ''}
          ${bosSpec ? `<div><strong>Cables &amp; Protection:</strong> ${bosSpec}</div>` : ''}
          <div><strong>Warranty:</strong> BOS Materials &amp; Structure: 1 Year Warranty · Company Service Warranty: 5 Years</div>
        </div>`;
      }

      return `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;vertical-align:top;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:600;color:#0f172a;">${item.description}</div>
          ${extraHtml}
          ${item.hsnSac ? `<div style="font-size:11px;color:#64748b;margin-top:3px;">HSN/SAC: ${item.hsnSac}</div>` : ''}
        </td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${item.qty} ${item.unit}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${formatInr(item.rateInr)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${item.gstPercent}%</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;vertical-align:top;">${formatInr(
          item.qty * item.rateInr * (1 + item.gstPercent / 100)
        )}</td>
      </tr>`;
    })
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <title>Tax Invoice ${inv.invoiceNumber} - ${inv.customerName}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #1e293b; margin: 28px; font-size: 13px; }
    .header { display:flex; justify-content:space-between; gap:16px; border-bottom:2px solid #1e293b; padding-bottom:14px; margin-bottom:18px; }
    .title { font-size:20px; font-weight:700; color:#0f172a; }
    .sub { font-size:11.5px; color:#475569; margin-top:3px; line-height:1.45; }
    .box { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; margin-bottom:14px; }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:16px; }
    th { background:#f1f5f9; text-align:left; padding:8px; font-size:11px; text-transform:uppercase; color:#475569; }
    .summary-grid { display:grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom:16px; align-items:start; }
    .totals { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; font-size:13px; }
    .totals div { display:flex; justify-content:space-between; padding:4px 0; }
    .grand { border-top:2px solid #cbd5e1; margin-top:6px; padding-top:8px; font-size:15px; font-weight:700; color:#0f172a; }
    .footer { display:flex; justify-content:space-between; align-items:flex-end; margin-top:28px; font-size:12px; color:#475569; }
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
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#059669;">Tax Invoice</div>
      <div style="font-weight:700;font-size:16px;margin-top:2px;">${inv.invoiceNumber}</div>
      <div class="sub">Date: ${inv.invoiceDate}</div>
      <div class="sub">Quote Ref: ${inv.quoteNumber}</div>
    </div>
  </div>

  <div class="box">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Billed To</div>
    <div style="font-weight:700;font-size:15px;">${inv.customerName}</div>
    <div style="font-size:13px;color:#475569;">${inv.customerPhone}${inv.customerEmail ? ` · ${inv.customerEmail}` : ''}${inv.customerGstin ? ` · GSTIN: ${inv.customerGstin}` : ''}</div>
    ${inv.customerAddress ? `<div style="font-size:13px;color:#475569;margin-top:2px;">${inv.customerAddress}</div>` : ''}
    <div style="font-size:12px;color:#047857;margin-top:6px;font-weight:600;">
      System: ${inv.capacityKw || 3} kW ${inv.systemType || 'On-Grid'}${inv.structureType ? ` · Structure: ${inv.structureType}` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Description (with Serial Nos. &amp; Warranty)</th>
        <th style="text-align:right;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">GST</th>
        <th style="text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="summary-grid">
    <div class="totals" style="background:#ecfdf5;border-color:#a7f3d0;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#065f46;margin-bottom:4px;">Payment Status</div>
      <div><span>Invoice Total (incl. GST)</span><span>${formatInr(inv.totalAmountInr)}</span></div>
      <div style="color:#047857;font-weight:600;"><span>Total Paid</span><span>${formatInr(inv.totalPaidInr)}</span></div>
      <div class="grand" style="border-top-color:#6ee7b7;color:#064e3b;"><span>Balance Due</span><span>₹0 (PAID IN FULL)</span></div>
    </div>
    <div class="totals">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:4px;">Tax Summary</div>
      <div><span>Subtotal (Excl. GST)</span><span>${formatInr(inv.subtotalInr)}</span></div>
      <div><span>Total GST</span><span>${formatInr(inv.gstTotalInr)}</span></div>
      <div class="grand"><span>Total Invoice Value</span><span>${formatInr(inv.totalAmountInr)}</span></div>
    </div>
  </div>

  ${inv.notes ? `<div class="box"><strong>Invoice Notes:</strong><div style="margin-top:3px;white-space:pre-line;">${inv.notes}</div></div>` : ''}

  <div class="box">
    <strong>Terms &amp; Conditions:</strong>
    <div style="margin-top:4px;white-space:pre-line;line-height:1.55;">${INVOICE_TERMS_AND_CONDITIONS.join('\n')}</div>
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

export function InvoiceModal({
  invoice,
  defaultQuotationId,
  nextInvoiceNumber,
  quotations,
  receipts,
  existingInvoices,
  onClose,
  onSave,
  onDelete,
}: InvoiceModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const paidByQuote = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of receipts) {
      map[r.quotationId] = (map[r.quotationId] || 0) + (Number(r.amountInr) || 0);
    }
    return map;
  }, [receipts]);

  const fullyPaidQuotes = useMemo(() => {
    return quotations.filter((q) => {
      if (q.status !== 'Accepted' || q.totalAmountInr <= 0) return false;
      const paid = paidByQuote[q.id] || 0;
      const hasExistingInvoice = existingInvoices.some(
        (inv) => inv.quotationId === q.id && inv.id !== invoice?.id
      );
      return paid >= q.totalAmountInr && !hasExistingInvoice;
    });
  }, [quotations, paidByQuote, existingInvoices, invoice?.id]);

  const initialQuote =
    quotations.find(
      (q) => q.id === (invoice?.quotationId ?? defaultQuotationId)
    ) ?? fullyPaidQuotes[0];

  const [quotationId, setQuotationId] = useState(
    invoice?.quotationId ?? initialQuote?.id ?? ''
  );
  const [invoiceNumber, setInvoiceNumber] = useState(
    invoice?.invoiceNumber ?? nextInvoiceNumber
  );
  const [invoiceDate, setInvoiceDate] = useState(
    invoice?.invoiceDate ?? todayStr
  );
  const [customerGstin, setCustomerGstin] = useState(
    invoice?.customerGstin ?? ''
  );
  const [panelSerialInput, setPanelSerialInput] = useState(
    invoice?.panelSerialNumbers?.join('\n') ?? ''
  );
  const [inverterSerialNumber, setInverterSerialNumber] = useState(
    invoice?.inverterSerialNumber ?? ''
  );
  const [notes, setNotes] = useState(invoice?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const selectedQuote = quotations.find((q) => q.id === quotationId);
  const totalPaidForSelected = selectedQuote
    ? paidByQuote[selectedQuote.id] || invoice?.totalPaidInr || 0
    : invoice?.totalPaidInr || 0;

  const parsedPanelSns = parseSerialNumbers(panelSerialInput);
  const expectedPanelCount =
    selectedQuote?.numberOfPanels ?? invoice?.numberOfPanels ?? 0;

  const buildPayload = (
    overrideStatus?: InvoiceStatus,
    sentVia?: string
  ): Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> => {
    const src = selectedQuote;
    return {
      invoiceNumber: invoiceNumber.trim(),
      quotationId: src?.id ?? invoice?.quotationId ?? '',
      quoteNumber: src?.quoteNumber ?? invoice?.quoteNumber ?? '',
      leadId: src?.leadId ?? invoice?.leadId,
      customerName: src?.customerName ?? invoice?.customerName ?? '',
      customerPhone: src?.customerPhone ?? invoice?.customerPhone ?? '',
      customerEmail: src?.customerEmail ?? invoice?.customerEmail ?? '',
      customerAddress: src?.customerAddress ?? invoice?.customerAddress ?? '',
      customerGstin: customerGstin.trim(),
      invoiceDate,
      status: overrideStatus ?? invoice?.status ?? 'Issued',
      systemType: src?.systemType ?? invoice?.systemType,
      capacityKw: src?.capacityKw ?? invoice?.capacityKw,
      panelBrand: src?.panelBrand ?? invoice?.panelBrand,
      panelCapacityWp: src?.panelCapacityWp ?? invoice?.panelCapacityWp,
      numberOfPanels: src?.numberOfPanels ?? invoice?.numberOfPanels,
      panelTechnology: src?.panelTechnology ?? invoice?.panelTechnology,
      panelSerialNumbers: parsedPanelSns,
      inverterBrand: src?.inverterBrand ?? invoice?.inverterBrand,
      inverterCapacityKw: src?.inverterCapacityKw ?? invoice?.inverterCapacityKw,
      inverterType: src?.inverterType ?? invoice?.inverterType,
      inverterMppt: src?.inverterMppt ?? invoice?.inverterMppt,
      inverterPhase: src?.inverterPhase ?? invoice?.inverterPhase,
      inverterSerialNumber: inverterSerialNumber.trim(),
      structureType: src?.structureType ?? invoice?.structureType,
      acCableBrand: src?.acCableBrand ?? invoice?.acCableBrand,
      acCableSizeSqmm: src?.acCableSizeSqmm ?? invoice?.acCableSizeSqmm,
      dcCableBrand: src?.dcCableBrand ?? invoice?.dcCableBrand,
      dcCableSizeSqmm: src?.dcCableSizeSqmm ?? invoice?.dcCableSizeSqmm,
      earthingCableSpec: src?.earthingCableSpec ?? invoice?.earthingCableSpec,
      lightningArresterSpec:
        src?.lightningArresterSpec ?? invoice?.lightningArresterSpec,
      earthingRodsCount: src?.earthingRodsCount ?? invoice?.earthingRodsCount,
      earthingEnclosure: src?.earthingEnclosure ?? invoice?.earthingEnclosure,
      panelWarrantyYears:
        src?.panelWarrantyYears ?? invoice?.panelWarrantyYears ?? 25,
      inverterWarrantyYears:
        src?.inverterWarrantyYears ?? invoice?.inverterWarrantyYears ?? 8,
      warrantySummary: src?.warrantySummary ?? invoice?.warrantySummary ?? '',
      items: src?.items ?? invoice?.items ?? [],
      subtotalInr: src?.subtotalInr ?? invoice?.subtotalInr ?? 0,
      gstTotalInr: src?.gstTotalInr ?? invoice?.gstTotalInr ?? 0,
      totalAmountInr: src?.totalAmountInr ?? invoice?.totalAmountInr ?? 0,
      totalPaidInr: totalPaidForSelected,
      notes: notes.trim(),
      sentAt: sentVia ? new Date().toISOString() : invoice?.sentAt,
      sentVia: sentVia ?? invoice?.sentVia,
    };
  };

  const validate = (requireSerials = true) => {
    if (!quotationId || !selectedQuote) {
      setError('Please select a fully paid Accepted quotation.');
      return false;
    }
    if (!invoice && totalPaidForSelected < selectedQuote.totalAmountInr) {
      setError(
        `Full payment must be recorded before creating an invoice (Paid ${formatInr(totalPaidForSelected)} of ${formatInr(selectedQuote.totalAmountInr)}).`
      );
      return false;
    }
    if (!invoiceNumber.trim()) {
      setError('Invoice number is required.');
      return false;
    }
    if (requireSerials && parsedPanelSns.length === 0) {
      setError('Please enter at least one Panel Serial Number before issuing.');
      return false;
    }
    if (requireSerials && !inverterSerialNumber.trim()) {
      setError('Please enter the Inverter Serial Number before issuing.');
      return false;
    }
    return true;
  };

  const handleSaveDraft = async () => {
    setError('');
    if (!validate(false)) return;
    setSaving(true);
    try {
      await onSave(buildPayload('Draft'), invoice?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validate(true)) return;
    setSaving(true);
    try {
      const nextStatus: InvoiceStatus =
        invoice?.status === 'Sent' ? 'Sent' : 'Issued';
      await onSave(buildPayload(nextStatus), invoice?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload('Sent', 'WhatsApp');
      await onSave(payload, invoice?.id);
      const digits = payload.customerPhone.replace(/\D/g, '');
      const waPhone = digits.length === 10 ? `91${digits}` : digits;
      const text = encodeURIComponent(buildInvoiceShareText(payload));
      window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendEmail = async () => {
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload('Sent', 'Email');
      await onSave(payload, invoice?.id);
      const subject = encodeURIComponent(
        `Tax Invoice ${payload.invoiceNumber} - ${payload.capacityKw || 3} kW Solar Plant`
      );
      const body = encodeURIComponent(
        buildInvoiceShareText(payload).replace(/\*/g, '')
      );
      window.location.href = `mailto:${(payload.customerEmail || '').trim()}?subject=${subject}&body=${body}`;
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!validate()) return;
    const payload = buildPayload();
    await navigator.clipboard.writeText(
      buildInvoiceShareText(payload).replace(/\*/g, '')
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const payloadPreview = selectedQuote ? buildPayload() : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {invoice
                  ? `Tax Invoice ${invoice.invoiceNumber}`
                  : 'Create Solar Tax Invoice'}
              </h2>
              <p className="text-xs text-slate-500">
                Issued after full payment against an Accepted quote, with Panel &amp; Inverter serial numbers and warranty in line descriptions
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

            {!invoice && fullyPaidQuotes.length === 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <strong>No fully paid quotes ready for invoicing yet.</strong>{' '}
                  Record advance, milestone, and final payments totaling 100% of the Accepted quote value in <strong>Payment Receipts</strong> first.
                </div>
              </div>
            )}

            {/* Quote & Invoice Header */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Fully Paid Accepted Quote <span className="text-red-500">*</span>
                </label>
                <select
                  value={quotationId}
                  onChange={(e) => setQuotationId(e.target.value)}
                  disabled={Boolean(invoice)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                  required
                >
                  <option value="">-- Select fully paid quote --</option>
                  {(invoice && selectedQuote ? [selectedQuote] : fullyPaidQuotes).map(
                    (q) => (
                      <option key={q.id} value={q.id}>
                        {q.quoteNumber} · {q.customerName} ({formatInr(q.totalAmountInr)})
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Invoice Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Invoice Date
                </label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Serial Numbers Section */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-900">
                  Equipment Serial Numbers (Included in Line Descriptions)
                </span>
                {expectedPanelCount > 0 && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      parsedPanelSns.length === expectedPanelCount
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {parsedPanelSns.length} / {expectedPanelCount} Panel S/Ns entered
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Panel Serial Numbers (comma or new-line separated){' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={panelSerialInput}
                    onChange={(e) => setPanelSerialInput(e.target.value)}
                    placeholder="e.g.,&#10;PE550T-2026-001&#10;PE550T-2026-002&#10;..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Inverter Serial Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={inverterSerialNumber}
                      onChange={(e) => setInverterSerialNumber(e.target.value)}
                      placeholder="e.g., INV-POLY-5K-88412"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Customer GSTIN (Optional)
                    </label>
                    <input
                      type="text"
                      value={customerGstin}
                      onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                      placeholder="e.g., 33AAAAA0000A1Z5"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs uppercase focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Invoice Notes (Optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional remarks"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Invoice Line Items Preview (with S/Ns & Warranty in Description) */}
            {payloadPreview && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Invoice Line Items &amp; Warranty Description Preview
                  </h3>
                  <span className="text-xs font-semibold text-emerald-700">
                    Paid: {formatInr(totalPaidForSelected)} / {formatInr(payloadPreview.totalAmountInr)}
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2 text-left">Description (S/N &amp; Warranty)</th>
                        <th className="px-3 py-2 text-left">HSN/SAC</th>
                        <th className="px-3 py-2 text-right">GST</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payloadPreview.items.map((item, idx) => {
                        const lineAmt =
                          item.qty * item.rateInr * (1 + item.gstPercent / 100);
                        return (
                          <tr key={idx}>
                            <td className="px-3 py-2.5 align-top space-y-1">
                              <div className="font-semibold text-slate-900">
                                {item.description}
                              </div>
                              {idx === 0 && (
                                <div className="text-[11px] text-slate-600 space-y-0.5">
                                  <div>
                                    <strong>Panel S/Ns:</strong>{' '}
                                    {parsedPanelSns.length > 0
                                      ? parsedPanelSns.join(', ')
                                      : '—'}
                                  </div>
                                  <div>
                                    <strong>Panel Warranty:</strong>{' '}
                                    {getPanelWarrantyLine(
                                      payloadPreview.panelWarrantyYears
                                    )}
                                  </div>
                                  <div>
                                    <strong>Inverter S/N:</strong>{' '}
                                    {inverterSerialNumber.trim() || '—'} ·{' '}
                                    <strong>Warranty:</strong>{' '}
                                    {payloadPreview.inverterWarrantyYears || 8}{' '}
                                    Years
                                  </div>
                                </div>
                              )}
                              {idx === 1 && (
                                <div className="text-[11px] text-slate-600">
                                  <strong>Warranty:</strong> BOS Materials &amp;
                                  Structure: 1 Year · Service Warranty: 5 Years
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 align-top text-slate-500">
                              {item.hsnSac || '—'}
                            </td>
                            <td className="px-3 py-2.5 align-top text-right">
                              {item.gstPercent}%
                            </td>
                            <td className="px-3 py-2.5 align-top text-right font-semibold text-slate-900">
                              {formatInr(Math.round(lineAmt))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Terms & Conditions */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Terms &amp; Conditions (Included on Tax Invoice)
              </div>
              <ul className="space-y-1 text-xs text-slate-600">
                {INVOICE_TERMS_AND_CONDITIONS.map((term) => (
                  <li key={term}>{term}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {invoice && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    if (confirm(`Delete invoice ${invoice.invoiceNumber}?`)) {
                      await onDelete(invoice.id);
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
                  if (validate()) openPrintableInvoice(buildPayload());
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
              {(!invoice || invoice.status === 'Draft') && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Save Draft
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : !invoice || invoice.status === 'Draft'
                    ? 'Issue Invoice'
                    : 'Save Invoice'}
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
