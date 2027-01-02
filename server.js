import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

// Load Firebase project & database ID for 24/7 server-side Firestore ingestion
let firebaseAppletConfig = {
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'graceful-baton-r4flp',
  firestoreDatabaseId: process.env.FIRESTORE_DATABASE_ID || 'solar-crm-db',
};
try {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (parsed.projectId) firebaseAppletConfig.projectId = parsed.projectId;
    if (parsed.firestoreDatabaseId) {
      firebaseAppletConfig.firestoreDatabaseId = parsed.firestoreDatabaseId;
    }
  }
} catch (err) {
  console.warn('[server] Could not read firebase-applet-config.json:', err.message);
}

// Runtime store for webhook verification, fallback queue, & live sample capture
const metaRuntimeConfig = {
  verifyToken:
    process.env.META_WEBHOOK_VERIFY_TOKEN || 'rgp_solar_meta_verify',
  tokensByFormId: new Map(),
  tokensByPageId: new Map(),
};
const pendingWebhookLeads = [];
const capturedWebhookSamples = new Map(); // integrationId -> { receivedAt, platform, fields: [{ key, label, sampleValue }], raw }

// ---- Zero-dependency GCP Metadata Server -> Firestore REST client ----
let cachedGcpToken = { token: '', expiresAt: 0 };

async function getGcpAccessToken() {
  if (cachedGcpToken.token && Date.now() < cachedGcpToken.expiresAt - 60_000) {
    return cachedGcpToken.token;
  }
  try {
    const resp = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(2500) }
    );
    if (!resp.ok) return '';
    const json = await resp.json();
    if (json?.access_token) {
      cachedGcpToken = {
        token: json.access_token,
        expiresAt: Date.now() + (Number(json.expires_in) || 3000) * 1000,
      };
      return cachedGcpToken.token;
    }
  } catch {
    // Not running on GCP / Cloud Run metadata server
  }
  return '';
}

function fsBaseUrl() {
  const { projectId, firestoreDatabaseId } = firebaseAppletConfig;
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents`;
}

function fromFsValue(v) {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    return (v.arrayValue?.values || []).map(fromFsValue);
  }
  if ('mapValue' in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue?.fields || {})) {
      out[k] = fromFsValue(val);
    }
    return out;
  }
  return undefined;
}

function toFsValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFsValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFsValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function docFromFs(docObj) {
  const id = String(docObj?.name || '').split('/').pop() || '';
  const data = { id };
  for (const [k, v] of Object.entries(docObj?.fields || {})) {
    data[k] = fromFsValue(v);
  }
  return data;
}

async function fsListMetaIntegrations() {
  const token = await getGcpAccessToken();
  if (!token) return [];
  try {
    const resp = await fetch(`${fsBaseUrl()}/meta_integrations?pageSize=100`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return [];
    const json = await resp.json();
    return (json.documents || []).map(docFromFs);
  } catch (err) {
    console.warn('[firestore] list meta_integrations failed:', err.message);
    return [];
  }
}

async function fsGetMetaIntegration(integrationId) {
  const token = await getGcpAccessToken();
  if (!token || !integrationId) return null;
  try {
    const resp = await fetch(
      `${fsBaseUrl()}/meta_integrations/${encodeURIComponent(integrationId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!resp.ok) return null;
    const json = await resp.json();
    return docFromFs(json);
  } catch (err) {
    console.warn('[firestore] get meta_integration failed:', err.message);
    return null;
  }
}

async function fsCreateLeadDoc(leadPayload) {
  const token = await getGcpAccessToken();
  if (!token) return null;
  const fields = {};
  for (const [k, v] of Object.entries(leadPayload)) {
    if (v !== undefined && v !== null) {
      fields[k] = toFsValue(v);
    }
  }
  const resp = await fetch(`${fsBaseUrl()}/leads`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  const json = await resp.json();
  if (!resp.ok) {
    throw new Error(json?.error?.message || `Firestore lead create failed (${resp.status})`);
  }
  return String(json.name || '').split('/').pop() || 'created';
}

async function fsPatchIntegrationSync(integrationId, syncedLeadIds, lastSyncedAt) {
  const token = await getGcpAccessToken();
  if (!token || !integrationId) return;
  const now = lastSyncedAt || new Date().toISOString();
  const params =
    'updateMask.fieldPaths=syncedLeadIds&updateMask.fieldPaths=lastSyncedAt&updateMask.fieldPaths=updatedAt';
  const fields = {
    syncedLeadIds: toFsValue(syncedLeadIds.slice(-500)),
    lastSyncedAt: toFsValue(now),
    updatedAt: toFsValue(now),
  };
  await fetch(
    `${fsBaseUrl()}/meta_integrations/${encodeURIComponent(integrationId)}?${params}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    }
  ).catch((err) => console.warn('[firestore] patch integration failed:', err.message));
}

function detectLeadSource(platformRaw) {
  const p = String(platformRaw || '').toLowerCase();
  if (p === 'ig' || p.includes('insta')) return 'Instagram Lead Ad';
  return 'Facebook Lead Ad';
}

function flattenPayloadToFieldData(body) {
  if (Array.isArray(body?.field_data)) {
    return body.field_data
      .filter((it) => it && it.name)
      .map((it) => ({
        name: String(it.name),
        values: Array.isArray(it.values)
          ? it.values.map((v) => String(v ?? ''))
          : [String(it.value ?? '')],
      }));
  }
  const ignoreMetaKeys = new Set([
    'id',
    'lead_id',
    'leadgen_id',
    'form_id',
    'formId',
    'page_id',
    'pageId',
    'created_time',
    'createdTime',
    'platform',
    'ad_name',
    'campaign_name',
    'adset_name',
    'secret',
    'verify_token',
  ]);
  const out = [];
  const walk = (obj, prefix = '') => {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj)) {
      if (!prefix && ignoreMetaKeys.has(k)) continue;
      const fullKey = prefix ? `${prefix}_${k}` : k;
      if (v === null || v === undefined || v === '') continue;
      if (Array.isArray(v)) {
        const vals = v
          .map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x)))
          .filter(Boolean);
        if (vals.length > 0) out.push({ name: fullKey, values: vals });
      } else if (typeof v === 'object') {
        walk(v, fullKey);
      } else {
        out.push({ name: fullKey, values: [String(v)] });
      }
    }
  };
  walk(body);
  return out;
}

function mapRawLeadForFirestore(rawLead, integration) {
  const now = new Date().toISOString();
  const valuesMap = new Map();
  for (const item of rawLead.field_data || []) {
    if (item?.name) {
      valuesMap.set(
        String(item.name).toLowerCase(),
        (item.values || []).join(', ').trim()
      );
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
  let avgMonthlyBillInr;
  let proposedCapacityKw;

  const leadSource = detectLeadSource(rawLead.platform);
  const noteParts = [
    `${leadSource} Form: ${integration.formName || integration.formId} (ID: ${rawLead.id})`,
  ];
  if (rawLead.campaign_name) noteParts.push(`Campaign: ${rawLead.campaign_name}`);
  if (rawLead.ad_name) noteParts.push(`Ad: ${rawLead.ad_name}`);

  const mappedKeys = new Set();
  for (const m of integration.fieldMappings || []) {
    const keyLower = String(m.metaFieldKey || '').toLowerCase();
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

  for (const item of rawLead.field_data || []) {
    if (!item?.name) continue;
    const keyLower = String(item.name).toLowerCase();
    const val = (item.values || []).join(', ').trim();
    if (!mappedKeys.has(keyLower) && val) {
      noteParts.push(`${item.name}: ${val}`);
    }
  }

  const fallbackPhone =
    contactPhone ||
    valuesMap.get('phone_number') ||
    valuesMap.get('phone') ||
    valuesMap.get('mobile') ||
    'N/A';
  const fallbackName =
    contactName ||
    valuesMap.get('full_name') ||
    valuesMap.get('name') ||
    valuesMap.get('first_name') ||
    (leadSource === 'Instagram Lead Ad' ? 'Instagram Lead' : 'Facebook Lead');

  const leadDoc = {
    ownerId: String(integration.ownerId || '').slice(0, 128),
    contactName: String(fallbackName).trim().slice(0, 120) || 'Meta Lead',
    contactPhone: String(fallbackPhone).trim().slice(0, 20) || 'N/A',
    stageId: String(integration.defaultStageId || 'default-stage').slice(0, 128),
    priority: ['Hot', 'Warm', 'Cold'].includes(integration.defaultPriority)
      ? integration.defaultPriority
      : 'Hot',
    leadSource,
    notes: noteParts.join('\n').slice(0, 3000),
    createdAt: now,
    updatedAt: now,
  };

  const cleanWa = (whatsappNumber || (fallbackPhone !== 'N/A' ? fallbackPhone : '')).trim().slice(0, 20);
  if (cleanWa) leadDoc.whatsappNumber = cleanWa;
  if (email.trim()) leadDoc.email = email.trim().slice(0, 160);
  if (address.trim()) leadDoc.address = address.trim().slice(0, 300);
  if (locality.trim()) leadDoc.locality = locality.trim().slice(0, 100);
  if (city.trim()) leadDoc.city = city.trim().slice(0, 80);
  if (district.trim()) leadDoc.district = district.trim().slice(0, 80);
  if (state.trim()) leadDoc.state = state.trim().slice(0, 80);
  if (pincode.trim()) leadDoc.pincode = pincode.trim().slice(0, 10);
  if (discomName.trim()) leadDoc.discomName = discomName.trim().slice(0, 120);
  if (systemType.trim()) {
    const st = systemType.toLowerCase();
    if (st.includes('hybrid')) leadDoc.systemType = 'Hybrid';
    else if (st.includes('off')) leadDoc.systemType = 'Off-Grid';
    else if (st.includes('on')) leadDoc.systemType = 'On-Grid';
  }
  if (roofType.trim()) leadDoc.roofType = roofType.trim().slice(0, 60);
  if (avgMonthlyBillInr !== undefined) leadDoc.avgMonthlyBillInr = avgMonthlyBillInr;
  if (proposedCapacityKw !== undefined) leadDoc.proposedCapacityKw = proposedCapacityKw;

  return leadDoc;
}

async function ingestRawLeadToFirestore(integration, rawLead) {
  if (!integration?.id || !integration?.ownerId) return null;
  const existingIds = Array.isArray(integration.syncedLeadIds)
    ? integration.syncedLeadIds
    : [];
  if (rawLead.id && existingIds.includes(String(rawLead.id))) {
    return { duplicate: true };
  }
  const leadPayload = mapRawLeadForFirestore(rawLead, integration);
  const createdLeadId = await fsCreateLeadDoc(leadPayload);
  if (createdLeadId) {
    const nextSynced = rawLead.id
      ? [...existingIds, String(rawLead.id)].slice(-500)
      : existingIds;
    await fsPatchIntegrationSync(integration.id, nextSynced, leadPayload.createdAt);
    return { leadId: createdLeadId, leadSource: leadPayload.leadSource, mapped: leadPayload };
  }
  return null;
}

function resolveToken(explicitToken, formId, pageId) {
  if (explicitToken && String(explicitToken).trim()) {
    return String(explicitToken).trim();
  }
  if (formId && metaRuntimeConfig.tokensByFormId.has(formId)) {
    return metaRuntimeConfig.tokensByFormId.get(formId);
  }
  if (pageId && metaRuntimeConfig.tokensByPageId.has(pageId)) {
    return metaRuntimeConfig.tokensByPageId.get(pageId);
  }
  return (
    process.env.META_ADS_ACCESS_TOKEN ||
    process.env.META_ADS_MANAGEMENT_TOKEN ||
    ''
  );
}

async function fetchGraph(urlPath, token, options = {}) {
  const sep = urlPath.includes('?') ? '&' : '?';
  const url = `${GRAPH_BASE}${urlPath}${sep}access_token=${encodeURIComponent(token)}`;
  const resp = await fetch(url, options);
  const json = await resp.json();
  if (!resp.ok || json.error) {
    const msg = json?.error?.message || `Meta Graph API error (${resp.status})`;
    throw new Error(msg);
  }
  return json;
}

app.get('/api/health', async (_req, res) => {
  const gcpToken = await getGcpAccessToken();
  res.json({
    ok: true,
    metaAppId: process.env.META_APP_ID || '',
    hasEnvMetaToken: Boolean(
      process.env.META_ADS_ACCESS_TOKEN || process.env.META_ADS_MANAGEMENT_TOKEN
    ),
    serverFirestoreReady: Boolean(gcpToken),
  });
});

// Register active form/page tokens & verify token from frontend
app.post('/api/meta/config', (req, res) => {
  const { verifyToken, formId, pageId, accessToken } = req.body || {};
  if (verifyToken && String(verifyToken).trim()) {
    metaRuntimeConfig.verifyToken = String(verifyToken).trim();
  }
  if (formId && accessToken && String(accessToken).trim()) {
    metaRuntimeConfig.tokensByFormId.set(
      String(formId),
      String(accessToken).trim()
    );
  }
  if (pageId && accessToken && String(accessToken).trim()) {
    metaRuntimeConfig.tokensByPageId.set(
      String(pageId),
      String(accessToken).trim()
    );
  }
  res.json({ ok: true });
});

// Subscribe Facebook Page (covers both Facebook & linked Instagram Lead Ads) to leadgen webhooks
app.post('/api/meta/subscribe-page', async (req, res) => {
  try {
    const { pageId, accessToken } = req.body || {};
    if (!pageId || pageId === 'manual' || pageId === 'webhook') {
      return res.status(400).json({ error: 'Valid Facebook Page ID is required to subscribe.' });
    }
    const token = resolveToken(accessToken, undefined, pageId);
    if (!token) {
      return res.status(400).json({ error: 'Page Access Token is required to subscribe.' });
    }
    const subResp = await fetchGraph(
      `/${encodeURIComponent(pageId)}/subscribed_apps?subscribed_fields=leadgen`,
      token,
      { method: 'POST' }
    );
    let subscribedApps = [];
    try {
      const check = await fetchGraph(`/${encodeURIComponent(pageId)}/subscribed_apps`, token);
      subscribedApps = check.data || [];
    } catch {
      // Optional check
    }
    res.json({
      ok: Boolean(subResp?.success ?? true),
      subscribedApps,
    });
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : 'Could not subscribe Page to leadgen webhooks',
    });
  }
});

// Meta Lead Ads Webhook Verification (checks runtime token + env + all Firestore meta_integrations)
app.get('/api/meta/webhook', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = req.query['hub.challenge'];

  if (mode !== 'subscribe' || !token) {
    return res.status(403).json({ error: 'Invalid webhook verification request' });
  }

  if (
    token === metaRuntimeConfig.verifyToken ||
    token === (process.env.META_WEBHOOK_VERIFY_TOKEN || 'rgp_solar_meta_verify')
  ) {
    return res.status(200).send(String(challenge || ''));
  }

  // Also check verifyToken saved in Firestore (survives Cloud Run restarts)
  const integrations = await fsListMetaIntegrations();
  if (integrations.some((i) => i.verifyToken === token)) {
    return res.status(200).send(String(challenge || ''));
  }

  return res.status(403).json({ error: 'Invalid verify token' });
});

// Meta Lead Ads Webhook Receiver (instant 24/7 FB & IG leadgen events)
app.post('/api/meta/webhook', async (req, res) => {
  const appSecret = process.env.META_APP_SECRET;
  if (appSecret && req.rawBody && req.headers['x-hub-signature-256']) {
    const sig = req.headers['x-hub-signature-256'];
    const expected =
      'sha256=' +
      crypto.createHmac('sha256', appSecret).update(req.rawBody).digest('hex');
    if (sig !== expected) {
      return res.status(403).json({ error: 'Invalid webhook signature' });
    }
  }

  const body = req.body || {};
  const entries = Array.isArray(body.entry) ? body.entry : [];
  let savedIntegrations = null;

  for (const entry of entries) {
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const ch of changes) {
      if (ch.field !== 'leadgen' || !ch.value) continue;
      const { leadgen_id, form_id, page_id, created_time } = ch.value;
      if (!leadgen_id) continue;

      if (savedIntegrations === null) {
        savedIntegrations = await fsListMetaIntegrations();
      }

      const matchingIntegrations = savedIntegrations.filter(
        (intg) =>
          (form_id && intg.formId === String(form_id)) ||
          (page_id && intg.pageId === String(page_id) && intg.formId === '*')
      );

      let fieldData = Array.isArray(ch.value.field_data)
        ? ch.value.field_data
        : null;
      let platform = ch.value.platform || '';
      let adName = ch.value.ad_name || '';
      let campaignName = ch.value.campaign_name || '';

      if (!fieldData) {
        const dbToken = matchingIntegrations.find((i) => i.accessToken)?.accessToken;
        const token = resolveToken(dbToken, form_id, page_id);
        if (token) {
          try {
            const leadJson = await fetchGraph(
              `/${encodeURIComponent(
                leadgen_id
              )}?fields=id,created_time,field_data,platform,ad_name,campaign_name,form_id`,
              token
            );
            if (Array.isArray(leadJson.field_data)) {
              fieldData = leadJson.field_data;
            }
            if (leadJson.platform) platform = leadJson.platform;
            if (leadJson.ad_name) adName = leadJson.ad_name;
            if (leadJson.campaign_name) campaignName = leadJson.campaign_name;
          } catch (err) {
            console.warn('Could not hydrate webhook lead:', err.message);
          }
        }
      }

      const rawLead = {
        id: String(leadgen_id),
        formId: form_id ? String(form_id) : '',
        pageId: page_id ? String(page_id) : '',
        platform,
        ad_name: adName,
        campaign_name: campaignName,
        createdTime: created_time
          ? new Date(Number(created_time) * 1000).toISOString()
          : new Date().toISOString(),
        field_data: fieldData || [],
      };

      let persistedToFirestore = false;
      for (const intg of matchingIntegrations) {
        // Capture latest sample fields for UI mapping preview
        if (rawLead.field_data.length > 0) {
          capturedWebhookSamples.set(intg.id, {
            receivedAt: new Date().toISOString(),
            platform: detectLeadSource(platform),
            fields: rawLead.field_data.map((f) => ({
              key: f.name,
              label: f.name.replace(/_/g, ' '),
              sampleValue: (f.values || []).join(', '),
            })),
          });
        }
        try {
          const result = await ingestRawLeadToFirestore(intg, rawLead);
          if (result) persistedToFirestore = true;
        } catch (err) {
          console.error('[meta-webhook] Direct Firestore write failed:', err.message);
        }
      }

      // Queue in memory as fallback if no Firestore write happened
      if (
        !persistedToFirestore &&
        !pendingWebhookLeads.some((l) => l.id === rawLead.id)
      ) {
        pendingWebhookLeads.push(rawLead);
      }
    }
  }

  res.status(200).json({ received: true });
});

// Universal Instant Webhook per Integration (Works with Pabbly Connect, Make, Zapier, LeadSync, or custom FB/IG webhooks — ZERO Meta App setup required!)
app.post('/api/meta/webhook/ingest/:integrationId', async (req, res) => {
  try {
    const { integrationId } = req.params;
    const body = req.body || {};
    const fieldData = flattenPayloadToFieldData(body);
    const platform =
      body.platform ||
      body.source ||
      body.lead_source ||
      req.query.platform ||
      'fb';
    const leadId = String(
      body.leadgen_id ||
        body.lead_id ||
        body.id ||
        `wh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    );

    // Always capture sample fields so the CRM Field Mapper can auto-detect them
    capturedWebhookSamples.set(integrationId, {
      receivedAt: new Date().toISOString(),
      platform: detectLeadSource(platform),
      fields: fieldData.map((f) => ({
        key: f.name,
        label: f.name.replace(/_/g, ' '),
        sampleValue: (f.values || []).join(', '),
      })),
    });

    const rawLead = {
      id: leadId,
      formId: String(body.form_id || body.formId || integrationId),
      platform: String(platform),
      ad_name: body.ad_name ? String(body.ad_name) : '',
      campaign_name: body.campaign_name ? String(body.campaign_name) : '',
      createdTime: body.created_time
        ? String(body.created_time)
        : new Date().toISOString(),
      field_data: fieldData,
    };

    const integration = await fsGetMetaIntegration(integrationId);
    if (integration) {
      const result = await ingestRawLeadToFirestore(integration, rawLead);
      if (result?.duplicate) {
        return res.status(200).json({ ok: true, duplicate: true, leadId });
      }
      if (result?.leadId) {
        return res.status(200).json({
          ok: true,
          ingested: 'firestore_24x7',
          crmLeadId: result.leadId,
          leadSource: result.leadSource,
          capturedFields: fieldData.length,
        });
      }
    }

    // Fallback to in-memory queue (e.g. local dev without Cloud Run metadata)
    pendingWebhookLeads.push({ ...rawLead, integrationId });
    res.status(200).json({
      ok: true,
      ingested: 'queued',
      leadId,
      capturedFields: fieldData.length,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Webhook ingestion failed',
    });
  }
});

// Get latest captured sample fields for an integration (1-click auto-mapping in UI)
app.get('/api/meta/webhook/sample/:integrationId', (req, res) => {
  const sample = capturedWebhookSamples.get(req.params.integrationId) || null;
  res.json({ sample });
});

app.get('/api/meta/webhook/events', (_req, res) => {
  res.json({ leads: pendingWebhookLeads });
});

app.post('/api/meta/webhook/ack', (req, res) => {
  const ids = new Set(Array.isArray(req.body?.ids) ? req.body.ids : []);
  for (let i = pendingWebhookLeads.length - 1; i >= 0; i--) {
    if (ids.has(pendingWebhookLeads[i].id)) {
      pendingWebhookLeads.splice(i, 1);
    }
  }
  res.json({ ok: true, remaining: pendingWebhookLeads.length });
});

// List Facebook Pages + linked Instagram Business accounts accessible by token
app.post('/api/meta/pages', async (req, res) => {
  try {
    const token = resolveToken(req.body?.accessToken);
    if (!token) {
      return res.status(400).json({
        error: 'Provide a Facebook Page / User Access Token to load Pages.',
      });
    }
    const pageFields = 'id,name,access_token,instagram_business_account{id,username}';
    const mapPage = (p, fallbackTok) => ({
      id: String(p.id),
      name: String(p.name || 'Facebook Page'),
      access_token: p.access_token || fallbackTok,
      instagramUsername: p.instagram_business_account?.username || '',
      instagramId: p.instagram_business_account?.id || '',
    });

    try {
      const json = await fetchGraph(`/me/accounts?fields=${pageFields}`, token);
      if (Array.isArray(json.data) && json.data.length > 0) {
        return res.json({ pages: json.data.map((p) => mapPage(p, token)) });
      }
      // Also try without instagram_business_account in case token lacks instagram_basic
      const basic = await fetchGraph('/me/accounts?fields=id,name,access_token', token);
      return res.json({ pages: (basic.data || []).map((p) => mapPage(p, token)) });
    } catch (accountsErr) {
      // System User tokens use /me/assigned_pages
      try {
        const assigned = await fetchGraph(
          '/me/assigned_pages?fields=id,name,access_token',
          token
        );
        if (Array.isArray(assigned?.data) && assigned.data.length > 0) {
          return res.json({
            pages: assigned.data.map((p) => mapPage(p, token)),
          });
        }
      } catch {
        // Ignore and try Page token fallback
      }

      // Page Access Tokens fail /me/accounts on node type (Page); /me?fields=id,name returns the Page itself
      try {
        const pageSelf = await fetchGraph(
          '/me?fields=id,name,instagram_business_account{id,username}',
          token
        );
        if (pageSelf?.id) {
          return res.json({ pages: [mapPage(pageSelf, token)] });
        }
      } catch {
        try {
          const pageSelfBasic = await fetchGraph('/me?fields=id,name', token);
          if (pageSelfBasic?.id) {
            return res.json({ pages: [mapPage(pageSelfBasic, token)] });
          }
        } catch {
          // Re-throw original error below
        }
      }
      throw accountsErr;
    }
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Meta Pages',
    });
  }
});

// List Lead Ad Forms (both Facebook & Instagram Instant Forms belong to the Page)
app.post('/api/meta/forms', async (req, res) => {
  try {
    const { pageId, accessToken } = req.body || {};
    if (!pageId) {
      return res.status(400).json({ error: 'pageId is required' });
    }
    const token = resolveToken(accessToken, undefined, pageId);
    if (!token) {
      return res.status(400).json({ error: 'Access token is required' });
    }
    const json = await fetchGraph(
      `/${encodeURIComponent(pageId)}/leadgen_forms?fields=id,name,status,leads_count,questions&limit=50`,
      token
    );
    res.json({ forms: json.data || [] });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Lead Forms',
    });
  }
});

// Fetch questions/fields of a specific Lead Ad Form
app.post('/api/meta/form-fields', async (req, res) => {
  try {
    const { formId, accessToken } = req.body || {};
    if (!formId) {
      return res.status(400).json({ error: 'formId is required' });
    }
    const token = resolveToken(accessToken, formId);
    if (!token) {
      return res.status(400).json({ error: 'Access token is required' });
    }
    const json = await fetchGraph(
      `/${encodeURIComponent(formId)}?fields=id,name,questions`,
      token
    );
    res.json({ form: json });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Form Fields',
    });
  }
});

// Fetch submitted leads from a Lead Ad Form (includes platform=fb|ig, ad_name, campaign_name)
app.post('/api/meta/leads', async (req, res) => {
  try {
    const { formId, accessToken, limit = 25 } = req.body || {};
    if (!formId) {
      return res.status(400).json({ error: 'formId is required' });
    }
    const token = resolveToken(accessToken, formId);
    if (!token) {
      return res.status(400).json({ error: 'Access token is required' });
    }
    const clampedLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    try {
      const json = await fetchGraph(
        `/${encodeURIComponent(
          formId
        )}/leads?fields=id,created_time,field_data,platform,ad_name,campaign_name,form_id&limit=${clampedLimit}`,
        token
      );
      return res.json({ leads: json.data || [] });
    } catch {
      // Fallback without ad_name/campaign_name if token lacks ads_read
      const json = await fetchGraph(
        `/${encodeURIComponent(
          formId
        )}/leads?fields=id,created_time,field_data,platform&limit=${clampedLimit}`,
        token
      );
      return res.json({ leads: json.data || [] });
    }
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Form Leads',
    });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(
  express.static(distDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  })
);

app.get('/{*splat}', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Solar CRM listening at http://localhost:${port}`);
});
