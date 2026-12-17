import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '1mb' }));

// Cached Google public X.509 certificates for Firebase ID token verification
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase verification keys.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + 60 * 60 * 1000 };
  return certs;
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Authentication required.');
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(signatureB64, 'base64url');
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (
    payload.aud !== firebaseConfig.projectId ||
    payload.iss !== expectedIssuer ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    payload.email_verified !== true
  ) {
    throw new Error('Invalid or expired authentication session.');
  }

  return { uid: payload.sub, email: payload.email || '' };
}

// Simple in-memory rate limiter per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

const BLOCKED_EXACT_PATHS = new Set([
  '/server.ts',
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/bun.lockb',
  '/tsconfig.json',
  '/vite.config.ts',
  '/vite.config.js',
  '/eslint.config.mjs',
  '/firestore.rules',
  '/firebase-blueprint.json',
  '/security_spec.md',
  '/walkthrough.md',
  '/metadata.json',
  '/pom.xml',
  '/composer.json',
  '/web.config',
  '/dockerfile',
  '/.dockerignore',
]);

const BLOCKED_PREFIXES = ['/backend', '/supabase', '/node_modules', '/.git', '/.vscode', '/.aistudio'];
const BLOCKED_EXTENSIONS = /\.(php[0-9]?|phtml|phar|jsp|jspx|asp|aspx|cgi|pl|py|rb|sh|bash|bat|cmd|exe|dll|sql|sqlite|db|bak|old|orig|swp|swo|log|ini|conf|yml|yaml|toml|xml|key|pem|crt|p12)(?:\.|$)/i;
const SUSPICIOUS_QUERY_PATTERN = /(\.\.[/\\]|%2e%2e|%00|\0|<\s*\/?\s*script|javascript:|union\s+(all\s+)?select|information_schema|sleep\s*\(|pg_sleep\s*\(|waitfor\s+delay|benchmark\s*\(|<\?(php|=)|\bor\s+1\s*=\s*1\b|'\s*or\s*'|"\s*or\s*"|;\s*--|\/\*|\*\/)/i;

// Security shield middleware: blocks .env/dotfile probes, PHP/script uploads & requests,
// source/config file exposure, and injection/traversal query parameter tampering.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

  let decodedPath = req.path;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch {
    res.status(400).json({ error: 'Malformed request path.' });
    return;
  }

  const normalizedPath = decodedPath.replace(/\\/g, '/').toLowerCase();
  const isDevMode = process.env.NODE_ENV !== 'production';
  const isViteDevDep =
    isDevMode &&
    (normalizedPath.startsWith('/node_modules/.vite/') ||
      normalizedPath.startsWith('/node_modules/vite/dist/client/')) &&
    !normalizedPath.includes('..') &&
    !normalizedPath.includes('\0');
  const isViteFirebaseModule =
    isDevMode &&
    normalizedPath === '/firebase-applet-config.json' &&
    Object.prototype.hasOwnProperty.call(req.query, 'import');

  if (!isViteDevDep && !isViteFirebaseModule) {
    // Block null bytes, path traversal, dotfiles (.env, .env.local, .git, .htaccess, etc.)
    if (
      normalizedPath.includes('\0') ||
      normalizedPath.includes('..') ||
      /\/\.[^/]/.test(normalizedPath) ||
      normalizedPath === '/firebase-applet-config.json' ||
      BLOCKED_EXACT_PATHS.has(normalizedPath) ||
      BLOCKED_PREFIXES.some((prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)) ||
      BLOCKED_EXTENSIONS.test(normalizedPath)
    ) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
  }

  // Block tampered / injection-style query parameters across routes
  const rawQuery = req.originalUrl.includes('?') ? req.originalUrl.split('?')[1] : '';
  if (rawQuery) {
    if (normalizedPath === '/api/health') {
      res.status(400).json({ error: 'Unexpected query parameter.' });
      return;
    }
    let decodedQuery = rawQuery;
    try {
      decodedQuery = decodeURIComponent(rawQuery);
    } catch {
      res.status(400).json({ error: 'Invalid query parameter encoding.' });
      return;
    }
    if (decodedQuery.length > 512 || SUSPICIOUS_QUERY_PATTERN.test(decodedQuery)) {
      res.status(400).json({ error: 'Invalid query parameter.' });
      return;
    }
  }

  next();
});

interface DocumentSearchIndexItem {
  id: string;
  name: string;
  category: string;
  description: string;
  memberName: string;
  memberRelation: string;
  fileType: string;
  documentNumber?: string;
  uploadedAt: string;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'aavanam-vault' });
});

app.post('/api/ai/search', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`ai:${clientIp}`, 25, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }

  try {
    await verifyFirebaseBearerToken(req.headers.authorization);
  } catch (authErr) {
    res.status(401).json({
      error: authErr instanceof Error ? authErr.message : 'Unauthorized.',
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'AI Assistant requires a Gemini API key in Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  const { query, documents, familyName } = req.body as {
    query?: string;
    documents?: DocumentSearchIndexItem[];
    familyName?: string;
  };

  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    res.status(400).json({ error: 'Please enter a question or document query.' });
    return;
  }

  if (!Array.isArray(documents)) {
    res.status(400).json({ error: 'Document index must be an array.' });
    return;
  }

  const indexContext = documents.slice(0, 120).map((doc) => ({
    id: String(doc.id).slice(0, 64),
    name: String(doc.name).slice(0, 120),
    category: String(doc.category).slice(0, 60),
    description: String(doc.description || '').slice(0, 240),
    memberName: String(doc.memberName).slice(0, 80),
    memberRelation: String(doc.memberRelation).slice(0, 40),
    fileType: String(doc.fileType).slice(0, 16),
    uploadedAt: String(doc.uploadedAt).slice(0, 32),
  }));

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const systemInstruction =
      'You are the Aavanam Family Document Assistant. ' +
      'Given a natural language query from a family member and a structured metadata index of the family vault documents, ' +
      'identify the most relevant matching document IDs. Understand family relationships (e.g., father, mother, son, daughter, spouse, self) ' +
      'and government/personal document names (Aadhaar Card, PAN Card, Voter ID, Passport, Driving Licence, Birth Certificate, Community Certificate, Ration Card, Property Deed, Education Certificate). ' +
      'Only return IDs that actually exist in the provided index. Keep the reply warm, clear, and concise in 1-2 simple English sentences.';

    const prompt = JSON.stringify({
      familyName: typeof familyName === 'string' ? familyName.slice(0, 80) : 'Family Vault',
      query: query.trim().slice(0, 300),
      documents: indexContext,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: {
              type: 'string',
              description: 'Helpful 1-2 sentence response summarizing what was found.',
            },
            matchedDocumentIds: {
              type: 'array',
              items: { type: 'string' },
              description: 'Ordered list of matching document IDs from the provided index.',
            },
            suggestedFollowUp: {
              type: 'string',
              description: 'Optional short follow-up tip or query suggestion.',
            },
          },
          required: ['answer', 'matchedDocumentIds'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Assistant returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      answer: string;
      matchedDocumentIds: string[];
      suggestedFollowUp?: string;
    };

    const validIds = new Set(indexContext.map((d) => d.id));
    const filteredIds = Array.isArray(parsed.matchedDocumentIds)
      ? parsed.matchedDocumentIds.filter((id) => validIds.has(id))
      : [];

    res.json({
      answer: parsed.answer,
      matchedDocumentIds: filteredIds,
      suggestedFollowUp: parsed.suggestedFollowUp || '',
    });
  } catch (err: unknown) {
    console.error('AI search error:', err);
    const message = err instanceof Error ? err.message : 'Unable to process AI search right now.';
    const status =
      message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')
        ? 403
        : message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : 500;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { dotfiles: 'deny' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aavanam server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Aavanam server:', err);
  process.exit(1);
});
