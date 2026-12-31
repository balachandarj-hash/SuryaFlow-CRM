import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

// Runtime store for webhook verification & instant lead hydration
const metaRuntimeConfig = {
  verifyToken:
    process.env.META_WEBHOOK_VERIFY_TOKEN || 'rgp_solar_meta_verify',
  tokensByFormId: new Map(),
  tokensByPageId: new Map(),
};
const pendingWebhookLeads = [];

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

async function fetchGraph(urlPath, token) {
  const sep = urlPath.includes('?') ? '&' : '?';
  const url = `${GRAPH_BASE}${urlPath}${sep}access_token=${encodeURIComponent(token)}`;
  const resp = await fetch(url);
  const json = await resp.json();
  if (!resp.ok || json.error) {
    const msg = json?.error?.message || `Meta Graph API error (${resp.status})`;
    throw new Error(msg);
  }
  return json;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    metaAppId: process.env.META_APP_ID || '',
    hasEnvMetaToken: Boolean(
      process.env.META_ADS_ACCESS_TOKEN || process.env.META_ADS_MANAGEMENT_TOKEN
    ),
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

// Meta Lead Ads Webhook Verification
app.get('/api/meta/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === metaRuntimeConfig.verifyToken) {
    return res.status(200).send(String(challenge || ''));
  }
  return res.status(403).json({ error: 'Invalid verify token' });
});

// Meta Lead Ads Webhook Receiver (instant leadgen events)
app.post('/api/meta/webhook', async (req, res) => {
  const appSecret = process.env.META_APP_SECRET;
  if (appSecret && req.rawBody) {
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
  for (const entry of entries) {
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const ch of changes) {
      if (ch.field !== 'leadgen' || !ch.value) continue;
      const { leadgen_id, form_id, page_id, created_time } = ch.value;
      if (!leadgen_id) continue;

      let fieldData = Array.isArray(ch.value.field_data)
        ? ch.value.field_data
        : null;
      if (!fieldData) {
        const token = resolveToken(undefined, form_id, page_id);
        if (token) {
          try {
            const leadJson = await fetchGraph(
              `/${encodeURIComponent(leadgen_id)}?fields=id,created_time,field_data`,
              token
            );
            if (Array.isArray(leadJson.field_data)) {
              fieldData = leadJson.field_data;
            }
          } catch (err) {
            console.warn('Could not hydrate webhook lead:', err.message);
          }
        }
      }

      if (!pendingWebhookLeads.some((l) => l.id === String(leadgen_id))) {
        pendingWebhookLeads.push({
          id: String(leadgen_id),
          formId: form_id ? String(form_id) : '',
          pageId: page_id ? String(page_id) : '',
          createdTime: created_time
            ? new Date(Number(created_time) * 1000).toISOString()
            : new Date().toISOString(),
          field_data: fieldData || [],
        });
      }
    }
  }

  res.status(200).json({ received: true });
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

// List Facebook Pages accessible by token
app.post('/api/meta/pages', async (req, res) => {
  try {
    const token = resolveToken(req.body?.accessToken);
    if (!token) {
      return res.status(400).json({
        error:
          'Provide a Facebook Page / User Access Token to load Pages.',
      });
    }
    try {
      const json = await fetchGraph(
        '/me/accounts?fields=id,name,access_token',
        token
      );
      return res.json({ pages: json.data || [] });
    } catch (accountsErr) {
      // System User tokens use /me/assigned_pages instead of /me/accounts
      try {
        const assigned = await fetchGraph(
          '/me/assigned_pages?fields=id,name,access_token',
          token
        );
        if (Array.isArray(assigned?.data) && assigned.data.length > 0) {
          return res.json({
            pages: assigned.data.map((p) => ({
              id: String(p.id),
              name: String(p.name || 'Facebook Page'),
              access_token: p.access_token || token,
            })),
          });
        }
      } catch {
        // Ignore and try Page token fallback
      }

      // Page Access Tokens fail /me/accounts on node type (Page); /me?fields=id,name returns the Page itself
      try {
        const pageSelf = await fetchGraph('/me?fields=id,name', token);
        if (pageSelf?.id) {
          return res.json({
            pages: [
              {
                id: String(pageSelf.id),
                name: String(pageSelf.name || 'Facebook Page'),
                access_token: token,
              },
            ],
          });
        }
      } catch {
        // Re-throw original error below
      }
      throw accountsErr;
    }
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Meta Pages',
    });
  }
});

// List Lead Ad Forms for a Page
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
      `/${encodeURIComponent(pageId)}/leadgen_forms?fields=id,name,status,leads_count,questions`,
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

// Fetch submitted leads from a Lead Ad Form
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
    const json = await fetchGraph(
      `/${encodeURIComponent(formId)}/leads?fields=id,created_time,field_data&limit=${Math.min(
        100,
        Math.max(1, Number(limit) || 25)
      )}`,
      token
    );
    res.json({ leads: json.data || [] });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Form Leads',
    });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Solar CRM listening at http://localhost:${port}`);
});
