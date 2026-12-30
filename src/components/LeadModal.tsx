import { useState } from 'react';
import {
  X,
  Sun,
  Zap,
  Home,
  IndianRupee,
  ClipboardCheck,
  Trash2,
  Sparkles,
  Camera,
  Ruler,
  Plus,
  FileText,
  CheckCircle2,
  Clock,
  Send,
  ExternalLink,
  Receipt,
  FileCheck2,
} from 'lucide-react';
import { compressSitePhoto } from '../lib/imageUtils';
import {
  INDIAN_STATES,
  INVERTER_BRANDS,
  Invoice,
  LEAD_SOURCES,
  LeadPriority,
  MAJOR_DISCOMS,
  PANEL_BRANDS,
  PaymentReceipt,
  PipelineStage,
  Quotation,
  ROOF_TYPES,
  STRUCTURE_TYPES,
  SiteDimension,
  SiteSurvey,
  SolarLead,
  calculatePmSuryaGharSubsidy,
  formatInr,
  suggestSolarCapacityKw,
} from '../types';

interface LeadModalProps {
  lead: SolarLead | null;
  defaultStageId?: string;
  stages: PipelineStage[];
  quotations?: Quotation[];
  surveys?: SiteSurvey[];
  receipts?: PaymentReceipt[];
  invoices?: Invoice[];
  onOpenQuote?: (quote: Quotation) => void;
  onCreateQuoteForLead?: (leadId: string) => void;
  onOpenReceipt?: (receipt: PaymentReceipt) => void;
  onRecordPaymentForQuote?: (quotationId: string) => void;
  onOpenInvoice?: (invoice: Invoice) => void;
  onClose: () => void;
  onSave: (
    data: Omit<SolarLead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

type ModalTab = 'overview' | 'discom' | 'roof' | 'commercials' | 'execution';

export function LeadModal({
  lead,
  defaultStageId,
  stages,
  quotations = [],
  surveys = [],
  receipts = [],
  invoices = [],
  onOpenQuote,
  onCreateQuoteForLead,
  onOpenReceipt,
  onRecordPaymentForQuote,
  onOpenInvoice,
  onClose,
  onSave,
  onDelete,
}: LeadModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('overview');

  // Derived Site Survey & Quotation status for existing lead
  const leadSurveys = lead
    ? surveys.filter((s) => s.leadId === lead.id)
    : [];
  const completedSurvey = leadSurveys.find((s) => s.status === 'Completed');
  const scheduledSurvey = leadSurveys.find((s) => s.status === 'Scheduled');
  const completedStageIdx = stages.findIndex(
    (s) => s.name.toLowerCase() === 'site survey completed'
  );
  const currentLeadStageIdx = lead
    ? stages.findIndex((s) => s.id === lead.stageId)
    : -1;
  const hasLeadPhotosAndDims =
    Boolean(lead?.sitePhotos && lead.sitePhotos.length > 0) &&
    Boolean(
      (lead?.siteDimensions && lead.siteDimensions.length > 0) ||
        (lead?.shadowFreeAreaSqFt && lead.shadowFreeAreaSqFt > 0)
    );
  const isSurveyCompleted =
    Boolean(completedSurvey) ||
    (completedStageIdx !== -1 &&
      currentLeadStageIdx >= completedStageIdx &&
      hasLeadPhotosAndDims);

  const leadQuotes = lead
    ? [...quotations]
        .filter((q) => q.leadId === lead.id)
        .sort((a, b) =>
          (b.sentAt || b.updatedAt || b.createdAt).localeCompare(
            a.sentAt || a.updatedAt || a.createdAt
          )
        )
    : [];
  const sentQuotes = leadQuotes.filter(
    (q) =>
      q.status === 'Sent' ||
      q.status === 'Accepted' ||
      q.status === 'Rejected' ||
      Boolean(q.sentAt)
  );
  const draftQuotes = leadQuotes.filter(
    (q) => q.status === 'Draft' && !q.sentAt
  );
  const leadQuoteIds = new Set(leadQuotes.map((q) => q.id));
  const acceptedQuote = leadQuotes.find((q) => q.status === 'Accepted');

  const leadReceipts = lead
    ? [...receipts]
        .filter((r) => r.leadId === lead.id || leadQuoteIds.has(r.quotationId))
        .sort((a, b) =>
          (b.paymentDate || b.createdAt).localeCompare(
            a.paymentDate || a.createdAt
          )
        )
    : [];
  const totalPaidForLead = leadReceipts.reduce(
    (sum, r) => sum + (r.amountInr || 0),
    0
  );

  const leadInvoices = lead
    ? [...invoices]
        .filter(
          (inv) => inv.leadId === lead.id || leadQuoteIds.has(inv.quotationId)
        )
        .sort((a, b) =>
          (b.invoiceDate || b.createdAt).localeCompare(
            a.invoiceDate || a.createdAt
          )
        )
    : [];

  // Unified Customer & Address fields
  const [contactName, setContactName] = useState(lead?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(lead?.contactPhone ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(lead?.whatsappNumber ?? '');
  const [sameAsPhone, setSameAsPhone] = useState(
    !lead?.whatsappNumber || lead.whatsappNumber === lead.contactPhone
  );
  const [email, setEmail] = useState(lead?.email ?? '');
  const [address, setAddress] = useState(lead?.address ?? '');
  const [locality, setLocality] = useState(lead?.locality ?? '');
  const [city, setCity] = useState(lead?.city ?? '');
  const [district, setDistrict] = useState(lead?.district ?? '');
  const [state, setState] = useState(lead?.state ?? 'Tamil Nadu');
  const [pincode, setPincode] = useState(lead?.pincode ?? '');

  // Pipeline & Status
  const [stageId, setStageId] = useState(
    lead?.stageId ?? defaultStageId ?? stages[0]?.id ?? ''
  );
  const [priority, setPriority] = useState<LeadPriority>(lead?.priority ?? 'Warm');
  const [leadSource, setLeadSource] = useState(lead?.leadSource ?? 'Walk-in');
  const [assignedTo, setAssignedTo] = useState(lead?.assignedTo ?? '');
  const [followUpDate, setFollowUpDate] = useState(lead?.followUpDate ?? '');
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    lead?.expectedCloseDate ?? ''
  );

  // DISCOM & EB Bill
  const [discomName, setDiscomName] = useState(lead?.discomName ?? MAJOR_DISCOMS[0]);
  const [consumerNumber, setConsumerNumber] = useState(lead?.consumerNumber ?? '');
  const [sanctionedLoadKw, setSanctionedLoadKw] = useState<string>(
    lead?.sanctionedLoadKw ? String(lead.sanctionedLoadKw) : ''
  );
  const [connectionPhase, setConnectionPhase] = useState<'Single Phase' | 'Three Phase'>(
    lead?.connectionPhase ?? 'Single Phase'
  );
  const [meterCategory, setMeterCategory] = useState(
    lead?.meterCategory ?? 'Domestic / Residential'
  );
  const [billingCycle, setBillingCycle] = useState<'Monthly' | 'Bi-Monthly'>(
    lead?.billingCycle ?? 'Bi-Monthly'
  );
  const [avgMonthlyBillInr, setAvgMonthlyBillInr] = useState<string>(
    lead?.avgMonthlyBillInr ? String(lead.avgMonthlyBillInr) : ''
  );
  const [monthlyUnitsKwh, setMonthlyUnitsKwh] = useState<string>(
    lead?.monthlyUnitsKwh ? String(lead.monthlyUnitsKwh) : ''
  );

  // Roof & System Sizing
  const [systemType, setSystemType] = useState<'On-Grid' | 'Hybrid' | 'Off-Grid'>(
    lead?.systemType ?? 'On-Grid'
  );
  const [proposedCapacityKw, setProposedCapacityKw] = useState<string>(
    lead?.proposedCapacityKw ? String(lead.proposedCapacityKw) : '3'
  );
  const [panelType, setPanelType] = useState<'DCR (PM Surya Ghar Eligible)' | 'Non-DCR'>(
    lead?.panelType ?? 'DCR (PM Surya Ghar Eligible)'
  );
  const [panelBrand, setPanelBrand] = useState(lead?.panelBrand ?? 'Waaree');
  const [inverterBrand, setInverterBrand] = useState(lead?.inverterBrand ?? 'Growatt');
  const [structureType, setStructureType] = useState(
    lead?.structureType ?? STRUCTURE_TYPES[0]
  );
  const [roofType, setRoofType] = useState(lead?.roofType ?? ROOF_TYPES[0]);
  const [shadowFreeAreaSqFt, setShadowFreeAreaSqFt] = useState<string>(
    lead?.shadowFreeAreaSqFt ? String(lead.shadowFreeAreaSqFt) : ''
  );
  const [buildingFloors, setBuildingFloors] = useState(lead?.buildingFloors ?? 'G+1');
  const [roofAccess, setRoofAccess] = useState(lead?.roofAccess ?? 'Easy (Staircase)');
  const [shadingIssues, setShadingIssues] = useState(lead?.shadingIssues ?? 'None');
  const [siteSurveyDate, setSiteSurveyDate] = useState(lead?.siteSurveyDate ?? '');

  // Commercials & Subsidy
  const [quotedAmountInr, setQuotedAmountInr] = useState<string>(
    lead?.quotedAmountInr ? String(lead.quotedAmountInr) : ''
  );
  const [subsidyEligible, setSubsidyEligible] = useState<boolean>(
    lead?.subsidyEligible ?? true
  );
  const [estimatedSubsidyInr, setEstimatedSubsidyInr] = useState<string>(
    lead?.estimatedSubsidyInr !== undefined
      ? String(lead.estimatedSubsidyInr)
      : String(
          calculatePmSuryaGharSubsidy(3, 'On-Grid', 'DCR (PM Surya Ghar Eligible)', true)
        )
  );
  const [paymentMode, setPaymentMode] = useState(lead?.paymentMode ?? 'Self-Funded');
  const [advancePaidInr, setAdvancePaidInr] = useState<string>(
    lead?.advancePaidInr ? String(lead.advancePaidInr) : ''
  );
  const [finalPaymentInr, setFinalPaymentInr] = useState<string>(
    lead?.finalPaymentInr ? String(lead.finalPaymentInr) : ''
  );

  // Execution & Subsidy Tracking
  const [pmSuryaGharRegNo, setPmSuryaGharRegNo] = useState(
    lead?.pmSuryaGharRegNo ?? ''
  );
  const [netMeterAppNo, setNetMeterAppNo] = useState(lead?.netMeterAppNo ?? '');
  const [installationDate, setInstallationDate] = useState(lead?.installationDate ?? '');
  const [subsidyDisbursedDate, setSubsidyDisbursedDate] = useState(
    lead?.subsidyDisbursedDate ?? ''
  );
  const [sitePhotos, setSitePhotos] = useState<string[]>(lead?.sitePhotos ?? []);
  const [dimensions, setDimensions] = useState<
    { label: string; lengthFt: string; widthFt: string }[]
  >(() =>
    lead?.siteDimensions && lead.siteDimensions.length > 0
      ? lead.siteDimensions.map((d) => ({
          label: d.label || '',
          lengthFt: String(d.lengthFt),
          widthFt: String(d.widthFt),
        }))
      : []
  );
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [notes, setNotes] = useState(lead?.notes ?? '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const validDimensions: SiteDimension[] = dimensions
    .map((d) => ({
      label: d.label.trim() || undefined,
      lengthFt: Number(d.lengthFt),
      widthFt: Number(d.widthFt),
    }))
    .filter((d) => d.lengthFt > 0 && d.widthFt > 0);

  const totalDimensionsSqFt = validDimensions.reduce(
    (sum, d) => sum + d.lengthFt * d.widthFt,
    0
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const remaining = 5 - sitePhotos.length;
    if (remaining <= 0) {
      setError('Maximum 5 site photos allowed per lead.');
      return;
    }
    setUploadingPhoto(true);
    setError('');
    try {
      const compressed = await Promise.all(
        files.slice(0, remaining).map((f) => compressSitePhoto(f))
      );
      setSitePhotos((prev) => [...prev, ...compressed].slice(0, 5));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const recalcSubsidy = (
    capStr: string,
    sys: 'On-Grid' | 'Hybrid' | 'Off-Grid',
    pType: 'DCR (PM Surya Ghar Eligible)' | 'Non-DCR',
    elig: boolean
  ) => {
    const kw = Number(capStr) || 0;
    const sub = calculatePmSuryaGharSubsidy(kw, sys, pType, elig);
    setEstimatedSubsidyInr(String(sub));
  };

  const handleSuggestKw = () => {
    const bill = Number(avgMonthlyBillInr) || 0;
    if (!bill) return;
    const kw = suggestSolarCapacityKw(bill);
    setProposedCapacityKw(String(kw));
    recalcSubsidy(String(kw), systemType, panelType, subsidyEligible);
  };

  const netCustomerCost = Math.max(
    0,
    (Number(quotedAmountInr) || 0) - (Number(estimatedSubsidyInr) || 0)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!contactName.trim() || !contactPhone.trim()) {
      setError('Customer full name and mobile number are required.');
      setActiveTab('overview');
      return;
    }

    if (!stageId) {
      setError('Please select a pipeline stage.');
      return;
    }

    const targetStage = stages.find((s) => s.id === stageId);
    const hasDimensions =
      validDimensions.length > 0 || Number(shadowFreeAreaSqFt) > 0;
    if (
      targetStage &&
      targetStage.name.toLowerCase() === 'site survey completed' &&
      (sitePhotos.length === 0 || !hasDimensions)
    ) {
      setError(
        'Please upload at least 1 site photo and enter site dimensions (Length × Width) in the Roof & Sizing tab before moving to "Site Survey Completed".'
      );
      setActiveTab('roof');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          contactName: contactName.trim(),
          contactPhone: contactPhone.trim(),
          whatsappNumber: sameAsPhone ? contactPhone.trim() : whatsappNumber.trim(),
          email: email.trim(),
          address: address.trim(),
          locality: locality.trim(),
          city: city.trim(),
          district: district.trim(),
          state,
          pincode: pincode.trim(),
          stageId,
          priority,
          leadSource,
          assignedTo: assignedTo.trim(),
          followUpDate,
          expectedCloseDate,
          discomName,
          consumerNumber: consumerNumber.trim(),
          sanctionedLoadKw: sanctionedLoadKw ? Number(sanctionedLoadKw) : undefined,
          connectionPhase,
          meterCategory,
          billingCycle,
          avgMonthlyBillInr: avgMonthlyBillInr ? Number(avgMonthlyBillInr) : undefined,
          monthlyUnitsKwh: monthlyUnitsKwh ? Number(monthlyUnitsKwh) : undefined,
          systemType,
          proposedCapacityKw: proposedCapacityKw
            ? Number(proposedCapacityKw)
            : undefined,
          panelType,
          panelBrand,
          inverterBrand,
          structureType,
          roofType,
          shadowFreeAreaSqFt:
            validDimensions.length > 0
              ? Math.round(totalDimensionsSqFt)
              : shadowFreeAreaSqFt
                ? Number(shadowFreeAreaSqFt)
                : undefined,
          buildingFloors: buildingFloors.trim(),
          roofAccess,
          shadingIssues,
          siteSurveyDate,
          quotedAmountInr: quotedAmountInr ? Number(quotedAmountInr) : undefined,
          subsidyEligible,
          estimatedSubsidyInr: estimatedSubsidyInr ? Number(estimatedSubsidyInr) : 0,
          paymentMode,
          advancePaidInr: advancePaidInr ? Number(advancePaidInr) : undefined,
          finalPaymentInr: finalPaymentInr ? Number(finalPaymentInr) : undefined,
          pmSuryaGharRegNo: pmSuryaGharRegNo.trim(),
          netMeterAppNo: netMeterAppNo.trim(),
          installationDate,
          subsidyDisbursedDate,
          sitePhotos,
          siteDimensions: validDimensions,
          notes: notes.trim(),
        },
        lead?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save lead');
    } finally {
      setSaving(false);
    }
  };

  const tabs: { id: ModalTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Customer & Stage', icon: <Sun className="h-4 w-4" /> },
    { id: 'discom', label: 'DISCOM & EB Bill', icon: <Zap className="h-4 w-4" /> },
    { id: 'roof', label: 'Roof & Sizing', icon: <Home className="h-4 w-4" /> },
    {
      id: 'commercials',
      label: 'Quote & Subsidy',
      icon: <IndianRupee className="h-4 w-4" />,
    },
    {
      id: 'execution',
      label: 'Execution & Net Meter',
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {lead ? `Solar Lead: ${lead.contactName}` : 'Add Residential Solar Lead'}
              </h2>
              <p className="text-xs text-slate-500">
                Homeowner contact & Indian Residential Solar Installation details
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

        {/* Live Survey & Quote Status Strip */}
        {lead && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-6 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('roof')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  isSurveyCompleted
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : scheduledSurvey
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isSurveyCompleted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                )}
                {isSurveyCompleted
                  ? `Site Survey: Completed${completedSurvey?.surveyDate ? ` (${completedSurvey.surveyDate})` : lead.siteSurveyDate ? ` (${lead.siteSurveyDate})` : ''}`
                  : scheduledSurvey
                    ? `Site Survey: Scheduled (${scheduledSurvey.surveyDate} · Not Completed)`
                    : 'Site Survey: Not Completed'}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('commercials')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  sentQuotes.length > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : draftQuotes.length > 0
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {sentQuotes.length > 0 ? (
                  <Send className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-slate-500" />
                )}
                {sentQuotes.length > 0
                  ? `Quote Sent (${sentQuotes.length})`
                  : draftQuotes.length > 0
                    ? `Quote Not Sent (${draftQuotes.length} Draft)`
                    : 'Quote Not Sent'}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('commercials')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  leadReceipts.length > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Receipt
                  className={`h-3.5 w-3.5 ${
                    leadReceipts.length > 0
                      ? 'text-emerald-600'
                      : 'text-slate-500'
                  }`}
                />
                {leadReceipts.length > 0
                  ? `Receipts: ${leadReceipts.length} (${formatInr(totalPaidForLead)})`
                  : 'No Receipts'}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('commercials')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  leadInvoices.some((i) => i.status === 'Sent' || i.status === 'Issued')
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : leadInvoices.length > 0
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileCheck2
                  className={`h-3.5 w-3.5 ${
                    leadInvoices.some((i) => i.status === 'Sent' || i.status === 'Issued')
                      ? 'text-emerald-600'
                      : leadInvoices.length > 0
                        ? 'text-amber-600'
                        : 'text-slate-500'
                  }`}
                />
                {leadInvoices.length > 0
                  ? `Invoice: ${leadInvoices[0].invoiceNumber} (${leadInvoices[0].status})`
                  : 'No Invoice'}
              </button>
            </div>

            {onCreateQuoteForLead && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreateQuoteForLead(lead.id);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700"
              >
                <Plus className="h-3.5 w-3.5" />
                New Quote
              </button>
            )}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-6 pt-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                activeTab === t.id
                  ? 'border-amber-600 text-amber-700 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* TAB 1: CUSTOMER, ADDRESS & STAGE */}
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Homeowner Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g., Rajesh Kumar"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      required
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-sm font-medium text-slate-700">
                        WhatsApp Number
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameAsPhone}
                          onChange={(e) => setSameAsPhone(e.target.checked)}
                          className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        Same as mobile
                      </label>
                    </div>
                    <input
                      type="tel"
                      value={sameAsPhone ? contactPhone : whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      disabled={sameAsPhone}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rajesh@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Address */}
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Residential Property Address
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Door No. / Street / Landmark
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="No. 14, 2nd Cross Street, Near Temple"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        Area / Locality
                      </label>
                      <input
                        type="text"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        placeholder="e.g., Velachery / Indiranagar"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        City / Town
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g., Chennai / Bengaluru / Pune"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        District
                      </label>
                      <input
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder="District"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          State / UT
                        </label>
                        <select
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          PIN Code
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                          placeholder="600042"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pipeline & Follow-up */}
                <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Pipeline Stage <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={stageId}
                      onChange={(e) => setStageId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                      required
                    >
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as LeadPriority)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    >
                      <option value="Hot">Hot (Immediate)</option>
                      <option value="Warm">Warm (15-30 days)</option>
                      <option value="Cold">Cold (Exploring)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Lead Source
                    </label>
                    <select
                      value={leadSource}
                      onChange={(e) => setLeadSource(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    >
                      {LEAD_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Assigned To (Owner / Engineer)
                    </label>
                    <input
                      type="text"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      placeholder="e.g., Arun (Sales)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Next Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Target Installation / Close Date
                    </label>
                    <input
                      type="date"
                      value={expectedCloseDate}
                      onChange={(e) => setExpectedCloseDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: DISCOM & EB BILL */}
            {activeTab === 'discom' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    DISCOM / Electricity Board
                  </label>
                  <select
                    value={discomName}
                    onChange={(e) => setDiscomName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    {MAJOR_DISCOMS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    EB / Consumer / Service No.
                  </label>
                  <input
                    type="text"
                    value={consumerNumber}
                    onChange={(e) => setConsumerNumber(e.target.value)}
                    placeholder="e.g., 09-234-011-456"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Sanctioned Load (kW)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={sanctionedLoadKw}
                    onChange={(e) => setSanctionedLoadKw(e.target.value)}
                    placeholder="e.g., 5"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Connection Phase
                  </label>
                  <select
                    value={connectionPhase}
                    onChange={(e) =>
                      setConnectionPhase(
                        e.target.value as 'Single Phase' | 'Three Phase'
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Single Phase">Single Phase (1Φ)</option>
                    <option value="Three Phase">Three Phase (3Φ)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Tariff / Meter Category
                  </label>
                  <input
                    type="text"
                    value={meterCategory}
                    onChange={(e) => setMeterCategory(e.target.value)}
                    placeholder="Domestic / Residential (LT-IA)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Billing Cycle
                  </label>
                  <select
                    value={billingCycle}
                    onChange={(e) =>
                      setBillingCycle(e.target.value as 'Monthly' | 'Bi-Monthly')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Bi-Monthly">Bi-Monthly (2 Months)</option>
                    <option value="Monthly">Monthly (1 Month)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Avg Monthly Units (kWh)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={monthlyUnitsKwh}
                    onChange={(e) => setMonthlyUnitsKwh(e.target.value)}
                    placeholder="e.g., 350"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Average Monthly EB Bill (₹)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      value={avgMonthlyBillInr}
                      onChange={(e) => setAvgMonthlyBillInr(e.target.value)}
                      placeholder="e.g., 3500"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSuggestKw}
                      disabled={!avgMonthlyBillInr}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-40"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Suggest kW
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Tip: ~₹1,000/month EB bill typically corresponds to ~1 kW of rooftop solar.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: ROOF & SYSTEM SIZING */}
            {activeTab === 'roof' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    System Type
                  </label>
                  <select
                    value={systemType}
                    onChange={(e) => {
                      const val = e.target.value as 'On-Grid' | 'Hybrid' | 'Off-Grid';
                      setSystemType(val);
                      recalcSubsidy(proposedCapacityKw, val, panelType, subsidyEligible);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="On-Grid">On-Grid (Net Metering)</option>
                    <option value="Hybrid">Hybrid (Battery + Grid)</option>
                    <option value="Off-Grid">Off-Grid (Battery Only)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Proposed Solar Capacity (kW)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={proposedCapacityKw}
                    onChange={(e) => {
                      setProposedCapacityKw(e.target.value);
                      recalcSubsidy(e.target.value, systemType, panelType, subsidyEligible);
                    }}
                    placeholder="e.g., 3"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Module Category (DCR / Non-DCR)
                  </label>
                  <select
                    value={panelType}
                    onChange={(e) => {
                      const val = e.target.value as
                        | 'DCR (PM Surya Ghar Eligible)'
                        | 'Non-DCR';
                      setPanelType(val);
                      recalcSubsidy(proposedCapacityKw, systemType, val, subsidyEligible);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="DCR (PM Surya Ghar Eligible)">
                      DCR (PM Surya Ghar Eligible)
                    </option>
                    <option value="Non-DCR">Non-DCR</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Panel Brand
                  </label>
                  <select
                    value={panelBrand}
                    onChange={(e) => setPanelBrand(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    {PANEL_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Inverter Brand
                  </label>
                  <select
                    value={inverterBrand}
                    onChange={(e) => setInverterBrand(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    {INVERTER_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Mounting Structure
                  </label>
                  <select
                    value={structureType}
                    onChange={(e) => setStructureType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    {STRUCTURE_TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Roof Type
                  </label>
                  <select
                    value={roofType}
                    onChange={(e) => setRoofType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    {ROOF_TYPES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Shadow-Free Roof Area (sq. ft.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shadowFreeAreaSqFt}
                    onChange={(e) => setShadowFreeAreaSqFt(e.target.value)}
                    placeholder="e.g., 300 (~100 sq.ft/kW)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Building Floors
                  </label>
                  <input
                    type="text"
                    value={buildingFloors}
                    onChange={(e) => setBuildingFloors(e.target.value)}
                    placeholder="e.g., G+1, G+2"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Roof Access
                  </label>
                  <select
                    value={roofAccess}
                    onChange={(e) => setRoofAccess(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Easy (Staircase)">Easy (Staircase)</option>
                    <option value="Ladder Needed">Ladder Needed</option>
                    <option value="Restricted">Restricted</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Shading Issues
                  </label>
                  <select
                    value={shadingIssues}
                    onChange={(e) => setShadingIssues(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="None">None (Clear Terrace)</option>
                    <option value="Partial (Trees / Water Tank)">
                      Partial (Trees / Water Tank)
                    </option>
                    <option value="Heavy (Adjacent Building)">
                      Heavy (Adjacent Building)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Site Survey Date
                  </label>
                  <input
                    type="date"
                    value={siteSurveyDate}
                    onChange={(e) => setSiteSurveyDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2.5 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                        <Ruler className="h-4 w-4 text-amber-600" />
                        Site Dimensions ({validDimensions.length} section
                        {validDimensions.length === 1 ? '' : 's'} · Total:{' '}
                        {Math.round(totalDimensionsSqFt)} sq. ft.)
                      </label>
                      <p className="text-xs text-slate-500">
                        Synced from site survey or add multiple roof dimensions
                      </p>
                    </div>
                    {dimensions.length < 10 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDimensions((prev) => [
                            ...prev,
                            {
                              label: `Section ${prev.length + 1}`,
                              lengthFt: '',
                              widthFt: '',
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Dimension
                      </button>
                    )}
                  </div>

                  {dimensions.length > 0 ? (
                    <div className="space-y-2">
                      {dimensions.map((dim, idx) => {
                        const area =
                          (Number(dim.lengthFt) || 0) * (Number(dim.widthFt) || 0);
                        return (
                          <div
                            key={idx}
                            className="grid grid-cols-[1.4fr_1fr_1fr_auto_auto] items-center gap-2"
                          >
                            <input
                              type="text"
                              value={dim.label}
                              onChange={(e) =>
                                setDimensions((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, label: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Section (e.g. Main Roof)"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                            />
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={dim.lengthFt}
                              onChange={(e) =>
                                setDimensions((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, lengthFt: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Length (ft)"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                            />
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={dim.widthFt}
                              onChange={(e) =>
                                setDimensions((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, widthFt: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Width (ft)"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                            />
                            <span className="w-20 text-right text-xs font-semibold text-slate-600">
                              {area > 0 ? `${Math.round(area)} sq.ft` : '—'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setDimensions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="Remove dimension"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-400">
                      No site dimensions recorded yet.
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-2.5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                        <Camera className="h-4 w-4 text-amber-600" />
                        Site Photos ({sitePhotos.length}/5)
                      </label>
                      <p className="text-xs text-slate-500">
                        Synced from site survey appointments or uploaded directly
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100">
                      <Camera className="h-3.5 w-3.5" />
                      {uploadingPhoto ? 'Processing...' : 'Add Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        multiple
                        disabled={uploadingPhoto || sitePhotos.length >= 5}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {sitePhotos.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                      {sitePhotos.map((src, idx) => (
                        <div
                          key={idx}
                          className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                        >
                          <img
                            src={src}
                            alt={`Site photo ${idx + 1}`}
                            onClick={() => setPreviewPhoto(src)}
                            className="h-full w-full cursor-pointer object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setSitePhotos((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white opacity-90 hover:bg-red-600"
                            title="Remove photo"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs text-slate-400">
                      No site photos uploaded yet.
                    </div>
                  )}
                </div>
              </div>
            )}

            {previewPhoto && (
              <div
                onClick={() => setPreviewPhoto(null)}
                className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/80 p-4"
              >
                <img
                  src={previewPhoto}
                  alt="Site preview"
                  className="max-h-[85vh] max-w-full rounded-xl shadow-2xl"
                />
              </div>
            )}

            {/* TAB 4: QUOTE & PM SURYA GHAR SUBSIDY */}
            {activeTab === 'commercials' && (
              <div className="space-y-4">
                {lead && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-amber-600" />
                          Customer Quotations
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              sentQuotes.length > 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {sentQuotes.length > 0
                              ? `${sentQuotes.length} Quote${sentQuotes.length === 1 ? '' : 's'} Sent`
                              : 'No Quote Sent Yet'}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          {sentQuotes.length > 0
                            ? 'Quotations sent or tracked for this customer.'
                            : draftQuotes.length > 0
                              ? `${draftQuotes.length} draft quotation${draftQuotes.length === 1 ? '' : 's'} saved, not sent yet.`
                              : 'Create and send a GST quotation to this customer.'}
                        </p>
                      </div>
                      {onCreateQuoteForLead && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onCreateQuoteForLead(lead.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create Quote
                        </button>
                      )}
                    </div>

                    {leadQuotes.length > 0 ? (
                      <div className="space-y-2">
                        {leadQuotes.map((q) => {
                          const isSent =
                            q.status === 'Sent' ||
                            q.status === 'Accepted' ||
                            q.status === 'Rejected' ||
                            Boolean(q.sentAt);
                          const statusBadge =
                            q.status === 'Accepted'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : q.status === 'Sent'
                                ? 'bg-blue-100 text-blue-800 border-blue-200'
                                : q.status === 'Rejected'
                                  ? 'bg-red-100 text-red-800 border-red-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200';
                          return (
                            <div
                              key={q.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {q.quoteNumber}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge}`}
                                  >
                                    {q.status}
                                  </span>
                                  {q.capacityKw ? (
                                    <span className="text-slate-600 font-medium">
                                      {q.capacityKw} kW {q.systemType || ''}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Date: {q.quoteDate}
                                  {isSent && q.sentAt
                                    ? ` · Sent ${q.sentAt.slice(0, 10)}${q.sentVia ? ` via ${q.sentVia}` : ''}`
                                    : isSent
                                      ? ' · Sent'
                                      : ' · Draft (not sent)'}
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <div className="font-semibold text-slate-900">
                                    {formatInr(q.totalAmountInr)}
                                  </div>
                                  <div className="text-[10px] text-emerald-700 font-medium">
                                    Net: {formatInr(q.netCustomerPayableInr)}
                                  </div>
                                </div>
                                {onOpenQuote && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenQuote(q);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                    title="Open quotation"
                                  >
                                    Open
                                    <ExternalLink className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-xs text-slate-400">
                        No quotations created for this customer yet.
                      </div>
                    )}
                  </div>
                )}

                {lead && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                          <Receipt className="h-4 w-4 text-emerald-600" />
                          Payment Receipts
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              leadReceipts.length > 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {leadReceipts.length > 0
                              ? `${leadReceipts.length} · ${formatInr(totalPaidForLead)} Received`
                              : 'No Payments Yet'}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          {acceptedQuote
                            ? `Accepted Quote ${acceptedQuote.quoteNumber} (${formatInr(acceptedQuote.totalAmountInr)}) · Balance: ${formatInr(Math.max(0, acceptedQuote.totalAmountInr - totalPaidForLead))}`
                            : 'Advance, milestone, and final payment receipts against accepted quotes.'}
                        </p>
                      </div>
                      {onRecordPaymentForQuote && acceptedQuote && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onRecordPaymentForQuote(acceptedQuote.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Record Payment
                        </button>
                      )}
                    </div>

                    {leadReceipts.length > 0 ? (
                      <div className="space-y-2">
                        {leadReceipts.map((r) => {
                          const typeBadge =
                            r.paymentType === 'Final Payment'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : r.paymentType === 'Advance Payment'
                                ? 'bg-blue-100 text-blue-800 border-blue-200'
                                : 'bg-amber-100 text-amber-800 border-amber-200';
                          return (
                            <div
                              key={r.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {r.receiptNumber}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeBadge}`}
                                  >
                                    {r.paymentType}
                                  </span>
                                  <span className="text-slate-600 font-medium">
                                    {r.quoteNumber}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Date: {r.paymentDate} · {r.paymentMode}
                                  {r.transactionRef ? ` · Ref: ${r.transactionRef}` : ''}
                                  {r.sentAt
                                    ? ` · Sent ${r.sentAt.slice(0, 10)}${r.sentVia ? ` via ${r.sentVia}` : ''}`
                                    : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <div className="font-semibold text-emerald-700">
                                    {formatInr(r.amountInr)}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    Bal: {formatInr(r.balanceAfterPaymentInr)}
                                  </div>
                                </div>
                                {onOpenReceipt && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenReceipt(r);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                    title="Open payment receipt"
                                  >
                                    Open
                                    <ExternalLink className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-xs text-slate-400">
                        No payment receipts recorded for this customer yet.
                      </div>
                    )}
                  </div>
                )}

                {lead && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                          <FileCheck2 className="h-4 w-4 text-indigo-600" />
                          Tax Invoices
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              leadInvoices.some((i) => i.status === 'Sent' || i.status === 'Issued')
                                ? 'bg-emerald-100 text-emerald-800'
                                : leadInvoices.length > 0
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {leadInvoices.length > 0
                              ? `${leadInvoices.length} Invoice${leadInvoices.length === 1 ? '' : 's'}`
                              : 'No Invoice Yet'}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Auto-drafted when 100% payment is received; open to enter panel &amp; inverter serial numbers and issue.
                        </p>
                      </div>
                    </div>

                    {leadInvoices.length > 0 ? (
                      <div className="space-y-2">
                        {leadInvoices.map((inv) => {
                          const invBadge =
                            inv.status === 'Sent'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : inv.status === 'Issued'
                                ? 'bg-blue-100 text-blue-800 border-blue-200'
                                : 'bg-amber-100 text-amber-800 border-amber-200';
                          const hasSerials =
                            inv.panelSerialNumbers.length > 0 &&
                            Boolean(inv.inverterSerialNumber);
                          return (
                            <div
                              key={inv.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {inv.invoiceNumber}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${invBadge}`}
                                  >
                                    {inv.status}
                                  </span>
                                  <span className="text-slate-600 font-medium">
                                    {inv.quoteNumber}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Invoice Date: {inv.invoiceDate}
                                  {hasSerials
                                    ? ` · ${inv.panelSerialNumbers.length} Panel S/Ns · Inv S/N: ${inv.inverterSerialNumber}`
                                    : ' · Panel & Inverter S/Ns pending'}
                                  {inv.sentAt
                                    ? ` · Sent ${inv.sentAt.slice(0, 10)}${inv.sentVia ? ` via ${inv.sentVia}` : ''}`
                                    : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <div className="font-semibold text-slate-900">
                                    {formatInr(inv.totalAmountInr)}
                                  </div>
                                  <div className="text-[10px] text-emerald-700 font-medium">
                                    Paid: {formatInr(inv.totalPaidInr)}
                                  </div>
                                </div>
                                {onOpenInvoice && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenInvoice(inv);
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                                      inv.status === 'Draft'
                                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                    }`}
                                    title="Open tax invoice"
                                  >
                                    {inv.status === 'Draft' ? 'Enter S/Ns & Issue' : 'Open'}
                                    <ExternalLink className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-xs text-slate-400">
                        Tax invoice will be auto-drafted once 100% payment is recorded.
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Total Quoted Project Value (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={quotedAmountInr}
                      onChange={(e) => setQuotedAmountInr(e.target.value)}
                      placeholder="e.g., 195000"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Payment Mode
                    </label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    >
                      <option value="Self-Funded">Self-Funded</option>
                      <option value="Bank Loan (JanSamarth / Solar Loan)">
                        Bank Loan (JanSamarth / Solar Loan)
                      </option>
                      <option value="EMI">EMI</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm font-semibold text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subsidyEligible}
                        onChange={(e) => {
                          setSubsidyEligible(e.target.checked);
                          recalcSubsidy(
                            proposedCapacityKw,
                            systemType,
                            panelType,
                            e.target.checked
                          );
                        }}
                        className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                      />
                      PM Surya Ghar: Muft Bijli Yojana Eligible
                    </label>
                    <span className="text-xs font-medium text-emerald-700">
                      Max ₹78,000 (≥3 kW On-Grid DCR)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-emerald-900">
                        Estimated Subsidy (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={estimatedSubsidyInr}
                        onChange={(e) => setEstimatedSubsidyInr(e.target.value)}
                        className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col justify-center rounded-lg bg-white px-3 py-2 border border-emerald-200">
                      <span className="text-xs text-slate-500">
                        Effective Net Customer Cost
                      </span>
                      <span className="text-lg font-bold text-slate-900">
                        {quotedAmountInr ? formatInr(netCustomerCost) : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Advance Paid (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={advancePaidInr}
                      onChange={(e) => setAdvancePaidInr(e.target.value)}
                      placeholder="e.g., 25000"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Final Payment Received (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={finalPaymentInr}
                      onChange={(e) => setFinalPaymentInr(e.target.value)}
                      placeholder="e.g., 170000"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: EXECUTION & NET METERING */}
            {activeTab === 'execution' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      PM Surya Ghar Portal Reg. No.
                    </label>
                    <input
                      type="text"
                      value={pmSuryaGharRegNo}
                      onChange={(e) => setPmSuryaGharRegNo(e.target.value)}
                      placeholder="e.g., PMSG-TN-2026-00412"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      DISCOM Net Meter Application No.
                    </label>
                    <input
                      type="text"
                      value={netMeterAppNo}
                      onChange={(e) => setNetMeterAppNo(e.target.value)}
                      placeholder="e.g., NM-2026-8891"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Installation Completion Date
                    </label>
                    <input
                      type="date"
                      value={installationDate}
                      onChange={(e) => setInstallationDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Subsidy Disbursed Date
                    </label>
                    <input
                      type="date"
                      value={subsidyDisbursedDate}
                      onChange={(e) => setSubsidyDisbursedDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Lead & Site Notes
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Site observations, inverter placement, customer requirements, etc."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
            <div>
              {lead && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    if (confirm(`Delete solar lead for ${lead.contactName}?`)) {
                      await onDelete(lead.id);
                      onClose();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Lead
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : lead ? 'Save Lead' : 'Create Lead'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
