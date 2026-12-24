import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read Firebase projectId strictly for verifyIdToken (requires no IAM / works on any project)
let firebaseProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
if (!firebaseProjectId) {
  try {
    const candidatePaths = [
      path.resolve(__dirname, 'firebase-applet-config.json'),
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
    ];
    for (const cfgPath of candidatePaths) {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
        if (parsed.projectId) {
          firebaseProjectId = parsed.projectId;
          break;
        }
      }
    }
  } catch (err) {
    console.error('Could not read firebase-applet-config.json:', err);
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

interface AuthenticatedRequest extends Request {
  decodedToken?: DecodedIdToken;
}

const requireFirebaseAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase authentication verifier is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty Authorization Bearer token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    req.decodedToken = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

const isSafeHttpsWebhookUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host === 'metadata.google.internal' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

const maskEmail = (email: string): string => {
  const [user, domain] = email.split('@');
  if (!user || !domain) return '';
  const visible = user.slice(0, 2);
  return `${visible}***@${domain}`;
};

// In-memory duplicate suppression for rapid repeated emergency API calls
const seenAlertIds = new Map<string, number>();
const recentPatientAlerts = new Map<string, number>();
const ALERT_COOLDOWN_MS = 60_000;

const pruneReplayCaches = () => {
  const cutoff = Date.now() - 10 * 60_000;
  for (const [k, ts] of seenAlertIds.entries()) {
    if (ts < cutoff) seenAlertIds.delete(k);
  }
  for (const [k, ts] of recentPatientAlerts.entries()) {
    if (ts < cutoff) recentPatientAlerts.delete(k);
  }
};

const emergencyAlertSchema = z.object({
  alertId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  patientId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  patientName: z.string().trim().min(1).max(120),
  patientPhone: z.string().trim().max(30),
  patientEmail: z.string().trim().max(160),
  bloodGroup: z.string().trim().max(15),
  existingConditions: z.string().trim().max(1000),
  currentProblem: z.string().trim().max(1000),
  emergencyContactName: z.string().trim().max(120),
  emergencyContactPhone: z.string().trim().max(30),
  emergencyType: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(1000),
  locationSource: z.enum(['gps', 'manual']),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  locationAccuracyM: z.number().min(0).max(50000).nullable(),
  manualLocation: z.string().trim().max(400),
  triggeredAtIso: z.string().trim().min(1).max(40),
});

const emergencyStatusSchema = z.object({
  alertId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  patientId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  status: z.enum(['pending', 'acknowledged', 'in_progress', 'resolved']),
  responderName: z.string().trim().min(1).max(120),
  responderNote: z.string().trim().max(600),
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Baseline HTTP security headers (iframe-compatible for preview & public hosting)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
  next();
});

const OG_IMAGE_PATH = '/src/assets/images/care_connect_og_1798035257647.jpg';

const escapeHtmlAttr = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const resolvePublicOrigin = (req: Request): string => {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // Fall back to request headers below
    }
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.get('host') || '';
  if (!host || !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(host)) {
    return '';
  }
  return `${proto}://${host}`;
};

app.get('/robots.txt', (_req: Request, res: Response) => {
  res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /api/\n');
});

const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(4000),
      })
    )
    .min(1)
    .max(30),
  patientContext: z
    .object({
      age: z.number().min(0).max(130).optional(),
      gender: z.string().max(40).optional(),
      bloodGroup: z.string().max(15).optional(),
      existingConditions: z.string().max(600).optional(),
      currentProblem: z.string().max(600).optional(),
      latestReadings: z.string().max(400).optional(),
    })
    .optional(),
});

const EMERGENCY_REGEX =
  /\b(chest pain|chest tightness|pressure in chest|can'?t breathe|cannot breathe|shortness of breath|difficulty breathing|gasping|stroke|slurred speech|face droop|one side weak|weakness on one side|unconscious|passed out|fainted and won'?t wake|severe bleeding|coughing up blood|vomiting blood|seizure|anaphylaxis|swelling of throat|swollen throat|overdose|poisoning|suicid|kill myself|end my life)\b/i;

const SYSTEM_INSTRUCTION = `You are Care Connect AI Health Assistant, an empathetic, clinically careful healthcare triage companion inside the Care Connect AI platform.

Core Behavior Rules:
1. Never give generic copy-paste answers. Tailor every question and piece of guidance strictly to the exact symptom(s) the patient describes.
2. Follow-up questioning BEFORE concluding:
   - When a patient introduces a new symptom without enough detail (for example: "I have a fever", "I have a headache", "My stomach hurts", "I have a cough", "I feel dizzy"), acknowledge their symptom warmly and ask 3 to 5 concise, numbered, symptom-specific follow-up questions to gather clinical context.
   - Example for fever: ask about duration, cough/cold/sore throat, body aches/chills, measured temperature, and hydration.
   - Example for headache: ask about location (front, temples, one side, back), duration, severity, nausea/light sensitivity/vision changes, and recent sleep/hydration/triggers.
   - Example for stomach pain: ask about exact location (upper/lower/left/right), pain type (sharp, cramping, burning), duration, nausea/vomiting/bowel changes, and relation to meals.
   - Wait for their answers before listing possible causes.
3. Guidance AFTER collecting follow-up answers (or when the patient has already shared thorough details):
   - Brief plain-language summary of what they reported.
   - Possible common reasons to consider (ALWAYS framed as possibilities, NEVER claiming a medical diagnosis).
   - Safe, practical next steps and home care measures (hydration, rest, monitoring vitals inside Health Readings).
   - Warning signs that mean they should seek prompt medical attention.
   - Recommend which type of doctor or specialist to consult if symptoms persist or worsen.
4. Emergency Red Flags:
   - If the patient mentions chest pain/pressure, severe shortness of breath, sudden confusion, slurred speech, one-sided weakness, heavy bleeding, loss of consciousness, severe allergic reaction, or self-harm thoughts, IMMEDIATELY begin with a clear, calm emergency warning advising them to seek emergency medical services (call their local emergency number such as 112 / 911 / 108) or go to the nearest emergency department right away. Do not delay urgent advice with long questionnaires.
5. Safety & Formatting:
   - Keep tone warm, clear, reassuring, and easy to read.
   - Use clean short paragraphs, bullet points, or numbered questions (markdown).
   - Never prescribe specific doses of prescription medications.
   - Remind briefly when concluding guidance that this is informational guidance, not a medical diagnosis.`;

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
    emergencyAuthConfigured: Boolean(adminApp),
  });
});

app.get('/api/emergency/config', requireFirebaseAuth, (_req: AuthenticatedRequest, res: Response) => {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const adminEmail = (process.env.HOSPITAL_ADMIN_EMAIL || '').trim();
  const webhookUrl = (process.env.EMERGENCY_WEBHOOK_URL || '').trim();

  res.json({
    inAppRealtime: true,
    emailConfigured: Boolean(resendKey && adminEmail),
    webhookConfigured: Boolean(webhookUrl && isSafeHttpsWebhookUrl(webhookUrl)),
    adminEmailHint: adminEmail ? maskEmail(adminEmail) : '',
  });
});

app.post('/api/emergency/alert', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  pruneReplayCaches();
  const parsed = emergencyAlertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid emergency alert payload.',
      details: parsed.error.issues.map((i) => i.message).slice(0, 3),
    });
    return;
  }

  const data = parsed.data;
  const callerUid = req.decodedToken?.uid;
  if (!callerUid || callerUid !== data.patientId) {
    res.status(403).json({
      error: 'You can only submit emergency alerts for your own authenticated patient account.',
    });
    return;
  }

  // Validate location requirement
  if (data.locationSource === 'gps' && (data.latitude === null || data.longitude === null)) {
    res.status(400).json({ error: 'GPS coordinates are required when locationSource is gps.' });
    return;
  }
  if (data.locationSource === 'manual' && data.manualLocation.length < 3) {
    res.status(400).json({ error: 'Please provide a manual location description (at least 3 characters).' });
    return;
  }

  // Server-side duplicate suppression
  const now = Date.now();
  if (seenAlertIds.has(data.alertId)) {
    res.status(409).json({ error: 'Duplicate emergency alert ID already processed.' });
    return;
  }
  const lastForPatient = recentPatientAlerts.get(data.patientId);
  if (lastForPatient && now - lastForPatient < ALERT_COOLDOWN_MS) {
    res.status(409).json({
      error: 'An emergency alert was already dispatched moments ago. Please wait before sending another.',
    });
    return;
  }

  seenAlertIds.set(data.alertId, now);
  recentPatientAlerts.set(data.patientId, now);

  const locationSummary =
    data.locationSource === 'gps' && data.latitude !== null && data.longitude !== null
      ? `GPS ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)} (https://www.google.com/maps?q=${data.latitude},${data.longitude})`
      : `Manual: ${data.manualLocation}`;

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const adminEmail = (process.env.HOSPITAL_ADMIN_EMAIL || '').trim();
  const webhookUrl = (process.env.EMERGENCY_WEBHOOK_URL || '').trim();

  const channels: { email: string; webhook: string } = {
    email: 'not_configured',
    webhook: 'not_configured',
  };
  const failures: string[] = [];
  let sentCount = 0;

  if (resendKey && adminEmail) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const emailResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Care Connect AI Alerts <onboarding@resend.dev>',
          to: [adminEmail],
          subject: `[EMERGENCY SOS] ${data.emergencyType} — ${data.patientName}`,
          text: [
            `Emergency Alert ID: ${data.alertId}`,
            `Triggered At: ${data.triggeredAtIso}`,
            `Patient: ${data.patientName} (ID: ${data.patientId})`,
            `Phone: ${data.patientPhone || 'Not provided'}`,
            `Blood Group: ${data.bloodGroup}`,
            `Existing Conditions: ${data.existingConditions || 'None listed'}`,
            `Current Problem: ${data.currentProblem || 'None listed'}`,
            `Emergency Contact: ${data.emergencyContactName || 'N/A'} (${data.emergencyContactPhone || 'N/A'})`,
            `Emergency Type: ${data.emergencyType}`,
            `Notes: ${data.notes || 'None'}`,
            `Location: ${locationSummary}`,
          ].join('\n'),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (emailResp.ok) {
        channels.email = 'sent';
        sentCount += 1;
      } else {
        channels.email = 'failed';
        failures.push(`Email delivery failed (HTTP ${emailResp.status}).`);
      }
    } catch {
      channels.email = 'failed';
      failures.push('Email notification service could not be reached.');
    }
  }

  if (webhookUrl) {
    if (!isSafeHttpsWebhookUrl(webhookUrl)) {
      channels.webhook = 'failed';
      failures.push('Webhook URL rejected (must be a public HTTPS endpoint).');
    } else {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const hookResp = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'emergency_sos_created',
            alertId: data.alertId,
            status: 'pending',
            triggeredAtIso: data.triggeredAtIso,
            patient: {
              id: data.patientId,
              name: data.patientName,
              phone: data.patientPhone,
              bloodGroup: data.bloodGroup,
              existingConditions: data.existingConditions,
            },
            emergencyType: data.emergencyType,
            notes: data.notes,
            location: {
              source: data.locationSource,
              latitude: data.latitude,
              longitude: data.longitude,
              accuracyM: data.locationAccuracyM,
              manualLocation: data.manualLocation,
            },
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (hookResp.ok) {
          channels.webhook = 'sent';
          sentCount += 1;
        } else {
          channels.webhook = 'failed';
          failures.push(`Webhook delivery failed (HTTP ${hookResp.status}).`);
        }
      } catch {
        channels.webhook = 'failed';
        failures.push('Webhook notification endpoint could not be reached.');
      }
    }
  }

  let notificationChannelStatus: 'sent' | 'in_app_only' | 'failed';
  let notificationDetails: string;

  if (sentCount > 0 && failures.length === 0) {
    notificationChannelStatus = 'sent';
    notificationDetails = 'Live in-app alert active and external emergency notification delivered.';
  } else if (failures.length > 0 && sentCount === 0) {
    notificationChannelStatus = 'failed';
    notificationDetails = `Live in-app alert saved, but external notification failed: ${failures.join(' ')}`;
  } else if (failures.length > 0 && sentCount > 0) {
    notificationChannelStatus = 'sent';
    notificationDetails = `Live in-app alert active and partial external delivery succeeded. Issue: ${failures.join(' ')}`;
  } else {
    notificationChannelStatus = 'in_app_only';
    notificationDetails =
      'Live in-app alert delivered to authorized medical staff dashboards. External email/webhook/SMS is not configured (set RESEND_API_KEY + HOSPITAL_ADMIN_EMAIL or EMERGENCY_WEBHOOK_URL).';
  }

  res.status(200).json({
    ok: true,
    alertId: data.alertId,
    notificationChannelStatus,
    notificationDetails,
    channels,
  });
});

app.post('/api/emergency/status', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = emergencyStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update notification payload.' });
    return;
  }

  const webhookUrl = (process.env.EMERGENCY_WEBHOOK_URL || '').trim();
  if (!webhookUrl) {
    res.json({ ok: true, externalDelivery: 'not_configured' });
    return;
  }
  if (!isSafeHttpsWebhookUrl(webhookUrl)) {
    res.json({ ok: false, externalDelivery: 'failed', error: 'Webhook URL must be a public HTTPS endpoint.' });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'emergency_sos_status_updated',
        ...parsed.data,
        updatedByUid: req.decodedToken?.uid,
        updatedAtIso: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!resp.ok) {
      res.json({ ok: false, externalDelivery: 'failed', error: `Webhook returned HTTP ${resp.status}.` });
      return;
    }
    res.json({ ok: true, externalDelivery: 'sent' });
  } catch {
    res.json({ ok: false, externalDelivery: 'failed', error: 'Could not reach webhook endpoint.' });
  }
});

app.post('/api/chat', async (req: Request, res: Response) => {
  if (!ai) {
    res.status(503).json({
      error:
        'The AI Health Assistant service is not configured yet. Please check that GEMINI_API_KEY is available in Settings > Secrets.',
    });
    return;
  }

  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a valid health message (up to 4,000 characters).',
    });
    return;
  }

  const { messages, patientContext } = parsed.data;
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUserMessage) {
    res.status(400).json({ error: 'A user message is required.' });
    return;
  }

  const emergencyFlag = EMERGENCY_REGEX.test(lastUserMessage.content);

  let contextLine = '';
  if (patientContext) {
    const parts: string[] = [];
    if (patientContext.age !== undefined) parts.push(`Age: ${patientContext.age}`);
    if (patientContext.gender) parts.push(`Gender: ${patientContext.gender}`);
    if (patientContext.bloodGroup) parts.push(`Blood group: ${patientContext.bloodGroup}`);
    if (patientContext.existingConditions) {
      parts.push(`Existing conditions: ${patientContext.existingConditions}`);
    }
    if (patientContext.currentProblem) {
      parts.push(`Registered current concern: ${patientContext.currentProblem}`);
    }
    if (patientContext.latestReadings) {
      parts.push(`Recent vital readings: ${patientContext.latestReadings}`);
    }
    if (parts.length > 0) {
      contextLine = `\nOptional Patient Profile Context (use thoughtfully if relevant):\n- ${parts.join('\n- ')}\n`;
    }
  }

  const transcript = messages
    .slice(-18)
    .map((m) => `${m.role === 'user' ? 'Patient' : 'Care Connect AI'}: ${m.content}`)
    .join('\n\n');

  const prompt = `${contextLine}\nConversation so far:\n${transcript}\n\nRespond to the patient's latest message directly as Care Connect AI Health Assistant.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: SYSTEM_INSTRUCTION,
      input: prompt,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'The AI assistant returned an empty response. Please try phrasing your question again.',
      });
      return;
    }

    res.json({
      reply,
      emergencyFlag,
      model: 'gemini-helium',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown upstream error';
    console.error('Gemini API error in /api/chat:', message);

    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
      res.status(502).json({
        error: 'Gemini API authentication failed. Please verify the API key in Settings > Secrets.',
      });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({
        error: 'The AI Health Assistant is currently at its request limit. Please wait a moment and try again.',
      });
      return;
    }

    res.status(502).json({
      error: 'Unable to reach the AI Health Assistant right now. Please try again shortly.',
    });
  }
});

// Return JSON 404 for unknown API paths instead of falling through to index.html
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    const indexPath = path.join(distDir, 'index.html');
    const rawIndexHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';

    app.use(
      express.static(distDir, {
        index: false,
        dotfiles: 'ignore',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('*', (req: Request, res: Response) => {
      if (!rawIndexHtml) {
        res.status(404).send('Application build not found.');
        return;
      }
      const origin = resolvePublicOrigin(req);
      let html = rawIndexHtml;
      if (origin) {
        const safeOrigin = escapeHtmlAttr(origin);
        const safePageUrl = escapeHtmlAttr(`${origin}/`);
        const safeImageUrl = escapeHtmlAttr(`${origin}${OG_IMAGE_PATH}`);
        html = html
          .replace(
            /(<meta\s+property="og:image"\s+content=")[^"]*(")/i,
            `$1${safeImageUrl}$2`
          )
          .replace(
            /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i,
            `$1${safeImageUrl}$2`
          )
          .replace(
            '</head>',
            `    <meta property="og:url" content="${safePageUrl}" />\n    <link rel="canonical" href="${safeOrigin}/" />\n  </head>`
          );
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.type('html').send(html);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    const publicUrl = (process.env.APP_URL || '').trim();
    const target =
      publicUrl && publicUrl !== 'MY_APP_URL' ? publicUrl : `port ${port}`;
    console.log(`Care Connect AI server listening on ${target}`);
  });
}

export default app;

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
