import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Facebook,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Trash2,
  Webhook,
  Zap,
} from 'lucide-react';
import {
  CRM_LEAD_FIELD_OPTIONS,
  CrmLeadFieldKey,
  LeadPriority,
  MetaFieldMappingItem,
  MetaIntegration,
  PipelineStage,
  SolarLead,
} from '../types';

export interface MetaRawLead {
  id: string;
  created_time?: string;
  createdTime?: string;
  formId?: string;
  field_data: Array<{ name: string; values?: string[] }>;
}

interface MetaPageOption {
  id: string;
  name: string;
  access_token?: string;
}

interface MetaFormOption {
  id: string;
  name: string;
  status?: string;
  leads_count?: number;
  questions?: Array<{ key: string; label?: string; type?: string }>;
}

interface MetaLeadsViewProps {
  integrations: MetaIntegration[];
  stages: PipelineStage[];
  canEdit: boolean;
  onSaveIntegration: (
    data: Omit<MetaIntegration, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteIntegration: (id: string) => Promise<void>;
  onImportMetaLeads: (
    integration: MetaIntegration,
    rawLeads: MetaRawLead[]
  ) => Promise<number>;
}

const DEFAULT_META_FIELDS: MetaFieldMappingItem[] = [
  { metaFieldKey: 'full_name', metaFieldLabel: 'Full Name', crmField: 'contactName' },
  { metaFieldKey: 'phone_number', metaFieldLabel: 'Phone Number', crmField: 'contactPhone' },
  { metaFieldKey: 'email', metaFieldLabel: 'Email', crmField: 'email' },
  { metaFieldKey: 'city', metaFieldLabel: 'City', crmField: 'city' },
  { metaFieldKey: 'street_address', metaFieldLabel: 'Street Address', crmField: 'address' },
  { metaFieldKey: 'post_code', metaFieldLabel: 'Pincode / Postal Code', crmField: 'pincode' },
];

export function guessCrmField(key: string, label = ''): CrmLeadFieldKey {
  const s = `${key} ${label}`.toLowerCase();
  if (s.includes('full_name') || s.includes('first_name') || s === 'name') {
    return 'contactName';
  }
  if (s.includes('phone') || s.includes('mobile') || s.includes('whatsapp')) {
    return 'contactPhone';
  }
  if (s.includes('email')) return 'email';
  if (s.includes('street') || s.includes('address')) return 'address';
  if (s.includes('city') || s.includes('town')) return 'city';
  if (s.includes('state') || s.includes('province')) return 'state';
  if (s.includes('zip') || s.includes('pin') || s.includes('post_code')) {
    return 'pincode';
  }
  if (s.includes('bill') || s.includes('eb')) return 'avgMonthlyBillInr';
  if (s.includes('kw') || s.includes('capacity')) return 'proposedCapacityKw';
  return 'notes';
}

export function mapMetaRawLeadToSolarLead(
  raw: MetaRawLead,
  integration: MetaIntegration
): Omit<SolarLead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const valuesMap = new Map<string, string>();
  for (const item of raw.field_data || []) {
    if (item?.name) {
      valuesMap.set(item.name.toLowerCase(), (item.values || []).join(', ').trim());
    }
  }

  let contactName = '';
  let contactPhone = '';
  let email = '';
  let address = '';
  let city = '';
  let state = '';
  let pincode = '';
  let avgMonthlyBillInr: number | undefined;
  let proposedCapacityKw: number | undefined;
  const noteParts: string[] = [
    `Meta Lead Ad Form: ${integration.formName} (ID: ${raw.id})`,
  ];

  const mappedKeys = new Set<string>();
  for (const m of integration.fieldMappings || []) {
    const keyLower = m.metaFieldKey.toLowerCase();
    mappedKeys.add(keyLower);
    const val = valuesMap.get(keyLower);
    if (!val || m.crmField === 'ignore') continue;

    switch (m.crmField) {
      case 'contactName':
        contactName = contactName || val;
        break;
      case 'contactPhone':
        contactPhone = contactPhone || val;
        break;
      case 'email':
        email = email || val;
        break;
      case 'address':
        address = address || val;
        break;
      case 'city':
        city = city || val;
        break;
      case 'state':
        state = state || val;
        break;
      case 'pincode':
        pincode = pincode || val;
        break;
      case 'avgMonthlyBillInr': {
        const num = Number(val.replace(/[^\d.]/g, ''));
        if (Number.isFinite(num) && num > 0) avgMonthlyBillInr = num;
        break;
      }
      case 'proposedCapacityKw': {
        const num = Number(val.replace(/[^\d.]/g, ''));
        if (Number.isFinite(num) && num > 0) proposedCapacityKw = num;
        break;
      }
      case 'notes':
        noteParts.push(`${m.metaFieldLabel || m.metaFieldKey}: ${val}`);
        break;
    }
  }

  // Include any unmapped fields from Meta in notes so zero data is lost
  for (const item of raw.field_data || []) {
    if (!item?.name) continue;
    const keyLower = item.name.toLowerCase();
    const val = (item.values || []).join(', ').trim();
    if (!mappedKeys.has(keyLower) && val) {
      noteParts.push(`${item.name}: ${val}`);
    }
  }

  return {
    contactName: (contactName || 'Facebook Lead').slice(0, 120),
    contactPhone: (contactPhone || 'N/A').slice(0, 20),
    whatsappNumber: (contactPhone || '').slice(0, 20) || undefined,
    email: email ? email.slice(0, 160) : undefined,
    address: address ? address.slice(0, 300) : undefined,
    city: city ? city.slice(0, 80) : undefined,
    state: state ? state.slice(0, 80) : undefined,
    pincode: pincode ? pincode.slice(0, 10) : undefined,
    stageId: integration.defaultStageId,
    priority: integration.defaultPriority,
    leadSource: 'Facebook Lead Ad',
    avgMonthlyBillInr,
    proposedCapacityKw,
    notes: noteParts.join('\n').slice(0, 3000),
  };
}

export function MetaLeadsView({
  integrations,
  stages,
  canEdit,
  onSaveIntegration,
  onDeleteIntegration,
  onImportMetaLeads,
}: MetaLeadsViewProps) {
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [metaAppId, setMetaAppId] = useState<string>(() => {
    try {
      return localStorage.getItem('rgp_meta_app_id') || '';
    } catch {
      return '';
    }
  });
  const [metaConfigId, setMetaConfigId] = useState<string>(() => {
    try {
      return localStorage.getItem('rgp_meta_config_id') || '';
    } catch {
      return '';
    }
  });
  const [accessToken, setAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [hasServerToken, setHasServerToken] = useState(false);
  const [showAppSettings, setShowAppSettings] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('rgp_meta_app_id');
    } catch {
      return true;
    }
  });

  const [pages, setPages] = useState<MetaPageOption[]>([]);
  const [forms, setForms] = useState<MetaFormOption[]>([]);
  const [pageId, setPageId] = useState('');
  const [pageName, setPageName] = useState('');
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [verifyToken, setVerifyToken] = useState('rgp_solar_meta_verify');
  const [defaultStageId, setDefaultStageId] = useState(
    () => stages[0]?.id || ''
  );
  const [defaultPriority, setDefaultPriority] = useState<LeadPriority>('Hot');
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [fieldMappings, setFieldMappings] = useState<MetaFieldMappingItem[]>(
    DEFAULT_META_FIELDS
  );

  const [customKey, setCustomKey] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customCrmField, setCustomCrmField] = useState<CrmLeadFieldKey>('notes');

  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const webhookUrl = `${window.location.origin}/api/meta/webhook`;
  const oauthRedirectUri = `${window.location.origin}/meta-oauth-callback.html`;

  useEffect(() => {
    if (!defaultStageId && stages.length > 0) {
      setDefaultStageId(stages[0].id);
    }
  }, [stages, defaultStageId]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => {
        setHasServerToken(Boolean(d?.hasEnvMetaToken));
        if (d?.metaAppId && !metaAppId) {
          setMetaAppId(String(d.metaAppId));
          setShowAppSettings(false);
        }
      })
      .catch(() => {});
  }, []);

  const copyText = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleLoadPages = async (tokenOverride?: string) => {
    const activeToken = (tokenOverride ?? accessToken).trim();
    setBusy('pages');
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/meta/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: activeToken || undefined }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load Facebook Pages');
      const loaded: MetaPageOption[] = json.pages || [];
      setPages(loaded);
      if (loaded.length > 0) {
        const first = loaded[0];
        setPageId(first.id);
        setPageName(first.name);
        if (first.access_token) setAccessToken(first.access_token);
        setStatusMsg(`Loaded ${loaded.length} Facebook Page(s).`);
        await handleLoadForms(first.id, first.access_token || activeToken);
      } else {
        setStatusMsg('No Facebook Pages found for this token. You can still enter a Form ID manually.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Pages');
    } finally {
      setBusy(null);
    }
  };

  const handleConnectFacebookPopup = () => {
    const cleanAppId = metaAppId.trim();
    if (!cleanAppId) {
      setShowAppSettings(true);
      setErrorMsg('Enter your Meta App ID first in App Settings (found at the top of your Meta App Dashboard).');
      return;
    }
    try {
      localStorage.setItem('rgp_meta_app_id', cleanAppId);
    } catch {
      // Ignore storage errors
    }
    setErrorMsg('');
    setStatusMsg('');
    setBusy('oauth');

    const cleanConfigId = metaConfigId.trim();
    try {
      localStorage.setItem('rgp_meta_config_id', cleanConfigId);
    } catch {
      // ignore
    }
    const scope = [
      'pages_show_list',
      'pages_read_engagement',
      'pages_manage_metadata',
      'pages_manage_ads',
      'leads_retrieval',
    ].join(',');
    const authUrl = cleanConfigId
      ? `https://www.facebook.com/v21.0/dialog/oauth` +
        `?client_id=${encodeURIComponent(cleanAppId)}` +
        `&redirect_uri=${encodeURIComponent(oauthRedirectUri)}` +
        `&response_type=token` +
        `&config_id=${encodeURIComponent(cleanConfigId)}`
      : `https://www.facebook.com/v21.0/dialog/oauth` +
        `?client_id=${encodeURIComponent(cleanAppId)}` +
        `&redirect_uri=${encodeURIComponent(oauthRedirectUri)}` +
        `&response_type=token` +
        `&scope=${encodeURIComponent(scope)}`;

    const w = 620;
    const h = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
    const popup = window.open(
      authUrl,
      'meta_oauth_popup',
      `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );

    if (!popup) {
      setBusy(null);
      setErrorMsg('Popup was blocked by your browser. Please allow popups for this site and try again.');
      return;
    }

    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!event.data || event.data.type !== 'META_OAUTH_RESULT') return;
      window.removeEventListener('message', onMessage);
      clearInterval(closedCheck);

      if (event.data.error) {
        setBusy(null);
        setErrorMsg(String(event.data.error));
        return;
      }
      if (event.data.accessToken) {
        const tok = String(event.data.accessToken);
        setAccessToken(tok);
        await handleLoadPages(tok);
      } else {
        setBusy(null);
        setErrorMsg('Facebook did not return an access token.');
      }
    };

    const closedCheck = setInterval(() => {
      if (popup.closed) {
        clearInterval(closedCheck);
        window.removeEventListener('message', onMessage);
        setBusy((cur) => (cur === 'oauth' ? null : cur));
      }
    }, 500);

    window.addEventListener('message', onMessage);
  };

  const handleLoadForms = async (targetPageId: string, tokenOverride?: string) => {
    if (!targetPageId) return;
    setBusy('forms');
    setErrorMsg('');
    try {
      const res = await fetch('/api/meta/forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: targetPageId,
          accessToken: (tokenOverride || accessToken).trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load Lead Forms');
      const loaded: MetaFormOption[] = json.forms || [];
      setForms(loaded);
      if (loaded.length > 0) {
        const first = loaded[0];
        setFormId(first.id);
        setFormName(first.name);
        if (Array.isArray(first.questions) && first.questions.length > 0) {
          setFieldMappings(
            first.questions.map((q) => ({
              metaFieldKey: q.key,
              metaFieldLabel: q.label || q.key,
              crmField: guessCrmField(q.key, q.label),
            }))
          );
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Forms');
    } finally {
      setBusy(null);
    }
  };

  const handleLoadFormFields = async () => {
    if (!formId.trim()) {
      setErrorMsg('Enter or select a Facebook Lead Form ID first.');
      return;
    }
    setBusy('fields');
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/meta/form-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId: formId.trim(),
          accessToken: accessToken.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch Form fields');
      const f: MetaFormOption | undefined = json.form;
      if (f?.name) setFormName(f.name);
      if (Array.isArray(f?.questions) && f.questions.length > 0) {
        setFieldMappings(
          f.questions.map((q) => ({
            metaFieldKey: q.key,
            metaFieldLabel: q.label || q.key,
            crmField: guessCrmField(q.key, q.label),
          }))
        );
        setStatusMsg(`Loaded ${f.questions.length} form field(s) from Meta.`);
      } else {
        setStatusMsg('Form loaded. Add or adjust fields below.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch form fields');
    } finally {
      setBusy(null);
    }
  };

  const handleSave = async () => {
    if (!formId.trim() || !formName.trim()) {
      setErrorMsg('Facebook Lead Form ID and Form Name are required.');
      return;
    }
    if (!defaultStageId) {
      setErrorMsg('Please select a default Pipeline Stage.');
      return;
    }
    setBusy('save');
    setErrorMsg('');
    setStatusMsg('');
    try {
      await fetch('/api/meta/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verifyToken: verifyToken.trim() || 'rgp_solar_meta_verify',
          formId: formId.trim(),
          pageId: pageId.trim(),
          accessToken: accessToken.trim() || undefined,
        }),
      }).catch(() => {});

      const existing = editingId
        ? integrations.find((i) => i.id === editingId)
        : undefined;

      await onSaveIntegration(
        {
          pageId: pageId.trim() || 'manual',
          pageName: pageName.trim() || 'Facebook Page',
          formId: formId.trim(),
          formName: formName.trim(),
          ...(accessToken.trim() ? { accessToken: accessToken.trim() } : {}),
          verifyToken: verifyToken.trim() || 'rgp_solar_meta_verify',
          defaultStageId,
          defaultPriority,
          autoSyncEnabled,
          fieldMappings,
          lastSyncedAt: existing?.lastSyncedAt,
          syncedLeadIds: existing?.syncedLeadIds || [],
        },
        editingId
      );
      setStatusMsg('Facebook Lead Form connected and field mapping saved!');
      setEditingId(undefined);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save integration');
    } finally {
      setBusy(null);
    }
  };

  const handleSyncNow = async (integration: MetaIntegration) => {
    setBusy(`sync_${integration.id}`);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/meta/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId: integration.formId,
          accessToken: integration.accessToken || accessToken.trim() || undefined,
          limit: 50,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch leads from Meta');
      const rawLeads: MetaRawLead[] = json.leads || [];
      const imported = await onImportMetaLeads(integration, rawLeads);
      setStatusMsg(
        imported > 0
          ? `Imported ${imported} new lead(s) from "${integration.formName}"!`
          : `Checked ${rawLeads.length} lead(s) — all already synced to CRM.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to sync leads');
    } finally {
      setBusy(null);
    }
  };

  const handleTestLead = async (integration: MetaIntegration) => {
    setBusy(`test_${integration.id}`);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const sample: MetaRawLead = {
        id: `test_${Date.now()}`,
        created_time: new Date().toISOString(),
        field_data: [
          { name: 'full_name', values: ['Karthik Subramanian (Meta Test)'] },
          { name: 'phone_number', values: ['+919876543210'] },
          { name: 'email', values: ['karthik.meta@example.com'] },
          { name: 'city', values: ['Chennai'] },
          { name: 'street_address', values: ['12 Anna Nagar East'] },
          { name: 'post_code', values: ['600102'] },
        ],
      };
      const imported = await onImportMetaLeads(integration, [sample]);
      setStatusMsg(
        imported > 0
          ? 'Test lead mapped and added to your Leads Pipeline!'
          : 'Test lead processed.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import test lead');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Facebook className="h-5 w-5 text-blue-600" />
            Facebook / Meta Lead Ads Integration
          </h2>
          <p className="text-xs text-slate-500">
            Connect your Facebook Ad Lead Form, map form questions to CRM fields, and receive leads instantly via Webhook &amp; Live Sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
            <Zap className="h-3.5 w-3.5 text-blue-600" />
            {integrations.filter((i) => i.autoSyncEnabled).length} Instant Sync Active
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Connect & Field Mapping */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Link2 className="h-4 w-4 text-amber-600" />
              {editingId ? 'Edit Connected Lead Form' : 'Connect Facebook Lead Form'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => setEditingId(undefined)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Step 1: One-Click Facebook Popup + Collapsible App Settings */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Facebook className="h-4 w-4 text-blue-600" />
                    Quick Connect via Facebook
                    {metaAppId.trim() && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        App Configured
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Opens Meta&apos;s popup to pick your Facebook Page &amp; auto-load your Lead Forms.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAppSettings((v) => !v)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-blue-50"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-500" />
                    App Settings
                    {showAppSettings ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busy === 'oauth' || busy === 'pages'}
                    onClick={handleConnectFacebookPopup}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#1877F2] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#166FE5] disabled:opacity-50"
                  >
                    <Facebook className="h-4 w-4" />
                    {busy === 'oauth' ? 'Waiting for Facebook...' : 'Connect with Facebook'}
                  </button>
                </div>
              </div>

              {showAppSettings && (
                <div className="space-y-3 border-t border-blue-200/70 pt-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-600">
                        Meta App ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 1234567890123456"
                        value={metaAppId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMetaAppId(val);
                          try {
                            localStorage.setItem('rgp_meta_app_id', val.trim());
                          } catch {
                            // ignore
                          }
                        }}
                        className="h-8 w-full rounded-lg border border-blue-200 bg-white px-2.5 text-xs text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-600">
                        Login Config ID <span className="font-normal lowercase text-slate-400">(config_id)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Facebook Login for Business ID"
                        value={metaConfigId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMetaConfigId(val);
                          try {
                            localStorage.setItem('rgp_meta_config_id', val.trim());
                          } catch {
                            // ignore
                          }
                        }}
                        className="h-8 w-full rounded-lg border border-blue-200 bg-white px-2.5 text-xs text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-600">
                        Valid OAuth Redirect URI (add in Meta App → Facebook Login)
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          readOnly
                          value={oauthRedirectUri}
                          className="h-8 flex-1 rounded-lg border border-blue-200 bg-white px-2 font-mono text-[10px] text-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => copyText('oauth_uri', oauthRedirectUri)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          <Copy className="h-3 w-3" />
                          {copiedField === 'oauth_uri' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Or Paste Facebook Page / User / System Token Manually
                      </label>
                      {hasServerToken && (
                        <span className="text-[10px] font-semibold text-emerald-700">
                          Server token detected (optional to override)
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showToken ? 'text' : 'password'}
                          placeholder={
                            hasServerToken
                              ? 'Leave blank to use server token, or paste Page Token...'
                              : 'Paste Facebook Page / User / System Token (EAA...)'
                          }
                          value={accessToken}
                          onChange={(e) => setAccessToken(e.target.value)}
                          className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs text-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setShowToken((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={busy === 'pages'}
                        onClick={() => handleLoadPages()}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${busy === 'pages' ? 'animate-spin' : ''}`} />
                        Load Pages
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {pages.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Facebook Page
                  </label>
                  <select
                    value={pageId}
                    onChange={(e) => {
                      const p = pages.find((pg) => pg.id === e.target.value);
                      if (p) {
                        setPageId(p.id);
                        setPageName(p.name);
                        if (p.access_token) setAccessToken(p.access_token);
                        void handleLoadForms(p.id, p.access_token);
                      }
                    }}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
                  >
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Lead Ad Form
                  </label>
                  <select
                    value={formId}
                    onChange={(e) => {
                      const f = forms.find((fm) => fm.id === e.target.value);
                      if (f) {
                        setFormId(f.id);
                        setFormName(f.name);
                        if (Array.isArray(f.questions) && f.questions.length > 0) {
                          setFieldMappings(
                            f.questions.map((q) => ({
                              metaFieldKey: q.key,
                              metaFieldLabel: q.label || q.key,
                              crmField: guessCrmField(q.key, q.label),
                            }))
                          );
                        }
                      }
                    }}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
                  >
                    {forms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.leads_count ?? 0} leads)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Form ID *
                </label>
                <input
                  type="text"
                  placeholder="e.g. 123456789012345"
                  value={formId}
                  onChange={(e) => setFormId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Form Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Solar 3kW Subsidy Ad"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={busy === 'fields' || !formId.trim()}
                  onClick={handleLoadFormFields}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {busy === 'fields' ? 'Fetching...' : 'Fetch Form Fields'}
                </button>
              </div>
            </div>
          </div>

          {/* Step 2: Field Mapping */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Field Mapping (Facebook Form → Solar CRM)
              </h4>
              <span className="text-[11px] text-slate-500">
                Unmapped fields are saved in Lead Notes
              </span>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {fieldMappings.map((m, idx) => (
                <div
                  key={`${m.metaFieldKey}_${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="min-w-[160px] flex-1">
                    <div className="font-semibold text-slate-900">
                      {m.metaFieldLabel}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {m.metaFieldKey}
                    </div>
                  </div>
                  <select
                    value={m.crmField}
                    onChange={(e) => {
                      const next = [...fieldMappings];
                      next[idx] = {
                        ...next[idx],
                        crmField: e.target.value as CrmLeadFieldKey,
                      };
                      setFieldMappings(next);
                    }}
                    className="h-8 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
                  >
                    {CRM_LEAD_FIELD_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setFieldMappings((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Remove mapping"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add custom Meta field */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                placeholder="Meta key (e.g. monthly_eb_bill)"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                className="h-8 min-w-[150px] flex-1 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Display label"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                className="h-8 min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <select
                value={customCrmField}
                onChange={(e) => setCustomCrmField(e.target.value as CrmLeadFieldKey)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
              >
                {CRM_LEAD_FIELD_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!customKey.trim()}
                onClick={() => {
                  if (!customKey.trim()) return;
                  setFieldMappings((prev) => [
                    ...prev,
                    {
                      metaFieldKey: customKey.trim(),
                      metaFieldLabel: customLabel.trim() || customKey.trim(),
                      crmField: customCrmField,
                    },
                  ]);
                  setCustomKey('');
                  setCustomLabel('');
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </button>
            </div>
          </div>

          {/* Step 3: Default Stage, Priority & Save */}
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Target Pipeline Stage
              </label>
              <select
                value={defaultStageId}
                onChange={(e) => setDefaultStageId(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
              >
                {stages.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Default Priority
              </label>
              <select
                value={defaultPriority}
                onChange={(e) => setDefaultPriority(e.target.value as LeadPriority)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
              >
                <option value="Hot">Hot</option>
                <option value="Warm">Warm</option>
                <option value="Cold">Cold</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex h-9 w-full items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSyncEnabled}
                  onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-amber-600"
                />
                Instant Auto-Sync
              </label>
            </div>
          </div>

          {canEdit && (
            <button
              type="button"
              disabled={busy === 'save'}
              onClick={handleSave}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {busy === 'save'
                ? 'Saving Connection...'
                : editingId
                ? 'Update Connected Form'
                : 'Save & Connect Facebook Lead Form'}
            </button>
          )}
        </div>

        {/* Right: Instant Webhook & Connected Forms */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Webhook className="h-4 w-4 text-blue-600" />
              Instant Webhook Setup (Meta App Dashboard)
            </h3>
            <p className="text-[11px] text-slate-600">
              In your Meta App → <strong>Webhooks → Page → leadgen</strong>, paste this Callback URL and Verify Token to receive leads the moment a customer submits your ad form:
            </p>

            <div className="space-y-2">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Callback URL
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="h-8 flex-1 rounded-lg border border-blue-200 bg-white px-2.5 font-mono text-[11px] text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => copyText('url', webhookUrl)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedField === 'url' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Verify Token
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={verifyToken}
                    onChange={(e) => setVerifyToken(e.target.value)}
                    className="h-8 flex-1 rounded-lg border border-blue-200 bg-white px-2.5 font-mono text-[11px] text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => copyText('token', verifyToken)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedField === 'token' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Connected Forms */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Connected Lead Forms ({integrations.length})
            </h3>

            {integrations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No Facebook Lead Forms connected yet. Configure and save a form on the left.
              </div>
            ) : (
              <div className="space-y-3">
                {integrations.map((intg) => (
                  <div
                    key={intg.id}
                    className="rounded-xl border border-slate-200 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {intg.formName}
                          </span>
                          {intg.autoSyncEnabled && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Live
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {intg.pageName} · Form ID: {intg.formId}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Synced leads: {intg.syncedLeadIds?.length || 0}
                          {intg.lastSyncedAt
                            ? ` · Last sync: ${new Date(intg.lastSyncedAt).toLocaleString('en-IN')}`
                            : ''}
                        </div>
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onDeleteIntegration(intg.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Disconnect form"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy === `sync_${intg.id}`}
                        onClick={() => handleSyncNow(intg)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${busy === `sync_${intg.id}` ? 'animate-spin' : ''}`}
                        />
                        Sync Leads Now
                      </button>
                      <button
                        type="button"
                        disabled={busy === `test_${intg.id}`}
                        onClick={() => handleTestLead(intg)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Sparkles className="h-3 w-3 text-amber-600" />
                        Test Mapping
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(intg.id);
                          setPageId(intg.pageId);
                          setPageName(intg.pageName);
                          setFormId(intg.formId);
                          setFormName(intg.formName);
                          setAccessToken(intg.accessToken || '');
                          setVerifyToken(intg.verifyToken);
                          setDefaultStageId(intg.defaultStageId);
                          setDefaultPriority(intg.defaultPriority);
                          setAutoSyncEnabled(intg.autoSyncEnabled);
                          setFieldMappings(intg.fieldMappings || DEFAULT_META_FIELDS);
                        }}
                        className="text-[11px] font-semibold text-amber-700 hover:underline"
                      >
                        Edit Mapping
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
