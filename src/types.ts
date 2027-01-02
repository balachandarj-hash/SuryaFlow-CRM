export interface Contact {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  whatsappNumber?: string;
  email?: string;
  address?: string;
  locality?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  leadSource?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type StageColor =
  | 'slate'
  | 'blue'
  | 'indigo'
  | 'amber'
  | 'orange'
  | 'teal'
  | 'emerald'
  | 'cyan'
  | 'violet'
  | 'lime'
  | 'green'
  | 'rose';

export interface PipelineStage {
  id: string;
  ownerId: string;
  name: string;
  order: number;
  color: StageColor;
  createdAt: string;
  updatedAt: string;
}

export type LeadPriority = 'Hot' | 'Warm' | 'Cold';

export interface SolarLead {
  id: string;
  ownerId: string;
  contactId?: string;
  contactName: string;
  contactPhone: string;
  whatsappNumber?: string;
  email?: string;
  address?: string;
  locality?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  stageId: string;
  priority: LeadPriority;
  leadSource?: string;
  assignedTo?: string;
  followUpDate?: string;
  expectedCloseDate?: string;
  // DISCOM & Electricity Connection
  discomName?: string;
  consumerNumber?: string;
  sanctionedLoadKw?: number;
  connectionPhase?: 'Single Phase' | 'Three Phase';
  meterCategory?: string;
  billingCycle?: 'Monthly' | 'Bi-Monthly';
  avgMonthlyBillInr?: number;
  monthlyUnitsKwh?: number;
  // System & Technical Sizing
  systemType?: 'On-Grid' | 'Hybrid' | 'Off-Grid';
  proposedCapacityKw?: number;
  panelType?: 'DCR (PM Surya Ghar Eligible)' | 'Non-DCR';
  panelBrand?: string;
  inverterBrand?: string;
  structureType?: string;
  // Roof & Site Details
  roofType?: string;
  shadowFreeAreaSqFt?: number;
  buildingFloors?: string;
  roofAccess?: string;
  shadingIssues?: string;
  siteSurveyDate?: string;
  // Commercials & PM Surya Ghar Subsidy
  quotedAmountInr?: number;
  subsidyEligible?: boolean;
  estimatedSubsidyInr?: number;
  paymentMode?: string;
  advancePaidInr?: number;
  finalPaymentInr?: number;
  // Execution & Subsidy Tracking
  pmSuryaGharRegNo?: string;
  netMeterAppNo?: string;
  installationDate?: string;
  subsidyDisbursedDate?: string;
  sitePhotos?: string[];
  siteDimensions?: SiteDimension[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteDimension {
  label?: string;
  lengthFt: number;
  widthFt: number;
}

export type SurveyStatus = 'Scheduled' | 'Completed' | 'Rescheduled' | 'Cancelled';

export interface SiteSurvey {
  id: string;
  ownerId: string;
  leadId?: string;
  customerName: string;
  customerPhone: string;
  address?: string;
  locality?: string;
  city?: string;
  pincode?: string;
  surveyDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  engineerName?: string;
  roofType?: string;
  proposedCapacityKw?: number;
  status: SurveyStatus;
  sitePhotos?: string[];
  siteDimensions?: SiteDimension[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type QuoteStatus = 'Draft' | 'Sent' | 'Accepted' | 'Rejected';

export interface QuoteLineItem {
  description: string;
  hsnSac?: string;
  qty: number;
  unit: string;
  rateInr: number;
  gstPercent: number;
}

export interface Quotation {
  id: string;
  ownerId: string;
  quoteNumber: string;
  leadId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  quoteDate: string;
  validUntil: string;
  status: QuoteStatus;
  systemType?: 'On-Grid' | 'Hybrid' | 'Off-Grid';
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
  panelWarrantyYears?: number;
  inverterWarrantyYears?: number;
  warrantySummary?: string;
  items: QuoteLineItem[];
  subtotalInr: number;
  gstTotalInr: number;
  totalAmountInr: number;
  subsidyEligible?: boolean;
  estimatedSubsidyInr?: number;
  stateSubsidyInr?: number;
  netCustomerPayableInr: number;
  paymentTerms?: string;
  notes?: string;
  sentAt?: string;
  sentVia?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentType =
  | 'Advance Payment'
  | 'In-Between / Milestone Payment'
  | 'Final Payment';

export type PaymentMethod =
  | 'UPI'
  | 'NEFT / RTGS / IMPS'
  | 'Cheque'
  | 'Cash'
  | 'Card / Loan Disbursement';

export interface PaymentReceipt {
  id: string;
  ownerId: string;
  receiptNumber: string;
  quotationId: string;
  quoteNumber: string;
  leadId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  paymentType: PaymentType;
  paymentDate: string; // YYYY-MM-DD
  amountInr: number;
  paymentMode: PaymentMethod;
  transactionRef?: string;
  quoteTotalInr: number;
  previouslyPaidInr: number;
  balanceAfterPaymentInr: number;
  notes?: string;
  sentAt?: string;
  sentVia?: string;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceStatus = 'Draft' | 'Issued' | 'Sent';

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  quotationId: string;
  quoteNumber: string;
  leadId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  customerGstin?: string;
  invoiceDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
  systemType?: 'On-Grid' | 'Hybrid' | 'Off-Grid';
  capacityKw?: number;
  panelBrand?: string;
  panelCapacityWp?: number;
  numberOfPanels?: number;
  panelTechnology?: string;
  panelSerialNumbers: string[];
  inverterBrand?: string;
  inverterCapacityKw?: number;
  inverterType?: string;
  inverterMppt?: string;
  inverterPhase?: string;
  inverterSerialNumber: string;
  structureType?: string;
  acCableBrand?: string;
  acCableSizeSqmm?: string;
  dcCableBrand?: string;
  dcCableSizeSqmm?: string;
  earthingCableSpec?: string;
  lightningArresterSpec?: string;
  earthingRodsCount?: number;
  earthingEnclosure?: string;
  panelWarrantyYears?: number;
  inverterWarrantyYears?: number;
  warrantySummary?: string;
  items: QuoteLineItem[];
  subtotalInr: number;
  gstTotalInr: number;
  totalAmountInr: number;
  totalPaidInr: number;
  notes?: string;
  sentAt?: string;
  sentVia?: string;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_PIPELINE_STAGES: { name: string; color: StageColor }[] = [
  { name: 'New Lead', color: 'slate' },
  { name: 'Contacted', color: 'blue' },
  { name: 'Quote without Site Survey', color: 'indigo' },
  { name: 'Site Survey booked', color: 'amber' },
  { name: 'Site Survey Completed', color: 'orange' },
  { name: 'Advance Paid', color: 'teal' },
  { name: 'Installation Completed', color: 'emerald' },
  { name: 'Net Meter Applied', color: 'cyan' },
  { name: 'Solar Plant activated', color: 'violet' },
  { name: 'Final Payment received', color: 'lime' },
  { name: 'Subsidy redeemed', color: 'green' },
  { name: 'Subsidy Disbursed', color: 'green' },
];

export const STAGE_COLOR_CLASSES: Record<
  StageColor,
  { headerBg: string; dot: string; badge: string; border: string }
> = {
  slate: {
    headerBg: 'bg-slate-100',
    dot: 'bg-slate-500',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    border: 'border-t-slate-400',
  },
  blue: {
    headerBg: 'bg-blue-50',
    dot: 'bg-blue-500',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    border: 'border-t-blue-500',
  },
  indigo: {
    headerBg: 'bg-indigo-50',
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    border: 'border-t-indigo-500',
  },
  amber: {
    headerBg: 'bg-amber-50',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    border: 'border-t-amber-500',
  },
  orange: {
    headerBg: 'bg-orange-50',
    dot: 'bg-orange-500',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    border: 'border-t-orange-500',
  },
  teal: {
    headerBg: 'bg-teal-50',
    dot: 'bg-teal-500',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    border: 'border-t-teal-500',
  },
  emerald: {
    headerBg: 'bg-emerald-50',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    border: 'border-t-emerald-500',
  },
  cyan: {
    headerBg: 'bg-cyan-50',
    dot: 'bg-cyan-500',
    badge: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    border: 'border-t-cyan-500',
  },
  violet: {
    headerBg: 'bg-violet-50',
    dot: 'bg-violet-500',
    badge: 'bg-violet-50 text-violet-800 border-violet-200',
    border: 'border-t-violet-500',
  },
  lime: {
    headerBg: 'bg-lime-50',
    dot: 'bg-lime-600',
    badge: 'bg-lime-50 text-lime-800 border-lime-200',
    border: 'border-t-lime-500',
  },
  green: {
    headerBg: 'bg-green-50',
    dot: 'bg-green-600',
    badge: 'bg-green-50 text-green-800 border-green-200',
    border: 'border-t-green-600',
  },
  rose: {
    headerBg: 'bg-rose-50',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    border: 'border-t-rose-500',
  },
};

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const MAJOR_DISCOMS = [
  'TANGEDCO / TNPDCL (Tamil Nadu)',
  'BESCOM (Bengaluru, Karnataka)',
  'MESCOM / HESCOM / GESCOM / CESC (Karnataka)',
  'MSEDCL / Mahavitaran (Maharashtra)',
  'Tata Power / Adani Electricity (Mumbai)',
  'KSEB (Kerala)',
  'TSSPDCL / TSNPDCL (Telangana)',
  'APSPDCL / APEPDCL / APCPDCL (Andhra Pradesh)',
  'DGVCL / MGVCL / PGVCL / UGVCL (Gujarat)',
  'Torrent Power (Gujarat / Maharashtra / UP)',
  'JVVNL / AVVNL / JDVVNL (Rajasthan)',
  'BSES Rajdhani / BSES Yamuna / TPDDL (Delhi)',
  'UPPCL / PVVNL / DVVNL / MVVNL / PuVVNL (UP)',
  'PSPCL (Punjab)',
  'DHBVN / UHBVN (Haryana)',
  'MPMKVVCL / MPPKVVCL / MPPoKVVCL (MP)',
  'NBPDCL / SBPDCL (Bihar)',
  'WBSEDCL / CESC (West Bengal)',
  'Other State DISCOM',
];

export const LEAD_SOURCES = [
  'Walk-in',
  'Referral',
  'Website',
  'Facebook Lead Ad',
  'Instagram Lead Ad',
  'Meta / Instagram Ads',
  'Google Ads',
  'WhatsApp',
  'PM Surya Ghar Portal',
  'Channel Partner',
  'Other',
];

export const ROOF_TYPES = [
  'RCC Flat Roof',
  'Sloped / Tiled Roof',
  'Metal / Tin Sheet',
  'Pergola / Terrace',
  'Asbestos / Other',
];

export const STRUCTURE_TYPES = [
  'Standard Elevated (GI / HDG)',
  'GI Structure Above Sheet (Square Tube)',
  'Low-Rise / Flush Mount',
  'Super Elevated / Walkable Pergola',
  'Tin Shed Mounting',
];

export const COMPANY_PROFILE = {
  name: 'Revgenpro Solutions Pvt Ltd',
  gstin: '33AANCR4371D1ZF',
  branchAddress:
    'F-3, No.5, MSP Complex, Medavakkam Main Road, Opposite Kumaran Theatre, Madipakkam, Chennai 600091',
  registeredAddress:
    'No. 14, SGS Adhitya Phase 2, Bedrapalli, Hosur, Tamil Nadu 635126, India',
  bank: {
    accountName: 'REVGENPRO SOLUTIONS PVT LTD',
    accountNumber: '012326900000120',
    bankName: 'YES BANK',
    branch: 'Hosur, Tamil Nadu',
    ifsc: 'YESB0000123',
  },
};

export const PANEL_BRANDS = [
  'Waaree',
  'Adani Solar',
  'Tata Power Solar',
  'Vikram Solar',
  'RenewSys',
  'Emmvee',
  'Goldi Solar',
  'Premier Energies',
  'Luminous',
  'Other',
];

export const INVERTER_BRANDS = [
  'Growatt',
  'Sungrow',
  'Solis',
  'Havells',
  'Polycab',
  'Luminous',
  'GoodWe',
  'Deye (Hybrid)',
  'Enphase (Micro)',
  'Other',
];

export const PANEL_CAPACITIES_WP = [
  450, 500, 525, 535, 540, 545, 550, 560, 575, 580, 585, 590, 600, 610, 620,
];

export const PANEL_TECHNOLOGIES = [
  'TOPCon Bifacial',
  'Bifacial',
  'Mono PERC',
];

export const INVERTER_CAPACITIES_KW = [
  1, 1.5, 2, 2.5, 3, 3.3, 4, 5, 6, 7.5, 8, 10, 12, 15, 20,
];

export const INVERTER_TYPES = ['String', 'Micro'];

export const INVERTER_MPPT_OPTIONS = ['Single MPPT', 'Dual MPPT'];

export const INVERTER_PHASES = ['Single Phase', 'Three Phase'];

export const AC_CABLE_BRANDS = [
  'Orbit',
  'Polycab',
  'Finolex',
  'Havells',
  'RR Kabel',
  'Other',
];

export const DC_CABLE_BRANDS = [
  'Polycab',
  'Microtek',
  'HPL',
  'Orbit',
  'Havells',
  'Other',
];

export const CABLE_SIZES_SQMM = ['4 Sq.mm', '6 Sq.mm', '10 Sq.mm'];

export const EARTHING_ENCLOSURES = ['Earthing Chamber', 'Column'];

export const PAYMENT_TYPES: PaymentType[] = [
  'Advance Payment',
  'In-Between / Milestone Payment',
  'Final Payment',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'NEFT / RTGS / IMPS',
  'Cheque',
  'Cash',
  'Card / Loan Disbursement',
];

/**
 * PM Surya Ghar: Muft Bijli Yojana subsidy calculation for residential On-Grid DCR systems:
 * - Up to 2 kW: ₹30,000 per kW
 * - Additional capacity up to 3 kW: ₹18,000 per kW
 * - Above 3 kW: capped at ₹78,000
 */
export function calculatePmSuryaGharSubsidy(
  capacityKw: number | undefined,
  systemType: string | undefined,
  panelType: string | undefined,
  subsidyEligible: boolean | undefined
): number {
  if (!subsidyEligible || !capacityKw || capacityKw <= 0) return 0;
  if (systemType && systemType !== 'On-Grid') return 0;
  if (panelType && panelType.startsWith('Non-DCR')) return 0;
  if (capacityKw <= 2) return Math.round(capacityKw * 30000);
  if (capacityKw < 3) return Math.round(60000 + (capacityKw - 2) * 18000);
  return 78000;
}

/**
 * Tamil Nadu State Government Top-Up Subsidy:
 * - 1 kW: ₹5,000
 * - 2 kW: ₹10,000
 * - 3 kW & above: ₹22,000 (max)
 */
export function calculateTamilNaduTopUp(
  capacityKw: number | undefined,
  systemType: string | undefined,
  panelType: string | undefined,
  subsidyEligible: boolean | undefined
): number {
  if (!subsidyEligible || !capacityKw || capacityKw <= 0) return 0;
  if (systemType && systemType !== 'On-Grid') return 0;
  if (panelType && panelType.startsWith('Non-DCR')) return 0;
  if (capacityKw <= 2) return Math.round(capacityKw * 5000);
  if (capacityKw < 3) return Math.round(10000 + (capacityKw - 2) * 12000);
  return 22000;
}

/**
 * Rough residential sizing helper for Indian households:
 * ~₹1,000 monthly EB bill ≈ ~120 units/month ≈ ~1 kW rooftop solar
 */
export function suggestSolarCapacityKw(monthlyBillInr: number): number {
  if (!monthlyBillInr || monthlyBillInr <= 0) return 0;
  const kw = Math.max(1, Math.round(monthlyBillInr / 1000));
  return Math.min(kw, 15);
}

export function formatInr(amount: number | undefined): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export type PurchasePaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid';

export type PurchaseCategory =
  | 'Solar Panels'
  | 'Inverter'
  | 'Mounting Structure'
  | 'AC/DC Cables & Protection'
  | 'Earthing & LA'
  | 'BOS & Accessories'
  | 'Mixed / Full Kit';

export interface PurchaseLineItem {
  id: string;
  description: string;
  hsnSac?: string;
  quantity: number;
  unit: string;
  unitPriceInr: number;
  gstRatePercent: number;
  taxableAmountInr: number;
  gstAmountInr: number;
  totalInr: number;
}

export interface Vendor {
  id: string;
  ownerId: string;
  name: string;
  gstin?: string;
  phone?: string;
  email?: string;
  address?: string;
  category?: PurchaseCategory;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialPurchase {
  id: string;
  ownerId: string;
  purchaseNumber: string;
  purchaseDate: string; // YYYY-MM-DD
  vendorId?: string;
  vendorName: string;
  vendorGstin?: string;
  vendorPhone?: string;
  vendorInvoiceNumber?: string;
  vendorInvoiceDate?: string;
  leadId?: string;
  customerName?: string;
  category: PurchaseCategory;
  items: PurchaseLineItem[];
  subtotalInr: number;
  gstTotalInr: number;
  totalAmountInr: number;
  paymentStatus: PurchasePaymentStatus;
  paidAmountInr: number;
  paymentMode?: PaymentMethod;
  paymentRef?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export const PURCHASE_CATEGORIES: PurchaseCategory[] = [
  'Solar Panels',
  'Inverter',
  'Mounting Structure',
  'AC/DC Cables & Protection',
  'Earthing & LA',
  'BOS & Accessories',
  'Mixed / Full Kit',
];

export const PURCHASE_UNITS = ['Nos', 'Set', 'Mtrs', 'Kg', 'Lot', 'kW'];

export const PURCHASE_GST_RATES = [0, 5, 12, 18, 28];

export type AppModuleKey =
  | 'pipeline'
  | 'calendar'
  | 'quotations'
  | 'receipts'
  | 'invoices'
  | 'purchases'
  | 'expenses'
  | 'attendance'
  | 'users';

export const ALL_MODULE_KEYS: AppModuleKey[] = [
  'pipeline',
  'calendar',
  'quotations',
  'receipts',
  'invoices',
  'purchases',
  'expenses',
  'attendance',
  'users',
];

export const MODULE_LABELS: Record<AppModuleKey, string> = {
  pipeline: 'Leads Pipeline',
  calendar: 'Site Survey Calendar',
  quotations: 'Quotations',
  receipts: 'Payment Receipts',
  invoices: 'Tax Invoices',
  purchases: 'Purchases & Vendors',
  expenses: 'Misc. Expenses (No GST)',
  attendance: 'Attendance & Payroll',
  users: 'Staff Management',
};

export interface ModulePermission {
  visible: boolean; // Show / Hide module
  read: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type RolePermissions = Record<AppModuleKey, ModulePermission>;

export interface UserRole {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  isSystem?: boolean;
  permissions: RolePermissions;
  createdAt: string;
  updatedAt: string;
}

export interface TeamUser {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  phone?: string;
  roleId: string;
  roleName: string;
  active: boolean; // Show / Hide / Enable / Disable user
  shiftStart?: string; // HH:MM e.g. 09:30
  shiftEnd?: string; // HH:MM e.g. 18:30
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

const fullPerm = (): ModulePermission => ({
  visible: true,
  read: true,
  create: true,
  edit: true,
  delete: true,
});

const hiddenPerm = (): ModulePermission => ({
  visible: false,
  read: false,
  create: false,
  edit: false,
  delete: false,
});

export const FULL_ADMIN_PERMISSIONS: RolePermissions = {
  pipeline: fullPerm(),
  calendar: fullPerm(),
  quotations: fullPerm(),
  receipts: fullPerm(),
  invoices: fullPerm(),
  purchases: fullPerm(),
  expenses: fullPerm(),
  attendance: fullPerm(),
  users: fullPerm(),
};

export const DEFAULT_ROLES: {
  name: string;
  description: string;
  isSystem: boolean;
  permissions: RolePermissions;
}[] = [
  {
    name: 'Administrator',
    description: 'Full access to all modules, data actions, users & role settings',
    isSystem: true,
    permissions: FULL_ADMIN_PERMISSIONS,
  },
  {
    name: 'Telecaller',
    description: 'Manage new leads, follow-ups, and book site survey appointments',
    isSystem: false,
    permissions: {
      pipeline: { visible: true, read: true, create: true, edit: true, delete: false },
      calendar: { visible: true, read: true, create: true, edit: true, delete: false },
      quotations: hiddenPerm(),
      receipts: hiddenPerm(),
      invoices: hiddenPerm(),
      purchases: hiddenPerm(),
      expenses: hiddenPerm(),
      attendance: { visible: true, read: true, create: false, edit: false, delete: false },
      users: hiddenPerm(),
    },
  },
  {
    name: 'Field Sales Executive',
    description: 'Conduct site surveys, upload photos/dimensions, and send quotations',
    isSystem: false,
    permissions: {
      pipeline: { visible: true, read: true, create: true, edit: true, delete: false },
      calendar: { visible: true, read: true, create: true, edit: true, delete: false },
      quotations: { visible: true, read: true, create: true, edit: true, delete: false },
      receipts: { visible: true, read: true, create: true, edit: false, delete: false },
      invoices: hiddenPerm(),
      purchases: hiddenPerm(),
      expenses: { visible: true, read: true, create: true, edit: false, delete: false },
      attendance: { visible: true, read: true, create: false, edit: false, delete: false },
      users: hiddenPerm(),
    },
  },
  {
    name: 'Field Supervisor',
    description: 'Oversee installations, site surveys, and vendor material purchases',
    isSystem: false,
    permissions: {
      pipeline: { visible: true, read: true, create: false, edit: true, delete: false },
      calendar: { visible: true, read: true, create: true, edit: true, delete: false },
      quotations: { visible: true, read: true, create: false, edit: false, delete: false },
      receipts: hiddenPerm(),
      invoices: hiddenPerm(),
      purchases: { visible: true, read: true, create: true, edit: true, delete: false },
      expenses: { visible: true, read: true, create: true, edit: true, delete: false },
      attendance: { visible: true, read: true, create: false, edit: false, delete: false },
      users: hiddenPerm(),
    },
  },
  {
    name: 'Field Technician',
    description: 'View assigned site surveys, upload site photos & dimensions, update installation',
    isSystem: false,
    permissions: {
      pipeline: { visible: true, read: true, create: false, edit: true, delete: false },
      calendar: { visible: true, read: true, create: false, edit: true, delete: false },
      quotations: hiddenPerm(),
      receipts: hiddenPerm(),
      invoices: hiddenPerm(),
      purchases: hiddenPerm(),
      expenses: { visible: true, read: true, create: true, edit: false, delete: false },
      attendance: { visible: true, read: true, create: false, edit: false, delete: false },
      users: hiddenPerm(),
    },
  },
];

export const NEW_LEAD_TAT_HOURS = 2;
export const NEW_LEAD_TAT_MS = NEW_LEAD_TAT_HOURS * 60 * 60 * 1000;
export const CONTACTED_TO_SURVEY_TAT_HOURS = 24;
export const CONTACTED_TO_SURVEY_TAT_MS =
  CONTACTED_TO_SURVEY_TAT_HOURS * 60 * 60 * 1000;

export interface NewLeadTatStatus {
  isBreached: boolean;
  isDueSoon: boolean;
  elapsedMs: number;
  remainingMs: number;
  label: string;
  shortLabel: string;
}

function formatDurationCompact(ms: number): string {
  const totalMins = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function getStageTatStatus(
  startIso: string | undefined,
  tatHours: number,
  nowMs: number = Date.now(),
  dueSoonMs: number = 30 * 60 * 1000
): NewLeadTatStatus {
  const tatMs = tatHours * 60 * 60 * 1000;
  const parsed = startIso ? new Date(startIso).getTime() : NaN;
  const startMs = Number.isFinite(parsed) ? parsed : nowMs;
  const elapsedMs = Math.max(0, nowMs - startMs);
  const remainingMs = tatMs - elapsedMs;
  const isBreached = remainingMs <= 0;
  const isDueSoon = !isBreached && remainingMs <= dueSoonMs;

  if (isBreached) {
    const overdue = formatDurationCompact(Math.abs(remainingMs));
    return {
      isBreached: true,
      isDueSoon: false,
      elapsedMs,
      remainingMs,
      label: `Overdue by ${overdue}`,
      shortLabel: `TAT +${overdue}`,
    };
  }

  const left = formatDurationCompact(remainingMs);
  return {
    isBreached: false,
    isDueSoon,
    elapsedMs,
    remainingMs,
    label: `${left} left (${tatHours}h TAT)`,
    shortLabel: `${left} left`,
  };
}

export function getNewLeadTatStatus(
  createdAt?: string,
  nowMs: number = Date.now()
): NewLeadTatStatus {
  return getStageTatStatus(
    createdAt,
    NEW_LEAD_TAT_HOURS,
    nowMs,
    30 * 60 * 1000
  );
}

export function getContactedToSurveyTatStatus(
  lead: Pick<SolarLead, 'updatedAt' | 'createdAt'>,
  nowMs: number = Date.now()
): NewLeadTatStatus {
  return getStageTatStatus(
    lead.updatedAt || lead.createdAt,
    CONTACTED_TO_SURVEY_TAT_HOURS,
    nowMs,
    4 * 60 * 60 * 1000
  );
}

export type WeekdayName =
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export const WEEKDAY_NAMES: WeekdayName[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export type AttendanceStatus =
  | 'Present'
  | 'Half Day'
  | 'Absent'
  | 'Leave'
  | 'Weekly Off'
  | 'Holiday';

export interface StaffProfile {
  id: string;
  ownerId: string;
  userId: string;
  userName: string;
  weeklyOffDays: WeekdayName[];
  monthlySalaryInr: number;
  bankAccount?: string;
  upiId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GpsLocation {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export function isFieldGpsRequiredRole(roleName?: string): boolean {
  const normalized = (roleName || '').trim().toLowerCase();
  return (
    normalized === 'field supervisor' ||
    normalized === 'field technician' ||
    normalized === 'field sales executive'
  );
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  userId: string;
  userName: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkIn?: string;
  checkOut?: string;
  checkInLocation?: GpsLocation;
  checkOutLocation?: GpsLocation;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type PayrollStatus = 'Pending' | 'Paid';

export interface PayrollRecord {
  id: string;
  ownerId: string;
  userId: string;
  userName: string;
  roleName: string;
  month: string; // YYYY-MM
  daysInMonth: number;
  presentDays: number;
  halfDays: number;
  leaveDays: number;
  weeklyOffDays: number;
  holidayDays?: number;
  absentDays: number;
  paidDays: number;
  monthlySalaryInr: number;
  earnedSalaryInr: number;
  incentiveInr: number;
  deductionInr: number;
  netPayableInr: number;
  status: PayrollStatus;
  paymentMode?: 'Bank Transfer' | 'UPI' | 'Cash' | 'Cheque';
  paidDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyHoliday {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  name: string;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_2027_HOLIDAYS: Array<{ date: string; name: string }> = [
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-01-15', name: 'Pongal' },
  { date: '2027-01-26', name: 'Republic Day' },
  { date: '2027-03-10', name: 'Ramzan' },
  { date: '2027-04-14', name: "Tamil New Year's Day" },
  { date: '2027-05-01', name: 'May Day' },
  { date: '2027-08-15', name: 'Independence Day' },
  { date: '2027-09-04', name: 'Vinayakar Chathurthi' },
  { date: '2027-10-02', name: 'Gandhi Jayanthi' },
  { date: '2027-10-08', name: 'Ayutha Pooja' },
  { date: '2027-10-28', name: 'Deepavali' },
  { date: '2027-12-25', name: 'Christmas' },
];

export type LeaveRequestStatus = 'Pending' | 'Approved' | 'Rejected';

export const LEAVE_AUTO_APPROVE_DAYS = 3;

export interface LeaveRequest {
  id: string;
  ownerId: string;
  userId: string;
  userName: string;
  roleName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  daysCount: number;
  isPaidLeave: boolean;
  paidDaysUsed: number;
  reason: string;
  status: LeaveRequestStatus;
  autoApproveAt: string; // ISO timestamp (createdAt + 3 days)
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export function isLeaveAutoApproved(
  req: Pick<LeaveRequest, 'status' | 'createdAt' | 'autoApproveAt'>,
  nowMs: number = Date.now()
): boolean {
  if (req.status !== 'Pending') return false;
  const deadlineMs = req.autoApproveAt
    ? new Date(req.autoApproveAt).getTime()
    : new Date(req.createdAt).getTime() + LEAVE_AUTO_APPROVE_DAYS * 24 * 60 * 60 * 1000;
  return Number.isFinite(deadlineMs) && nowMs >= deadlineMs;
}

export type ExpenseCategory =
  | 'Civil Work'
  | 'Travel Expenses'
  | 'Conveyance'
  | 'Site Labour'
  | 'Food & Refreshments'
  | 'Tools & Consumables'
  | 'Courier & Freight'
  | 'Other Miscellaneous';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Civil Work',
  'Travel Expenses',
  'Conveyance',
  'Site Labour',
  'Food & Refreshments',
  'Tools & Consumables',
  'Courier & Freight',
  'Other Miscellaneous',
];

export interface MiscExpense {
  id: string;
  ownerId: string;
  expenseNumber: string;
  expenseDate: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amountInr: number; // Non-GST (0% GST)
  paymentMode: 'Cash' | 'UPI' | 'Bank Transfer' | 'Card';
  paidBy?: string;
  leadId?: string;
  customerName?: string;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CrmLeadFieldKey =
  | 'contactName'
  | 'contactPhone'
  | 'whatsappNumber'
  | 'email'
  | 'address'
  | 'locality'
  | 'city'
  | 'district'
  | 'state'
  | 'pincode'
  | 'discomName'
  | 'avgMonthlyBillInr'
  | 'proposedCapacityKw'
  | 'systemType'
  | 'roofType'
  | 'notes'
  | 'ignore';

export const CRM_LEAD_FIELD_OPTIONS: { key: CrmLeadFieldKey; label: string }[] = [
  { key: 'contactName', label: 'Contact Name (Required)' },
  { key: 'contactPhone', label: 'Phone Number (Required)' },
  { key: 'whatsappNumber', label: 'WhatsApp Number' },
  { key: 'email', label: 'Email' },
  { key: 'address', label: 'Street Address' },
  { key: 'locality', label: 'Locality / Area' },
  { key: 'city', label: 'City' },
  { key: 'district', label: 'District' },
  { key: 'state', label: 'State' },
  { key: 'pincode', label: 'Pincode' },
  { key: 'discomName', label: 'DISCOM / Electricity Board' },
  { key: 'avgMonthlyBillInr', label: 'Monthly EB Bill (₹)' },
  { key: 'proposedCapacityKw', label: 'Proposed Capacity (kW)' },
  { key: 'systemType', label: 'System Type (On-Grid / Hybrid / Off-Grid)' },
  { key: 'roofType', label: 'Roof Type' },
  { key: 'notes', label: 'Append to Notes' },
  { key: 'ignore', label: '— Ignore Field —' },
];

export interface MetaFieldMappingItem {
  metaFieldKey: string;
  metaFieldLabel: string;
  crmField: CrmLeadFieldKey;
}

export interface MetaIntegration {
  id: string;
  ownerId: string;
  appId?: string;
  pageId: string;
  pageName: string;
  formId: string;
  formName: string;
  accessToken?: string;
  verifyToken: string;
  defaultStageId: string;
  defaultPriority: LeadPriority;
  autoSyncEnabled: boolean;
  fieldMappings: MetaFieldMappingItem[];
  lastSyncedAt?: string;
  syncedLeadIds?: string[];
  createdAt: string;
  updatedAt: string;
}

