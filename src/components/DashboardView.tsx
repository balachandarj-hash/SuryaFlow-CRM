import { useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Zap,
  IndianRupee,
  TrendingUp,
  ClipboardCheck,
  Receipt,
  FileCheck2,
  ShoppingCart,
  Flame,
  ArrowUpRight,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Clock,
  Landmark,
  Phone,
  PhoneCall,
  Timer,
  Calendar,
  Download,
  FileSpreadsheet,
  Printer,
  MapPin,
  LogIn,
  LogOut,
  Wallet,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  GpsLocation,
  Invoice,
  MaterialPurchase,
  MiscExpense,
  PaymentReceipt,
  PayrollRecord,
  PipelineStage,
  Quotation,
  SiteSurvey,
  SolarLead,
  STAGE_COLOR_CLASSES,
  TeamUser,
  Vendor,
  calculatePmSuryaGharSubsidy,
  calculateTamilNaduTopUp,
  formatInr,
  getContactedToSurveyTatStatus,
  getNewLeadTatStatus,
  isFieldGpsRequiredRole,
} from '../types';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface DashboardViewProps {
  stages: PipelineStage[];
  leads: SolarLead[];
  surveys: SiteSurvey[];
  quotations: Quotation[];
  receipts: PaymentReceipt[];
  invoices: Invoice[];
  purchases: MaterialPurchase[];
  expenses?: MiscExpense[];
  payrollRecords?: PayrollRecord[];
  attendanceRecords?: AttendanceRecord[];
  currentStaff?: TeamUser | null;
  isPayrollAdmin?: boolean;
  onSaveAttendance?: (
    staff: TeamUser,
    date: string,
    data: {
      status: AttendanceStatus;
      checkIn?: string;
      checkOut?: string;
      checkInLocation?: GpsLocation;
      checkOutLocation?: GpsLocation;
      notes?: string;
    }
  ) => Promise<void>;
  vendors: Vendor[];
  teamUsers: TeamUser[];
  canEditLeads?: boolean;
  canCreateSurveys?: boolean;
  onEditLead?: (lead: SolarLead) => void;
  onMarkContacted?: (leadId: string) => Promise<void>;
  onBookSurvey?: () => void;
  onNavigate: (
    module:
      | 'pipeline'
      | 'calendar'
      | 'quotations'
      | 'receipts'
      | 'invoices'
      | 'purchases'
      | 'attendance'
  ) => void;
}

function useAnimatedNumber(target: number, durationMs = 750): number {
  const [val, setVal] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(from + (target - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return val;
}

function AnimatedRing({
  percent,
  colorClass,
  trackClass = 'text-slate-100',
  size = 84,
  strokeWidth = 8,
  label,
  sublabel,
}: {
  percent: number;
  colorClass: string;
  trackClass?: string;
  size?: number;
  strokeWidth?: number;
  label: string;
  sublabel: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = mounted ? circ * (1 - clamped / 100) : circ;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className={trackClass}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className={`${colorClass} transition-all duration-1000 ease-out`}
          />
        </svg>
        <span className="absolute text-sm font-bold text-slate-900">
          {Math.round(clamped)}%
        </span>
      </div>
      <div className="mt-2 text-xs font-semibold text-slate-800">{label}</div>
      <div className="text-[11px] text-slate-500">{sublabel}</div>
    </div>
  );
}

export function DashboardView({
  stages,
  leads,
  surveys,
  quotations,
  receipts,
  invoices,
  purchases,
  expenses = [],
  payrollRecords = [],
  attendanceRecords = [],
  currentStaff = null,
  isPayrollAdmin,
  onSaveAttendance,
  vendors,
  teamUsers,
  canEditLeads = false,
  canCreateSurveys = false,
  onEditLead,
  onMarkContacted,
  onBookSurvey,
  onNavigate,
}: DashboardViewProps) {
  const [barsMounted, setBarsMounted] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [pnlScope, setPnlScope] = useState<'ALL' | 'MONTH'>('ALL');
  const [gstMonth, setGstMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [gstTab, setGstTab] = useState<'output' | 'input'>('output');
  const [gstSort, setGstSort] = useState<SortState | null>({
    key: 'doc',
    dir: 'desc',
  });
  const [punchBusy, setPunchBusy] = useState<'in' | 'out' | null>(null);
  const [punchError, setPunchError] = useState('');

  const todayIso = useMemo(() => {
    const d = new Date(nowMs);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, [nowMs]);

  const payrollReminder = useMemo(() => {
    const showForAdmin =
      isPayrollAdmin ??
      currentStaff?.roleName?.trim().toLowerCase() === 'administrator';
    if (!showForAdmin) return null;

    const activeStaffs = teamUsers.filter((u) => u.active);
    if (activeStaffs.length === 0) return null;

    const monthIso = todayIso.slice(0, 7);
    const [y, m] = monthIso.split('-').map(Number);
    const monthLabel =
      y && m
        ? new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
            month: 'long',
            year: 'numeric',
          })
        : monthIso;

    const monthRecords = payrollRecords.filter((p) => p.month === monthIso);
    const activeIds = new Set(activeStaffs.map((s) => s.id));
    const generatedCount = monthRecords.filter((p) =>
      activeIds.has(p.userId)
    ).length;
    const paidCount = monthRecords.filter(
      (p) => activeIds.has(p.userId) && p.status === 'Paid'
    ).length;

    if (generatedCount >= activeStaffs.length && paidCount >= activeStaffs.length) {
      return null;
    }

    return {
      monthIso,
      monthLabel,
      totalStaffs: activeStaffs.length,
      generatedCount,
      paidCount,
    };
  }, [isPayrollAdmin, currentStaff, teamUsers, payrollRecords, todayIso]);

  const todayAttendance = useMemo(() => {
    if (!currentStaff) return undefined;
    return attendanceRecords.find(
      (r) => r.userId === currentStaff.id && r.date === todayIso
    );
  }, [attendanceRecords, currentStaff, todayIso]);

  const gpsRequired = isFieldGpsRequiredRole(currentStaff?.roleName);

  const captureGpsLocation = (): Promise<GpsLocation> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('GPS / Geolocation is not supported on this browser.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracyMeters: Math.round(pos.coords.accuracy || 0),
          });
        },
        (err) => {
          reject(
            new Error(
              err.code === 1
                ? 'Location permission denied. Field roles must allow GPS location to Punch In/Out.'
                : 'Unable to fetch GPS location. Please enable location services and retry.'
            )
          );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });

  const handlePunch = async (type: 'in' | 'out') => {
    if (!currentStaff || !onSaveAttendance) return;
    setPunchError('');
    setPunchBusy(type);
    try {
      let loc: GpsLocation | undefined;
      if (gpsRequired) {
        loc = await captureGpsLocation();
      }
      const d = new Date();
      const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
      ).padStart(2, '0')}`;

      if (type === 'in') {
        await onSaveAttendance(currentStaff, todayIso, {
          status: 'Present',
          checkIn: timeStr,
          checkOut: todayAttendance?.checkOut,
          checkInLocation: loc,
          notes: todayAttendance?.notes,
        });
      } else {
        await onSaveAttendance(currentStaff, todayIso, {
          status: todayAttendance?.status || 'Present',
          checkIn: todayAttendance?.checkIn || timeStr,
          checkOut: timeStr,
          checkOutLocation: loc,
          notes: todayAttendance?.notes,
        });
      }
    } catch (err) {
      setPunchError(
        err instanceof Error ? err.message : 'Failed to record attendance.'
      );
    } finally {
      setPunchBusy(null);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => setBarsMounted(true), 60);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const newLeadStage = useMemo(() => {
    return (
      stages.find((s) => s.name.trim().toLowerCase() === 'new lead') ||
      stages[0]
    );
  }, [stages]);

  const contactedStage = useMemo(
    () => stages.find((s) => s.name.trim().toLowerCase() === 'contacted'),
    [stages]
  );

  const contactedStageExists = Boolean(contactedStage);

  const pendingNewLeads = useMemo(() => {
    if (!newLeadStage) return [];
    return leads
      .filter((l) => l.stageId === newLeadStage.id)
      .map((lead) => ({
        lead,
        tat: getNewLeadTatStatus(lead.createdAt, nowMs),
      }))
      .sort((a, b) => a.tat.remainingMs - b.tat.remainingMs);
  }, [leads, newLeadStage, nowMs]);

  const breachedTatCount = useMemo(
    () => pendingNewLeads.filter((item) => item.tat.isBreached).length,
    [pendingNewLeads]
  );

  const contactedLeadsPendingSurvey = useMemo(() => {
    if (!contactedStage) return [];
    return leads
      .filter((l) => l.stageId === contactedStage.id)
      .map((lead) => ({
        lead,
        tat: getContactedToSurveyTatStatus(lead, nowMs),
      }))
      .sort((a, b) => a.tat.remainingMs - b.tat.remainingMs);
  }, [leads, contactedStage, nowMs]);

  const breachedSurveyTatCount = useMemo(
    () =>
      contactedLeadsPendingSurvey.filter((item) => item.tat.isBreached).length,
    [contactedLeadsPendingSurvey]
  );

  const metrics = useMemo(() => {
    const totalLeads = leads.length;
    const hotLeads = leads.filter((l) => l.priority === 'Hot').length;
    const totalProposedKw = leads.reduce(
      (s, l) => s + (l.proposedCapacityKw || 0),
      0
    );
    const totalPipelineValue = leads.reduce(
      (s, l) => s + (l.quotedAmountInr || 0),
      0
    );

    const acceptedQuotes = quotations.filter((q) => q.status === 'Accepted');
    const sentOrDecidedQuotes = quotations.filter(
      (q) => q.status === 'Sent' || q.status === 'Accepted' || q.status === 'Rejected'
    );
    const acceptedValue = acceptedQuotes.reduce(
      (s, q) => s + (q.totalAmountInr || 0),
      0
    );
    const acceptedKw = acceptedQuotes.reduce(
      (s, q) => s + (q.capacityKw || 0),
      0
    );
    const quoteWinRate =
      sentOrDecidedQuotes.length > 0
        ? (acceptedQuotes.length / sentOrDecidedQuotes.length) * 100
        : 0;

    const totalCollected = receipts.reduce((s, r) => s + (r.amountInr || 0), 0);
    const pendingReceivables = Math.max(0, acceptedValue - totalCollected);
    const collectionRate =
      acceptedValue > 0 ? Math.min(100, (totalCollected / acceptedValue) * 100) : 0;

    const completedSurveys = surveys.filter((s) => s.status === 'Completed').length;
    const scheduledSurveys = surveys.filter((s) => s.status === 'Scheduled').length;
    const surveyCompletionRate =
      surveys.length > 0 ? (completedSurveys / surveys.length) * 100 : 0;

    const draftInvoices = invoices.filter((i) => i.status === 'Draft').length;
    const issuedInvoices = invoices.filter(
      (i) => i.status === 'Issued' || i.status === 'Sent'
    ).length;
    const invoiceReadinessRate =
      invoices.length > 0 ? (issuedInvoices / invoices.length) * 100 : 0;
    const outputGstBilled = invoices.reduce(
      (s, i) => s + (i.gstTotalInr || 0),
      0
    );

    const totalPurchaseSpend = purchases.reduce(
      (s, p) => s + (p.totalAmountInr || 0),
      0
    );
    const totalPurchasePaid = purchases.reduce(
      (s, p) => s + (p.paidAmountInr || 0),
      0
    );
    const pendingPayables = Math.max(0, totalPurchaseSpend - totalPurchasePaid);
    const inputGstCredit = purchases.reduce(
      (s, p) => s + (p.gstTotalInr || 0),
      0
    );
    const netCashflow = totalCollected - totalPurchasePaid;
    const estimatedGrossProfit = acceptedValue - totalPurchaseSpend;

    const totalSubsidyPipeline = leads.reduce((s, l) => {
      const central = calculatePmSuryaGharSubsidy(
        l.proposedCapacityKw,
        l.systemType,
        l.panelType,
        l.subsidyEligible
      );
      const tn = calculateTamilNaduTopUp(
        l.proposedCapacityKw,
        l.systemType,
        l.panelType,
        l.subsidyEligible
      );
      return s + central + tn;
    }, 0);

    // Stage funnel
    const stageStats = stages.map((st) => {
      const list = leads.filter((l) => l.stageId === st.id);
      const kw = list.reduce((s, l) => s + (l.proposedCapacityKw || 0), 0);
      const val = list.reduce((s, l) => s + (l.quotedAmountInr || 0), 0);
      return { stage: st, count: list.length, kw, val };
    });
    const maxStageCount = Math.max(1, ...stageStats.map((x) => x.count));

    // Receipts by payment type
    const advanceCollected = receipts
      .filter((r) => r.paymentType === 'Advance Payment')
      .reduce((s, r) => s + (r.amountInr || 0), 0);
    const milestoneCollected = receipts
      .filter((r) => r.paymentType === 'In-Between / Milestone Payment')
      .reduce((s, r) => s + (r.amountInr || 0), 0);
    const finalCollected = receipts
      .filter((r) => r.paymentType === 'Final Payment')
      .reduce((s, r) => s + (r.amountInr || 0), 0);

    // Purchase spend by category
    const categoryTotals = new Map<string, number>();
    for (const p of purchases) {
      categoryTotals.set(
        p.category,
        (categoryTotals.get(p.category) || 0) + (p.totalAmountInr || 0)
      );
    }
    const topCategories = Array.from(categoryTotals.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    const maxCatAmount = Math.max(1, ...topCategories.map((c) => c.amount));

    return {
      totalLeads,
      hotLeads,
      totalProposedKw,
      totalPipelineValue,
      acceptedQuotesCount: acceptedQuotes.length,
      acceptedValue,
      acceptedKw,
      quoteWinRate,
      totalCollected,
      pendingReceivables,
      collectionRate,
      completedSurveys,
      scheduledSurveys,
      surveyCompletionRate,
      draftInvoices,
      issuedInvoices,
      invoiceReadinessRate,
      outputGstBilled,
      totalPurchaseSpend,
      totalPurchasePaid,
      pendingPayables,
      inputGstCredit,
      netCashflow,
      estimatedGrossProfit,
      totalSubsidyPipeline,
      stageStats,
      maxStageCount,
      advanceCollected,
      milestoneCollected,
      finalCollected,
      topCategories,
      maxCatAmount,
    };
  }, [stages, leads, surveys, quotations, receipts, invoices, purchases]);

  const animPipelineVal = useAnimatedNumber(metrics.totalPipelineValue);
  const animCollected = useAnimatedNumber(metrics.totalCollected);
  const animKw = useAnimatedNumber(metrics.totalProposedKw);
  const animPurchase = useAnimatedNumber(metrics.totalPurchaseSpend);
  const animSubsidy = useAnimatedNumber(metrics.totalSubsidyPipeline);
  const animNetCash = useAnimatedNumber(metrics.netCashflow);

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
      ['Non-GST Misc. Expenses (Excluded from ITC)', gstReport.nonGstExpenses.toFixed(2), '0.00', '0.00', '0.00', gstReport.nonGstExpenses.toFixed(2)],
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
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 p-5 text-white shadow-lg sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-500/20 blur-2xl animate-pulse" />
        <div className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-emerald-500/15 blur-2xl animate-pulse" />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-[11px] font-semibold text-amber-300 border border-amber-400/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              Live Solar EPC Command Center
            </div>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight sm:text-2xl">
              Revgenpro Solutions — Business &amp; Operations Pulse
            </h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Real-time pipeline, site surveys, PM Surya Ghar subsidies, collections, GST &amp; vendor procurement metrics
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-xs border border-white/10">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-300">
                Active Leads
              </div>
              <div className="mt-0.5 text-lg font-bold sm:text-xl">
                {metrics.totalLeads}
              </div>
              <div className="text-[10px] text-amber-300 flex items-center gap-1">
                <Flame className="h-3 w-3" /> {metrics.hotLeads} Hot
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-xs border border-white/10">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-300">
                Contracted
              </div>
              <div className="mt-0.5 text-lg font-bold sm:text-xl">
                {metrics.acceptedKw.toFixed(1)} kW
              </div>
              <div className="text-[10px] text-emerald-300">
                {metrics.acceptedQuotesCount} Quotes Won
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-xs border border-white/10">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-300">
                Team &amp; Vendors
              </div>
              <div className="mt-0.5 text-lg font-bold sm:text-xl">
                {teamUsers.filter((u) => u.active).length} / {vendors.length}
              </div>
              <div className="text-[10px] text-slate-300">Active / Vendors</div>
            </div>
          </div>
        </div>
      </div>

      {/* Today's Attendance — Punch In / Punch Out */}
      {currentStaff && onSaveAttendance && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-amber-600" />
                  Today&apos;s Attendance ({todayIso})
                </h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {currentStaff.name} · {currentStaff.roleName}
                </span>
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Shift: {currentStaff.shiftStart || '09:30'} – {currentStaff.shiftEnd || '18:30'}
                </span>
                {gpsRequired && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    <MapPin className="h-3 w-3" />
                    GPS Location Required
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>
                  Punch In:{' '}
                  <strong className="text-slate-900">
                    {todayAttendance?.checkIn || 'Not marked'}
                  </strong>
                  {todayAttendance?.checkInLocation && (
                    <a
                      href={`https://maps.google.com/?q=${todayAttendance.checkInLocation.lat},${todayAttendance.checkInLocation.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      <MapPin className="h-3 w-3" />
                      {todayAttendance.checkInLocation.lat.toFixed(4)},{' '}
                      {todayAttendance.checkInLocation.lng.toFixed(4)}
                    </a>
                  )}
                </span>
                <span>
                  Punch Out:{' '}
                  <strong className="text-slate-900">
                    {todayAttendance?.checkOut || '—'}
                  </strong>
                  {todayAttendance?.checkOutLocation && (
                    <a
                      href={`https://maps.google.com/?q=${todayAttendance.checkOutLocation.lat},${todayAttendance.checkOutLocation.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      <MapPin className="h-3 w-3" />
                      {todayAttendance.checkOutLocation.lat.toFixed(4)},{' '}
                      {todayAttendance.checkOutLocation.lng.toFixed(4)}
                    </a>
                  )}
                </span>
              </div>

              {punchError && (
                <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                  {punchError}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={punchBusy !== null || Boolean(todayAttendance?.checkIn)}
                onClick={() => handlePunch('in')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                {punchBusy === 'in'
                  ? gpsRequired
                    ? 'Capturing GPS...'
                    : 'Punching In...'
                  : todayAttendance?.checkIn
                  ? `Punched In (${todayAttendance.checkIn})`
                  : 'Punch In'}
              </button>

              <button
                type="button"
                disabled={
                  punchBusy !== null ||
                  !todayAttendance?.checkIn ||
                  Boolean(todayAttendance?.checkOut)
                }
                onClick={() => handlePunch('out')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-slate-800 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                {punchBusy === 'out'
                  ? gpsRequired
                    ? 'Capturing GPS...'
                    : 'Punching Out...'
                  : todayAttendance?.checkOut
                  ? `Punched Out (${todayAttendance.checkOut})`
                  : 'Punch Out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Payroll Reminder for Administrator Balachandar */}
      {payrollReminder && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Monthly Payroll Reminder — Administrator Balachandar
                </h3>
                <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  {payrollReminder.monthLabel}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-700">
                {payrollReminder.generatedCount === 0
                  ? `Payroll for ${payrollReminder.monthLabel} has not been run yet (${payrollReminder.totalStaffs} active staff). Run payroll so staff can download their monthly payslips.`
                  : payrollReminder.generatedCount < payrollReminder.totalStaffs
                  ? `Payroll generated for ${payrollReminder.generatedCount} of ${payrollReminder.totalStaffs} active staff for ${payrollReminder.monthLabel}. Complete the remaining payroll run.`
                  : `Payroll generated for all ${payrollReminder.totalStaffs} staff for ${payrollReminder.monthLabel}; ${payrollReminder.totalStaffs - payrollReminder.paidCount} payout(s) still marked Pending.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-700"
          >
            <Wallet className="h-4 w-4" />
            Run {payrollReminder.monthLabel} Payroll
          </button>
        </div>
      )}

      {/* Primary KPI Grid (Animated Count-Up) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <button
          type="button"
          onClick={() => onNavigate('pipeline')}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Pipeline Value</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 group-hover:scale-110 transition">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900">
            {formatInr(Math.round(animPipelineVal))}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>{metrics.totalLeads} total leads</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-amber-600 opacity-70 group-hover:opacity-100" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pipeline')}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Solar Capacity</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-orange-600 group-hover:scale-110 transition">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900">
            {animKw.toFixed(1)} kW
          </div>
          <div className="mt-1 text-[11px] text-emerald-700 font-medium">
            {metrics.acceptedKw.toFixed(1)} kW accepted
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('receipts')}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Cash Collected</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 group-hover:scale-110 transition">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-bold text-emerald-700">
            {formatInr(Math.round(animCollected))}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {receipts.length} receipt{receipts.length === 1 ? '' : 's'} ·{' '}
            {Math.round(metrics.collectionRate)}% of won
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('quotations')}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Receivables Due</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:scale-110 transition">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-bold text-blue-700">
            {formatInr(metrics.pendingReceivables)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            From {metrics.acceptedQuotesCount} accepted quote{metrics.acceptedQuotesCount === 1 ? '' : 's'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('purchases')}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Vendor Spend</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 group-hover:scale-110 transition">
              <ShoppingCart className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900">
            {formatInr(Math.round(animPurchase))}
          </div>
          <div className="mt-1 text-[11px] text-rose-600 font-medium">
            {formatInr(metrics.pendingPayables)} payable due
          </div>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Net Cashflow</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Landmark className="h-4 w-4" />
            </span>
          </div>
          <div
            className={`mt-2 text-xl font-bold ${
              metrics.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatInr(Math.round(animNetCash))}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Subsidy Pool: {formatInr(Math.round(animSubsidy))}
          </div>
        </div>
      </div>

      {/* Lead TAT Panels: 1 Row, 2 Columns */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Pending Leads — Yet to be Contacted (2-Hr TAT) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <Timer className="h-4 w-4 text-rose-600 shrink-0" />
                Pending Leads — Yet to be Contacted (2-Hr TAT)
                {breachedTatCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-ping" />
                    {breachedTatCount} Overdue
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Contact within 2 hours of creation. Oldest / overdue first.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                Pending: {pendingNewLeads.length}
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Within 2h: {pendingNewLeads.length - breachedTatCount}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('pipeline')}
                className="text-xs font-semibold text-amber-700 hover:underline ml-1"
              >
                Open Leads →
              </button>
            </div>
          </div>

          {pendingNewLeads.length === 0 ? (
            <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 py-6 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              All caught up! Zero pending leads waiting for first contact.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {pendingNewLeads.map(({ lead, tat }) => (
                <div
                  key={lead.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                    tat.isBreached
                      ? 'border-rose-200 bg-rose-50/50'
                      : tat.isDueSoon
                      ? 'border-amber-200 bg-amber-50/50'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {lead.contactName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <a
                            href={`tel:${lead.contactPhone}`}
                            className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {lead.contactPhone}
                          </a>
                          {lead.city && <span>· {lead.city}</span>}
                          {lead.proposedCapacityKw ? (
                            <span>· {lead.proposedCapacityKw} kW</span>
                          ) : null}
                        </div>
                      </div>

                      <span
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          tat.isBreached
                            ? 'bg-rose-600 text-white'
                            : tat.isDueSoon
                            ? 'bg-amber-500 text-white'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {tat.label}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {lead.leadSource && (
                        <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                          {lead.leadSource}
                        </span>
                      )}
                      {lead.assignedTo && (
                        <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                          Owner: {lead.assignedTo}
                        </span>
                      )}
                      <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                        Priority: {lead.priority}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200/70 pt-2.5">
                    {onEditLead && (
                      <button
                        type="button"
                        onClick={() => onEditLead(lead)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Lead
                      </button>
                    )}
                    {canEditLeads && contactedStageExists && onMarkContacted && (
                      <button
                        type="button"
                        disabled={markingId === lead.id}
                        onClick={async () => {
                          try {
                            setMarkingId(lead.id);
                            await onMarkContacted(lead.id);
                          } finally {
                            setMarkingId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <PhoneCall className="h-3 w-3" />
                        {markingId === lead.id ? 'Updating...' : 'Mark Contacted'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Contacted Leads — Pending Site Visit Booking (24-Hr TAT) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
                Contacted Leads — Pending Site Visit (24-Hr TAT)
                {breachedSurveyTatCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-ping" />
                    {breachedSurveyTatCount} Overdue
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Book site visit within 24 hours of contact. Oldest / overdue first.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                Pending: {contactedLeadsPendingSurvey.length}
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Within 24h: {contactedLeadsPendingSurvey.length - breachedSurveyTatCount}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-semibold text-amber-700 hover:underline ml-1"
              >
                Open Site Survey →
              </button>
            </div>
          </div>

          {contactedLeadsPendingSurvey.length === 0 ? (
            <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 py-6 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              All contacted leads have site visits booked!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {contactedLeadsPendingSurvey.map(({ lead, tat }) => (
                <div
                  key={lead.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                    tat.isBreached
                      ? 'border-rose-200 bg-rose-50/50'
                      : tat.isDueSoon
                      ? 'border-amber-200 bg-amber-50/50'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {lead.contactName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <a
                            href={`tel:${lead.contactPhone}`}
                            className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {lead.contactPhone}
                          </a>
                          {lead.city && <span>· {lead.city}</span>}
                          {lead.proposedCapacityKw ? (
                            <span>· {lead.proposedCapacityKw} kW</span>
                          ) : null}
                        </div>
                      </div>

                      <span
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          tat.isBreached
                            ? 'bg-rose-600 text-white'
                            : tat.isDueSoon
                            ? 'bg-amber-500 text-white'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {tat.label}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {lead.leadSource && (
                        <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                          {lead.leadSource}
                        </span>
                      )}
                      {lead.assignedTo && (
                        <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                          Owner: {lead.assignedTo}
                        </span>
                      )}
                      <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                        Priority: {lead.priority}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200/70 pt-2.5">
                    {onEditLead && (
                      <button
                        type="button"
                        onClick={() => onEditLead(lead)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Lead
                      </button>
                    )}
                    {canCreateSurveys && onBookSurvey && (
                      <button
                        type="button"
                        onClick={onBookSurvey}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Calendar className="h-3 w-3" />
                        Book Site Visit
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Animated Conversion & Operations Rings + Action Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-600" />
                Operations &amp; Conversion Health
              </h3>
              <p className="text-xs text-slate-500">
                Live completion &amp; conversion percentages across your solar workflow
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 pt-1">
            <AnimatedRing
              percent={metrics.surveyCompletionRate}
              colorClass="text-amber-500"
              label="Site Surveys"
              sublabel={`${metrics.completedSurveys}/${surveys.length} Done`}
            />
            <AnimatedRing
              percent={metrics.quoteWinRate}
              colorClass="text-emerald-500"
              label="Quote Win Rate"
              sublabel={`${metrics.acceptedQuotesCount} Accepted`}
            />
            <AnimatedRing
              percent={metrics.collectionRate}
              colorClass="text-blue-500"
              label="Collections"
              sublabel={`${formatInr(metrics.totalCollected)}`}
            />
            <AnimatedRing
              percent={metrics.invoiceReadinessRate}
              colorClass="text-indigo-500"
              label="Invoices Issued"
              sublabel={`${metrics.issuedInvoices}/${invoices.length} Ready`}
            />
          </div>
        </div>

        {/* Live Action Alerts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Action Required
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Items needing your attention right now
            </p>

            <div className="space-y-2.5 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('pipeline')}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                  breachedTatCount > 0
                    ? 'border-rose-200 bg-rose-50/70 hover:bg-rose-100/70'
                    : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/70'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Timer
                    className={`h-4 w-4 ${
                      breachedTatCount > 0 ? 'text-rose-700' : 'text-slate-600'
                    }`}
                  />
                  <span className="font-medium text-slate-800">
                    Yet to be Contacted (2h TAT)
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold text-white ${
                    breachedTatCount > 0 ? 'bg-rose-600' : 'bg-slate-700'
                  }`}
                >
                  {pendingNewLeads.length}
                  {breachedTatCount > 0 ? ` (${breachedTatCount} late)` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                  breachedSurveyTatCount > 0
                    ? 'border-rose-200 bg-rose-50/70 hover:bg-rose-100/70'
                    : 'border-blue-200 bg-blue-50/70 hover:bg-blue-100/70'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Calendar
                    className={`h-4 w-4 ${
                      breachedSurveyTatCount > 0 ? 'text-rose-700' : 'text-blue-700'
                    }`}
                  />
                  <span className="font-medium text-slate-800">
                    Pending Site Visit Booking (24h TAT)
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold text-white ${
                    breachedSurveyTatCount > 0 ? 'bg-rose-600' : 'bg-blue-600'
                  }`}
                >
                  {contactedLeadsPendingSurvey.length}
                  {breachedSurveyTatCount > 0
                    ? ` (${breachedSurveyTatCount} late)`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('invoices')}
                className="flex w-full items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-left hover:bg-amber-100/70 transition"
              >
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-amber-700" />
                  <span className="font-medium text-slate-800">
                    Draft Invoices (Pending S/Ns)
                  </span>
                </div>
                <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {metrics.draftInvoices}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="flex w-full items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-left hover:bg-blue-100/70 transition"
              >
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-700" />
                  <span className="font-medium text-slate-800">
                    Scheduled Site Surveys
                  </span>
                </div>
                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {metrics.scheduledSurveys}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('purchases')}
                className="flex w-full items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-left hover:bg-rose-100/70 transition"
              >
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-rose-700" />
                  <span className="font-medium text-slate-800">
                    Vendor Payables Due
                  </span>
                </div>
                <span className="font-bold text-rose-700">
                  {formatInr(metrics.pendingPayables)}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <span>Input GST Credit: <strong className="text-indigo-700">{formatInr(metrics.inputGstCredit)}</strong></span>
            <span>Output GST: <strong className="text-slate-800">{formatInr(metrics.outputGstBilled)}</strong></span>
          </div>
        </div>
      </div>

      {/* Pipeline Funnel + Financial Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Animated Pipeline Stage Funnel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sun className="h-4 w-4 text-amber-600" />
                Lead Pipeline Funnel
              </h3>
              <p className="text-xs text-slate-500">
                Leads &amp; kW capacity across every installation stage
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="text-xs font-semibold text-amber-700 hover:underline"
            >
              Open Pipeline →
            </button>
          </div>

          <div className="space-y-2.5">
            {metrics.stageStats.map(({ stage, count, kw }, idx) => {
              const widthPct =
                count > 0 ? Math.max(8, (count / metrics.maxStageCount) * 100) : 0;
              const style =
                STAGE_COLOR_CLASSES[stage.color] || STAGE_COLOR_CLASSES.slate;
              return (
                <div key={stage.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-slate-700 truncate">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                      <span className="truncate">{stage.name}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-slate-900">
                      {count} <span className="font-normal text-slate-400">({kw.toFixed(1)} kW)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${style.dot} transition-all duration-700 ease-out`}
                      style={{
                        width: barsMounted ? `${widthPct}%` : '0%',
                        transitionDelay: `${idx * 40}ms`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payments & Material Spend Breakdown */}
        <div className="space-y-4">
          {/* Payment Milestones Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Collections by Payment Stage
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('receipts')}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Receipts →
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3">
                <div className="text-[11px] font-medium text-blue-700">60% Advance</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {formatInr(metrics.advanceCollected)}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3">
                <div className="text-[11px] font-medium text-amber-700">30% Milestone</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {formatInr(metrics.milestoneCollected)}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3">
                <div className="text-[11px] font-medium text-emerald-700">10% Final</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {formatInr(metrics.finalCollected)}
                </div>
              </div>
            </div>
          </div>

          {/* Material Purchase Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ClipboardCheck className="h-4 w-4 text-indigo-600" />
                Material Spend by Category
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('purchases')}
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                Purchases →
              </button>
            </div>

            {metrics.topCategories.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                No vendor material purchases recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {metrics.topCategories.map((c, idx) => {
                  const pct = Math.max(8, (c.amount / metrics.maxCatAmount) * 100);
                  return (
                    <div key={c.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {c.category}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatInr(c.amount)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all duration-700 ease-out"
                          style={{
                            width: barsMounted ? `${pct}%` : '0%',
                            transitionDelay: `${idx * 60}ms`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Profit & Loss (P&L) Statement + Monthly GST Report */}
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

            <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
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
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <div>
                <div className="font-semibold text-slate-800">
                  Billed Revenue (Excl. GST)
                </div>
                <div className="text-[11px] text-slate-500">
                  {pnlMetrics.billedInvoiceCount} Issued/Sent Invoice{pnlMetrics.billedInvoiceCount === 1 ? '' : 's'} · Cash Collected: {formatInr(pnlMetrics.cashCollected)}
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
                  Net Margin: {pnlMetrics.netMarginPct.toFixed(1)}% · Net Operating Cashflow: {formatInr(pnlMetrics.operatingCashflow)}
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
                Monthly GST Report
              </h3>
              <p className="text-xs text-slate-500">
                Output GST (Sales) vs Input GST Credit (Purchases) · GSTIN 33AANCR4371D1ZF
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="month"
                value={gstMonth}
                onChange={(e) => setGstMonth(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-800"
              />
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

          {/* View Monthly GST Invoices / Purchases */}
          <div>
            <div className="flex items-center justify-between mb-2">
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
                  Sales Invoices ({gstReport.outputInvoices.length})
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
                  Purchase Bills ({gstReport.inputPurchases.length})
                </button>
              </div>
              <span className="text-[11px] text-slate-400">
                CGST 50% · SGST 50%
              </span>
            </div>

            <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <SortableTh label="Doc #" sortKey="doc" sort={gstSort} onSort={(k) => setGstSort((s) => toggleSort(s, k))} className="px-3 py-2" />
                    <SortableTh label="Party" sortKey="party" sort={gstSort} onSort={(k) => setGstSort((s) => toggleSort(s, k))} className="px-2 py-2" />
                    <SortableTh label="Taxable" sortKey="taxable" sort={gstSort} onSort={(k) => setGstSort((s) => toggleSort(s, k))} className="px-2 py-2" align="right" />
                    <SortableTh label="GST" sortKey="gst" sort={gstSort} onSort={(k) => setGstSort((s) => toggleSort(s, k))} className="px-2 py-2" align="right" />
                    <SortableTh label="Total" sortKey="total" sort={gstSort} onSort={(k) => setGstSort((s) => toggleSort(s, k))} className="px-3 py-2" align="right" />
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
                            <div className="text-[10px] font-normal text-slate-400">{inv.invoiceDate}</div>
                          </td>
                          <td className="px-2 py-2 text-slate-700">{inv.customerName}</td>
                          <td className="px-2 py-2 text-right">{formatInr(inv.subtotalInr)}</td>
                          <td className="px-2 py-2 text-right font-semibold text-slate-800">{formatInr(inv.gstTotalInr)}</td>
                          <td className="px-3 py-2 text-right font-bold text-slate-900">{formatInr(inv.totalAmountInr)}</td>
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
                          <div className="text-[10px] font-normal text-slate-400">{pur.purchaseDate}</div>
                        </td>
                        <td className="px-2 py-2 text-slate-700">{pur.vendorName}</td>
                        <td className="px-2 py-2 text-right">{formatInr(pur.subtotalInr)}</td>
                        <td className="px-2 py-2 text-right font-semibold text-indigo-700">{formatInr(pur.gstTotalInr)}</td>
                        <td className="px-3 py-2 text-right font-bold text-slate-900">{formatInr(pur.totalAmountInr)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
