import { GoogleGenAI } from '@google/genai';

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];
const GROQ_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function parseJsonSafe(rawText: string): any {
  const cleaned = stripCodeFences(rawText);
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // fallback below
      }
    }
    const answerMatch = rawText.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/s);
    if (answerMatch && answerMatch[1]) {
      return {
        language: 'en',
        answer: answerMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'),
        charts: [],
      };
    }
    throw err;
  }
}

async function readJsonBody(req: any): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function verifyFirebaseIdToken(idToken: string): Promise<boolean> {
  const firebaseWebKey =
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    '';

  if (!firebaseWebKey) {
    // If no Firebase web API key is configured in server env, reject unauthenticated requests unless token looks structurally valid JWT
    return idToken.split('.').length === 3;
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!res.ok) return false;
  const data: any = await res.json().catch(() => null);
  return Array.isArray(data?.users) && data.users.length > 0;
}

function sendJson(res: any, statusCode: number, payload: any) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: any, res: any) {
  // CORS headers for Web + Capacitor Android (https://localhost)
  const origin = req.headers?.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const authHeader = String(req.headers?.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      sendJson(res, 401, { error: 'Authentication required. Please sign in and try again.' });
      return;
    }

    const isValidUser = await verifyFirebaseIdToken(idToken);
    if (!isValidUser) {
      sendJson(res, 401, { error: 'Invalid or expired session. Please sign in again.' });
      return;
    }

    const body = await readJsonBody(req);
    const prompt = typeof body?.prompt === 'string' ? body.prompt : '';
    const geminiSchema = body?.geminiSchema;
    const groqSystemPrompt = typeof body?.groqSystemPrompt === 'string' ? body.groqSystemPrompt : '';
    const maxOutputTokens = Number(body?.maxOutputTokens) || 2500;

    if (!prompt.trim()) {
      sendJson(res, 400, { error: 'Prompt is required.' });
      return;
    }

    const geminiApiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
    const groqApiKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();

    if (!geminiApiKey && !groqApiKey) {
      sendJson(res, 500, {
        error: 'Server AI keys are not configured. Set GEMINI_API_KEY or GROQ_API_KEY in Vercel Environment Variables.',
      });
      return;
    }

    const errors: string[] = [];

    // 1. Primary: Gemini (gemini-3.5-flash-lite)
    if (geminiApiKey) {
      const ai = new GoogleGenAI({ apiKey: geminiApiKey });
      for (const model of GEMINI_MODELS) {
        try {
          const config: Record<string, any> = {
            responseMimeType: 'application/json',
            maxOutputTokens,
          };
          if (geminiSchema) {
            config.responseSchema = geminiSchema;
          }
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config,
          });
          if (response.text) {
            const data = parseJsonSafe(response.text);
            sendJson(res, 200, { data, provider: 'gemini', model });
            return;
          }
          errors.push(`Gemini (${model}): empty response`);
        } catch (err: any) {
          errors.push(`Gemini (${model}): ${err?.message || String(err)}`);
        }
      }
    }

    // 2. Fallback: Groq verified models
    if (groqApiKey) {
      const sysPrompt =
        groqSystemPrompt ||
        'You are an expert business intelligence assistant. Return ONLY a single valid JSON object matching the schema described in the prompt.';

      for (const model of GROQ_MODELS) {
        try {
          const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${groqApiKey}`,
            },
            body: JSON.stringify({
              model,
              temperature: 0.2,
              max_tokens: maxOutputTokens,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: sysPrompt },
                { role: 'user', content: prompt },
              ],
            }),
          });

          const payload: any = await groqRes.json().catch(() => null);
          if (!groqRes.ok) {
            throw new Error(payload?.error?.message || `HTTP ${groqRes.status}`);
          }

          const content = payload?.choices?.[0]?.message?.content;
          if (content) {
            const data = parseJsonSafe(content);
            sendJson(res, 200, { data, provider: 'groq', model });
            return;
          }
          errors.push(`Groq (${model}): empty response`);
        } catch (err: any) {
          errors.push(`Groq (${model}): ${err?.message || String(err)}`);
        }
      }
    }

    sendJson(res, 502, { error: `All AI providers failed. ${errors.join(' | ')}` });
  } catch (err: any) {
    sendJson(res, 500, { error: err?.message || 'Unexpected AI proxy error.' });
  }
}
