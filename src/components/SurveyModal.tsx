import { useState } from 'react';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Trash2,
  UserCheck,
  Camera,
  Ruler,
  Plus,
} from 'lucide-react';
import {
  ROOF_TYPES,
  SiteDimension,
  SiteSurvey,
  SolarLead,
  SurveyStatus,
} from '../types';
import { compressSitePhoto } from '../lib/imageUtils';

interface SurveyModalProps {
  survey: SiteSurvey | null;
  defaultDate?: string;
  defaultTime?: string;
  leads: SolarLead[];
  onClose: () => void;
  onSave: (
    data: Omit<SiteSurvey, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    syncLeadStage: boolean,
    existingId?: string
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

function addOneHour(timeStr: string): string {
  const [hStr, mStr] = timeStr.split(':');
  const h = Math.min(20, (Number(hStr) || 10) + 1);
  return `${String(h).padStart(2, '0')}:${mStr || '00'}`;
}

export function SurveyModal({
  survey,
  defaultDate,
  defaultTime,
  leads,
  onClose,
  onSave,
  onDelete,
}: SurveyModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const initStart = survey?.startTime ?? defaultTime ?? '10:00';

  const [leadId, setLeadId] = useState(survey?.leadId ?? '');
  const [customerName, setCustomerName] = useState(survey?.customerName ?? '');
  const [customerPhone, setCustomerPhone] = useState(survey?.customerPhone ?? '');
  const [address, setAddress] = useState(survey?.address ?? '');
  const [locality, setLocality] = useState(survey?.locality ?? '');
  const [city, setCity] = useState(survey?.city ?? '');
  const [pincode, setPincode] = useState(survey?.pincode ?? '');
  const [surveyDate, setSurveyDate] = useState(
    survey?.surveyDate ?? defaultDate ?? todayStr
  );
  const [startTime, setStartTime] = useState(initStart);
  const [endTime, setEndTime] = useState(survey?.endTime ?? addOneHour(initStart));
  const [engineerName, setEngineerName] = useState(survey?.engineerName ?? '');
  const [roofType, setRoofType] = useState(survey?.roofType ?? ROOF_TYPES[0]);
  const [proposedCapacityKw, setProposedCapacityKw] = useState<string>(
    survey?.proposedCapacityKw ? String(survey.proposedCapacityKw) : ''
  );
  const [status, setStatus] = useState<SurveyStatus>(survey?.status ?? 'Scheduled');
  const [sitePhotos, setSitePhotos] = useState<string[]>(survey?.sitePhotos ?? []);
  const [dimensions, setDimensions] = useState<
    { label: string; lengthFt: string; widthFt: string }[]
  >(() =>
    survey?.siteDimensions && survey.siteDimensions.length > 0
      ? survey.siteDimensions.map((d) => ({
          label: d.label || '',
          lengthFt: String(d.lengthFt),
          widthFt: String(d.widthFt),
        }))
      : [{ label: 'Main Roof', lengthFt: '', widthFt: '' }]
  );
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [notes, setNotes] = useState(survey?.notes ?? '');
  const syncLeadStage = true;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const validDimensions: SiteDimension[] = dimensions
    .map((d) => ({
      label: d.label.trim() || undefined,
      lengthFt: Number(d.lengthFt),
      widthFt: Number(d.widthFt),
    }))
    .filter((d) => d.lengthFt > 0 && d.widthFt > 0);

  const totalAreaSqFt = validDimensions.reduce(
    (sum, d) => sum + d.lengthFt * d.widthFt,
    0
  );

  const canComplete = sitePhotos.length > 0 && validDimensions.length > 0;

  const handleSelectLead = (selectedId: string) => {
    setLeadId(selectedId);
    const l = leads.find((x) => x.id === selectedId);
    if (!l) return;
    setCustomerName(l.contactName);
    setCustomerPhone(l.contactPhone);
    setAddress(l.address || '');
    setLocality(l.locality || '');
    setCity(l.city || '');
    setPincode(l.pincode || '');
    if (l.roofType) setRoofType(l.roofType);
    if (l.proposedCapacityKw) setProposedCapacityKw(String(l.proposedCapacityKw));
    if (l.sitePhotos?.length && sitePhotos.length === 0) {
      setSitePhotos(l.sitePhotos.slice(0, 5));
    }
    if (l.siteDimensions?.length && validDimensions.length === 0) {
      setDimensions(
        l.siteDimensions.map((d) => ({
          label: d.label || '',
          lengthFt: String(d.lengthFt),
          widthFt: String(d.widthFt),
        }))
      );
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const remaining = 5 - sitePhotos.length;
    if (remaining <= 0) {
      setError('Maximum 5 site photos allowed per appointment.');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!customerName.trim() || !customerPhone.trim()) {
      setError('Customer name and mobile number are required.');
      return;
    }
    if (!surveyDate) {
      setError('Survey date is required.');
      return;
    }
    if (status === 'Completed' && !canComplete) {
      setError(
        'Please upload at least 1 site photo AND enter at least 1 site dimension (Length × Width) before closing the site visit.'
      );
      return;
    }
    const resolvedStatus: SurveyStatus =
      canComplete && status !== 'Cancelled' ? 'Completed' : status;
    setSaving(true);
    try {
      await onSave(
        {
          leadId: leadId || undefined,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          address: address.trim(),
          locality: locality.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
          surveyDate,
          startTime,
          endTime,
          engineerName: engineerName.trim(),
          roofType,
          proposedCapacityKw: proposedCapacityKw
            ? Number(proposedCapacityKw)
            : undefined,
          status: resolvedStatus,
          sitePhotos,
          siteDimensions: validDimensions,
          notes: notes.trim(),
        },
        Boolean(leadId) && syncLeadStage,
        survey?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[100dvh] sm:h-auto sm:max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {survey ? 'Edit Site Survey Appointment' : 'Book Site Survey Appointment'}
              </h2>
              <p className="text-xs text-slate-500">
                Schedule terrace inspection & shadow analysis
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

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Link to Lead */}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Link to Existing Lead (optional)
              </label>
              <select
                value={leadId}
                onChange={(e) => handleSelectLead(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              >
                <option value="">-- Enter customer manually or select a lead --</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.contactName} ({l.contactPhone})
                    {l.city ? ` · ${l.city}` : ''}
                    {l.proposedCapacityKw ? ` · ${l.proposedCapacityKw} kW` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Survey Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={surveyDate}
                  onChange={(e) => setSurveyDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Start Time <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value);
                      if (!survey) setEndTime(addOneHour(e.target.value));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  End Time <span className="text-red-500">*</span>
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Customer Info */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Homeowner name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  Site Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Door No., Street, Landmark"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Area / Locality
                </label>
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g., Velachery"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Chennai"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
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

            {/* Survey Details */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                  Site Engineer
                </label>
                <input
                  type="text"
                  value={engineerName}
                  onChange={(e) => setEngineerName(e.target.value)}
                  placeholder="e.g., Karthik (Site Engineer)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Appointment Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SurveyStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="Completed" disabled={!canComplete}>
                    Closed (Survey Completed){!canComplete ? ' — add photo & dimensions' : ''}
                  </option>
                  <option value="Rescheduled">Rescheduled</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                {!canComplete && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Upload at least 1 site photo and enter site dimensions below to close the site visit.
                  </p>
                )}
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
                  Proposed Capacity (kW)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={proposedCapacityKw}
                  onChange={(e) => setProposedCapacityKw(e.target.value)}
                  placeholder="e.g., 3"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {leadId && (
              <div
                className={`rounded-lg border px-3 py-2.5 text-xs font-medium ${
                  canComplete && status !== 'Cancelled'
                    ? 'border-green-300 bg-green-50 text-green-900'
                    : 'border-amber-200 bg-amber-50/60 text-amber-900'
                }`}
              >
                {canComplete && status !== 'Cancelled' ? (
                  <>
                    Photo &amp; dimensions added — saving will automatically mark this
                    appointment as <strong>Site Survey Completed</strong> and move the
                    linked lead to <strong>Site Survey Completed</strong>.
                  </>
                ) : (
                  <>
                    Linked lead will automatically update its Site Survey Date and move to{' '}
                    <strong>Site Survey booked</strong>.
                  </>
                )}
              </div>
            )}

            {/* Site Dimensions (Multiple Roof Sections) */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Ruler className="h-4 w-4 text-amber-600" />
                    Site Dimensions (Length × Width in ft)
                  </label>
                  <p className="text-xs text-slate-500">
                    Add multiple rows if the site has different roof sections (Total:{' '}
                    <strong className="text-slate-800">
                      {Math.round(totalAreaSqFt)} sq. ft.
                    </strong>
                    )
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
                        disabled={dimensions.length <= 1}
                        onClick={() =>
                          setDimensions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        title="Remove dimension"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Survey Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bring ladder, check EB meter location, shadow from water tank, etc."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>

            {/* Site Photos */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Camera className="h-4 w-4 text-amber-600" />
                    Site Photos (Roof / EB Meter / Shadow)
                  </label>
                  <p className="text-xs text-slate-500">
                    Up to 5 photos — automatically saved to the linked lead
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100">
                  <Camera className="h-3.5 w-3.5" />
                  {uploadingPhoto ? 'Processing...' : 'Add / Take Photo'}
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

              {sitePhotos.length > 0 && (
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
              )}
            </div>
          </div>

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

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
            <div>
              {survey && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    if (confirm(`Delete site survey for ${survey.customerName}?`)) {
                      await onDelete(survey.id);
                      onClose();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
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
                {saving
                  ? 'Saving...'
                  : survey
                    ? 'Save Appointment'
                    : 'Book Site Survey'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
