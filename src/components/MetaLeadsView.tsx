import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Facebook,
  Instagram,
  Link2,
  Plus,
  Radio,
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
  platform?: string;
  ad_name?: string;
  campaign_name?: string;
  field_data: Array<{ name: string; values?: string[] }>;
}

interface MetaPageOption {
  id: string;
  name: string;
  access_token?: string;
  instagramUsername?: string;
  instagramId?: string;
}

interface MetaFormOption {
  id: string;
  name: string;
  status?: string;
  leads_count?: number;
  questions?: Array<{ key: string; label?: string; type?: string }>;
}

interface CapturedSample {
  receivedAt: string;
  platform: string;
  fields: Array<{ key: string; label: string; sampleValue: string }>;
}

interface MetaLeadsViewProps {
  integrations: MetaIntegration[];
  stages: PipelineStage[];
  canEdit: boolean;
  onSaveIntegration: (
    data: Omit<MetaIntegration, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<string | void>;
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
  if (s.includes('full_name') || s.includes('first_name') || s === 'name' || s.includes('customer_name')) {
    return 'contactName';
  }
  if (s.includes('whatsapp')) return 'whatsappNumber';
  if (s.includes('phone') || s.includes('mobile') || s.includes('contact')) {
    return 'contactPhone';
  }
  if (s.includes('email')) return 'email';
  if (s.includes('locality') || s.includes('area')) return 'locality';
  if (s.includes('street') || s.includes('address')) return 'address';
  if (s.includes('district')) return 'district';
  if (s.includes('city') || s.includes('town')) return 'city';
  if (s.includes('state') || s.includes('province')) return 'state';
  if (s.includes('zip') || s.includes('pin') || s.includes('post_code') || s.includes('postal')) {
    return 'pincode';
  }
  if (s.includes('discom') || s.includes('tangedco') || s.includes('electricity_board')) {
    return 'discomName';
  }
  if (s.includes('bill') || s.includes('eb')) return 'avgMonthlyBillInr';
  if (s.includes('kw') || s.includes('capacity')) return 'proposedCapacityKw';
  if (s.includes('system_type') || s.includes('grid')) return 'systemType';
  if (s.includes('roof')) return 'roofType';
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
  let whatsappNumber = '';
  let email = '';
  let address = '';
  let locality = '';
  let city = '';
  let district = '';
  let state = '';
  let pincode = '';
  let discomName = '';
  let systemType = '';
  let roofType = '';
  let avgMonthlyBillInr: number | undefined;
  let proposedCapacityKw: number | undefined;

  const p = String(raw.platform || '').toLowerCase();
  const leadSource =
    p === 'ig' || p.includes('insta') ? 'Instagram Lead Ad' : 'Facebook Lead Ad';

  const noteParts: string[] = [
    `${leadSource} Form: ${integration.formName} (ID: ${raw.id})`,
  ];
  if (raw.campaign_name) noteParts.push(`Campaign: ${raw.campaign_name}`);
  if (raw.ad_name) noteParts.push(`Ad: ${raw.ad_name}`);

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
      case 'whatsappNumber':
        whatsappNumber = whatsappNumber || val;
        break;
      case 'email':
        email = email || val;
        break;
      case 'address':
        address = address || val;
        break;
      case 'locality':
        locality = locality || val;
        break;
      case 'city':
        city = city || val;
        break;
      case 'district':
        district = district || val;
        break;
      case 'state':
        state = state || val;
        break;
      case 'pincode':
        pincode = pincode || val;
        break;
      case 'discomName':
        discomName = discomName || val;
        break;
      case 'systemType':
        systemType = systemType || val;
        break;
      case 'roofType':
        roofType = roofType || val;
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

  for (const item of raw.field_data || []) {
    if (!item?.name) continue;
    const keyLower = item.name.toLowerCase();
    const val = (item.values || []).join(', ').trim();
    if (!mappedKeys.has(keyLower) && val) {
      noteParts.push(`${item.name}: ${val}`);
    }
  }

  const normalizedSystemType: SolarLead['systemType'] = (() => {
    const st = systemType.toLowerCase();
    if (!st) return undefined;
    if (st.includes('hybrid')) return 'Hybrid';
    if (st.includes('off')) return 'Off-Grid';
    if (st.includes('on')) return 'On-Grid';
    noteParts.push(`System Type: ${systemType}`);
    return undefined;
  })();

  return {
    contactName: (
      contactName ||
      (leadSource === 'Instagram Lead Ad' ? 'Instagram Lead' : 'Facebook Lead')
    ).slice(0, 120),
    contactPhone: (contactPhone || 'N/A').slice(0, 20),
    whatsappNumber: (whatsappNumber || contactPhone || '').slice(0, 20) || undefined,
    email: email ? email.slice(0, 160) : undefined,
    address: address ? address.slice(0, 300) : undefined,
    locality: locality ? locality.slice(0, 100) : undefined,
    city: city ? city.slice(0, 80) : undefined,
    district: district ? district.slice(0, 80) : undefined,
    state: state ? state.slice(0, 80) : undefined,
    pincode: pincode ? pincode.slice(0, 10) : undefined,
    discomName: discomName ? discomName.slice(0, 120) : undefined,
    systemType: normalizedSystemType,
    roofType: roofType ? roofType.slice(0, 60) : undefined,
    stageId: integration.defaultStageId,
    priority: integration.defaultPriority,
    leadSource,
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
  const [connectMode, setConnectMode] = useState<'direct' | 'webhook'>('direct');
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
  const [serverFirestoreReady, setServerFirestoreReady] = useState(false);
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
  const [lastSavedId, setLastSavedId] = useState<string>('');
  const [capturedSample, setCapturedSample] = useState<CapturedSample | null>(null);

  const webhookUrl = `${window.location.origin}/api/meta/webhook`;
  const oauthRedirectUri = `${window.location.origin}/meta-oauth-callback.html`;

  const getIngestWebhookUrl = (id: string) =>
    `${window.location.origin}/api/meta/webhook/ingest/${encodeURIComponent(id)}`;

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
        setServerFirestoreReady(Boolean(d?.serverFirestoreReady));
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
        setPageName(
          first.instagramUsername
            ? `${first.name} (IG: @${first.instagramUsername})`
            : first.name
        );
        if (first.access_token) setAccessToken(first.access_token);
        setStatusMsg(
          `Loaded ${loaded.length} Facebook Page(s)${
            first.instagramUsername
              ? ` · Linked Instagram @${first.instagramUsername}`
              : ''
          }.`
        );
        await handleLoadForms(first.id, first.access_token || activeToken);
      } else {
        setStatusMsg(
          'No Facebook Pages found for this token. You can still enter a Form ID manually or switch to Instant Webhook mode.'
        );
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
      setErrorMsg(
        'Enter your Meta App ID in App Settings first — or switch to the "Instant Webhook (Zero Meta App)" tab to connect FB & IG without a Meta Developer App.'
      );
      return;
    }
    try {
      localStorage.setItem('rgp_meta_app_id', cleanAppId);
    } catch {
      // ignore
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
      setErrorMsg(
        'Popup was blocked by your browser. Please allow popups for this site and try again.'
      );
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
      setErrorMsg('Enter or select a Facebook/Instagram Lead Form ID first.');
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

  const handleSubscribePage = async (targetPageId: string, tokenOverride?: string) => {
    if (!targetPageId || targetPageId === 'manual' || targetPageId === 'webhook') {
      return { ok: false, message: 'No Facebook Page ID to subscribe.' };
    }
    const res = await fetch('/api/meta/subscribe-page', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pageId: targetPageId,
        accessToken: (tokenOverride || accessToken).trim() || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      return { ok: false, message: json.error || 'Could not subscribe Page webhook' };
    }
    return { ok: true, message: 'Page subscribed to real-time Facebook & Instagram leadgen webhooks!' };
  };

  const handleCaptureWebhookSample = async (targetIntegrationId: string) => {
    setBusy(`sample_${targetIntegrationId}`);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch(
        `/api/meta/webhook/sample/${encodeURIComponent(targetIntegrationId)}`
      );
      const json = await res.json();
      const sample: CapturedSample | null = json.sample || null;
      if (!sample || !Array.isArray(sample.fields) || sample.fields.length === 0) {
        setStatusMsg(
          'No incoming webhook lead captured yet. Send a test lead from Pabbly/Make/Zapier (or click "Test FB" / "Test IG") and try again.'
        );
        return;
      }
      setCapturedSample(sample);
      const intg = integrations.find((i) => i.id === targetIntegrationId);
      if (intg) {
        setEditingId(intg.id);
        setConnectMode(intg.pageId === 'webhook' ? 'webhook' : 'direct');
        setPageId(intg.pageId);
        setPageName(intg.pageName);
        setFormId(intg.formId);
        setFormName(intg.formName);
        setVerifyToken(intg.verifyToken);
        setDefaultStageId(intg.defaultStageId);
        setDefaultPriority(intg.defaultPriority);
        setAutoSyncEnabled(intg.autoSyncEnabled);
      }
      setFieldMappings((prev) => {
        const existingMap = new Map(
          prev.map((m) => [m.metaFieldKey.toLowerCase(), m])
        );
        const merged: MetaFieldMappingItem[] = [...prev];
        for (const f of sample.fields) {
          if (!existingMap.has(f.key.toLowerCase())) {
            merged.push({
              metaFieldKey: f.key,
              metaFieldLabel: f.label || f.key,
              crmField: guessCrmField(f.key, f.label),
            });
          }
        }
        return merged;
      });
      setStatusMsg(
        `Captured ${sample.fields.length} live field(s) from ${sample.platform}! Review your mapping below and click Update.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to capture sample fields'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSave = async () => {
    const isWebhookMode = connectMode === 'webhook';
    const resolvedFormName = formName.trim();
    const resolvedFormId =
      formId.trim() ||
      (isWebhookMode
        ? `fb_ig_${Date.now().toString(36)}`
        : '');

    if (!resolvedFormName) {
      setErrorMsg('Please enter a Lead Form / Campaign Name.');
      return;
    }
    if (!isWebhookMode && !resolvedFormId) {
      setErrorMsg('Facebook / Instagram Lead Form ID is required.');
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
      const targetPageId = isWebhookMode ? 'webhook' : pageId.trim() || 'manual';
      const targetPageName = isWebhookMode
        ? 'Facebook & Instagram Webhook'
        : pageName.trim() || 'Facebook & Instagram Page';

      if (!isWebhookMode) {
        await fetch('/api/meta/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verifyToken: verifyToken.trim() || 'rgp_solar_meta_verify',
            formId: resolvedFormId,
            pageId: targetPageId,
            accessToken: accessToken.trim() || undefined,
          }),
        }).catch(() => {});
      }

      const existing = editingId
        ? integrations.find((i) => i.id === editingId)
        : undefined;

      const savedId = await onSaveIntegration(
        {
          pageId: targetPageId,
          pageName: targetPageName,
          formId: resolvedFormId,
          formName: resolvedFormName,
          ...(!isWebhookMode && accessToken.trim()
            ? { accessToken: accessToken.trim() }
            : existing?.accessToken && !isWebhookMode
            ? { accessToken: existing.accessToken }
            : {}),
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

      let subNote = '';
      if (
        !isWebhookMode &&
        targetPageId !== 'manual' &&
        (accessToken.trim() || existing?.accessToken)
      ) {
        const sub = await handleSubscribePage(
          targetPageId,
          accessToken.trim() || existing?.accessToken
        );
        subNote = sub.ok
          ? ' · Page subscribed for real-time FB & IG lead webhooks!'
          : ` · Note: ${sub.message}`;
      }

      if (typeof savedId === 'string' && savedId) {
        setLastSavedId(savedId);
      }
      setStatusMsg(
        isWebhookMode
          ? 'Instant FB & IG Webhook saved! Copy your Webhook URL on the right and paste it into Pabbly / Make / Zapier.'
          : `Facebook & Instagram Lead Form connected and field mapping saved!${subNote}`
      );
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
          ? `Imported ${imported} new FB/IG lead(s) from "${integration.formName}"!`
          : `Checked ${rawLeads.length} lead(s) — all already synced to CRM.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to sync leads');
    } finally {
      setBusy(null);
    }
  };

  const handleTestLiveWebhook = async (
    integration: MetaIntegration,
    platform: 'fb' | 'ig'
  ) => {
    setBusy(`test_${platform}_${integration.id}`);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const isIg = platform === 'ig';
      const payload = {
        lead_id: `test_${platform}_${Date.now()}`,
        platform,
        campaign_name: isIg ? 'IG Solar Subsidy Reel' : 'FB Rooftop Solar Ad',
        ad_name: isIg ? 'Instagram Instant Form' : 'Facebook 3kW Solar Offer',
        full_name: isIg
          ? 'Priya Krishnan (Instagram Test)'
          : 'Karthik Subramanian (Facebook Test)',
        phone_number: isIg ? '+919840112233' : '+919876543210',
        email: isIg ? 'priya.ig@example.com' : 'karthik.fb@example.com',
        city: isIg ? 'Coimbatore' : 'Chennai',
        street_address: isIg ? '45 RS Puram' : '12 Anna Nagar East',
        post_code: isIg ? '641002' : '600102',
        monthly_eb_bill: isIg ? '4500' : '6000',
      };

      const res = await fetch(getIngestWebhookUrl(integration.id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Webhook test failed');

      if (json.ingested === 'firestore_24x7') {
        setStatusMsg(
          `24/7 Server Webhook verified! ${
            isIg ? 'Instagram' : 'Facebook'
          } test lead was mapped and saved directly to your Leads Pipeline.`
        );
      } else {
        // Local dev fallback: import via client directly
        const sample: MetaRawLead = {
          id: payload.lead_id,
          created_time: new Date().toISOString(),
          platform,
          campaign_name: payload.campaign_name,
          ad_name: payload.ad_name,
          field_data: [
            { name: 'full_name', values: [payload.full_name] },
            { name: 'phone_number', values: [payload.phone_number] },
            { name: 'email', values: [payload.email] },
            { name: 'city', values: [payload.city] },
            { name: 'street_address', values: [payload.street_address] },
            { name: 'post_code', values: [payload.post_code] },
            { name: 'monthly_eb_bill', values: [payload.monthly_eb_bill] },
          ],
        };
        await onImportMetaLeads(integration, [sample]);
        setStatusMsg(
          `${isIg ? 'Instagram' : 'Facebook'} test lead mapped and added to your Leads Pipeline!`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to send test lead'
      );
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
            <span className="inline-flex items-center gap-1 text-blue-600">
              <Facebook className="h-5 w-5" />
              <Instagram className="h-5 w-5 text-pink-600" />
            </span>
            Facebook &amp; Instagram Lead Ads Integration
          </h2>
          <p className="text-xs text-slate-500">
            Connect Facebook &amp; Instagram Instant Forms, map questions to Solar CRM fields, and receive leads automatically 24/7 when submitted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {serverFirestoreReady && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <Radio className="h-3.5 w-3.5 text-emerald-600 animate-pulse" />
              24/7 Server Webhook Live
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
            <Zap className="h-3.5 w-3.5 text-blue-600" />
            {integrations.filter((i) => i.autoSyncEnabled).length} Active Form
            {integrations.filter((i) => i.autoSyncEnabled).length === 1 ? '' : 's'}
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
        {/* Left: Connect Form & Map Fields */}
        <div className="lg:col-span-7 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Link2 className="h-4 w-4 text-blue-600" />
              {editingId
                ? 'Edit Connected FB / IG Form'
                : 'Connect Facebook & Instagram Lead Form'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(undefined);
                  setCapturedSample(null);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setConnectMode('direct')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                connectMode === 'direct'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Facebook className="h-3.5 w-3.5 text-blue-600" />
              Direct Meta API (FB &amp; IG)
            </button>
            <button
              type="button"
              onClick={() => setConnectMode('webhook')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                connectMode === 'webhook'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Webhook className="h-3.5 w-3.5 text-emerald-600" />
              Instant Webhook (No Meta App)
            </button>
          </div>

          {connectMode === 'direct' ? (
            /* Direct Meta API Mode */
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Facebook className="h-4 w-4 text-blue-600" />
                      <Instagram className="h-4 w-4 text-pink-600" />
                      Connect Facebook &amp; Linked Instagram
                      {metaAppId.trim() && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          App Configured
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Instagram Lead Ads run under your linked Facebook Page — connecting your Page automatically covers both Facebook &amp; Instagram forms.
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
                          Login Config ID{' '}
                          <span className="font-normal lowercase text-slate-400">
                            (config_id)
                          </span>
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
                          Valid OAuth Redirect URI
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
                          Or Paste Permanent System User / Page Access Token Directly
                        </label>
                        {hasServerToken && (
                          <span className="text-[10px] font-semibold text-emerald-700">
                            Server token detected
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showToken ? 'text' : 'password'}
                            placeholder="Paste Facebook Page or Business System User Token (EAA...)"
                            value={accessToken}
                            onChange={(e) => setAccessToken(e.target.value)}
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs text-slate-800"
                          />
                          <button
                            type="button"
                            onClick={() => setShowToken((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            {showToken ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busy === 'pages'}
                          onClick={() => handleLoadPages()}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${busy === 'pages' ? 'animate-spin' : ''}`}
                          />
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
                      Facebook Page (incl. linked Instagram)
                    </label>
                    <select
                      value={pageId}
                      onChange={(e) => {
                        const p = pages.find((pg) => pg.id === e.target.value);
                        if (p) {
                          setPageId(p.id);
                          setPageName(
                            p.instagramUsername
                              ? `${p.name} (IG: @${p.instagramUsername})`
                              : p.name
                          );
                          if (p.access_token) setAccessToken(p.access_token);
                          void handleLoadForms(p.id, p.access_token);
                        }
                      }}
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
                    >
                      {pages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.instagramUsername ? ` · IG @${p.instagramUsername}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Lead Ad Form (FB &amp; IG)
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
          ) : (
            /* Zero-Meta-App Instant Webhook Mode (Pabbly / Make / Zapier) */
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Webhook className="h-4 w-4 text-emerald-600" />
                  Zero-Meta-App Setup (Works with Pabbly Connect, Make &amp; Zapier — Just Like Zoho)
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  <strong>1.</strong> Name your Facebook/Instagram campaign below and click <strong>Save &amp; Generate Webhook URL</strong>.{' '}
                  <strong>2.</strong> In Pabbly Connect / Make / Zapier, connect <strong>Facebook Lead Ads</strong> (1-click login, pick your Page &amp; FB/IG Form) and set the Action to <strong>Webhook POST (JSON)</strong> using the generated URL.{' '}
                  <strong>3.</strong> Click <strong>Capture Fields</strong> to auto-map every question — leads arrive in CRM 24/7 instantly!
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Lead Form / Campaign Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. RGP Solar 3kW FB & IG Lead Form"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="h-9 w-full rounded-xl border border-emerald-200 bg-white px-3 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Optional Form Slug / ID
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if left blank"
                    value={formId}
                    onChange={(e) => setFormId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-emerald-200 bg-white px-3 text-xs text-slate-800"
                  />
                </div>
              </div>

              {(editingId || lastSavedId) && (
                <div className="rounded-xl border border-emerald-200 bg-white p-2.5 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">
                    Your Instant FB &amp; IG Webhook URL (POST JSON)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={getIngestWebhookUrl(editingId || lastSavedId)}
                      className="h-8 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-[11px] text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'ingest_top',
                          getIngestWebhookUrl(editingId || lastSavedId)
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedField === 'ingest_top' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Field Mapping */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Field Mapping (Facebook / Instagram Form → Solar CRM)
              </h4>
              <span className="text-[11px] text-slate-500">
                Unmapped answers are automatically saved in Lead Notes
              </span>
            </div>

            {capturedSample && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-[11px] text-indigo-900">
                <strong>Latest Live Submission ({capturedSample.platform}):</strong>{' '}
                {capturedSample.fields
                  .slice(0, 5)
                  .map((f) => `${f.key}="${f.sampleValue}"`)
                  .join(' · ')}
              </div>
            )}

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
                    className="h-8 min-w-[210px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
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
                placeholder="FB / IG field key (e.g. monthly_eb_bill)"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                className="h-8 min-w-[150px] flex-1 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <input
                type="text"
                placeholder="Question label"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                className="h-8 min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <select
                value={customCrmField}
                onChange={(e) =>
                  setCustomCrmField(e.target.value as CrmLeadFieldKey)
                }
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
                24/7 Instant Auto-Sync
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
                : connectMode === 'webhook'
                ? 'Save & Generate Instant Webhook URL'
                : 'Save, Subscribe Page & Connect FB/IG Form'}
            </button>
          )}
        </div>

        {/* Right: Connected Forms & Native Meta Webhook Details */}
        <div className="lg:col-span-5 space-y-4">
          {/* Connected Forms */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Connected FB &amp; IG Lead Forms ({integrations.length})
            </h3>

            {integrations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No Facebook / Instagram Lead Forms connected yet. Configure and save a form on the left.
              </div>
            ) : (
              <div className="space-y-3">
                {integrations.map((intg) => {
                  const ingestUrl = getIngestWebhookUrl(intg.id);
                  const isWebhookOnly = intg.pageId === 'webhook';
                  return (
                    <div
                      key={intg.id}
                      className="rounded-xl border border-slate-200 p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {intg.formName}
                            </span>
                            {intg.autoSyncEnabled && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                24/7 Live
                              </span>
                            )}
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              {isWebhookOnly ? 'Instant Webhook' : 'Direct Meta API'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {intg.pageName}
                            {!isWebhookOnly ? ` · Form ID: ${intg.formId}` : ''}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Synced leads: {intg.syncedLeadIds?.length || 0}
                            {intg.lastSyncedAt
                              ? ` · Last sync: ${new Date(
                                  intg.lastSyncedAt
                                ).toLocaleString('en-IN')}`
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

                      {/* Per-Form Instant Webhook URL (for Pabbly / Make / Zapier / Custom) */}
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                        <div className="text-[10px] font-semibold uppercase text-slate-500">
                          Instant Lead Webhook URL (FB &amp; IG POST JSON)
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            readOnly
                            value={ingestUrl}
                            className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 font-mono text-[10px] text-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() => copyText(`wh_${intg.id}`, ingestUrl)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedField === `wh_${intg.id}` ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isWebhookOnly && (
                          <button
                            type="button"
                            disabled={busy === `sync_${intg.id}`}
                            onClick={() => handleSyncNow(intg)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${
                                busy === `sync_${intg.id}` ? 'animate-spin' : ''
                              }`}
                            />
                            Sync Now
                          </button>
                        )}
                        {!isWebhookOnly && intg.pageId !== 'manual' && (
                          <button
                            type="button"
                            disabled={busy === `sub_${intg.id}`}
                            onClick={async () => {
                              setBusy(`sub_${intg.id}`);
                              setErrorMsg('');
                              setStatusMsg('');
                              const r = await handleSubscribePage(
                                intg.pageId,
                                intg.accessToken
                              );
                              if (r.ok) setStatusMsg(r.message);
                              else setErrorMsg(r.message);
                              setBusy(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                          >
                            <Radio className="h-3 w-3" />
                            Subscribe Page
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy === `sample_${intg.id}`}
                          onClick={() => handleCaptureWebhookSample(intg.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          <Sparkles className="h-3 w-3" />
                          Capture Fields
                        </button>
                        <button
                          type="button"
                          disabled={busy === `test_fb_${intg.id}`}
                          onClick={() => handleTestLiveWebhook(intg, 'fb')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Facebook className="h-3 w-3 text-blue-600" />
                          Test FB
                        </button>
                        <button
                          type="button"
                          disabled={busy === `test_ig_${intg.id}`}
                          onClick={() => handleTestLiveWebhook(intg, 'ig')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Instagram className="h-3 w-3 text-pink-600" />
                          Test IG
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(intg.id);
                            setConnectMode(isWebhookOnly ? 'webhook' : 'direct');
                            setPageId(intg.pageId);
                            setPageName(intg.pageName);
                            setFormId(intg.formId);
                            setFormName(intg.formName);
                            setAccessToken(intg.accessToken || '');
                            setVerifyToken(intg.verifyToken);
                            setDefaultStageId(intg.defaultStageId);
                            setDefaultPriority(intg.defaultPriority);
                            setAutoSyncEnabled(intg.autoSyncEnabled);
                            setFieldMappings(
                              intg.fieldMappings?.length
                                ? intg.fieldMappings
                                : DEFAULT_META_FIELDS
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Edit Mapping
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Native Meta App Dashboard Webhook Setup */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Webhook className="h-4 w-4 text-blue-600" />
              Meta App Dashboard Webhook (Direct API Mode)
            </h3>
            <p className="text-[11px] text-slate-600">
              If using <strong>Direct Meta API</strong>, paste this Callback URL &amp; Verify Token in Meta App → <strong>Webhooks → Page → leadgen</strong>. It receives both <strong>Facebook</strong> &amp; <strong>Instagram</strong> Instant Form leads 24/7 even when the CRM is closed:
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
        </div>
      </div>
    </div>
  );
}
