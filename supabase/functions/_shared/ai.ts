// Thin wrapper around Groq's OpenAI-compatible API. The provider is configurable via env
// so any OpenAI-compatible endpoint (Groq, OpenRouter, a local server, ...) can be used.

const BASE_URL = Deno.env.get('AI_BASE_URL') ?? 'https://api.groq.com/openai/v1';
const API_KEY = Deno.env.get('AI_API_KEY') ?? Deno.env.get('GROQ_API_KEY');

export const TRANSCRIBE_MODEL = Deno.env.get('AI_TRANSCRIBE_MODEL') ?? 'whisper-large-v3';
export const WRITER_MODEL = Deno.env.get('AI_WRITER_MODEL') ?? 'llama-3.3-70b-versatile';

function requireKey(): string {
  if (!API_KEY) throw new Error('AI_API_KEY (or GROQ_API_KEY) secret is not set for Edge Functions');
  return API_KEY;
}

export async function transcribeAudio(audio: Blob, filename: string): Promise<string> {
  const form = new FormData();
  form.append('file', audio, filename);
  form.append('model', TRANSCRIBE_MODEL);
  form.append('response_format', 'json');

  const res = await fetch(`${BASE_URL}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${requireKey()}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return String(data.text ?? '').trim();
}

export async function chat(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  opts: { temperature?: number; json?: boolean } = {},
): Promise<string> {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${requireKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: WRITER_MODEL,
      messages,
      temperature: opts.temperature ?? 0.8,
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Writer model failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return String(data.choices?.[0]?.message?.content ?? '').trim();
}
