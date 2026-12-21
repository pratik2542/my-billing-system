import { GoogleGenAI } from "@google/genai";

export interface AIJsonResponse<T> {
  data: T;
  provider: 'gemini' | 'groq';
  model: string;
}

interface GenerateAIJsonOptions {
  prompt: string;
  geminiSchema?: any;
  groqSystemPrompt?: string;
  maxOutputTokens?: number;
  geminiApiKey?: string;
  groqApiKey?: string;
  onPartialAnswerExtract?: (rawText: string) => any | null;
}

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];
const GROQ_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function parseJsonSafe<T>(rawText: string, onPartial?: (raw: string) => any | null): T {
  const cleaned = stripCodeFences(rawText);
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    // Attempt extracting JSON object substring if model wrapped prose around it
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // continue to partial extractor
      }
    }
    if (onPartial) {
      const partial = onPartial(rawText);
      if (partial) return partial as T;
    }
    throw err;
  }
}

/**
 * Generates structured JSON using Gemini first (gemini-3.5-flash-lite) and
 * automatically falls back to Groq (llama-3.3-70b-versatile) if Gemini fails.
 */
export async function generateStructuredAIJson<T>({
  prompt,
  geminiSchema,
  groqSystemPrompt,
  maxOutputTokens = 2500,
  geminiApiKey,
  groqApiKey,
  onPartialAnswerExtract,
}: GenerateAIJsonOptions): Promise<AIJsonResponse<T>> {
  const errors: string[] = [];

  // 1. Try Gemini models first
  if (geminiApiKey && geminiApiKey.trim()) {
    const ai = new GoogleGenAI({ apiKey: geminiApiKey.trim() });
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
          const data = parseJsonSafe<T>(response.text, onPartialAnswerExtract);
          return { data, provider: 'gemini', model };
        }
        errors.push(`Gemini (${model}): empty response`);
      } catch (err: any) {
        const msg = err?.message || String(err);
        console.warn(`[AI] Gemini (${model}) failed, checking fallback:`, msg);
        errors.push(`Gemini (${model}): ${msg}`);
      }
    }
  } else {
    errors.push('Gemini: VITE_GEMINI_API_KEY not configured');
  }

  // 2. Automatic Fallback: Groq API (OpenAI-compatible JSON mode)
  if (groqApiKey && groqApiKey.trim()) {
    const sysPrompt =
      groqSystemPrompt ||
      'You are an expert business intelligence assistant. You MUST respond with a single valid JSON object matching the schema described in the user prompt. Do not output markdown fences or extra commentary.';

    for (const model of GROQ_MODELS) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqApiKey.trim()}`,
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

        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          const apiErr = payload?.error?.message || `HTTP ${res.status}`;
          throw new Error(apiErr);
        }

        const content = payload?.choices?.[0]?.message?.content;
        if (content) {
          const data = parseJsonSafe<T>(content, onPartialAnswerExtract);
          return { data, provider: 'groq', model };
        }
        errors.push(`Groq (${model}): empty response`);
      } catch (err: any) {
        const msg = err?.message || String(err);
        console.warn(`[AI] Groq (${model}) failed:`, msg);
        errors.push(`Groq (${model}): ${msg}`);
      }
    }
  } else {
    errors.push('Groq: VITE_GROQ_API_KEY not configured');
  }

  throw new Error(errors.join(' | '));
}
