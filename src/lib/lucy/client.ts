import axios from 'axios';
import type { LucyConfig } from './config';
import { assertSafeLucyUrl } from './urlGuard';

export interface LucyMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LucyChatOptions {
  config: LucyConfig;
  messages: LucyMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  responseFormat?: 'text' | 'json';
  metadata?: Record<string, unknown>;
}

export interface LucyChatResponse {
  text: string;
  model: string;
  raw?: unknown;
}

function buildEndpointUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  // Si el usuario ya pegó una ruta completa (/chat, /chat/completions, /generate, /ask), respetarla tal cual.
  if (/\/(chat\/completions|completions|chat|generate|ask|respond)$/i.test(clean)) {
    return clean;
  }
  return `${clean}/v1/chat/completions`;
}

function extractLucyReply(data: any): string {
  if (!data) return '';
  if (typeof data === 'string') return data.trim();

  // Formato estándar OpenAI-compatible
  const openAiText = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text;
  if (typeof openAiText === 'string' && openAiText.trim()) return openAiText.trim();

  // Formatos comunes de APIs propias de Lucy (FastAPI / Node / Ollama / Anthropic-like)
  const directCandidates = [
    data?.reply,
    data?.response,
    data?.text,
    data?.output,
    data?.answer,
    data?.content,
    data?.message?.content,
    typeof data?.message === 'string' ? data.message : null,
    data?.data?.reply,
    data?.data?.response,
    data?.data?.text,
    Array.isArray(data?.content) ? data.content.map((c: any) => c?.text || '').join('') : null,
  ];

  for (const candidate of directCandidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }

  return '';
}

/**
 * Cliente unificado para comunicarse con el motor de inteligencia artificial Lucy.
 * Soporta endpoints OpenAI-compatible (/v1/chat/completions) y APIs HTTP propias de Lucy.
 */
export async function callLucyChat(options: LucyChatOptions): Promise<LucyChatResponse> {
  const {
    config,
    messages,
    model = config.model || 'lucy-core',
    temperature = 0.4,
    maxTokens = 2048,
    timeoutMs = Number(process.env.LUCY_TIMEOUT_MS || 35_000),
    responseFormat = 'text',
    metadata,
  } = options;

  const url = buildEndpointUrl(config.apiUrl);
  await assertSafeLucyUrl(url, { allowLocalhostInDev: config.source === 'env' });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
    headers['X-Lucy-API-Key'] = config.apiKey;
  }

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';

  const payload: Record<string, unknown> = {
    model,
    messages,
    prompt: lastUserMessage,
    temperature,
    max_tokens: maxTokens,
    ...(responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {}),
    ...(metadata ? { metadata } : {}),
  };

  const res = await axios.post(url, payload, {
    headers,
    timeout: timeoutMs,
    maxRedirects: 0,
  });

  const text = extractLucyReply(res.data);
  if (!text) {
    throw new Error('Lucy devolvió una respuesta vacía.');
  }

  return {
    text,
    model: String(res.data?.model || model),
    raw: res.data,
  };
}

export async function callLucyText(
  prompt: string,
  config: LucyConfig,
  options?: {
    systemPrompt?: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
    responseFormat?: 'text' | 'json';
  }
): Promise<string> {
  const messages: LucyMessage[] = [];
  if (options?.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const result = await callLucyChat({
    config,
    messages,
    model: options?.model,
    temperature: options?.temperature,
    maxTokens: options?.maxTokens,
    timeoutMs: options?.timeoutMs,
    responseFormat: options?.responseFormat,
  });

  return result.text;
}

export function extractJsonFromLucyText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}
