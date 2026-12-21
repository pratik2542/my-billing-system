import { Capacitor } from '@capacitor/core';
import { auth } from './firebase';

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
}

function getAiEndpointUrl(): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '');
  if (Capacitor.isNativePlatform()) {
    if (!configuredBase) {
      throw new Error(
        'Mobile AI proxy URL not configured. Add VITE_API_BASE_URL (your Vercel domain) in .env and rebuild the APK.'
      );
    }
    return `${configuredBase}/api/ai`;
  }
  return '/api/ai';
}

/**
 * Calls the secure backend `/api/ai` serverless proxy (Vercel) so GEMINI_API_KEY
 * and GROQ_API_KEY never leave the server or get bundled into browser/APK JS.
 */
export async function generateStructuredAIJson<T>({
  prompt,
  geminiSchema,
  groqSystemPrompt,
  maxOutputTokens = 2500,
}: GenerateAIJsonOptions): Promise<AIJsonResponse<T>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use AI Analytics.');
  }

  const idToken = await user.getIdToken();
  const endpoint = getAiEndpointUrl();

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      prompt,
      geminiSchema,
      groqSystemPrompt,
      maxOutputTokens,
    }),
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(payload?.error || `AI request failed (${res.status})`);
  }

  if (!payload?.data) {
    throw new Error('AI returned an empty response.');
  }

  return payload as AIJsonResponse<T>;
}
