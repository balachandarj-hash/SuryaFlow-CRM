import { useMemo, useState } from 'react';
import {
  X,
  FileText,
  Plus,
  Trash2,
  Send,
  Mail,
  Printer,
  Copy,
  Check,
  Receipt,
} from 'lucide-react';
import {
  AC_CABLE_BRANDS,
  CABLE_SIZES_SQMM,
  COMPANY_PROFILE,
  DC_CABLE_BRANDS,
  EARTHING_ENCLOSURES,
  INVERTER_BRANDS,
  INVERTER_CAPACITIES_KW,
  INVERTER_MPPT_OPTIONS,
  INVERTER_PHASES,
  INVERTER_TYPES,
  PANEL_BRANDS,
  PANEL_CAPACITIES_WP,
  PANEL_TECHNOLOGIES,
  Quotation,
  QuoteLineItem,
  QuoteStatus,
  STRUCTURE_TYPES,
  SolarLead,
  calculatePmSuryaGharSubsidy,
  calculateTamilNaduTopUp,
  formatInr,
} from '../types';

interface QuoteModalProps {
  quotation: Quotation | null;
  defaultLeadId?: string;
  nextQuoteNumber: string;
  leads: SolarLead[];
  onClose: () => void;
  onSave: (
    data: Omit<Quotation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<string | void>;
  onDelete?: (id: string) => Promise<void>;
  onRecordPayment?: (quotationId: string) => void;
}

function buildSolarGstClubbedItems(
  kw: number,
  systemType: string,
  totalBaseInr?: number
): QuoteLineItem[] {
  const safeKw = kw > 0 ? kw : 3;
  const baseTotal =
    totalBaseInr !== undefined
      ? Math.max(0, Math.round(totalBaseInr))
      : Math.round(
          safeKw * 41500 + (systemType === 'Hybrid' ? 58000 : 34000) + 15000
        );
  const goods70 = Math.round(baseTotal * 0.7);
  const services30 = Math.max(0, baseTotal - goods70);
  return [
    {
      description: `Supply of ${safeKw} kW ${systemType} Solar Power Generating System (70% — Solar PV Modules & Inverter)`,
      hsnSac: '85414300',
      qty: 1,
      unit: 'System',
      rateInr: goods70,
      gstPercent: 5,
    },
    {
      description:
        'BOS Materials, Mounting Structure, Cables, Protection, Installation, Commissioning, Net Metering & PM Surya Ghar Liaisoning (30%)',
      hsnSac: '995461',
      qty: 1,
      unit: 'Job',
      rateInr: services30,
      gstPercent: 18,
    },
  ];
}

function buildDefaultItems(kw: number, systemType: string): QuoteLineItem[] {
  return buildSolarGstClubbedItems(kw, systemType);
}

export function buildQuoteShareText(q: {
  quoteNumber: string;
  customerName: string;
  systemType?: string;
  capacityKw?: number;
  panelBrand?: string;
  panelCapacityWp?: number;
  numberOfPanels?: number;
  panelTechnology?: string;
  inverterBrand?: string;
  inverterCapacityKw?: number;
  inverterType?: string;
  inverterMppt?: string;
  inverterPhase?: string;
  structureType?: string;
  acCableBrand?: string;
  acCableSizeSqmm?: string;
  dcCableBrand?: string;
  dcCableSizeSqmm?: string;
  earthingCableSpec?: string;
  lightningArresterSpec?: string;
  earthingRodsCount?: number;
  earthingEnclosure?: string;
  totalAmountInr: number;
  subsidyEligible?: boolean;
  estimatedSubsidyInr?: number;
  stateSubsidyInr?: number;
  netCustomerPayableInr: number;
  validUntil: string;
  paymentTerms?: string;
}): string {
  const central = q.subsidyEligible ? q.estimatedSubsidyInr || 0 : 0;
  const tn = q.subsidyEligible ? q.stateSubsidyInr || 0 : 0;
  const totalAssist = central + tn;
  const panelDetails = [
    q.panelBrand,
    q.panelCapacityWp ? `${q.panelCapacityWp} Wp` : '',
    q.numberOfPanels ? `${q.numberOfPanels} Nos` : '',
    q.panelTechnology,
  ]
    .filter(Boolean)
    .join(' · ');
  const inverterDetails = [
    q.inverterBrand,
    q.inverterCapacityKw ? `${q.inverterCapacityKw} kW` : '',
    q.inverterType ? `${q.inverterType} Inverter` : '',
    q.inverterMppt,
    q.inverterPhase,
  ]
    .filter(Boolean)
    .join(' · ');
  const bosDetails = [
    q.acCableBrand || q.acCableSizeSqmm
      ? `AC Cable: ${[q.acCableBrand, q.acCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    q.dcCableBrand || q.dcCableSizeSqmm
      ? `DC Cable: ${[q.dcCableBrand, q.dcCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    q.earthingCableSpec ? `Earthing: ${q.earthingCableSpec}` : '',
    q.lightningArresterSpec ? `LA: ${q.lightningArresterSpec}` : '',
    q.earthingRodsCount ? `Earthing Rods: ${q.earthingRodsCount} Nos` : '',
    q.earthingEnclosure ? `Enclosure: ${q.earthingEnclosure}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const lines = [
    `*${COMPANY_PROFILE.name}*`,
    `GSTIN: ${COMPANY_PROFILE.gstin}`,
    `*Residential Solar Quotation — ${q.quoteNumber}*`,
    `Dear ${q.customerName},`,
    ``,
    `Thank you for considering rooftop solar! Here is your system quotation:`,
    `• *System:* ${q.capacityKw || 3} kW ${q.systemType || 'On-Grid'}`,
    panelDetails ? `• *Solar Panels:* ${panelDetails}` : '',
    inverterDetails ? `• *Inverter:* ${inverterDetails}` : '',
    q.structureType ? `• *Structure:* ${q.structureType}` : '',
    bosDetails ? `• *Cables & Earthing:* ${bosDetails}` : '',
    `• *Total Project Cost (incl. GST):* ${formatInr(q.totalAmountInr)}`,
    central > 0
      ? `• *PM Surya Ghar Central Subsidy:* -${formatInr(central)}`
      : '',
    tn > 0 ? `• *Tamil Nadu State Top-Up:* -${formatInr(tn)}` : '',
    totalAssist > 0 ? `• *Total Assistance:* -${formatInr(totalAssist)}` : '',
    `• *Net Customer Payable:* ${formatInr(q.netCustomerPayableInr)}`,
    q.paymentTerms ? `• *Payment Terms:* ${q.paymentTerms}` : '',
    `• *Valid Until:* ${q.validUntil}`,
    ``,
    `*Bank Account Details:*`,
    `Account Name: ${COMPANY_PROFILE.bank.accountName}`,
    `Account No: ${COMPANY_PROFILE.bank.accountNumber}`,
    `Bank: ${COMPANY_PROFILE.bank.bankName} (${COMPANY_PROFILE.bank.branch})`,
    `IFSC: ${COMPANY_PROFILE.bank.ifsc}`,
    ``,
    `Branch: ${COMPANY_PROFILE.branchAddress}`,
    `Please reply to confirm or schedule next steps!`,
  ];
  return lines.filter(Boolean).join('\n');
}

function buildWarrantySummary(panelYears: number, inverterYears: number): string {
  const panelProductYears = panelYears === 30 ? 12 : 10;
  return [
    `Panels: 0–${panelProductYears} Years Product Warranty & ${panelProductYears + 1}–${panelYears} Years Performance Warranty (${panelYears} Years Total)`,
    `Inverter: ${inverterYears} Years Warranty`,
    `BOS Materials & Structure: 1 Year Warranty`,
  ].join('\n');
}

const DEFAULT_TERMS_AND_CONDITIONS = [
  '1. Products once sold cannot be returned or refunded.',
  '2. The company provides a 5-year service warranty for any technical defects or plant shutdown issues.',
  '3. The company will coordinate with manufacturers for warranty claims; however, all product warranties are claimed directly from the respective manufacturers.',
  '4. The company is not responsible for any processing or turnaround delays from manufacturers during warranty claims.',
  '5. Net metering deposits and DISCOM statutory charges shall be borne by the customer.',
  '6. Civil work required for the project installation will be borne by the company.',
].join('\n');

const OLD_DEFAULT_PAYMENT_TERMS =
  '20% Advance on Booking · 70% on Material Delivery · 10% on Commissioning';

const DEFAULT_PAYMENT_TERMS =
  '60% Advance, post which materials will be delivered\n30% after installation of Solar Plant, post which Net meter will be applied\n10% after Net meter installation & commissioning, post which Subsidy will be applied';

const OLD_DEFAULT_WARRANTY =
  '25 Years Panel Performance · 5–10 Years Inverter · 5 Years Installation Workmanship';

export function openPrintableProformaInvoice(
  q: Omit<Quotation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
) {
  const win = window.open('', '_blank', 'width=900,height=820');
  if (!win) return;
  const piNumber = `PI-${q.quoteNumber.replace(/^QT-/, '')}`;
  const todayStr = new Date().toISOString().slice(0, 10);
  const panelSpec = [
    q.panelBrand || 'DCR',
    q.panelCapacityWp ? `${q.panelCapacityWp} Wp` : '',
    q.numberOfPanels ? `× ${q.numberOfPanels} Nos` : '',
    q.panelTechnology,
  ]
    .filter(Boolean)
    .join(' · ');
  const inverterSpec = [
    q.inverterBrand || 'Standard',
    q.inverterCapacityKw ? `${q.inverterCapacityKw} kW` : '',
    q.inverterType ? `${q.inverterType}` : '',
    q.inverterMppt,
    q.inverterPhase,
  ]
    .filter(Boolean)
    .join(' · ');
  const bosSpec = [
    q.acCableBrand || q.acCableSizeSqmm
      ? `AC Cable: ${[q.acCableBrand, q.acCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    q.dcCableBrand || q.dcCableSizeSqmm
      ? `DC Cable: ${[q.dcCableBrand, q.dcCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    q.earthingCableSpec ? `Earthing: ${q.earthingCableSpec}` : '',
    q.lightningArresterSpec ? `LA: ${q.lightningArresterSpec}` : '',
    q.earthingRodsCount ? `Earthing Rods: ${q.earthingRodsCount} Nos` : '',
    q.earthingEnclosure || '',
  ]
    .filter(Boolean)
    .join(' · ');

  const rowsHtml = q.items
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;vertical-align:top;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:600;color:#0f172a;">${item.description}</div>
          ${
            idx === 0
              ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;line-height:1.45;">
                  <div><strong>Panels:</strong> ${panelSpec}</div>
                  <div><strong>Inverter:</strong> ${inverterSpec}</div>
                  ${q.items.length === 1 && bosSpec ? `<div><strong>Cables &amp; Protection:</strong> ${bosSpec}</div>` : ''}
                </div>`
              : idx === 1 && (q.structureType || bosSpec)
                ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;line-height:1.45;">
                    ${q.structureType ? `<div><strong>Structure &amp; BOS:</strong> ${q.structureType}</div>` : ''}
                    ${bosSpec ? `<div><strong>Cables &amp; Protection:</strong> ${bosSpec}</div>` : ''}
                  </div>`
                : ''
          }
          ${item.hsnSac ? `<div style="font-size:11px;color:#64748b;margin-top:3px;">HSN/SAC: ${item.hsnSac}</div>` : ''}
        </td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${item.qty} ${item.unit}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${formatInr(item.rateInr)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${item.gstPercent}%</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;vertical-align:top;">${formatInr(
          item.qty * item.rateInr * (1 + item.gstPercent / 100)
        )}</td>
      </tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <title>Proforma Invoice ${piNumber} - ${q.customerName}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #1e293b; margin: 28px; font-size: 13px; }
    .header { display:flex; justify-content:space-between; gap:16px; border-bottom:2px solid #0284c7; padding-bottom:14px; margin-bottom:18px; }
    .title { font-size:20px; font-weight:700; color:#0f172a; }
    .sub { font-size:11.5px; color:#475569; margin-top:3px; line-height:1.45; }
    .box { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; margin-bottom:14px; }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:16px; }
    th { background:#f1f5f9; text-align:left; padding:8px; font-size:11px; text-transform:uppercase; color:#475569; }
    .totals-wrap { display:flex; justify-content:flex-end; margin-bottom:16px; }
    .totals { width:340px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; font-size:13px; }
    .totals div { display:flex; justify-content:space-between; padding:4px 0; }
    .grand { border-top:2px solid #cbd5e1; margin-top:6px; padding-top:8px; font-size:15px; font-weight:700; color:#0f172a; }
    .bank-grid { display:grid; grid-template-columns:1fr 1fr; gap:4px 16px; font-size:12px; margin-top:6px; }
    .footer { display:flex; justify-content:space-between; align-items:flex-end; margin-top:26px; font-size:12px; color:#475569; }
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
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#0284c7;">Proforma Invoice</div>
      <div style="font-weight:700;font-size:16px;margin-top:2px;">${piNumber}</div>
      <div class="sub">Date: ${todayStr}</div>
      <div class="sub">Quote Ref: ${q.quoteNumber}</div>
    </div>
  </div>
  <div class="box">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Billed To</div>
    <div style="font-weight:700;font-size:15px;">${q.customerName}</div>
    <div style="font-size:13px;color:#475569;">${q.customerPhone}${q.customerEmail ? ` · ${q.customerEmail}` : ''}</div>
    ${q.customerAddress ? `<div style="font-size:13px;color:#475569;margin-top:2px;">${q.customerAddress}</div>` : ''}
    <div style="font-size:12px;color:#0369a1;margin-top:6px;font-weight:600;">
      System: ${q.capacityKw || 3} kW ${q.systemType || 'On-Grid'}${q.structureType ? ` · Structure: ${q.structureType}` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Description</th>
        <th style="text-align:right;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">GST</th>
        <th style="text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals-wrap">
    <div class="totals">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:4px;">Project Cost Summary</div>
      <div><span>Subtotal (Excl. GST)</span><span>${formatInr(q.subtotalInr)}</span></div>
      <div><span>Total GST</span><span>${formatInr(q.gstTotalInr)}</span></div>
      <div class="grand"><span>Total Project Cost (Incl. GST)</span><span>${formatInr(q.totalAmountInr)}</span></div>
    </div>
  </div>
  <div class="box">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;">Bank Account Details (For Loan / RTGS / NEFT Disbursement)</div>
    <div class="bank-grid">
      <div><strong>Account Name:</strong> ${COMPANY_PROFILE.bank.accountName}</div>
      <div><strong>Bank Name:</strong> ${COMPANY_PROFILE.bank.bankName}</div>
      <div><strong>Account Number:</strong> ${COMPANY_PROFILE.bank.accountNumber}</div>
      <div><strong>Branch:</strong> ${COMPANY_PROFILE.bank.branch}</div>
      <div><strong>IFSC Code:</strong> ${COMPANY_PROFILE.bank.ifsc}</div>
    </div>
  </div>
  <div class="footer">
    <div style="font-size:11px;color:#64748b;">This is a Proforma Invoice issued for bank / financing reference.</div>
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

export function openPrintableQuote(q: Omit<Quotation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) {
  const win = window.open('', '_blank', 'width=900,height=820');
  if (!win) return;
  const central = q.subsidyEligible ? q.estimatedSubsidyInr || 0 : 0;
  const tn = q.subsidyEligible ? q.stateSubsidyInr || 0 : 0;
  const totalAssist = central + tn;
  const panelSpec = [
    q.panelBrand || 'DCR',
    q.panelCapacityWp ? `${q.panelCapacityWp} Wp` : '',
    q.numberOfPanels ? `× ${q.numberOfPanels} Nos` : '',
    q.panelTechnology,
  ]
    .filter(Boolean)
    .join(' · ');
  const inverterSpec = [
    q.inverterBrand || 'Standard',
    q.inverterCapacityKw ? `${q.inverterCapacityKw} kW` : '',
    q.inverterType ? `${q.inverterType}` : '',
    q.inverterMppt,
    q.inverterPhase,
  ]
    .filter(Boolean)
    .join(' · ');
  const bosSpec = [
    q.acCableBrand || q.acCableSizeSqmm
      ? `AC Cable: ${[q.acCableBrand, q.acCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    q.dcCableBrand || q.dcCableSizeSqmm
      ? `DC Cable: ${[q.dcCableBrand, q.dcCableSizeSqmm].filter(Boolean).join(' ')}`
      : '',
    q.earthingCableSpec ? `Earthing: ${q.earthingCableSpec}` : '',
    q.lightningArresterSpec ? `LA: ${q.lightningArresterSpec}` : '',
    q.earthingRodsCount ? `Earthing Rods: ${q.earthingRodsCount} Nos` : '',
    q.earthingEnclosure ? `${q.earthingEnclosure}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const rowsHtml = q.items
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;vertical-align:top;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:600;color:#0f172a;">${item.description}</div>
          ${
            idx === 0
              ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;line-height:1.45;">
                  <div><strong>Panels:</strong> ${panelSpec}</div>
                  <div><strong>Inverter:</strong> ${inverterSpec}</div>
                  ${q.items.length === 1 && bosSpec ? `<div><strong>Cables &amp; Protection:</strong> ${bosSpec}</div>` : ''}
                </div>`
              : idx === 1 && (q.structureType || bosSpec)
                ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;line-height:1.45;">
                    ${q.structureType ? `<div><strong>Structure &amp; BOS:</strong> ${q.structureType}</div>` : ''}
                    ${bosSpec ? `<div><strong>Cables &amp; Protection:</strong> ${bosSpec}</div>` : ''}
                  </div>`
                : ''
          }
          ${item.hsnSac ? `<div style="font-size:11px;color:#64748b;margin-top:3px;">HSN/SAC: ${item.hsnSac}</div>` : ''}
        </td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${item.qty} ${item.unit}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${formatInr(item.rateInr)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;">${item.gstPercent}%</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;vertical-align:top;">${formatInr(
          item.qty * item.rateInr * (1 + item.gstPercent / 100)
        )}</td>
      </tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <title>Quotation ${q.quoteNumber} - ${q.customerName}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #1e293b; margin: 28px; font-size: 13px; }
    .header { display:flex; justify-content:space-between; gap:16px; border-bottom:2px solid #d97706; padding-bottom:14px; margin-bottom:18px; }
    .title { font-size:20px; font-weight:700; color:#0f172a; }
    .sub { font-size:11.5px; color:#475569; margin-top:3px; line-height:1.45; }
    .box { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; margin-bottom:14px; }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:16px; }
    th { background:#f1f5f9; text-align:left; padding:8px; font-size:11px; text-transform:uppercase; color:#475569; }
    .summary-grid { display:grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom:16px; align-items:start; }
    .totals { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; font-size:13px; }
    .totals div { display:flex; justify-content:space-between; padding:4px 0; }
    .grand { border-top:2px solid #cbd5e1; margin-top:6px; padding-top:8px; font-size:15px; font-weight:700; color:#0f172a; }
    .bank-grid { display:grid; grid-template-columns:1fr 1fr; gap:4px 16px; font-size:12px; margin-top:6px; }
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
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#b45309;">Solar Quotation</div>
      <div style="font-weight:700;font-size:16px;margin-top:2px;">${q.quoteNumber}</div>
      <div class="sub">Date: ${q.quoteDate}</div>
      <div class="sub">Valid Until: ${q.validUntil}</div>
    </div>
  </div>
  <div class="box">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Prepared For</div>
    <div style="font-weight:700;font-size:15px;">${q.customerName}</div>
    <div style="font-size:13px;color:#475569;">${q.customerPhone}${q.customerEmail ? ` · ${q.customerEmail}` : ''}</div>
    ${q.customerAddress ? `<div style="font-size:13px;color:#475569;margin-top:2px;">${q.customerAddress}</div>` : ''}
    <div style="font-size:12px;color:#b45309;margin-top:6px;font-weight:600;">
      System: ${q.capacityKw || 3} kW ${q.systemType || 'On-Grid'}${q.structureType ? ` · Structure: ${q.structureType}` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Description</th>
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
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#065f46;margin-bottom:4px;">Subsidy & Net Payable</div>
      ${
        central > 0
          ? `<div style="color:#047857;"><span>PM Surya Ghar (Central Subsidy)</span><span>-${formatInr(central)}</span></div>`
          : `<div style="color:#475569;"><span>PM Surya Ghar (Central Subsidy)</span><span>₹0</span></div>`
      }
      ${
        tn > 0
          ? `<div style="color:#047857;"><span>Tamil Nadu State Govt. Top-Up</span><span>-${formatInr(tn)}</span></div>`
          : `<div style="color:#475569;"><span>Tamil Nadu State Govt. Top-Up</span><span>₹0</span></div>`
      }
      <div style="color:#065f46;font-weight:600;border-top:1px solid #a7f3d0;margin-top:4px;padding-top:6px;"><span>Total Assistance</span><span>-${formatInr(totalAssist)}</span></div>
      <div class="grand" style="border-top-color:#6ee7b7;color:#064e3b;"><span>Net Customer Payable</span><span>${formatInr(q.netCustomerPayableInr)}</span></div>
      <p style="margin:8px 0 0;font-size:11px;line-height:1.45;color:#065f46;">
        <strong>Note:</strong> The customer is required to pay 100% of the total project cost to the company. Upon completion, we will apply for the subsidy on the customer's behalf, and both the Central Government and State Government subsidies will be credited directly to the customer's savings bank account or loan account, as applicable.
      </p>
    </div>
    <div class="totals">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:4px;">Quote Totals</div>
      <div><span>Subtotal (Excl. GST)</span><span>${formatInr(q.subtotalInr)}</span></div>
      <div><span>Total GST</span><span>${formatInr(q.gstTotalInr)}</span></div>
      <div class="grand"><span>Total</span><span>${formatInr(q.totalAmountInr)}</span></div>
    </div>
  </div>
  ${(() => {
    const resolvedPaymentTerms =
      !q.paymentTerms || q.paymentTerms.trim() === OLD_DEFAULT_PAYMENT_TERMS
        ? DEFAULT_PAYMENT_TERMS
        : q.paymentTerms;
    const resolvedWarranty =
      !q.warrantySummary || q.warrantySummary.trim() === OLD_DEFAULT_WARRANTY
        ? buildWarrantySummary(q.panelWarrantyYears || 25, q.inverterWarrantyYears || 8)
        : q.warrantySummary;
    const resolvedTerms =
      q.notes && q.notes.trim() ? q.notes : DEFAULT_TERMS_AND_CONDITIONS;
    return `<div style="margin-bottom:14px;">
          <div class="box"><strong>Payment Terms:</strong><div style="margin-top:4px;white-space:pre-line;line-height:1.5;">${resolvedPaymentTerms}</div></div>
          <div class="box"><strong>Product Warranty:</strong><div style="margin-top:4px;white-space:pre-line;line-height:1.5;">${resolvedWarranty}</div></div>
          <div class="box"><strong>Terms &amp; Conditions:</strong><div style="margin-top:4px;white-space:pre-line;line-height:1.5;">${resolvedTerms}</div></div>
        </div>`;
  })()}
  <div class="box">
    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;">Bank Account Details</div>
    <div class="bank-grid">
      <div><strong>Account Name:</strong> ${COMPANY_PROFILE.bank.accountName}</div>
      <div><strong>Bank Name:</strong> ${COMPANY_PROFILE.bank.bankName}</div>
      <div><strong>Account Number:</strong> ${COMPANY_PROFILE.bank.accountNumber}</div>
      <div><strong>Branch:</strong> ${COMPANY_PROFILE.bank.branch}</div>
      <div><strong>IFSC Code:</strong> ${COMPANY_PROFILE.bank.ifsc}</div>
    </div>
  </div>
  <script>window.print();</script>
</body>
</html>`);
  win.document.close();
}

export function QuoteModal({
  quotation,
  defaultLeadId,
  nextQuoteNumber,
  leads,
  onClose,
  onSave,
  onDelete,
  onRecordPayment,
}: QuoteModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const validDate = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);

  const initialLead = leads.find((l) => l.id === (quotation?.leadId ?? defaultLeadId));

  const [leadId, setLeadId] = useState(quotation?.leadId ?? defaultLeadId ?? '');
  const [quoteNumber, setQuoteNumber] = useState(
    quotation?.quoteNumber ?? nextQuoteNumber
  );
  const [quoteDate, setQuoteDate] = useState(quotation?.quoteDate ?? todayStr);
  const [validUntil, setValidUntil] = useState(quotation?.validUntil ?? validDate);
  const [status, setStatus] = useState<QuoteStatus>(quotation?.status ?? 'Draft');

  const [customerName, setCustomerName] = useState(
    quotation?.customerName ?? initialLead?.contactName ?? ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    quotation?.customerPhone ?? initialLead?.contactPhone ?? ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    quotation?.customerEmail ?? initialLead?.email ?? ''
  );
  const [customerAddress, setCustomerAddress] = useState(
    quotation?.customerAddress ??
      ([
        initialLead?.address,
        initialLead?.locality,
        initialLead?.city,
        initialLead?.state,
        initialLead?.pincode,
      ]
        .filter(Boolean)
        .join(', ') ||
        '')
  );

  const [systemType, setSystemType] = useState<'On-Grid' | 'Hybrid' | 'Off-Grid'>(
    quotation?.systemType ?? initialLead?.systemType ?? 'On-Grid'
  );
  const [capacityKw, setCapacityKw] = useState<string>(
    quotation?.capacityKw
      ? String(quotation.capacityKw)
      : initialLead?.proposedCapacityKw
        ? String(initialLead.proposedCapacityKw)
        : '3'
  );
  const [panelBrand, setPanelBrand] = useState(
    quotation?.panelBrand ?? initialLead?.panelBrand ?? 'Waaree'
  );
  const [panelCapacityWp, setPanelCapacityWp] = useState<string>(
    quotation?.panelCapacityWp ? String(quotation.panelCapacityWp) : '550'
  );
  const [numberOfPanels, setNumberOfPanels] = useState<string>(
    quotation?.numberOfPanels
      ? String(quotation.numberOfPanels)
      : String(
          Math.max(
            1,
            Math.ceil(((initialLead?.proposedCapacityKw || 3) * 1000) / 550)
          )
        )
  );
  const [panelTechnology, setPanelTechnology] = useState(
    quotation?.panelTechnology ?? 'TOPCon Bifacial'
  );
  const [inverterBrand, setInverterBrand] = useState(
    quotation?.inverterBrand ?? initialLead?.inverterBrand ?? 'Growatt'
  );
  const [inverterCapacityKw, setInverterCapacityKw] = useState<string>(
    quotation?.inverterCapacityKw
      ? String(quotation.inverterCapacityKw)
      : initialLead?.proposedCapacityKw
        ? String(initialLead.proposedCapacityKw)
        : '3'
  );
  const [inverterType, setInverterType] = useState(
    quotation?.inverterType ?? 'String'
  );
  const [inverterMppt, setInverterMppt] = useState(
    quotation?.inverterMppt ?? 'Dual MPPT'
  );
  const [inverterPhase, setInverterPhase] = useState(
    quotation?.inverterPhase ?? initialLead?.connectionPhase ?? 'Single Phase'
  );
  const [structureType, setStructureType] = useState(
    quotation?.structureType ?? initialLead?.structureType ?? STRUCTURE_TYPES[0]
  );
  const [acCableBrand, setAcCableBrand] = useState(
    quotation?.acCableBrand ?? AC_CABLE_BRANDS[0]
  );
  const [acCableSizeSqmm, setAcCableSizeSqmm] = useState(
    quotation?.acCableSizeSqmm ?? CABLE_SIZES_SQMM[0]
  );
  const [dcCableBrand, setDcCableBrand] = useState(
    quotation?.dcCableBrand ?? DC_CABLE_BRANDS[0]
  );
  const [dcCableSizeSqmm, setDcCableSizeSqmm] = useState(
    quotation?.dcCableSizeSqmm ?? CABLE_SIZES_SQMM[0]
  );
  const [earthingCableSpec, setEarthingCableSpec] = useState(
    quotation?.earthingCableSpec ?? 'Aluminium Cable 16 Sq.mm'
  );
  const [lightningArresterSpec, setLightningArresterSpec] = useState(
    quotation?.lightningArresterSpec ?? 'Height 1 Meter'
  );
  const [earthingRodsCount, setEarthingRodsCount] = useState<string>(
    quotation?.earthingRodsCount !== undefined
      ? String(quotation.earthingRodsCount)
      : '3'
  );
  const [earthingEnclosure, setEarthingEnclosure] = useState(
    quotation?.earthingEnclosure ?? EARTHING_ENCLOSURES[0]
  );
  const [panelWarrantyYears, setPanelWarrantyYears] = useState<string>(
    quotation?.panelWarrantyYears ? String(quotation.panelWarrantyYears) : '25'
  );
  const [inverterWarrantyYears, setInverterWarrantyYears] = useState<string>(
    quotation?.inverterWarrantyYears
      ? String(quotation.inverterWarrantyYears)
      : '8'
  );
  const [warrantySummary, setWarrantySummary] = useState(
    quotation?.warrantySummary &&
      quotation.warrantySummary.trim() !== OLD_DEFAULT_WARRANTY
      ? quotation.warrantySummary
      : buildWarrantySummary(
          quotation?.panelWarrantyYears || 25,
          quotation?.inverterWarrantyYears || 8
        )
  );

  const initialItems =
    quotation?.items && quotation.items.length > 0
      ? quotation.items
      : buildDefaultItems(
          initialLead?.proposedCapacityKw || 3,
          initialLead?.systemType || 'On-Grid'
        );
  const [items, setItems] = useState<QuoteLineItem[]>(initialItems);
  const [projectCostInput, setProjectCostInput] = useState<string>(
    String(
      Math.round(
        initialItems.reduce(
          (sum, it) =>
            sum +
            (Number(it.qty) || 0) *
              (Number(it.rateInr) || 0) *
              (1 + (Number(it.gstPercent) || 0) / 100),
          0
        )
      )
    )
  );

  const [subsidyEligible, setSubsidyEligible] = useState<boolean>(
    quotation?.subsidyEligible ?? initialLead?.subsidyEligible ?? true
  );
  const [estimatedSubsidyInr, setEstimatedSubsidyInr] = useState<string>(
    quotation?.estimatedSubsidyInr !== undefined
      ? String(quotation.estimatedSubsidyInr)
      : String(
          initialLead?.estimatedSubsidyInr ??
            calculatePmSuryaGharSubsidy(
              initialLead?.proposedCapacityKw || 3,
              initialLead?.systemType || 'On-Grid',
              initialLead?.panelType || 'DCR (PM Surya Ghar Eligible)',
              initialLead?.subsidyEligible ?? true
            )
        )
  );
  const [stateSubsidyInr, setStateSubsidyInr] = useState<string>(
    quotation?.stateSubsidyInr !== undefined
      ? String(quotation.stateSubsidyInr)
      : String(
          calculateTamilNaduTopUp(
            initialLead?.proposedCapacityKw || 3,
            initialLead?.systemType || 'On-Grid',
            initialLead?.panelType || 'DCR (PM Surya Ghar Eligible)',
            initialLead?.subsidyEligible ?? true
          )
        )
  );

  const [paymentTerms, setPaymentTerms] = useState(
    quotation?.paymentTerms &&
      quotation.paymentTerms.trim() !== OLD_DEFAULT_PAYMENT_TERMS
      ? quotation.paymentTerms
      : DEFAULT_PAYMENT_TERMS
  );
  const [notes, setNotes] = useState(
    quotation?.notes && quotation.notes.trim()
      ? quotation.notes
      : DEFAULT_TERMS_AND_CONDITIONS
  );
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const syncSubsidies = (
    kwVal: number,
    sysVal: 'On-Grid' | 'Hybrid' | 'Off-Grid',
    eligVal: boolean
  ) => {
    setEstimatedSubsidyInr(
      String(
        calculatePmSuryaGharSubsidy(
          kwVal,
          sysVal,
          'DCR (PM Surya Ghar Eligible)',
          eligVal
        )
      )
    );
    setStateSubsidyInr(
      String(
        calculateTamilNaduTopUp(
          kwVal,
          sysVal,
          'DCR (PM Surya Ghar Eligible)',
          eligVal
        )
      )
    );
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let gst = 0;
    for (const item of items) {
      const base = (Number(item.qty) || 0) * (Number(item.rateInr) || 0);
      subtotal += base;
      gst += (base * (Number(item.gstPercent) || 0)) / 100;
    }
    const total = Math.round(subtotal + gst);
    const central = subsidyEligible ? Number(estimatedSubsidyInr) || 0 : 0;
    const tn = subsidyEligible ? Number(stateSubsidyInr) || 0 : 0;
    const totalAssistance = central + tn;
    return {
      subtotalInr: Math.round(subtotal),
      gstTotalInr: Math.round(gst),
      totalAmountInr: total,
      totalAssistance,
      netCustomerPayableInr: Math.max(0, total - totalAssistance),
    };
  }, [items, subsidyEligible, estimatedSubsidyInr, stateSubsidyInr]);

  const handleSelectLead = (selectedId: string) => {
    setLeadId(selectedId);
    const l = leads.find((x) => x.id === selectedId);
    if (!l) return;
    setCustomerName(l.contactName);
    setCustomerPhone(l.contactPhone);
    setCustomerEmail(l.email || '');
    setCustomerAddress(
      [l.address, l.locality, l.city, l.state, l.pincode].filter(Boolean).join(', ')
    );
    const sys = l.systemType || 'On-Grid';
    const kw = l.proposedCapacityKw || 3;
    setSystemType(sys);
    setCapacityKw(String(kw));
    setInverterCapacityKw(String(kw));
    const wp = Number(panelCapacityWp) || 550;
    setNumberOfPanels(String(Math.max(1, Math.ceil((kw * 1000) / wp))));
    if (l.panelBrand) setPanelBrand(l.panelBrand);
    if (l.inverterBrand) setInverterBrand(l.inverterBrand);
    if (l.connectionPhase) setInverterPhase(l.connectionPhase);
    if (l.structureType) setStructureType(l.structureType);
    const elig = l.subsidyEligible ?? true;
    setSubsidyEligible(elig);
    setEstimatedSubsidyInr(
      String(
        l.estimatedSubsidyInr ??
          calculatePmSuryaGharSubsidy(kw, sys, l.panelType, elig)
      )
    );
    setStateSubsidyInr(
      String(calculateTamilNaduTopUp(kw, sys, l.panelType, elig))
    );
    if (!quotation) {
      const nextItems = buildDefaultItems(kw, sys);
      setItems(nextItems);
      setProjectCostInput(
        String(
          Math.round(
            nextItems.reduce(
              (sum, it) =>
                sum +
                (Number(it.qty) || 0) *
                  (Number(it.rateInr) || 0) *
                  (1 + (Number(it.gstPercent) || 0) / 100),
              0
            )
          )
        )
      );
    }
  };

  const buildPayload = (
    overrideStatus?: QuoteStatus,
    sentVia?: string
  ): Omit<Quotation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> => {
    const cleanItems = items
      .filter((it) => it.description.trim())
      .map((it) => ({
        description: it.description.trim(),
        hsnSac: it.hsnSac?.trim() || '',
        qty: Number(it.qty) || 1,
        unit: it.unit.trim() || 'Nos',
        rateInr: Number(it.rateInr) || 0,
        gstPercent: Number(it.gstPercent) || 0,
      }));

    return {
      quoteNumber: quoteNumber.trim(),
      leadId: leadId || undefined,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      customerAddress: customerAddress.trim(),
      quoteDate,
      validUntil,
      status: overrideStatus ?? status,
      systemType,
      capacityKw: Number(capacityKw) || 3,
      panelBrand,
      panelCapacityWp: Number(panelCapacityWp) || 550,
      numberOfPanels: Number(numberOfPanels) || 1,
      panelTechnology,
      inverterBrand,
      inverterCapacityKw: Number(inverterCapacityKw) || Number(capacityKw) || 3,
      inverterType,
      inverterMppt,
      inverterPhase,
      structureType,
      acCableBrand,
      acCableSizeSqmm,
      dcCableBrand,
      dcCableSizeSqmm,
      earthingCableSpec: earthingCableSpec.trim(),
      lightningArresterSpec: lightningArresterSpec.trim(),
      earthingRodsCount: Number(earthingRodsCount) || 3,
      earthingEnclosure,
      panelWarrantyYears: Number(panelWarrantyYears) || 25,
      inverterWarrantyYears: Number(inverterWarrantyYears) || 8,
      warrantySummary: warrantySummary.trim(),
      items: cleanItems,
      subtotalInr: totals.subtotalInr,
      gstTotalInr: totals.gstTotalInr,
      totalAmountInr: totals.totalAmountInr,
      subsidyEligible,
      estimatedSubsidyInr: subsidyEligible ? Number(estimatedSubsidyInr) || 0 : 0,
      stateSubsidyInr: subsidyEligible ? Number(stateSubsidyInr) || 0 : 0,
      netCustomerPayableInr: totals.netCustomerPayableInr,
      paymentTerms: paymentTerms.trim(),
      notes: notes.trim(),
      sentAt: sentVia ? new Date().toISOString() : quotation?.sentAt,
      sentVia: sentVia ?? quotation?.sentVia,
    };
  };

  const validate = () => {
    if (!customerName.trim() || !customerPhone.trim()) {
      setError('Customer name and mobile number are required.');
      return false;
    }
    if (!quoteNumber.trim()) {
      setError('Quotation number is required.');
      return false;
    }
    if (items.filter((i) => i.description.trim()).length === 0) {
      setError('Add at least 1 line item to the quotation.');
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
      await onSave(buildPayload(), quotation?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quotation.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload(
        status === 'Draft' ? 'Sent' : status,
        'WhatsApp'
      );
      await onSave(payload, quotation?.id);
      const digits = customerPhone.replace(/\D/g, '');
      const waPhone = digits.length === 10 ? `91${digits}` : digits;
      const text = encodeURIComponent(buildQuoteShareText(payload));
      window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send quotation.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendEmail = async () => {
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = buildPayload(status === 'Draft' ? 'Sent' : status, 'Email');
      await onSave(payload, quotation?.id);
      const subject = encodeURIComponent(
        `Solar Quotation ${payload.quoteNumber} - ${payload.capacityKw} kW ${payload.systemType}`
      );
      const body = encodeURIComponent(
        buildQuoteShareText(payload).replace(/\*/g, '')
      );
      window.location.href = `mailto:${customerEmail.trim()}?subject=${subject}&body=${body}`;
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send quotation.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopySummary = async () => {
    const payload = buildPayload();
    await navigator.clipboard.writeText(
      buildQuoteShareText(payload).replace(/\*/g, '')
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRecordPayment = async () => {
    if (!onRecordPayment) return;
    setError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const savedId = await onSave(buildPayload(), quotation?.id);
      const targetId = quotation?.id || (typeof savedId === 'string' ? savedId : '');
      onClose();
      if (targetId) {
        onRecordPayment(targetId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quotation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {quotation ? `Quotation ${quotation.quoteNumber}` : 'Create Solar Quotation'}
              </h2>
              <p className="text-xs text-slate-500">
                Itemized GST quote with PM Surya Ghar subsidy & direct customer send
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

        <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Lead Picker & Quote Metadata */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Link to Solar Lead
                </label>
                <select
                  value={leadId}
                  onChange={(e) => handleSelectLead(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">
                    -- Select existing lead (or enter new contact below to auto-add to Leads) --
                  </option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.contactName} · {l.proposedCapacityKw || '?'} kW ({l.contactPhone})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quote No.
                </label>
                <input
                  type="text"
                  value={quoteNumber}
                  onChange={(e) => setQuoteNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="Draft">Draft</option>
                  <option value="Sent">Sent</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            {/* Customer & Dates */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mobile / WhatsApp <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Site Address
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Quote Date
                  </label>
                  <input
                    type="date"
                    value={quoteDate}
                    onChange={(e) => setQuoteDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Valid Until
                  </label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* System, Panel & Inverter Specifications */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    System Type
                  </label>
                  <select
                    value={systemType}
                    onChange={(e) => {
                      const val = e.target.value as 'On-Grid' | 'Hybrid' | 'Off-Grid';
                      setSystemType(val);
                      syncSubsidies(Number(capacityKw) || 0, val, subsidyEligible);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  >
                    <option value="On-Grid">On-Grid</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Off-Grid">Off-Grid</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Plant Capacity (kW)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={capacityKw}
                    onChange={(e) => {
                      const nextKw = Number(e.target.value) || 0;
                      setCapacityKw(e.target.value);
                      if (nextKw > 0) {
                        const wp = Number(panelCapacityWp) || 550;
                        setNumberOfPanels(String(Math.max(1, Math.ceil((nextKw * 1000) / wp))));
                        setInverterCapacityKw(e.target.value);
                      }
                      syncSubsidies(nextKw, systemType, subsidyEligible);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Structure
                  </label>
                  <select
                    value={structureType}
                    onChange={(e) => setStructureType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  >
                    {STRUCTURE_TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Solar Panel Specs */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Solar Panel Specifications
                  </span>
                  <span className="text-[11px] font-medium text-amber-700">
                    DC Array:{' '}
                    {(
                      ((Number(panelCapacityWp) || 0) * (Number(numberOfPanels) || 0)) /
                      1000
                    ).toFixed(2)}{' '}
                    kWp
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Panel Manufacturer
                    </label>
                    <select
                      value={panelBrand}
                      onChange={(e) => setPanelBrand(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {PANEL_BRANDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Panel Capacity (Wp)
                    </label>
                    <select
                      value={panelCapacityWp}
                      onChange={(e) => {
                        const wp = Number(e.target.value) || 550;
                        setPanelCapacityWp(e.target.value);
                        const kw = Number(capacityKw) || 0;
                        if (kw > 0) {
                          setNumberOfPanels(
                            String(Math.max(1, Math.ceil((kw * 1000) / wp)))
                          );
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {PANEL_CAPACITIES_WP.map((wp) => (
                        <option key={wp} value={wp}>
                          {wp} Wp
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      No. of Panels
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={numberOfPanels}
                      onChange={(e) => setNumberOfPanels(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Panel Type
                    </label>
                    <select
                      value={panelTechnology}
                      onChange={(e) => setPanelTechnology(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {PANEL_TECHNOLOGIES.map((tech) => (
                        <option key={tech} value={tech}>
                          {tech}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Inverter Specs */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Inverter Specifications
                </span>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Inverter Manufacturer
                    </label>
                    <select
                      value={inverterBrand}
                      onChange={(e) => setInverterBrand(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {INVERTER_BRANDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Inverter Capacity (kW)
                    </label>
                    <select
                      value={inverterCapacityKw}
                      onChange={(e) => setInverterCapacityKw(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {INVERTER_CAPACITIES_KW.map((kw) => (
                        <option key={kw} value={kw}>
                          {kw} kW
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Inverter Type
                    </label>
                    <select
                      value={inverterType}
                      onChange={(e) => setInverterType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {INVERTER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      MPPT
                    </label>
                    <select
                      value={inverterMppt}
                      onChange={(e) => setInverterMppt(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {INVERTER_MPPT_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Phase
                    </label>
                    <select
                      value={inverterPhase}
                      onChange={(e) => setInverterPhase(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {INVERTER_PHASES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Cables, Earthing & Lightning Protection */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Cables, Earthing & Lightning Protection
                </span>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      AC Cable Brand
                    </label>
                    <select
                      value={acCableBrand}
                      onChange={(e) => setAcCableBrand(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {AC_CABLE_BRANDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      AC Cable Size
                    </label>
                    <select
                      value={acCableSizeSqmm}
                      onChange={(e) => setAcCableSizeSqmm(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {CABLE_SIZES_SQMM.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      DC Cable Brand
                    </label>
                    <select
                      value={dcCableBrand}
                      onChange={(e) => setDcCableBrand(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {DC_CABLE_BRANDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      DC Cable Size
                    </label>
                    <select
                      value={dcCableSizeSqmm}
                      onChange={(e) => setDcCableSizeSqmm(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {CABLE_SIZES_SQMM.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Earthing Cable
                    </label>
                    <input
                      type="text"
                      value={earthingCableSpec}
                      onChange={(e) => setEarthingCableSpec(e.target.value)}
                      placeholder="Aluminium Cable 16 Sq.mm"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Lightning Arrester
                    </label>
                    <input
                      type="text"
                      value={lightningArresterSpec}
                      onChange={(e) => setLightningArresterSpec(e.target.value)}
                      placeholder="Height 1 Meter"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Earthing Rods (Nos)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={earthingRodsCount}
                      onChange={(e) => setEarthingRodsCount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Earthing Pit
                    </label>
                    <select
                      value={earthingEnclosure}
                      onChange={(e) => setEarthingEnclosure(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      {EARTHING_ENCLOSURES.map((enc) => (
                        <option key={enc} value={enc}>
                          {enc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-800">
                    Bill of Materials & Pricing (₹)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Solar Composite Supply (70:30 rule): 70% System Goods @ 5% GST + 30% Installation Services @ 18% GST (8.9% effective)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const baseFromInclusive = Math.round(
                        totals.totalAmountInr / 1.089
                      );
                      setProjectCostInput(String(totals.totalAmountInr));
                      setItems(
                        buildSolarGstClubbedItems(
                          Number(capacityKw) || 3,
                          systemType,
                          baseFromInclusive
                        )
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    title="Club current total (incl. GST) into 70% Goods (5% GST) + 30% Services (18% GST)"
                  >
                    Club 70:30 Solar GST
                  </button>
                  {items.length < 15 && (
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => [
                          ...prev,
                          {
                            description: '',
                            hsnSac: '',
                            qty: 1,
                            unit: 'Nos',
                            rateInr: 0,
                            gstPercent: 18,
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Item
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="text-xs font-semibold text-slate-800">
                    Project Cost (Incl. GST) (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={projectCostInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setProjectCostInput(raw);
                      const inclusiveVal = Number(raw);
                      if (raw !== '' && !Number.isNaN(inclusiveVal) && inclusiveVal >= 0) {
                        const baseExclGst = Math.round(inclusiveVal / 1.089);
                        setItems(
                          buildSolarGstClubbedItems(
                            Number(capacityKw) || 3,
                            systemType,
                            baseExclGst
                          )
                        );
                      }
                    }}
                    placeholder="e.g., 200000"
                    className="w-36 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <span className="text-[11px] text-amber-900">
                  Includes 8.9% Solar GST (70% @ 5% + 30% @ 18%) → Base:{' '}
                  <strong>{formatInr(totals.subtotalInr)}</strong> + GST:{' '}
                  <strong>{formatInr(totals.gstTotalInr)}</strong>
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-[680px] w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 text-left">Description</th>
                      <th className="px-2 py-2 text-left w-24">HSN/SAC</th>
                      <th className="px-2 py-2 text-right w-16">Qty</th>
                      <th className="px-2 py-2 text-left w-18">Unit</th>
                      <th className="px-2 py-2 text-right w-24">Rate (₹)</th>
                      <th className="px-2 py-2 text-right w-18">GST %</th>
                      <th className="px-2.5 py-2 text-right w-24">Total</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {items.map((item, idx) => {
                      const lineTotal =
                        (Number(item.qty) || 0) *
                        (Number(item.rateInr) || 0) *
                        (1 + (Number(item.gstPercent) || 0) / 100);
                      return (
                        <tr key={idx}>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, description: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="Item description"
                              className="w-full rounded border border-slate-200 px-2 py-1 focus:border-amber-500 focus:outline-none"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={item.hsnSac || ''}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, hsnSac: e.target.value } : r
                                  )
                                )
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 focus:border-amber-500 focus:outline-none"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={item.qty}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, qty: Number(e.target.value) } : r
                                  )
                                )
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 text-right focus:border-amber-500 focus:outline-none"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={item.unit}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, unit: e.target.value } : r
                                  )
                                )
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 focus:border-amber-500 focus:outline-none"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="0"
                              value={item.rateInr}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, rateInr: Number(e.target.value) }
                                      : r
                                  )
                                )
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 text-right focus:border-amber-500 focus:outline-none"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={item.gstPercent}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, gstPercent: Number(e.target.value) }
                                      : r
                                  )
                                )
                              }
                              className="w-full rounded border border-slate-200 bg-white px-1.5 py-1 text-right focus:border-amber-500 focus:outline-none"
                            >
                              <option value={0}>0%</option>
                              <option value={5}>5%</option>
                              <option value={12}>12%</option>
                              <option value={18}>18%</option>
                            </select>
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-semibold text-slate-800">
                            {formatInr(Math.round(lineTotal))}
                          </td>
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              disabled={items.length <= 1}
                              onClick={() =>
                                setItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="rounded p-1 text-slate-400 hover:text-red-600 disabled:opacity-30"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Subsidy & Net Payable (Left) + Totals (Right) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-start">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5 text-sm">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={subsidyEligible}
                      onChange={(e) => {
                        setSubsidyEligible(e.target.checked);
                        syncSubsidies(
                          Number(capacityKw) || 0,
                          systemType,
                          e.target.checked
                        );
                      }}
                      className="rounded border-emerald-400 text-emerald-600"
                    />
                    Subsidy Eligible (PM Surya Ghar + Tamil Nadu Top-Up)
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-emerald-800">
                    PM Surya Ghar (Central Subsidy)
                  </span>
                  <input
                    type="number"
                    min="0"
                    disabled={!subsidyEligible}
                    value={subsidyEligible ? estimatedSubsidyInr : '0'}
                    onChange={(e) => setEstimatedSubsidyInr(e.target.value)}
                    className="w-28 rounded border border-emerald-300 bg-white px-2 py-1 text-right text-xs font-semibold text-emerald-800 disabled:opacity-40"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-emerald-800">
                    Tamil Nadu State Govt. Top-Up
                  </span>
                  <input
                    type="number"
                    min="0"
                    disabled={!subsidyEligible}
                    value={subsidyEligible ? stateSubsidyInr : '0'}
                    onChange={(e) => setStateSubsidyInr(e.target.value)}
                    className="w-28 rounded border border-emerald-300 bg-white px-2 py-1 text-right text-xs font-semibold text-emerald-800 disabled:opacity-40"
                  />
                </div>

                <div className="flex justify-between text-xs font-semibold text-emerald-900 border-t border-emerald-200 pt-2">
                  <span>Total Assistance</span>
                  <span>-{formatInr(totals.totalAssistance)}</span>
                </div>

                <div className="flex justify-between border-t border-emerald-300 pt-2 text-base font-bold text-slate-900">
                  <span>Net Customer Payable</span>
                  <span>{formatInr(totals.netCustomerPayableInr)}</span>
                </div>
                <p className="pt-1 text-[11px] leading-relaxed text-emerald-800">
                  <span className="font-semibold">Note:</span> The customer is required to pay 100% of the total project cost to the company. Upon completion, we will apply for the subsidy on the customer&apos;s behalf, and both the Central Government and State Government subsidies will be credited directly to the customer&apos;s savings bank account or loan account, as applicable.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-sm">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Quote Totals
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal (Excl. GST)</span>
                  <span>{formatInr(totals.subtotalInr)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Total GST</span>
                  <span>{formatInr(totals.gstTotalInr)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatInr(totals.totalAmountInr)}</span>
                </div>
              </div>
            </div>

            {/* Payment Terms, Product Warranty & Terms & Conditions */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Payment Terms
                </label>
                <textarea
                  rows={4}
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Panel Warranty
                    </label>
                    <select
                      value={panelWarrantyYears}
                      onChange={(e) => {
                        const py = Number(e.target.value) || 25;
                        setPanelWarrantyYears(e.target.value);
                        setWarrantySummary(
                          buildWarrantySummary(py, Number(inverterWarrantyYears) || 8)
                        );
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      <option value="25">25 Years (0–10 Prod / 11–25 Perf)</option>
                      <option value="30">30 Years (0–12 Prod / 13–30 Perf)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Inverter Warranty
                    </label>
                    <select
                      value={inverterWarrantyYears}
                      onChange={(e) => {
                        const iy = Number(e.target.value) || 8;
                        setInverterWarrantyYears(e.target.value);
                        setWarrantySummary(
                          buildWarrantySummary(Number(panelWarrantyYears) || 25, iy)
                        );
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                    >
                      <option value="8">8 Years</option>
                      <option value="10">10 Years</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Product Warranty
                  </label>
                  <textarea
                    rows={3}
                    value={warrantySummary}
                    onChange={(e) => setWarrantySummary(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Terms &amp; Conditions
                </label>
                <textarea
                  rows={6}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Footer with Save & Send Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {quotation && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    if (confirm(`Delete quotation ${quotation.quoteNumber}?`)) {
                      await onDelete(quotation.id);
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
                onClick={() => openPrintableQuote(buildPayload())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
              {status === 'Accepted' && (
                <button
                  type="button"
                  onClick={() => openPrintableProformaInvoice(buildPayload())}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                  title="Print Proforma Invoice for Bank Submission (full project value, without paid/pending amounts)"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Proforma Invoice
                </button>
              )}
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onRecordPayment && (
                <button
                  type="button"
                  disabled={saving || status !== 'Accepted'}
                  onClick={handleRecordPayment}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    status === 'Accepted'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-50'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                  }`}
                  title={
                    status === 'Accepted'
                      ? 'Save quote and record payment in Payment Receipts'
                      : 'Set quote status to Accepted to record payment'
                  }
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Record Payment
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSendEmail}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" />
                Send Email
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSendWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send WhatsApp
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : quotation ? 'Save Quote' : 'Create Quote'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
